import type { SelfTest } from './types';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
const ratio = (a: number, b: number) => (b > 0 && Number.isFinite(a) ? a / b : 0);

/* ───────────── pleural fluid */
export interface FluidIn {
  sProt: number; fProt: number; sLdh: number; fLdh: number; uln: number; sAlb: number; fAlb: number;
  ph: number; glucose: number; wbc: number; neut: number; lymph: number; ada: number; tg: number; chol: number; hct: number; sHct: number; amylaseHigh: boolean; diuretic: boolean;
}
export interface LightOut { protR: number; ldhR: number; ldhUln: number; c1: boolean; c2: boolean; c3: boolean; exudate: boolean; albGrad: number; protGrad: number; relabel: boolean }
/** Light's criteria plus the two serum minus fluid gradients. Gradients only count when Light's says exudate and the setting fits (diuretics, heart failure). */
export function lights(f: Pick<FluidIn, 'sProt' | 'fProt' | 'sLdh' | 'fLdh' | 'uln' | 'sAlb' | 'fAlb'>): LightOut {
  const protR = ratio(f.fProt, f.sProt), ldhR = ratio(f.fLdh, f.sLdh), ldhUln = ratio(f.fLdh, f.uln);
  const c1 = protR > 0.5, c2 = ldhR > 0.6, c3 = ldhUln > 2 / 3;
  const albGrad = f.sAlb - f.fAlb, protGrad = f.sProt - f.fProt;
  const exudate = c1 || c2 || c3;
  return { protR, ldhR, ldhUln, c1, c2, c3, exudate, albGrad, protGrad, relabel: exudate && (albGrad > 1.2 || protGrad > 3.1) };
}
export const hctRatio = (fluid: number, blood: number) => ratio(fluid, blood);

export interface Cause { id: string; l: string; score: number; why: string[]; next: string }
export function rankCauses(f: FluidIn): Cause[] {
  const L = lights(f);
  const out: Cause[] = [];
  const add = (id: string, l: string, next: string, hits: [boolean, number, string][]) => {
    const on = hits.filter((h) => h[0]);
    const score = on.reduce((s, h) => s + h[1], 0);
    if (score > 0) out.push({ id, l, score, why: on.map((h) => h[2]), next });
  };
  const trans = !L.exudate || (L.relabel && f.diuretic);
  const hr = hctRatio(f.hct, f.sHct);
  add('hf', 'Heart failure or another transudate', 'Treat the cause. Image and tap again if it is one-sided, painful or febrile, or does not clear.', [
    [!L.exudate, 5, 'No Light criterion is met: a transudate.'],
    [L.relabel && f.diuretic, 5, `Light's says exudate, but the albumin gradient is ${L.albGrad.toFixed(1)} g/dL and the patient takes diuretics: a mislabelled transudate.`],
    [L.relabel && !f.diuretic && f.ph >= 7.3 && f.wbc < 1500, 2, 'A wide serum to fluid gradient hints at a transudate that Light\'s called an exudate.'],
  ]);
  if (hr >= 0.5) add('blood', 'Hemothorax', 'Drain it and find the bleeding source.', [[true, 9, `Fluid hematocrit is ${Math.round(hr * 100)}% of blood hematocrit (50% or more is hemothorax).`]]);
  if (!trans || f.ph <= 7.2) add('inf', 'Complicated parapneumonic effusion or empyema', 'Antibiotics with anaerobic cover and a small-bore drain if it is safe to place one.', [
    [f.ph <= 7.2, 4, `pH ${f.ph.toFixed(2)} is at or below 7.20.`],
    [f.ph > 7.2 && f.ph < 7.4 && f.fLdh > 900 && f.neut >= 50, 3, 'pH is in the 7.21-7.39 zone with LDH above 900 IU/L.'],
    [f.glucose < 60, 1, 'Glucose is below 60 mg/dL.'],
    [f.neut >= 50 && f.wbc >= 1000, 2, 'Neutrophils dominate.'],
    [f.wbc >= 10000, 2, 'White cells above 10,000 per mm³ point to infection.'],
  ]);
  if (!trans) {
    add('tb', 'Tuberculous pleuritis', 'Send mycobacterial culture and NAAT, and get a pleural biopsy.', [
      [f.ada > 40 && f.lymph >= 50, 6, `ADA ${Math.round(f.ada)} U/L with a lymphocytic fluid.`],
      [f.ada > 40 && f.lymph < 50, 1, 'ADA is above 40 U/L, but the fluid is not lymphocytic: empyema raises ADA too.'],
    ]);
    add('ca', 'Malignancy', 'Send 25-50 mL for cytology, get a contrast CT, and move to biopsy if cytology is negative.', [
      [f.lymph >= 50, 2, 'Lymphocytes make up half of the cells or more.'],
      [f.lymph >= 50 && f.ada <= 40, 2, 'ADA of 40 U/L or less makes tuberculosis unlikely.'],
      [f.lymph >= 50 && f.glucose < 60, 1, 'Low glucose goes with a heavy tumor load.'],
      [hr > 0.02 && hr < 0.5 && f.lymph >= 50, 1, 'Blood-stained but not a hemothorax.'],
    ]);
    add('ra', 'Rheumatoid effusion', 'Look for joint disease and serology; exclude infection first.', [
      [f.glucose < 30 && f.ph <= 7.3 && f.wbc < 10000 && f.neut < 80, 3, 'Very low glucose and pH without the cell count of an empyema.'],
      [f.glucose < 30 && f.ph <= 7.3 && f.wbc < 5000 && f.neut < 50, 2.5, 'Few cells and few neutrophils: infection rarely burns this much glucose with so few.'],
    ]);
    add('panc', 'Pancreatitis, esophageal rupture or malignancy', 'Check serum lipase and pancreas imaging. Suspect esophageal rupture after vomiting: contrast CT at once.', [[f.amylaseHigh, 5, 'Fluid amylase is above the serum upper limit.']]);
    add('pe', 'Pulmonary embolism, viral or post-surgical pleuritis', 'If nothing else fits, image for embolism.', [
      [f.ph >= 7.3 && f.wbc < 10000 && f.ada <= 40 && f.tg <= 110 && f.lymph < 50, 1.5, 'An exudate with no specific finding.'],
    ]);
  }
  add('chyle', 'Chylothorax', 'Look for chylomicrons. Ask about chest surgery, trauma and lymphoma.', [[f.tg > 110, 8, `Triglycerides ${Math.round(f.tg)} mg/dL are above 110.`]]);
  add('pseudo', 'Pseudochylothorax (cholesterol effusion)', 'Long-standing pleural disease: old tuberculosis or rheumatoid arthritis.', [[f.chol > 200 && f.tg <= 110, 7, `Cholesterol ${Math.round(f.chol)} mg/dL is above 200 with low triglycerides.`]]);
  return out.sort((a, b) => b.score - a.score).slice(0, 4);
}

/** Supine ventilated patient: V (mL) = 20 x maximal pleural separation (mm). */
export const balikVolume = (sepMm: number) => 20 * Math.max(0, sepMm);

/* ───────────── RAPID */
export interface RapidIn { urea: number; age: number; purulent: boolean; hospital: boolean; alb: number }
export function rapid(r: RapidIn) {
  const items = [
    { k: 'R', l: 'Renal: urea', v: `${r.urea.toFixed(1)} mmol/L`, pts: r.urea > 8 ? 2 : r.urea >= 5 ? 1 : 0 },
    { k: 'A', l: 'Age', v: `${Math.round(r.age)} y`, pts: r.age > 70 ? 2 : r.age >= 50 ? 1 : 0 },
    { k: 'P', l: 'Purulence', v: r.purulent ? 'pus' : 'not pus', pts: r.purulent ? 0 : 1 },
    { k: 'I', l: 'Infection source', v: r.hospital ? 'hospital' : 'community', pts: r.hospital ? 1 : 0 },
    { k: 'D', l: 'Dietary: albumin', v: `${(r.alb).toFixed(0)} g/L`, pts: r.alb < 27 ? 1 : 0 },
  ];
  const total = items.reduce((s, i) => s + i.pts, 0);
  const cat = total <= 2 ? 'low' : total <= 4 ? 'medium' : 'high';
  const m3 = { low: 2.3, medium: 9.2, high: 29.3 }[cat], m12 = { low: 6.1, medium: 18.0, high: 49.9 }[cat];
  return { items, total, cat, m3, m12 };
}

export type Who = 'adult' | 'child';
export interface EmpIn { who: Who; pus: boolean; organism: boolean; ph: number; ldh: number; glucose: number; sept: boolean; size: 'small' | 'moderate' | 'large'; distress: boolean; h48: 'na' | 'good' | 'poor'; bleedRisk: boolean }
export interface EmpOut { risk: 'low' | 'mid' | 'high'; act: 'watch' | 'consider' | 'drain' | 'enzyme' | 'surgery' | 'finish'; title: string; why: string[]; next: string[] }
export function empyemaPlan(e: EmpIn): EmpOut {
  const why: string[] = [];
  if (e.who === 'child') {
    const need = e.pus || e.size === 'large' || (e.size === 'moderate' && e.distress);
    if (e.pus) why.push('Pus needs drainage.');
    if (e.size === 'large') why.push('A large effusion needs drainage.');
    if (e.size === 'moderate') why.push(e.distress ? 'Moderate effusion with respiratory distress: drain.' : 'Moderate effusion without distress: antibiotics and close review.');
    if (e.size === 'small' && !e.pus) why.push('Small effusion: IDSA/PIDS 2026 suggests observation over drainage.');
    if (!need) return { risk: 'low', act: 'watch', title: 'Antibiotics and observation', why, next: ['Repeat ultrasound if fever or oxygen need persists at 48-72 h.', 'No routine CT.'] };
    if (e.h48 === 'poor') return { risk: 'high', act: 'surgery', title: 'Call the surgeon: VATS', why: [...why, 'The tube with alteplase has not cleared it.'], next: ['VATS is kept for extensive loculation or failure of tube and fibrinolytic.', 'Check tube position by ultrasound first.'] };
    if (e.h48 === 'good') return { risk: 'mid', act: 'finish', title: 'Tube out, change to oral', why: ['Afebrile, off oxygen, little drainage.'], next: ['Total course 3-4 weeks is reasonable (CPS).', 'Chest radiograph at 2-3 months.'] };
    return { risk: 'high', act: 'enzyme', title: 'Small-bore tube (12 Fr or less) plus alteplase', why, next: ['Alteplase 4 mg in 30-50 mL saline once a day for up to 3 days (CPS).', 'tPA alone: DNase adds no benefit in children.', 'Same outcome as first-line VATS, with less surgery.'] };
  }
  const high = e.pus || e.organism || e.ph <= 7.2;
  const mid = !high && e.ph < 7.4;
  if (e.pus) why.push('Pus in the pleural space is empyema: drain whatever the pH.');
  if (e.organism) why.push('A positive Gram stain or culture proves pleural infection.');
  if (e.ph <= 7.2) why.push(`pH ${e.ph.toFixed(2)} is at or below 7.20: high risk.`);
  const features = [e.ldh > 900 && 'LDH above 900 IU/L', e.glucose <= 72 && 'glucose 72 mg/dL or less', e.sept && 'septations on ultrasound', e.size === 'large' && 'large volume'].filter(Boolean) as string[];
  if (mid) why.push(`pH ${e.ph.toFixed(2)} is in the 7.21-7.39 zone.`, features.length ? `Pushing toward a drain: ${features.join(', ')}.` : 'No extra risk feature.');
  if (!high && !mid) why.push(`pH ${e.ph.toFixed(2)} is 7.40 or higher: low risk.`, ...(e.sept ? ['Septations still justify talking about a drain.'] : []));
  const risk = high ? 'high' : mid ? 'mid' : 'low';
  if (high || (mid && e.ldh > 900)) {
    if (e.h48 === 'good') return { risk, act: 'finish', title: 'Remove the drain, step down to oral', why: [...why, 'Collection and inflammatory markers are falling.'], next: ['Total antibiotics usually 2-6 weeks.', 'Follow up with imaging.'] };
    if (e.h48 === 'poor') {
      return e.bleedRisk
        ? { risk, act: 'surgery', title: 'CT, then VATS or saline irrigation', why: [...why, 'Sepsis persists at 48 h and tPA would be unsafe.'], next: ['Saline irrigation is the option when tPA and DNase cannot be used.', 'VATS is preferred to thoracotomy.', 'Check tube position and change antibiotics to culture results.'] }
        : { risk, act: 'enzyme', title: 'CT, then tPA 10 mg + DNase 5 mg twice daily for 3 days', why: [...why, 'Sepsis or residual fluid at 48 h.'], next: ['5 mg tPA twice daily may work as well (BTS 2023).', 'Ask the surgeons early: unstable patient, thick peel or solid collection goes straight to them.', 'Never tPA alone or DNase alone: MIST2 found neither works.'] };
    }
    return { risk, act: high ? 'drain' : 'consider', title: high ? 'Small-bore drain now (12-14 Fr) plus antibiotics' : 'Consider a small-bore drain plus antibiotics', why, next: ['Cover anaerobes. Atypical cover is not needed.', 'Culture fluid in blood-culture bottles as well as plain tubes.', 'Flush the drain. Judge response at 48 h.', 'Work out the RAPID score for prognosis.'] };
  }
  return { risk, act: 'watch', title: 'Antibiotics, no drain yet', why, next: ['Repeat the ultrasound and tap if fever or markers do not fall.', 'pH can differ between locules.'] };
}

/* ───────────── seeded noise */
export function hash2(x: number, y: number, s = 7) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/* ───────────── lung ultrasound images */
export type Lus = 'normal' | 'ptx' | 'point' | 'blines' | 'consol' | 'effusion' | 'pulse';
const PL = 0.24; // pleural line depth, fraction of image height
const RESP = 4; // seconds per breath
export const slide = (t: number) => Math.sin((2 * Math.PI * t) / RESP);
const gaussian = (d: number, w: number) => Math.exp(-(d * d) / (2 * w * w));

/** Brightness 0..1 at fractional position (u across, v deep) and time t. */
export function lusB(kind: Lus, u: number, v: number, t: number, W: number, H: number): number {
  const s = slide(t);
  const ribL = 0.13, ribR = 0.87, ribD = 0.17, ribW = 0.1;
  // chest wall: static streaks
  const xi = Math.floor(u * W), yi = Math.floor(v * H);
  if (v < PL - 0.012) {
    let b = 0.22 + 0.22 * hash2(Math.floor(xi / 5), yi, 3) + 0.12 * Math.sin(v * 160);
    for (const r of [ribL, ribR]) {
      const dx = (u - r) / ribW;
      if (Math.abs(dx) < 1) { const surf = ribD - 0.045 * Math.sqrt(1 - dx * dx) + 0.02; if (Math.abs(v - surf) < 0.012) b = 0.95; else if (v > surf) b = 0.03; }
    }
    return clamp(b, 0, 1);
  }
  for (const r of [ribL, ribR]) if (Math.abs(u - r) < ribW * 0.95) return 0.02 + 0.03 * hash2(xi, yi, 5);
  const depth = v - PL;
  const boundary = 0.5 + 0.18 * s; // lung point: lung touches the wall to the right of it
  const inPtx = kind === 'ptx' || (kind === 'point' && u < boundary);
  const moves = !inPtx && kind !== 'pulse';
  const beat = Math.max(0, Math.sin(2 * Math.PI * t * 1.3)) ** 6;
  const shift = moves ? s * 9 : kind === 'pulse' ? beat * 1.5 : 0;
  const sx = Math.floor(xi - shift);
  if (kind === 'effusion') {
    const line = PL + 0.24 - 0.07 * s + 0.02 * Math.sin(u * 7);
    if (Math.abs(depth) < 0.012) return 0.85;
    if (v < line - 0.012) return 0.03 + 0.05 * hash2(xi, yi, 11 + Math.floor(t * 6));
    if (v < line + 0.014) return 0.8;
    return clamp((0.42 * hash2(Math.floor(sx / 2), Math.floor(yi / 2), 13) + 0.1) * Math.exp(-2.2 * (v - line)), 0, 1);
  }
  if (Math.abs(depth) < 0.013) return 0.72 + 0.28 * hash2(Math.floor(sx / 3), 1, 17);
  if (kind === 'consol') {
    const edge = 0.33 + 0.07 * hash2(Math.floor((u * W - shift) / 6), 2, 19) + 0.04 * Math.sin(u * 21);
    if (depth < edge) {
      let b = 0.3 + 0.17 * hash2(Math.floor(sx / 2), Math.floor(yi / 2), 23);
      for (let k = 0; k < 6; k++) {
        const bx = 0.3 + 0.4 * hash2(k, 3, 29), by = PL + 0.07 + 0.2 * hash2(k, 5, 31) + 0.012 * s;
        if (gaussian((u - bx) * 1.2, 0.02) * gaussian(v - by, 0.009) > 0.45) b = 0.98;
      }
      return clamp(b, 0, 1);
    }
    return clamp(0.34 * Math.exp(-3 * (depth - edge)) * (0.4 + hash2(sx, yi, 37)), 0, 1);
  }
  // artifact lung
  let b = (inPtx ? 0.05 : 0.14) * Math.exp(-1.5 * depth) + (inPtx ? 0.05 : 0.17) * hash2(inPtx ? xi : sx, yi, 41) * Math.exp(-1.6 * depth);
  if (kind === 'blines') {
    for (let k = 0; k < 5; k++) {
      const c = 0.27 + k * 0.115 + 0.012 * hash2(k, 7, 43) + (shift / W);
      b += 0.78 * gaussian(u - c, 0.011 + 0.012 * depth) * (0.82 + 0.18 * hash2(xi, yi, 47));
    }
  } else {
    for (let k = 1; k <= 3; k++) {
      const a = PL * (k + 1);
      b += (inPtx ? 0.75 : 0.5) * Math.exp(-0.7 * k) * gaussian(v - a, 0.007);
    }
  }
  return clamp(b, 0, 1);
}

/** M-mode brightness: x is time (s), v depth; the cursor sits mid-image. */
export function lusM(kind: Lus, t: number, v: number, H: number): number {
  const yi = Math.floor(v * H), ti = Math.floor(t * 26);
  const s = slide(t);
  if (v < PL - 0.012) return clamp(0.12 + 0.5 * hash2(1, yi, 53) * (0.8 + 0.2 * Math.sin(v * 150)), 0, 1);
  if (Math.abs(v - PL) < 0.013) return 0.95;
  const sand = 0.12 + 0.5 * hash2(ti, yi, 59) * Math.exp(-0.7 * (v - PL));
  const bars = 0.08 + 0.55 * hash2(1, Math.floor(yi / 2), 61) * Math.exp(-0.9 * (v - PL));
  if (kind === 'normal') return clamp(sand, 0, 1);
  if (kind === 'ptx') return clamp(bars, 0, 1);
  if (kind === 'point') return clamp(0.5 < 0.5 + 0.18 * s ? bars : sand, 0, 1);
  if (kind === 'pulse') { const beat = Math.max(0, Math.sin(2 * Math.PI * t * 1.3)) ** 10; return clamp(bars * (1 - beat) + sand * beat, 0, 1); }
  if (kind === 'blines') return clamp(0.12 + 0.75 * (hash2(Math.floor(ti / 5), 3, 67) > 0.45 ? 1 : 0.25) * Math.exp(-0.35 * (v - PL)) * (0.85 + 0.15 * hash2(ti, yi, 71)), 0, 1);
  if (kind === 'effusion') {
    const line = PL + 0.24 - 0.07 * s;
    if (v < line - 0.012) return 0.03 + 0.05 * hash2(ti, yi, 73);
    if (v < line + 0.014) return 0.9;
    return clamp(sand * 0.8, 0, 1);
  }
  return clamp(0.3 + 0.18 * hash2(1, Math.floor(yi / 2), 79) + 0.05 * hash2(ti, yi, 83), 0, 1);
}

/* ───────────── BLUE protocol */
export type Ant = 'A' | 'Aprime' | 'B' | 'Bprime' | 'AB' | 'C';
export interface BlueIn { sliding: 'both' | 'absent'; lines: 'A' | 'B' | 'AB'; consol: boolean; point: boolean; dvt: boolean; plaps: boolean }
export function blue(b: BlueIn): { profile: string; dx: string; se: number | null; sp: number | null; why: string } {
  if (b.consol) return { profile: 'C profile', dx: 'Pneumonia', se: 21.5, sp: 99, why: 'Anterior alveolar consolidation.' };
  if (b.lines === 'AB') return { profile: 'A/B profile', dx: 'Pneumonia', se: 14.5, sp: 100, why: 'B lines on one side, A lines on the other: asymmetry means pneumonia here.' };
  if (b.lines === 'B') return b.sliding === 'both'
    ? { profile: 'B profile', dx: 'Cardiogenic pulmonary edema', se: 97, sp: 95, why: 'Diffuse anterior B lines on both sides with sliding.' }
    : { profile: "B' profile", dx: 'Pneumonia', se: 11, sp: 100, why: 'Diffuse B lines with sliding abolished by inflammatory adhesion.' };
  if (b.sliding === 'absent') return b.point
    ? { profile: "A' profile with lung point", dx: 'Pneumothorax', se: 88, sp: 100, why: 'No sliding, no B lines, and the lung point: the edge of the pneumothorax.' }
    : { profile: "A' profile, no lung point", dx: 'Not settled: keep looking', se: null, sp: null, why: 'Absent sliding has many causes: total collapse of the lung, mainstem intubation, pleurodesis, apnea, bullae. A total pneumothorax has no lung point. If the patient is crashing, treat tension.' };
  if (b.dvt) return { profile: 'A profile plus DVT', dx: 'Pulmonary embolism', se: 81, sp: 99, why: 'A clear anterior lung with a venous clot.' };
  if (b.plaps) return { profile: 'A profile, no DVT, PLAPS', dx: 'Pneumonia', se: 42, sp: 96, why: 'The anterior chest is clear but the posterolateral point shows consolidation or fluid.' };
  return { profile: 'Normal profile', dx: 'COPD or asthma', se: 89, sp: 97, why: 'Sliding, A lines, no clot, no PLAPS: the lung surface is fine, so the airway is the problem.' };
}

/* ───────────── pneumothorax pathway (BTS 2023) */
export interface PtxIn { symptomatic: boolean; tension: boolean; hypoxia: boolean; bilateral: boolean; lungDisease: boolean; ageSmoke: boolean; hemo: boolean; sizeCm: number; ctSafe: boolean; pref: 'avoid' | 'home' | 'quick'; ambulatory: boolean }
export interface PtxOut { tone: 'ok' | 'warn' | 'stop' | 'info'; title: string; path: string[]; next: string[]; ers: string }
export function ptxPlan(p: PtxIn): PtxOut {
  const risks = [p.tension && 'hemodynamic compromise', p.hypoxia && 'significant hypoxia', p.bilateral && 'bilateral', p.lungDisease && 'underlying lung disease', p.ageSmoke && 'age 50 or more with a significant smoking history', p.hemo && 'hemopneumothorax'].filter(Boolean) as string[];
  const safe = p.sizeCm >= 2 || p.ctSafe;
  const psp = !p.lungDisease && !p.ageSmoke;
  const ersP = psp ? 'ERS/EACTS/ESTS 2024: for primary pneumothorax, conservative care if minimally symptomatic and stable; needle aspiration over a drain (strong); ambulatory device is an option.' : 'ERS/EACTS/ESTS 2024: its strong aspiration advice is for primary pneumothorax. In secondary disease a persistent leak can get an autologous blood patch.';
  if (p.tension) return { tone: 'stop', title: 'Tension: decompress now, image later', path: ['Hemodynamic compromise with a pneumothorax.'], next: ['Needle or finger thoracostomy, then a chest drain straight away.', 'High-flow oxygen and help.'], ers: ersP };
  if (!p.symptomatic && risks.length === 0) return { tone: 'ok', title: 'Conservative care, whatever the size', path: ['Not symptomatic, or only minimally.', 'No high-risk characteristic.'], next: ['Outpatient review every 2-4 days, then clinic at 2-4 weeks.', 'Return at once if breathless.'], ers: ersP };
  if (risks.length) {
    if (!safe) return { tone: 'warn', title: 'Too small to drain safely: admit, CT, reassess', path: [`High risk: ${risks.join(', ')}.`, `Rim ${p.sizeCm.toFixed(1)} cm is under 2 cm and there is no CT-guided window.`], next: ['Observe in hospital with oxygen as needed.', 'CT decides whether a radiology-guided drain is possible.'], ers: ersP };
    return { tone: 'warn', title: p.symptomatic ? 'Chest drain and admit' : 'Admit; drain if symptoms or size progress', path: [`High risk: ${risks.join(', ')}.`, p.sizeCm >= 2 ? `Rim ${p.sizeCm.toFixed(1)} cm: safe to intervene.` : 'CT shows a safe window.'], next: ['Small-bore drain (14 Fr or less).', 'Daily review. Talc pleurodesis can be considered after a first episode when another would be dangerous, as in severe COPD.', ...(p.hemo ? ['Hemopneumothorax: watch output and hemoglobin, call thoracic surgery.'] : [])], ers: ersP };
  }
  if (!safe) return { tone: 'info', title: 'Symptomatic but too small: look for another cause, then CT', path: ['Symptomatic, no high-risk characteristic.', `Rim ${p.sizeCm.toFixed(1)} cm is under 2 cm.`], next: ['Conservative care with early review.', 'Breathlessness out of proportion to size: think embolism, pneumonia, asthma.'], ers: ersP };
  const base = ['Symptomatic, no high-risk characteristic.', p.sizeCm >= 2 ? `Rim ${p.sizeCm.toFixed(1)} cm: safe to intervene.` : 'CT shows a safe window.'];
  if (p.pref === 'avoid') return { tone: 'ok', title: 'Conservative care', path: [...base, 'Priority: avoid a procedure.'], next: ['Review every 2-4 days as an outpatient.', '15% in the 2020 trial still needed a procedure.', 'If symptoms worsen: aspirate or drain.'], ers: ersP };
  if (p.pref === 'home' && p.ambulatory) return { tone: 'ok', title: 'Ambulatory device, home today', path: [...base, 'Priority: quick relief without admission.'], next: ['Review every 2-3 days; remove when resolved.', 'RAMPP: 0 vs 4 hospital days, but more adverse events (55% vs 39%).'], ers: ersP };
  return { tone: 'ok', title: 'Needle aspiration first, drain if it fails', path: [...base, p.pref === 'home' ? 'Priority: home, but no ambulatory service here.' : 'Priority: quick relief with short drainage.'], next: ['After success: clinic in 2-4 weeks.', 'If it fails: small-bore drain and admit.'], ers: ersP };
}

/* ───────────── tension model (teaching curves, not patient data) */
export interface TensionOut { shift: number; vr: number; co: number; map: number; hr: number; cvp: number; spo2: number; rr: number; pip: number; stage: 0 | 1 | 2 | 3 }
export function tension(ipp: number, vent: boolean): TensionOut {
  const p = clamp(ipp, -5, 30);
  const x = clamp(p / 25, 0, 1.2);
  const vr = clamp(1 - 0.85 * x ** (vent ? 1.05 : 1.6), 0.1, 1);
  const co = 5 * vr * (1 + 0.25 * x * (1 - x));
  const hr = clamp(80 + 65 * x - (x > 1 ? 160 * (x - 1) : 0), 30, 150);
  const map = clamp(90 * Math.min(1, vr ** (vent ? 0.75 : 0.55) * 1.02), 20, 95);
  const cvp = clamp(6 + 0.75 * Math.max(0, p), 6, 28);
  const spo2 = clamp(98 - 6 * Math.max(0, x) - 28 * Math.max(0, x) ** 2, 50, 99);
  return { shift: clamp(x, 0, 1), vr, co, map, hr, cvp, spo2, rr: vent ? 16 : clamp(16 + 26 * x, 16, 42), pip: clamp(20 + 1.1 * Math.max(0, p), 20, 55), stage: p < 2 ? 0 : map > 75 ? 1 : map > 55 ? 2 : 3 };
}
/** Does a needle reach the pleural space? Margin in cm past the parietal pleura. */
export const needleMargin = (needleCm: number, wallCm: number) => needleCm - wallCm;

/* ───────────── chest drain */
export type Fault = 'none' | 'leak' | 'circuit' | 'blocked' | 'suction' | 'expanded' | 'off' | 'high';
export interface DrainIn { fault: Fault; grade: 1 | 2 | 3 | 4; suctionOn: boolean; vent: boolean }
/** Water-seal column (cm, rises with a negative pleural pressure) and bubble state at time t. */
export function drainAt(d: DrainIn, t: number): { seal: number; bubble: boolean; insp: boolean } {
  const ph = (((t % 4) + 4) % 4) / 4;
  const insp = ph < 0.4;
  const wave = Math.sin(2 * Math.PI * ph);
  const dead = d.fault === 'blocked' || d.fault === 'expanded' || d.fault === 'off';
  const amp = dead || d.suctionOn ? 0 : d.vent ? -2 : 3;
  const seal = 2 + (d.fault === 'off' ? 0 : amp * wave);
  const cough = t % 12 < 0.8;
  let bubble = false;
  if (d.fault === 'circuit') bubble = true;
  else if (d.fault === 'leak') bubble = d.grade === 4 ? true : d.grade === 3 ? insp : d.grade === 2 ? !insp : cough;
  return { seal: clamp(seal, -2, 6), bubble, insp };
}
/** Clamp test: bubbling after a brief clamp close to the skin. */
export const clampTest = (fault: Fault): 'stops' | 'continues' | 'no-bubbles' => (fault === 'leak' ? 'stops' : fault === 'circuit' ? 'continues' : 'no-bubbles');

/* ───────────── hemoptysis */
export interface HemoIn { ml24: number; mlh: number; spo2: number; sbp: number; airwayOk: boolean; side: 'R' | 'L' | '?' }
export function hemoSeverity(h: HemoIn): { level: 'life' | 'mod' | 'mild'; why: string[] } {
  const why: string[] = [];
  if (!h.airwayOk) why.push('The airway is failing: cannot clear blood or speak.');
  if (h.spo2 < 90) why.push(`SpO2 ${h.spo2}%: gas exchange is failing.`);
  if (h.sbp < 90) why.push(`Systolic pressure ${h.sbp} mmHg: unstable.`);
  if (h.mlh >= 100) why.push(`${h.mlh} mL in an hour.`);
  if (h.ml24 > 100) why.push(`${h.ml24} mL in 24 h, above the 100 mL line used by CIRSE 2022 and Breathe 2025.`);
  if (!h.airwayOk || h.spo2 < 90 || h.sbp < 90 || h.mlh >= 100 || h.ml24 > 100) return { level: 'life', why };
  if (h.ml24 >= 5) return { level: 'mod', why: [`${h.ml24} mL in 24 h (5 mL or more) with a stable patient and a clear airway.`] };
  return { level: 'mild', why: ['Scant: under 5 mL in 24 h, stable patient.'] };
}
export type Pos = 'supine' | 'right' | 'left' | 'upright';
export type Tube = 'none' | 'trachea' | 'rmain' | 'lmain';
export type Blocker = 'none' | 'R' | 'L';
export interface SideOut { good: number; note: string; ok: boolean; rul: boolean }
/** Share (0..1) of the healthy lung kept dry. A teaching rule set, not a measurement. */
export function protect(bleed: 'R' | 'L', pos: Pos, tube: Tube, blk: Blocker): SideOut {
  const down = bleed === 'R' ? 'right' : 'left';
  const healthyMain: Tube = bleed === 'R' ? 'lmain' : 'rmain';
  const wrongMain: Tube = bleed === 'R' ? 'rmain' : 'lmain';
  if (blk === bleed) return { good: 0.97, ok: true, rul: false, note: 'The balloon seals the bleeding side. Both the airway and later embolization stay possible.' };
  if (blk !== 'none') return { good: 0.02, ok: false, rul: false, note: 'The balloon is in the healthy lung: you blocked the only lung that works.' };
  if (tube === healthyMain) return { good: 0.94, ok: true, rul: healthyMain === 'rmain', note: healthyMain === 'rmain' ? 'The cuff in the right main bronchus shuts out the left. Check that the right upper lobe is still ventilated: its opening sits close to the carina.' : 'The cuff in the left main bronchus shuts out the right lung. The left main bronchus is longer, so the left upper lobe is easier to spare.' };
  if (tube === wrongMain) return { good: 0.3, ok: false, rul: false, note: 'You are ventilating the bleeding lung, and the healthy one has no gas at all.' };
  const base = pos === down ? 0.82 : pos === 'supine' ? 0.35 : pos === 'upright' ? 0.45 : 0.08;
  const good = tube === 'trachea' ? Math.min(0.9, base + 0.05) : base;
  const note = pos === down ? 'Gravity keeps blood in the lung that is already lost.' : pos === 'supine' ? 'Flat, blood spreads across the carina.' : pos === 'upright' ? 'Upright helps a cooperative patient cough, but does not hold blood on one side.' : 'The bleeding lung is on top: blood runs straight into the healthy one.';
  return { good, ok: pos === down, rul: false, note: tube === 'trachea' ? `${note} A tracheal tube secures the airway and allows a bronchoscope through, but isolates nothing.` : note };
}

/* ───────────── diffuse alveolar hemorrhage */
export interface DahIn { hbDrop: number; infil: boolean; aliq: [number, number, number, number]; sidero: number; urine: boolean; anca: boolean; gbm: boolean; ana: boolean; coag: boolean; hsct: boolean; mitral: boolean; hypox: boolean }
export function bloodTrend(a: [number, number, number, number]): 'rising' | 'clearing' | 'clear' | 'flat' {
  if (Math.max(...a) < 0.12) return 'clear';
  const d = a[3] - a[0];
  return d >= 0.08 ? 'rising' : d <= -0.12 ? 'clearing' : 'flat';
}
export function dah(d: DahIn): { isDah: 'yes' | 'likely' | 'no'; why: string[]; cause: string; causeWhy: string; first: string; pattern: string } {
  const tr = bloodTrend(d.aliq);
  const why: string[] = [];
  if (tr === 'rising' || tr === 'flat') why.push('The lavage does not clear from one aliquot to the next: blood is coming from the alveoli.');
  if (tr === 'clearing') why.push('The lavage clears: blood from an airway, or scope trauma.');
  if (tr === 'clear') why.push('The lavage is not bloody.');
  if (d.sidero >= 20) why.push(`Siderophages ${d.sidero}% (20% or more): bleeding for days or more.`);
  if (d.hbDrop >= 1) why.push(`Hemoglobin fell by ${d.hbDrop.toFixed(1)} g/dL.`);
  if (d.infil) why.push('New diffuse opacities.');
  const lav = tr === 'rising' || tr === 'flat';
  const isDah = lav && (d.infil || d.hbDrop >= 1) ? 'yes' : lav || d.sidero >= 20 ? 'likely' : 'no';
  let cause = 'No cause yet', causeWhy = 'Send ANCA, anti-GBM, ANA, complement, antiphospholipid antibodies, coagulation, urinalysis and creatinine, and an echocardiogram.', first = 'Support gas exchange, reverse coagulopathy, exclude infection with the lavage, then look for the cause.', pattern = 'Unknown';
  if (d.gbm && d.anca) { cause = 'Double positive: anti-GBM plus ANCA vasculitis'; causeWhy = 'Both antibodies are positive. Treat as anti-GBM now; expect ANCA-type relapse later.'; first = 'Plasma exchange, glucocorticoids and cyclophosphamide.'; pattern = 'Capillaritis'; }
  else if (d.gbm) { cause = 'Anti-GBM disease'; causeWhy = 'Antibody to type IV collagen hits alveolar and glomerular membranes.'; first = 'Plasma exchange plus cyclophosphamide and glucocorticoids, started the same day. Lung bleeding is a reason to treat even when the kidneys are lost.'; pattern = 'Capillaritis or bland'; }
  else if (d.anca) { cause = 'ANCA-associated vasculitis'; causeWhy = d.urine ? 'ANCA with red cell casts: pulmonary-renal syndrome.' : 'ANCA positive. Check the urine again: kidneys often follow.'; first = `Glucocorticoids with rituximab or cyclophosphamide. ${d.hypox ? 'Hypoxemic: KDIGO 2024 says consider plasma exchange.' : 'Not hypoxemic: plasma exchange is not required for the lung.'}`; pattern = 'Capillaritis'; }
  else if (d.ana) { cause = 'Lupus or antiphospholipid syndrome'; causeWhy = 'Positive ANA with bleeding: look for low complement, anti-dsDNA and antiphospholipid antibodies.'; first = 'High-dose glucocorticoids and a second immunosuppressant after infection is excluded.'; pattern = 'Capillaritis'; }
  else if (d.hsct) { cause = 'Bleeding after stem cell transplant'; causeWhy = 'Diffuse alveolar damage early after transplant.'; first = 'Exclude infection, correct platelets, support ventilation. Evidence for steroids is weak.'; pattern = 'Diffuse alveolar damage'; }
  else if (d.coag) { cause = 'Coagulopathy or anticoagulant'; causeWhy = 'Bland bleeding with abnormal clotting.'; first = 'Reverse the drug and replace what is missing. Still send the serology.'; pattern = 'Bland hemorrhage'; }
  else if (d.mitral) { cause = 'Mitral stenosis or left heart failure'; causeWhy = 'High capillary pressure breaks through.'; first = 'Lower left atrial pressure: diuresis, rate control, valve treatment.'; pattern = 'Bland hemorrhage'; }
  else if (d.urine) { cause = 'Pulmonary-renal syndrome, serology pending'; causeWhy = 'Red cell casts with lung bleeding: ANCA vasculitis, anti-GBM disease or lupus until proven otherwise.'; first = 'Do not wait days for results: call nephrology today, urgent ANCA and anti-GBM.'; pattern = 'Capillaritis'; }
  return { isDah, why, cause, causeWhy, first, pattern };
}

/* ───────────── hand-worked checks */
const heart = lights({ sProt: 7, fProt: 3.8, sLdh: 200, fLdh: 110, uln: 220, sAlb: 3.8, fAlb: 2.2 });
export const TESTS: SelfTest[] = [
  ['pleura: protein ratio 3.8/7', heart.protR, 0.542857, 0.0001],
  ['pleura: LDH ratio 110/200', heart.ldhR, 0.55, 0.0001],
  ['pleura: only protein criterion met, still exudate', Number(heart.c1 && !heart.c2 && !heart.c3 && heart.exudate), 1, 0],
  ['pleura: albumin gradient 3.8-2.2', heart.albGrad, 1.6, 0.0001],
  ['pleura: albumin gradient relabels', Number(heart.relabel), 1, 0],
  ['pleura: hematocrit ratio 22/40', hctRatio(22, 40), 0.55, 0.0001],
  ['pleura: RAPID urea 9, age 74, no pus, hospital, albumin 24', rapid({ urea: 9, age: 74, purulent: false, hospital: true, alb: 24 }).total, 7, 0],
  ['pleura: RAPID urea 5, age 50, pus, community, albumin 27', rapid({ urea: 5, age: 50, purulent: true, hospital: false, alb: 27 }).total, 2, 0],
  ['pleura: Balik 35 mm', balikVolume(35), 700, 0],
  ['pleura: needle 8 cm through 4.5 cm wall', needleMargin(8, 4.5), 3.5, 0.0001],
  ['pleura: tidaling absent when blocked', Math.abs(drainAt({ fault: 'blocked', grade: 1, suctionOn: false, vent: false }, 1).seal - 2), 0, 0.0001],
  ['pleura: spontaneous breath raises the seal column', drainAt({ fault: 'none', grade: 1, suctionOn: false, vent: false }, 1).seal, 5, 0.0001],
  ['pleura: grade 2 leak bubbles in expiration only', Number(drainAt({ fault: 'leak', grade: 2, suctionOn: false, vent: false }, 3).bubble && !drainAt({ fault: 'leak', grade: 2, suctionOn: false, vent: false }, 0.5).bubble), 1, 0],
  ['pleura: lavage 0.3 to 0.7 is rising', Number(bloodTrend([0.3, 0.45, 0.6, 0.7]) === 'rising'), 1, 0],
  ['pleura: bleeding side up floods the healthy lung', protect('R', 'left', 'none', 'none').good, 0.08, 0.0001],
];
