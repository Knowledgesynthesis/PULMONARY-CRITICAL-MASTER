import type { SelfTest } from './types';

/* Domain `pe`: PE probability scores, Bayes, risk classes, doses, a small RV-afterload model,
   ECG and right-heart-catheter waveforms, PH haemodynamics and PAH risk strata.
   Checked facts: /mnt/project-files/pulmonary-critical-work/verified-pe.md */

const num = (v: number, d = 0) => (Number.isFinite(v) ? v : d);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, num(v, lo)));

/* ───────────── suspected PE: one patient sheet, every rule */
export interface DxPatient {
  age: number; hr: number; spo2: number; gestalt: number;
  dvtSigns: boolean; legPain: boolean; peLikely: boolean; surgery: boolean; prior: boolean;
  hemoptysis: boolean; cancer: boolean; estrogen: boolean; pregnant: boolean; unstable: boolean; noContrast: boolean;
  /** ng/mL FEU, or null when not sent */
  ddimer: number | null;
}
export interface ScoreRow { label: string; pts: number; on: boolean }
const sum = (r: ScoreRow[]) => r.reduce((a, x) => a + (x.on ? x.pts : 0), 0);

export function wellsRows(p: DxPatient): ScoreRow[] {
  return [
    { label: 'Clinical signs of DVT', pts: 3, on: p.dvtSigns },
    { label: 'PE is the most likely diagnosis', pts: 3, on: p.peLikely },
    { label: 'Heart rate over 100', pts: 1.5, on: p.hr > 100 },
    { label: 'Immobilisation or surgery in the last 4 weeks', pts: 1.5, on: p.surgery },
    { label: 'Previous DVT or PE', pts: 1.5, on: p.prior },
    { label: 'Hemoptysis', pts: 1, on: p.hemoptysis },
    { label: 'Malignancy', pts: 1, on: p.cancer },
  ];
}
export const wells = (p: DxPatient) => sum(wellsRows(p));
export const wells3 = (s: number) => (s < 2 ? 'low' : s <= 6 ? 'moderate' : 'high');

export function genevaRows(p: DxPatient): ScoreRow[] {
  return [
    { label: 'Age over 65', pts: 1, on: p.age > 65 },
    { label: 'Previous DVT or PE', pts: 3, on: p.prior },
    { label: 'Surgery or fracture within 1 month', pts: 2, on: p.surgery },
    { label: 'Active malignancy', pts: 2, on: p.cancer },
    { label: 'Unilateral lower-limb pain', pts: 3, on: p.legPain },
    { label: 'Hemoptysis', pts: 2, on: p.hemoptysis },
    { label: 'Heart rate 75-94', pts: 3, on: p.hr >= 75 && p.hr < 95 },
    { label: 'Heart rate 95 or more', pts: 5, on: p.hr >= 95 },
    { label: 'Pain on deep-vein palpation and unilateral edema', pts: 4, on: p.dvtSigns },
  ];
}
export const geneva = (p: DxPatient) => sum(genevaRows(p));
export const genevaBand = (s: number) => (s <= 3 ? 'low' : s <= 10 ? 'intermediate' : 'high');

export function percRows(p: DxPatient): { label: string; ok: boolean }[] {
  return [
    { label: 'Age under 50', ok: p.age < 50 },
    { label: 'Pulse under 100', ok: p.hr < 100 },
    { label: 'SpO2 95% or more', ok: p.spo2 >= 95 },
    { label: 'No hemoptysis', ok: !p.hemoptysis },
    { label: 'No estrogen', ok: !p.estrogen },
    { label: 'No surgery or trauma with admission in 4 weeks', ok: !p.surgery },
    { label: 'No previous DVT or PE', ok: !p.prior },
    { label: 'No unilateral leg swelling', ok: !p.dvtSigns },
  ];
}
export const percFails = (p: DxPatient) => percRows(p).filter((r) => !r.ok).length;
export const yearsItems = (p: DxPatient) => [p.dvtSigns, p.hemoptysis, p.peLikely].filter(Boolean).length;
/** Age-adjusted D-dimer cut-off, ng/mL (= ug/L) FEU. */
export const ageAdj = (age: number) => (age > 50 ? Math.round(age) * 10 : 500);

export type DxVerdict = 'out' | 'image' | 'dimer' | 'na';
export interface Strategy { id: string; label: string; verdict: DxVerdict; cut: number | null; why: string }
export function strategies(p: DxPatient): Strategy[] {
  const w = wells(p);
  const g = geneva(p);
  const y = yearsItems(p);
  const fails = percFails(p);
  const dd = p.ddimer;
  const judge = (id: string, label: string, eligible: boolean, cut: number, whyNot: string, basis: string): Strategy => {
    if (!eligible) return { id, label, verdict: 'image', cut: null, why: whyNot };
    if (dd === null) return { id, label, verdict: 'dimer', cut, why: `${basis}: send a D-dimer, cut-off ${cut} ng/mL FEU.` };
    return dd < cut
      ? { id, label, verdict: 'out', cut, why: `${basis}: ${dd} is below ${cut} ng/mL FEU, PE excluded.` }
      : { id, label, verdict: 'image', cut, why: `${basis}: ${dd} is not below ${cut} ng/mL FEU, image.` };
  };
  const yearsCut = y === 0 ? 1000 : 500;
  const yearsBasis = y === 0 ? 'No YEARS item' : `${y} YEARS item${y > 1 ? 's' : ''}`;
  if (p.pregnant) {
    return [judge('years-p', 'Pregnancy-adapted YEARS', true, yearsCut, '', `${yearsBasis}${p.dvtSigns ? ', leg ultrasound first' : ''}`)];
  }
  const perc: Strategy = p.gestalt >= 15
    ? { id: 'perc', label: 'PERC', verdict: 'na', cut: null, why: `Gestalt ${p.gestalt}% is not below 15%, so PERC may not be used.` }
    : fails === 0
      ? { id: 'perc', label: 'PERC', verdict: 'out', cut: null, why: 'Gestalt under 15% and all 8 criteria met: stop, no D-dimer.' }
      : { id: 'perc', label: 'PERC', verdict: 'dimer', cut: null, why: `${fails} of 8 criteria fail: PERC cannot stop the workup, go to D-dimer.` };
  const pegedEligible = w <= 6;
  const pegedCut = w <= 4 ? 1000 : 500;
  return [
    perc,
    judge('wells-fixed', 'Wells + fixed 500', w <= 4, 500, `Wells ${w} is over 4 (PE likely): straight to imaging.`, `Wells ${w}, PE unlikely`),
    judge('wells-age', 'Wells + age-adjusted', w <= 4, ageAdj(p.age), `Wells ${w} is over 4 (PE likely): straight to imaging.`, `Wells ${w}, PE unlikely`),
    judge('geneva-age', 'Revised Geneva + age-adjusted', g <= 10, ageAdj(p.age), `Geneva ${g} is high (11 or more): straight to imaging.`, `Geneva ${g}, not high`),
    judge('years', 'YEARS', true, yearsCut, '', yearsBasis),
    judge('peged', 'PEGeD', pegedEligible, pegedCut, `Wells ${w} is high (over 6): straight to imaging.`, w <= 4 ? `Wells ${w}, low band` : `Wells ${w}, moderate band`),
  ];
}

/* ───────────── Bayes */
export const odds = (p: number) => p / (1 - p);
export const postProb = (pre: number, lr: number) => {
  const p = clamp(pre, 0.0001, 0.9999);
  const o = odds(p) * Math.max(1e-6, num(lr, 1));
  return o / (1 + o);
};
export const lrPos = (sens: number, spec: number) => sens / Math.max(1e-6, 1 - spec);
export const lrNeg = (sens: number, spec: number) => (1 - sens) / Math.max(1e-6, spec);
/** LR of a three-way result from its shares in diseased and non-diseased. */
export const lrShare = (inPe: number, inNo: number) => inPe / Math.max(1e-6, inNo);
export interface TestDef { id: string; label: string; results: { id: string; label: string; lr: number; how: string }[] }
/** Pooled accuracy: ASH 2018 Table 2; PIOPED II for the single-trial CT value. */
export const PE_TESTS: TestDef[] = [
  { id: 'dd', label: 'D-dimer', results: [
    { id: 'neg', label: 'Negative (under 500)', lr: lrNeg(0.97, 0.39), how: 'sensitivity 0.97, specificity 0.39' },
    { id: 'pos', label: 'Positive', lr: lrPos(0.97, 0.39), how: 'sensitivity 0.97, specificity 0.39' }] },
  { id: 'ct', label: 'CTPA', results: [
    { id: 'neg', label: 'Negative', lr: lrNeg(0.93, 0.98), how: 'sensitivity 0.93, specificity 0.98 (ASH pooled)' },
    { id: 'pos', label: 'Positive', lr: lrPos(0.93, 0.98), how: 'sensitivity 0.93, specificity 0.98 (ASH pooled)' }] },
  { id: 'ct2', label: 'CTPA, PIOPED II', results: [
    { id: 'neg', label: 'Negative', lr: lrNeg(0.83, 0.96), how: 'sensitivity 0.83, specificity 0.96 (PIOPED II)' },
    { id: 'pos', label: 'Positive', lr: lrPos(0.83, 0.96), how: 'sensitivity 0.83, specificity 0.96 (PIOPED II)' }] },
  { id: 'vq', label: 'V/Q', results: [
    { id: 'neg', label: 'Normal', lr: lrShare(0.02, 0.36), how: 'normal in 2% with PE and 36% without' },
    { id: 'mid', label: 'Nondiagnostic', lr: lrShare(0.4, 0.62), how: 'the remainder: 40% with PE and 62% without' },
    { id: 'pos', label: 'High probability', lr: lrShare(0.58, 0.02), how: 'high probability in 58% with PE and 2% without' }] },
  { id: 'us', label: 'Leg ultrasound', results: [
    { id: 'neg', label: 'No proximal DVT', lr: lrNeg(0.49, 0.96), how: 'sensitivity 0.49, specificity 0.96 for PE' },
    { id: 'pos', label: 'Proximal DVT', lr: lrPos(0.49, 0.96), how: 'sensitivity 0.49, specificity 0.96 for PE' }] },
];

/* ───────────── severity scores */
export interface PesiIn { age: number; male: boolean; cancer: boolean; hf: boolean; lung: boolean; hr: number; sbp: number; rr: number; temp: number; ams: boolean; spo2: number }
export const pesiRows = (p: PesiIn): ScoreRow[] => [
  { label: 'Age, one point a year', pts: Math.round(p.age), on: true },
  { label: 'Male sex', pts: 10, on: p.male },
  { label: 'Cancer', pts: 30, on: p.cancer },
  { label: 'Chronic heart failure', pts: 10, on: p.hf },
  { label: 'Chronic lung disease', pts: 10, on: p.lung },
  { label: 'Heart rate 110 or more', pts: 20, on: p.hr >= 110 },
  { label: 'Systolic pressure under 100', pts: 30, on: p.sbp < 100 },
  { label: 'Respiratory rate 30 or more', pts: 20, on: p.rr >= 30 },
  { label: 'Temperature under 36 °C', pts: 20, on: p.temp < 36 },
  { label: 'Altered mental status', pts: 60, on: p.ams },
  { label: 'SaO2 under 90%', pts: 20, on: p.spo2 < 90 },
];
export const pesi = (p: PesiIn) => sum(pesiRows(p));
export const PESI_CLASSES: { cls: string; max: number; mort: string; lo: number; hi: number }[] = [
  { cls: 'I', max: 65, mort: '0-1.6%', lo: 0, hi: 1.6 }, { cls: 'II', max: 85, mort: '1.7-3.5%', lo: 1.7, hi: 3.5 },
  { cls: 'III', max: 105, mort: '3.2-7.1%', lo: 3.2, hi: 7.1 }, { cls: 'IV', max: 125, mort: '4.0-11.4%', lo: 4, hi: 11.4 },
  { cls: 'V', max: Infinity, mort: '10.0-24.5%', lo: 10, hi: 24.5 },
];
export const pesiClass = (s: number) => PESI_CLASSES.find((c) => s <= c.max) ?? PESI_CLASSES[4];
export const spesiRows = (p: PesiIn): ScoreRow[] => [
  { label: 'Age over 80', pts: 1, on: p.age > 80 },
  { label: 'Cancer', pts: 1, on: p.cancer },
  { label: 'Chronic heart failure or lung disease', pts: 1, on: p.hf || p.lung },
  { label: 'Heart rate 110 or more', pts: 1, on: p.hr >= 110 },
  { label: 'Systolic pressure under 100', pts: 1, on: p.sbp < 100 },
  { label: 'SaO2 under 90%', pts: 1, on: p.spo2 < 90 },
];
export const spesi = (p: PesiIn) => sum(spesiRows(p));

/* ───────────── AHA/ACC 2026 category, ESC 2019 class, old term */
export type O2Need = 'none' | 'low' | 'high' | 'vent';
export interface CatIn { symptomatic: boolean; subseg: boolean; score: boolean; rv: boolean; bio: boolean; transient: boolean; persistent: boolean; arrest: boolean; lactate: number; aki: boolean; spo2: number; rr: number; o2: O2Need }
export interface CatOut { cat: 'A' | 'B' | 'C' | 'D' | 'E'; sub: string; r: boolean; code: string; esc: string; old: string; why: string[] }
export function peCategory(i: CatIn): CatOut {
  const why: string[] = [];
  const hypoperf = i.lactate > 2 || i.aki;
  let cat: CatOut['cat'] = 'A';
  let sub = 'A';
  if (i.arrest) { cat = 'E'; sub = 'E2'; why.push('Cardiac arrest or refractory shock: E2.'); }
  else if (i.persistent) { cat = 'E'; sub = 'E1'; why.push('Recurrent or persistent hypotension: E1.'); }
  else if (hypoperf) { cat = 'D'; sub = 'D2'; why.push(`Blood pressure holds but tissue does not (${[i.lactate > 2 ? `lactate ${i.lactate.toFixed(1)}` : '', i.aki ? 'acute kidney injury' : ''].filter(Boolean).join(', ')}): normotensive shock, D2.`); }
  else if (i.transient) { cat = 'D'; sub = 'D1'; why.push('Transient hypotension or syncope: D1.'); }
  else if (!i.symptomatic) { why.push('Incidental and asymptomatic: A.'); if (i.rv || i.bio) why.push('RV strain or a raised biomarker in an "asymptomatic" patient: recheck the story and the score.'); }
  else if (i.score || i.rv || i.bio) {
    cat = 'C';
    if (i.rv && i.bio) { sub = 'C3'; why.push('Abnormal RV and abnormal biomarker: C3.'); }
    else if (i.rv || i.bio) { sub = 'C2'; why.push(`${i.rv ? 'Abnormal RV' : 'Abnormal biomarker'} alone: C2.`); }
    else { sub = 'C1'; why.push('Raised severity score, normal RV, normal biomarkers: C1.'); }
    if (!i.score) why.push('The severity score is low, but RV or biomarker injury decides: the most severe indicator sets the category.');
  } else { cat = 'B'; sub = i.subseg ? 'B1' : 'B2'; why.push(`Symptomatic with a low score: ${i.subseg ? 'subsegmental, B1' : 'larger than subsegmental, B2'}.`); }
  let r = false;
  if (cat === 'C' && (i.spo2 < 90 || i.rr >= 30 || i.o2 !== 'none')) r = true;
  if (cat === 'D' && (i.o2 === 'high' || i.o2 === 'vent')) r = true;
  if (cat === 'E' && i.o2 === 'vent') r = true;
  if (r) why.push(cat === 'C' ? 'R: SpO2 under 90%, rate 30 or more, or any oxygen need.' : cat === 'D' ? 'R: more than 6 L/min or a non-rebreather.' : 'R: ventilatory support.');
  const esc = i.arrest || i.persistent ? 'High risk' : i.rv && i.bio ? 'Intermediate-high risk' : i.score || i.rv || i.bio ? 'Intermediate-low risk' : 'Low risk';
  const old = i.arrest || i.persistent ? 'Massive' : i.rv || i.bio ? 'Submassive' : 'Low-risk (nonmassive)';
  return { cat, sub, r, code: `${sub}${r ? 'R' : ''}`, esc, old, why };
}
export interface CorRow { name: string; cor: string; tone: 'ok' | 'warn' | 'stop' | 'info' }
export function corFor(sub: string): CorRow[] {
  const mk = (name: string, cor: string): CorRow => ({ name, cor, tone: cor === '1' || cor === '2a' ? 'ok' : cor === '2b' ? 'warn' : cor.startsWith('3') ? 'stop' : 'info' });
  if (sub === 'E1') return [mk('Systemic lysis', '2a'), mk('Catheter lysis', '2a'), mk('Mechanical thrombectomy', '2a'), mk('Surgical embolectomy', '2a')];
  if (sub === 'E2') return [mk('Systemic lysis', '2a'), mk('Catheter lysis', '2a'), mk('Mechanical thrombectomy', '2a'), mk('VA-ECMO', 'consider')];
  if (sub.startsWith('D')) return [mk('Systemic lysis', '2b'), mk('Catheter lysis', '2b'), mk('Mechanical thrombectomy', '2b'), mk('Surgical embolectomy', '2b')];
  if (sub === 'C3') return [mk('Systemic lysis', '2b'), mk('Catheter lysis', '2b'), mk('Mechanical thrombectomy', '2b')];
  return [mk('Systemic lysis', '3 harm'), mk('Catheter lysis', 'not advised'), mk('Mechanical thrombectomy', 'not advised')];
}

/* ───────────── doses */
export const ufhBolus = (kg: number) => Math.round(80 * clamp(kg, 1, 250));
export const ufhRate = (kg: number) => Math.round(18 * clamp(kg, 1, 250));
export const enoxMg = (kg: number) => Math.round(clamp(kg, 1, 250));
export const tnkMg = (kg: number) => (kg < 60 ? 30 : kg < 70 ? 35 : kg < 80 ? 40 : kg < 90 ? 45 : 50);
/** PEITHO-3 reduced dose, mg over 15 min, capped at 50. */
export const reducedAlteplase = (kg: number) => Math.min(50, Math.round(0.6 * clamp(kg, 1, 250)));
export const crcl = (age: number, kg: number, cr: number, female: boolean) => {
  const v = ((140 - clamp(age, 1, 120)) * clamp(kg, 1, 250)) / (72 * Math.max(0.1, num(cr, 1)));
  return Math.max(0, female ? v * 0.85 : v);
};
export interface KidDose { drug: string; first: string; then: string }
/** Pediatric DOAC bands read in the FDA labels (lower bands are in the label tables). */
export function kidRiva(kg: number): string {
  if (kg >= 50) return '20 mg once daily with food';
  if (kg >= 30) return '15 mg once daily with food';
  if (kg >= 12) return '5 mg twice daily with food';
  if (kg >= 10) return '3 mg three times daily with food';
  return 'suspension three times daily, dose from label Table 2';
}
export function kidApix(kg: number): KidDose {
  if (kg >= 35) return { drug: 'Apixaban', first: '10 mg twice daily, days 1-7', then: '5 mg twice daily' };
  if (kg >= 25) return { drug: 'Apixaban', first: '8 mg twice daily, days 1-7', then: '4 mg twice daily' };
  if (kg >= 18) return { drug: 'Apixaban', first: '6 mg twice daily, days 1-7', then: '3 mg twice daily' };
  return { drug: 'Apixaban', first: kg >= 2.6 ? 'dose from label Table 1' : 'not under 2.6 kg', then: kg >= 2.6 ? 'dose from label Table 1' : 'not under 2.6 kg' };
}

/* ───────────── RV afterload model (teaching model: fixed resting output, unconditioned RV limit about 40 mmHg) */
export interface RvIn { clot: number; k?: number; ne?: boolean; dobu?: boolean; o2?: boolean; ppv?: boolean; fluid?: number; ecmo?: boolean; hypox?: boolean }
export interface RvOut { pvr: number; mpap: number; co: number; map: number; rap: number; cpp: number; ratio: number; tapse: number; strain: number }
export function rvModel(i: RvIn): RvOut {
  const f = clamp(i.clot, 0, 0.85);
  const k = clamp(i.k ?? 1, 0.2, 1.2) * (i.ne ? 1.06 : 1) * (i.dobu ? 1.2 : 1);
  const fluid = clamp(i.fluid ?? 0, 0, 2000) / 500;
  const mediators = 1 + 0.45 * f + (i.hypox && !i.o2 ? 0.25 * f : 0);
  const pvr = ((1.4 * mediators) / (1 - f)) * (i.ppv ? 1.25 : 1);
  const co0 = 5.2;
  let co = co0;
  let rap = 4;
  let map = 92;
  let mpap = 14;
  for (let n = 0; n < 60; n++) {
    const strainNow = clamp(1 - co / co0, 0, 1);
    // LV filling: fluid helps a small amount when the RV copes, hurts when it is dilated
    const preload = clamp(1 + 0.04 * fluid * (strainNow < 0.12 ? 1 : -2.2 * strainNow * 3) - (i.ppv ? 0.14 : 0), 0.4, 1.12);
    const lap = 5 + 3 * (co / co0);
    const pLimit = 40 * k;
    const want = Math.min(co0 * preload, Math.max(0.6, (pLimit - lap) / pvr) * clamp(preload, 0.6, 1.05));
    co = co * 0.6 + want * 0.4;
    mpap = lap + co * pvr;
    rap = 4 + 13 * strainNow + 1.6 * fluid + (i.ppv ? 3 : 0);
    const svr = 17 * (1 + 0.55 * strainNow) * (i.ne ? 1.3 : 1) * (i.dobu ? 0.85 : 1) * (i.ppv ? 0.8 : 1);
    map = rap + co * svr;
  }
  if (i.ecmo) { const add = Math.max(0, 4.8 - co); co += add; map = Math.max(map, 72); mpap = Math.max(12, mpap * 0.65); rap = Math.max(5, rap * 0.55); }
  const strain = clamp((mpap - 18) / 24 + (1 - Math.min(1, co / co0)) * 0.9, 0, 1.6);
  return { pvr: num(pvr), mpap: num(mpap), co: num(co), map: num(map), rap: num(rap), cpp: num(map - mpap), ratio: clamp(0.68 + 0.55 * strain, 0.6, 1.6), tapse: clamp(23 - 8.5 * strain, 8, 24), strain };
}
/** One model minute: RV contractility drifts towards what its coronary perfusion allows. */
export function rvStep(k: number, out: RvOut, dobu = false): number {
  const target = clamp(out.cpp / 48, 0.25, 1) * (dobu ? 1.02 : 1);
  return clamp(k + (target - k) * (target < k ? 0.1 : 0.14), 0.25, 1);
}

/* ───────────── generated ECG (mV), one lead */
export type EcgLead = 'I' | 'III' | 'V1' | 'V2' | 'V3' | 'V4';
export interface EcgIn { hr: number; s1q3t3: boolean; tinv: boolean; rbbb: boolean }
const gauss = (t: number, c: number, w: number, a: number) => a * Math.exp(-((t - c) ** 2) / (2 * w * w));
const BASE: Record<EcgLead, { p: number; q: number; r: number; s: number; t: number }> = {
  I: { p: 0.1, q: -0.04, r: 0.75, s: -0.08, t: 0.22 }, III: { p: 0.08, q: -0.04, r: 0.45, s: -0.1, t: 0.12 },
  V1: { p: 0.07, q: 0, r: 0.2, s: -0.85, t: 0.05 }, V2: { p: 0.08, q: 0, r: 0.4, s: -1.1, t: 0.32 },
  V3: { p: 0.08, q: 0, r: 0.7, s: -0.75, t: 0.35 }, V4: { p: 0.08, q: -0.05, r: 1.15, s: -0.4, t: 0.33 },
};
export function ecgAt(lead: EcgLead, t: number, i: EcgIn): number {
  const rrS = 60 / clamp(i.hr, 40, 180);
  const x = ((t % rrS) + rrS) % rrS;
  const b = { ...BASE[lead] };
  if (i.s1q3t3 && lead === 'I') b.s = -0.45;
  if (i.s1q3t3 && lead === 'III') { b.q = -0.35; b.t = -0.2; }
  if (i.tinv && lead.startsWith('V')) b.t = { V1: -0.22, V2: -0.32, V3: -0.3, V4: -0.18 }[lead as 'V1' | 'V2' | 'V3' | 'V4'];
  const q0 = 0.2;
  const tC = q0 + 0.06 + Math.min(0.27, rrS * 0.36);
  let v = gauss(x, 0.08, 0.02, b.p) + gauss(x, q0 - 0.028, 0.009, b.q) + gauss(x, q0, 0.011, b.r) + gauss(x, q0 + 0.028, 0.011, b.s) + gauss(x, tC, 0.042, b.t);
  if (i.rbbb) {
    if (lead === 'V1' || lead === 'V2') v += gauss(x, q0 + 0.062, 0.016, lead === 'V1' ? 0.7 : 0.45);
    if (lead === 'I') v += gauss(x, q0 + 0.06, 0.02, -0.25);
  }
  return num(v);
}
export function ecgTrace(lead: EcgLead, secs: number, i: EcgIn, dt = 0.006): [number, number][] {
  const o: [number, number][] = [];
  for (let t = 0; t <= secs + 1e-9; t += dt) o.push([t, ecgAt(lead, t, i)]);
  return o;
}

/* ───────────── right heart catheter */
export interface RhcIn { ra: number; pas: number; pad: number; paw: number; co: number; bsa: number; hr: number }
export const meanPap = (s: number, d: number) => (s + 2 * d) / 3;
export const pvrWu = (mpap: number, paw: number, co: number) => (mpap - paw) / Math.max(0.3, num(co, 5));
export interface RhcOut { mpap: number; tpg: number; dpg: number; pvr: number; pvri: number; ci: number; papi: number; pac: number; cls: string; tone: 'ok' | 'warn' | 'stop' | 'info'; why: string }
export function rhc(i: RhcIn): RhcOut {
  const pas = Math.max(i.pas, i.pad + 2);
  const mpap = meanPap(pas, i.pad);
  const tpg = mpap - i.paw;
  const pvr = Math.max(0, pvrWu(mpap, i.paw, i.co));
  const ci = i.co / Math.max(0.2, i.bsa);
  const sv = (i.co * 1000) / Math.max(30, i.hr);
  const papi = (pas - i.pad) / Math.max(1, i.ra);
  const m = Math.round(mpap);
  let cls = 'No pulmonary hypertension';
  let tone: RhcOut['tone'] = 'ok';
  let why = `mPAP ${m} mmHg is not above 20.`;
  if (m > 20) {
    if (i.paw <= 15 && pvr > 2) { cls = 'Pre-capillary PH'; tone = 'stop'; why = `mPAP ${m} above 20, PAWP ${i.paw} at or below 15, PVR ${pvr.toFixed(1)} above 2 WU: groups 1, 3, 4 (and some 5).`; }
    else if (i.paw <= 15) { cls = 'Unclassified PH'; tone = 'warn'; why = `mPAP ${m} above 20 with PAWP ${i.paw} and PVR ${pvr.toFixed(1)} WU: high flow (anemia, liver disease, shunt, thyroid), not vessel disease. No PH drugs.`; }
    else if (pvr > 2) { cls = 'Combined post- and pre-capillary PH'; tone = 'stop'; why = `PAWP ${i.paw} above 15 and PVR ${pvr.toFixed(1)} above 2 WU: left heart disease plus vessel disease.`; }
    else { cls = 'Isolated post-capillary PH'; tone = 'warn'; why = `PAWP ${i.paw} above 15 with PVR ${pvr.toFixed(1)} at or below 2 WU: back pressure from the left heart.`; }
  }
  return { mpap, tpg, dpg: i.pad - i.paw, pvr, pvri: pvr * i.bsa, ci, papi, pac: sv / Math.max(2, pas - i.pad), cls, tone, why };
}
export type Chamber = 'RA' | 'RV' | 'PA' | 'PAW';
/** Pressure (mmHg) at time t in the chamber where the catheter tip sits. */
export function rhcAt(ch: Chamber, t: number, i: RhcIn): number {
  const T = 60 / clamp(i.hr, 40, 160);
  const x = (((t % T) + T) % T) / T;
  const pas = Math.max(i.pas, i.pad + 2);
  if (ch === 'RA' || ch === 'PAW') {
    const m = ch === 'RA' ? i.ra : i.paw;
    const a = Math.max(1, m * 0.28);
    const shift = ch === 'RA' ? 0 : 0.12;
    const u = (x - shift + 1) % 1;
    return Math.max(0, m - a * 0.35 + gauss(u, 0.1, 0.05, a) + gauss(u, 0.24, 0.03, a * 0.35) - gauss(u, 0.36, 0.06, a * 0.7) + gauss(u, 0.58, 0.07, a * 0.95) - gauss(u, 0.78, 0.07, a * 0.7));
  }
  if (ch === 'RV') {
    const ed = i.ra;
    if (x < 0.14) return ed - 1 + 1 * (x / 0.14);
    if (x < 0.5) { const s = Math.sin((Math.PI * (x - 0.14)) / 0.36); return ed + (pas - ed) * Math.pow(Math.max(0, s), 0.55); }
    return Math.max(0, ed * 0.45 + ed * 0.45 * ((x - 0.5) / 0.5));
  }
  if (x < 0.16) return i.pad + (pas - i.pad) * 0.06 * (1 - x / 0.16);
  if (x < 0.36) return i.pad + (pas - i.pad) * Math.pow(Math.sin((Math.PI / 2) * ((x - 0.16) / 0.2)), 0.8);
  const y = (x - 0.36) / 0.64;
  const notch = gauss(x, 0.52, 0.018, (pas - i.pad) * 0.09) - gauss(x, 0.485, 0.012, (pas - i.pad) * 0.08);
  return i.pad + (pas - i.pad) * (0.06 + 0.94 * Math.exp(-3.1 * y) * (1 - y * 0.6)) + notch;
}

/* ───────────── PAH risk strata */
export type Fc = 1 | 2 | 3 | 4;
export const g6mwd = (m: number) => (m > 440 ? 1 : m >= 320 ? 2 : m >= 165 ? 3 : 4);
export const gBnp = (v: number) => (v < 50 ? 1 : v < 200 ? 2 : v <= 800 ? 3 : 4);
export const gNt = (v: number) => (v < 300 ? 1 : v < 650 ? 2 : v <= 1100 ? 3 : 4);
export const gFc = (f: Fc) => (f <= 2 ? 1 : f);
export const fourMean = (f: Fc, walk: number, np: number, nt: boolean) => (gFc(f) + g6mwd(walk) + (nt ? gNt(np) : gBnp(np))) / 3;
export const fourBand = (m: number) => (m < 1.5 ? 0 : m < 2.5 ? 1 : m < 3.5 ? 2 : 3);
export const FOUR = ['Low', 'Intermediate-low', 'Intermediate-high', 'High'] as const;
/** 1 = low, 2 = intermediate, 3 = high; ESC/ERS 2022 three-strata cut-offs. */
export const three = {
  fc: (f: Fc) => (f <= 2 ? 1 : f === 3 ? 2 : 3),
  walk: (m: number) => (m > 440 ? 1 : m >= 165 ? 2 : 3),
  nt: (v: number) => (v < 300 ? 1 : v <= 1100 ? 2 : 3),
  bnp: (v: number) => (v < 50 ? 1 : v <= 800 ? 2 : 3),
  rap: (v: number) => (v < 8 ? 1 : v <= 14 ? 2 : 3),
  ci: (v: number) => (v >= 2.5 ? 1 : v >= 2 ? 2 : 3),
  svo2: (v: number) => (v > 65 ? 1 : v >= 60 ? 2 : 3),
};
export const threeBand = (m: number) => (m < 1.5 ? 0 : m < 2.5 ? 1 : 2);
export const THREE = ['Low', 'Intermediate', 'High'] as const;

const demo: DxPatient = { age: 72, hr: 112, spo2: 93, gestalt: 30, dvtSigns: true, legPain: true, peLikely: false, surgery: true, prior: false, hemoptysis: false, cancer: false, estrogen: false, pregnant: false, unstable: false, noContrast: false, ddimer: 650 };
export const TESTS: SelfTest[] = [
  ['Wells: DVT signs 3 + HR 112 1.5 + surgery 1.5', wells(demo), 6, 1e-9],
  ['Geneva: age 1 + surgery 2 + leg pain 3 + HR 5 + DVT signs 4', geneva(demo), 15, 1e-9],
  ['Age-adjusted D-dimer at 72 y', ageAdj(72), 720, 1e-9],
  ['Age-adjusted D-dimer at 45 y stays 500', ageAdj(45), 500, 1e-9],
  ['Fagan: 30% with LR 0.1', postProb(0.3, 0.1) * 100, 4.1096, 0.001],
  ['LR of a negative D-dimer (0.03/0.39)', lrNeg(0.97, 0.39), 0.0769, 0.0001],
  ['LR of a positive CTPA (0.93/0.02)', lrPos(0.93, 0.98), 46.5, 0.001],
  ['PESI: 72 y man, cancer, HR 118, SaO2 88%', pesi({ age: 72, male: true, cancer: true, hf: false, lung: false, hr: 118, sbp: 124, rr: 24, temp: 37, ams: false, spo2: 88 }), 152, 1e-9],
  ['sPESI same patient', spesi({ age: 72, male: true, cancer: true, hf: false, lung: false, hr: 118, sbp: 124, rr: 24, temp: 37, ams: false, spo2: 88 }), 3, 1e-9],
  ['PVR (45-10)/5', pvrWu(45, 10, 5), 7, 1e-9],
  ['Mean PAP of 75/30', meanPap(75, 30), 45, 1e-9],
  ['UFH bolus 80 x 70 kg', ufhBolus(70), 5600, 1e-9],
  ['UFH infusion 18 x 70 kg', ufhRate(70), 1260, 1e-9],
  ['Reduced alteplase 0.6 mg/kg x 70 kg', reducedAlteplase(70), 42, 1e-9],
  ['Reduced alteplase capped at 50 mg', reducedAlteplase(100), 50, 1e-9],
  ['Tenecteplase 75 kg', tnkMg(75), 40, 1e-9],
  ['Creatinine clearance 60 y, 72 kg, Cr 1.0, man', crcl(60, 72, 1, false), 80, 1e-9],
  ['Four-strata mean: FC III, 350 m, NT-proBNP 900', fourMean(3, 350, 900, true), 8 / 3, 1e-6],
  ['PAPi (75-30)/15', rhc({ ra: 15, pas: 75, pad: 30, paw: 10, co: 4, bsa: 2, hr: 80 }).papi, 3, 1e-9],
  ['RV model without clot: mPAP normal', rvModel({ clot: 0 }).mpap, 15.3, 1.5],
  ['RV model: 75% obstruction cuts output', rvModel({ clot: 0.75 }).co, 4, 1.1],
];
