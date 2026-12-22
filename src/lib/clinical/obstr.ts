import type { SelfTest } from './types';

/* Domain `obstr`: asthma attack and COPD exacerbation. Scores, doses, gas and trapping models.
   Pure functions only. Teaching models are anchored to the published numbers named beside them. */

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
export const round = (v: number, d = 0) => { const k = 10 ** d; return Math.round((Number.isFinite(v) ? v : 0) * k) / k; };

/** Henderson-Hasselbalch, PaCO2 in mmHg, HCO3 in mmol/L. */
export const phOf = (hco3: number, paco2: number) => 6.1 + Math.log10(Math.max(1, hco3) / (0.0307 * Math.max(5, paco2)));
/** Bicarbonate expected within hours of an acute PaCO2 change (1 up per 10 mmHg, 2 down per 10 mmHg). */
export const acuteHco3 = (paco2: number, base = 24, baseCo2 = 40) => (paco2 >= baseCo2 ? base + 0.1 * (paco2 - baseCo2) : base - 0.2 * (baseCo2 - paco2));

/* ───────────── asthma attack: GINA 2026 class and PRAM */
export type AttackAge = 'adult' | 'child' | 'small';
export type Cls = 0 | 1 | 2 | 3;
export const CLS_NAME = ['Mild', 'Moderate', 'Severe', 'Acutely life-threatening'] as const;
export interface Pram { supra: 0 | 2; scal: 0 | 2; air: 0 | 1 | 2 | 3; wheeze: 0 | 1 | 2 | 3 }
export interface Attack { age: AttackAge; speech: 0 | 1 | 2; lies: boolean; mind: 0 | 1; cyanosis: boolean; accessory: boolean; silent: boolean; rr: number; hr: number; spo2: number; pef: number; pram: Pram }
export const pramO2 = (spo2: number) => (spo2 >= 95 ? 0 : spo2 >= 92 ? 1 : 2);
export const pramTotal = (p: Pram, spo2: number) => p.supra + p.scal + p.air + p.wheeze + pramO2(spo2);
export const pramBand = (n: number): Cls => (n >= 11 ? 3 : n >= 8 ? 2 : n >= 4 ? 1 : 0);
/** Every GINA 2026 criterion that fires, with the class it carries. The class is the worst one present. */
export function gradeAttack(a: Attack): { cls: Cls; hits: { cls: Cls; text: string }[] } {
  const hits: { cls: Cls; text: string }[] = [];
  const kid = a.age !== 'adult';
  if (a.mind) hits.push({ cls: 3, text: 'Drowsy or confused' });
  if (a.cyanosis) hits.push({ cls: 3, text: 'Cyanotic' });
  if (a.silent) hits.push({ cls: 2, text: 'Silent chest' });
  if (a.speech === 2) hits.push({ cls: 2, text: 'Cannot speak, drink or lie down' });
  if (a.spo2 < 92) hits.push({ cls: 2, text: `SpO2 ${a.spo2}%, below 92%` });
  if (a.age !== 'small') {
    if (a.rr > 30) hits.push({ cls: 2, text: `Respiratory rate ${a.rr}, above 30` });
    if (a.pef < 50) hits.push({ cls: 2, text: `PEF ${a.pef}%, below 50%` });
    else if (a.pef <= 70) hits.push({ cls: 1, text: `PEF ${a.pef}%, in the 50-70% band` });
  }
  if (a.speech === 1) hits.push({ cls: 1, text: 'Talks in phrases' });
  if (!a.lies && a.speech !== 2) hits.push({ cls: 1, text: 'Prefers sitting to lying' });
  if (a.accessory) hits.push({ cls: 1, text: 'Accessory muscles in use' });
  if (a.spo2 >= 92 && a.spo2 < 94) hits.push({ cls: 1, text: `SpO2 ${a.spo2}%, in the 92-93% band` });
  if (kid) {
    const n = pramTotal(a.pram, a.spo2);
    const b = pramBand(n);
    if (b > 0) hits.push({ cls: b, text: `PRAM ${n} of 12` });
  }
  hits.sort((x, y) => y.cls - x.cls);
  return { cls: (hits[0]?.cls ?? 0) as Cls, hits };
}

/** BTS/NICE/SIGN 2024 adult level, for comparison with GINA: 0 moderate or milder, 1 acute severe, 2 life-threatening. */
export function btsAdult(a: Attack): { lvl: 0 | 1 | 2; why: string[] } {
  const life = [a.pef < 33 && `PEF ${a.pef}% (<33%)`, a.spo2 < 92 && `SpO2 ${a.spo2}% (<92%)`, a.silent && 'silent chest', a.cyanosis && 'cyanosis', !!a.mind && 'altered consciousness'].filter(Boolean) as string[];
  if (life.length) return { lvl: 2, why: life };
  const sev = [a.pef <= 50 && `PEF ${a.pef}% (33-50%)`, a.rr >= 25 && `rate ${a.rr} (25 or more)`, a.hr >= 110 && `heart rate ${a.hr} (110 or more)`, a.speech > 0 && 'cannot complete sentences'].filter(Boolean) as string[];
  return sev.length ? { lvl: 1, why: sev } : { lvl: 0, why: [] };
}

/* ───────────── asthma drug doses */
/** Nebulized albuterol (mg): 0.15 mg/kg, minimum 2.5, maximum 5. */
export const salbNeb = (kg: number) => clamp(round(0.15 * kg, 1), 2.5, 5);
/** Prednisolone (mg/day): child 1-2 mg/kg, maximum 40; adult 40-50 (returns 50). */
export const predDose = (kg: number, adult: boolean, perKg = 1) => (adult ? 50 : Math.min(40, round(perKg * kg, 0)));
/** Dexamethasone single dose (mg): 0.6 mg/kg, maximum 16. */
export const dexDose = (kg: number) => Math.min(16, round(0.6 * kg, 1));
/** IV magnesium sulfate (mg): child 50 mg/kg, maximum 2000; adult 2000. */
export const mgDose = (kg: number, adult: boolean, perKg = 50) => (adult ? 2000 : Math.min(2000, Math.round(perKg * kg)));
/** Nebulized ipratropium (mg): 0.25 under 30 kg, 0.5 from 30 kg. */
export const ipraDose = (kg: number) => (kg < 30 ? 0.25 : 0.5);
/** Intramuscular epinephrine for anaphylaxis (mg): 0.01 mg/kg, maximum 0.5. */
export const epiDose = (kg: number) => Math.min(0.5, round(0.01 * kg, 2));

/* ───────────── the first three hours: a two-part airway model (spasm answers in minutes, swelling in hours) */
export type Rx = 'o2' | 'saba' | 'ipra' | 'steroid' | 'mg' | 'sedate' | 'abx';
export const SLOTS = [0, 20, 40, 60, 120] as const;
export interface ClockPt { t: number; pef: number; spo2: number; air: number }
export function attackCourse(pef0: number, resp: number, plan: Partial<Record<Rx, boolean>>[]): ClockPt[] {
  const d0 = clamp((100 - pef0) / 100, 0.1, 0.85);
  const share = 0.35 + 0.25 * clamp(resp, 0, 1);
  let B = d0 * share, I = d0 * (1 - share);
  const k = 0.25 + 0.75 * clamp(resp, 0, 1);
  const given = (r: Rx) => SLOTS.filter((_, i) => plan[i]?.[r]);
  const saba = given('saba'), ipra = given('ipra'), ster = given('steroid'), mg = given('mg'), o2 = given('o2'), sed = given('sedate');
  const act = (ts: readonly number[], t: number, half: number) => ts.reduce((s, x) => (t >= x ? s + Math.exp(-(t - x) / half) : s), 0);
  const out: ClockPt[] = [];
  for (let t = 0; t <= 180; t += 5) {
    const pef = clamp(100 * (1 - B - I), 12, 98);
    const air = clamp(97.5 - 0.17 * Math.max(0, 72 - pef) - (sed.some((x) => t > x) ? 4 : 0), 78, 98);
    const on = o2.some((x) => t >= x);
    out.push({ t, pef: round(pef, 1), spo2: round(on && air < 94 ? Math.min(95, air + 4.5) : air, 1), air: round(air, 1) });
    const drive = Math.min(2, act(saba, t, 40)) * (1 + 0.35 * Math.min(1.5, act(ipra, t, 90))) + 0.9 * Math.min(1, act(mg, t, 90));
    B = clamp(B * (1 - 0.055 * k * drive) + 0.004 * d0, 0.01, 0.8);
    const lag = ster.length ? t - ster[0] : -1;
    I = clamp(lag >= 60 ? I * 0.985 : I + 0.0012 * d0, 0.01, 0.6);
  }
  return out;
}
/** GINA 2026 discharge gate, 1-2 h after the last albuterol dose. */
export const canGoHome = (pef: number, spo2Air: number, hoursSinceSaba: number) => pef > 70 && spo2Air >= 92 && hoursSinceSaba >= 1;

/* ───────────── the asthma gas: hyperventilation, then the climb */
export type Course = 'tiring' | 'recovering';
export interface GasPt { t: number; paco2: number; ph: number; pao2: number; pef: number; rr: number; fatigue: number }
export function asthmaGas(course: Course, t: number): GasPt {
  const h = clamp(t, 0, 6);
  const obs = course === 'tiring' ? Math.min(0.92, 0.3 + 0.15 * h) : h <= 2 ? 0.3 + 0.15 * h : 0.6 * Math.exp(-(h - 2) / 1.6);
  const fat = course === 'tiring' ? 0.56 * clamp((h - 2.4) / 3.6, 0, 1) : 0;
  const ve = (1 + 1.8 * obs) * (1 - fat);
  const va = (ve * (1 - (0.3 + 0.3 * obs))) / 0.7;
  const paco2 = clamp((40 * (1 + 0.15 * obs)) / va, 18, 110);
  const pao2 = clamp(150 - paco2 / 0.8 - (12 + 45 * Math.min(0.75, obs)), 34, 100);
  return { t: h, paco2: round(paco2, 0), ph: round(phOf(acuteHco3(paco2), paco2), 2), pao2: round(pao2, 0), pef: round(100 - 75 * obs, 0), rr: round(14 + 26 * obs * (1 - 1.05 * fat), 0), fatigue: fat / 0.56 };
}

/* ───────────── the intubated asthmatic: one compartment, passive exponential emptying */
export const pbw = (sex: 'male' | 'female', cm: number) => Math.max(1, (sex === 'male' ? 50 : 45.5) + 0.91 * (cm - 152.4));
export const inspTime = (vtMl: number, flowLpm: number) => (flowLpm > 0 ? vtMl / 1000 / (flowLpm / 60) : 0);
export const expTime = (rr: number, ti: number) => Math.max(0.05, 60 / Math.max(1, rr) - ti);
export const minuteVent = (rr: number, vtMl: number) => (rr * vtMl) / 1000;
export interface VentIn { kg: number; vtKg: number; rr: number; flow: number; peep: number; rex: number }
export interface VentOut { vt: number; ti: number; te: number; ie: number; ve: number; trapped: number; vei: number; veiKg: number; autoPeep: number; pplat: number; ppeak: number; paco2: number; ph: number; sbp: number; tau: number }
const ASTHMA_C = 60; // mL/cm H2O, near normal: the lung is not stiff, the airway is narrow
export function asthmaVent(s: VentIn): VentOut {
  const vt = s.kg * s.vtKg;
  const ti = inspTime(vt, s.flow);
  const te = expTime(s.rr, ti);
  const tau = (ASTHMA_C / 1000) * s.rex;
  const f = Math.exp(-te / tau);
  const trapped = Math.min(2800, (vt * f) / Math.max(0.03, 1 - f));
  const vei = vt + trapped;
  const autoPeep = trapped / ASTHMA_C;
  const pplat = s.peep + vei / ASTHMA_C;
  const rin = 0.3 * s.rex;
  const ve = minuteVent(s.rr, vt);
  // Overfilled alveoli squeeze their vessels, so dead space grows once end-inspiratory volume passes 20 mL/kg.
  const vd = 0.3 * vt + 1.9 * s.kg + 0.012 * Math.max(0, vei / s.kg - 20) * vt;
  const va = Math.max(0.4, (s.rr * Math.max(20, vt - vd)) / 1000);
  const paco2 = clamp((0.863 * 2.86 * s.kg) / va, 22, 160);
  const over = Math.max(0, vei / s.kg - 15);
  return {
    vt, ti, te, ie: ti > 0 ? te / ti : 0, ve, trapped, vei, veiKg: vei / s.kg, autoPeep, pplat, ppeak: pplat + rin * (s.flow / 60), paco2,
    ph: phOf(acuteHco3(paco2, 25), paco2), sbp: clamp(122 - 6 * over, 45, 122), tau,
  };
}
/** Lung volume above FRC (mL) for the first `n` breaths, showing the staircase to steady state. */
export function stackTrace(s: VentIn, seconds = 40): [number, number][] {
  const o = asthmaVent(s);
  const cyc = o.ti + o.te;
  const out: [number, number][] = [];
  let base = 0;
  for (let b = 0; b * cyc < seconds && b < 60; b++) {
    const t0 = b * cyc;
    out.push([t0, base]);
    const top = base + o.vt;
    out.push([t0 + o.ti, top]);
    for (let j = 1; j <= 8; j++) { const dt = (o.te * j) / 8; out.push([t0 + o.ti + dt, top * Math.exp(-dt / o.tau)]); }
    base = Math.min(2800, top * Math.exp(-o.te / o.tau));
  }
  return out.filter(([t]) => t <= seconds);
}

/* ───────────── COPD exacerbation: Rome proposal */
export interface RomeIn { vas: number; rr: number; hr: number; sao2: number; base: number; crp: number; abg: boolean; ph: number; paco2: number; pao2: number }
export type RomeCls = 'mild' | 'moderate' | 'severe';
export const romeFlags = (r: RomeIn) => ({ vas: r.vas >= 5, rr: r.rr >= 24, hr: r.hr >= 95, sao2: r.sao2 < 92 || r.base - r.sao2 > 3, crp: r.crp >= 10 });
export function rome(r: RomeIn): { cls: RomeCls; count: number; why: string } {
  const n = Object.values(romeFlags(r)).filter(Boolean).length;
  if (r.abg && r.paco2 > 45 && r.ph < 7.35) return { cls: 'severe', count: n, why: `PaCO2 ${r.paco2} mmHg with pH ${r.ph.toFixed(2)}: hypercapnia with acidosis. This alone makes it severe, whatever the other five say.` };
  if (n >= 3) return { cls: 'moderate', count: n, why: `${n} of 5 bedside thresholds are crossed; 3 are enough.` };
  if (r.abg && (r.pao2 <= 60 || r.paco2 > 45)) return { cls: 'moderate', count: n, why: `The gas shows ${r.paco2 > 45 ? 'hypercapnia without acidosis' : 'hypoxemia (PaO2 60 mmHg or less)'}, which counts as moderate.` };
  return { cls: 'mild', count: n, why: `${n} of 5 thresholds crossed; it takes 3 to reach moderate.` };
}

/* ───────────── oxygen-induced hypercapnia, anchored to Aubier 1980 and Robinson 2000 */
export interface O2Pt { spo2: number; pao2: number; paco2: number; ph: number; vq: number; hald: number; drive: number; ve: number }
export interface O2Patient { co2: number; pao2: number; hco3: number; rise: number; top: number }
/** SpO2 0-1 from PO2 (Severinghaus). */
export const satOf = (po2: number) => { const p = Math.max(1, po2); return 1 / (23400 / (p ** 3 + 150 * p) + 1); };
/** `dose` 0-1 maps controlled to 100% oxygen; `t` minutes. At dose 1, t 15+ the parts add to `rise`: ventilation 0.65/3.0, Haldane 25%, V/Q the rest. */
export function o2Rise(p: O2Patient, dose: number, t: number): O2Pt {
  const d = clamp(dose, 0, 1);
  const pao2 = p.pao2 + (p.top - p.pao2) * d;
  const s0 = satOf(p.pao2), s = satOf(pao2);
  const satPart = clamp((s - s0) / Math.max(0.02, 1 - s0), 0, 1);
  const release = clamp((Math.min(pao2, 160) - p.pao2) / (160 - p.pao2), 0, 1) ** 0.7;
  const drv = clamp((Math.min(pao2, 100) - p.pao2) / Math.max(10, 100 - p.pao2), 0, 1);
  const m = clamp(t, 0, 30);
  const on = 1 - Math.exp(-m / 5);
  const hald = 0.25 * p.rise * satPart * (1 - Math.exp(-m / 2));
  const drive = (0.65 / 3) * p.rise * drv * on;
  const vq = (1 - 0.25 - 0.65 / 3) * p.rise * release * on;
  // ventilation: down 18% early, back to 93% by 15 min (Aubier 1980)
  const dip = m <= 0 ? 0 : 0.07 * (1 - Math.exp(-m / 2)) + 0.22 * (m / 3) * Math.exp(1 - m / 3) * 0.55;
  const paco2 = p.co2 + hald + drive + vq;
  return { spo2: s * 100, pao2, paco2, ph: phOf(p.hco3 + 0.1 * (paco2 - p.co2), paco2), vq, hald, drive, ve: 100 * (1 - dip * drv * clamp(p.rise / 23, 0.2, 1)) };
}

/* ───────────── NIV in COPD: the decision and the response */
export interface NivIn { ph: number; paco2: number; rr: number; gcs: number; treated: boolean; arrest: boolean; ptx: boolean; face: boolean; onNiv: boolean; ph1: number; rr1: number; leak: boolean }
export type NivAct = 'none' | 'medical' | 'niv' | 'nivicu' | 'continue' | 'adjust' | 'intubate' | 'drain' | 'other';
export function nivDecision(n: NivIn): { act: NivAct; why: string[] } {
  if (n.arrest) return { act: 'intubate', why: ['Respiratory arrest or gasping: a mask cannot replace a breath the patient is not taking.'] };
  if (n.ptx) return { act: 'drain', why: ['Positive pressure can turn a pneumothorax into a tension pneumothorax. Drain it before NIV.'] };
  if (n.face) return { act: 'intubate', why: ['Fixed upper airway obstruction, facial burns or severe facial deformity: no interface will work.'] };
  if (n.paco2 <= 45 && n.ph < 7.35) return { act: 'other', why: ['PaCO2 is not raised, so this acidosis is metabolic. NIV treats ventilation, not lactate, ketones or renal failure.'] };
  if (n.onNiv) {
    if (n.ph1 < 7.15) return { act: 'intubate', why: [`pH ${n.ph1.toFixed(2)} on NIV, below 7.15: BTS/ICS lists this as an indication for invasive ventilation.`] };
    if (n.gcs < 8) return { act: 'intubate', why: [`GCS ${n.gcs} on treatment, below 8: BTS/ICS lists depressed consciousness here as an indication for invasive ventilation.`] };
    if (n.ph1 < n.ph - 0.005) return n.leak
      ? { act: 'adjust', why: ['pH is falling, but the mask leaks. Fix the leak and raise IPAP now, recheck within the hour, and have the intubation team at the bedside.'] }
      : { act: 'intubate', why: [`pH fell from ${n.ph.toFixed(2)} to ${n.ph1.toFixed(2)} despite well-delivered NIV. That is failure.`] };
    if (n.ph1 < 7.25 && n.rr1 > 35) return { act: 'intubate', why: [`pH ${n.ph1.toFixed(2)} and rate ${n.rr1} both persist (below 7.25 and above 35). Failure is likely; delay costs lives.`] };
    if (n.ph1 >= 7.35) return { act: 'continue', why: ['pH is back to 7.35 or more. Keep NIV on for most of the first 24 h, then taper over 2-3 days, nights last.'] };
    if (n.ph1 >= n.ph + 0.03 && n.rr1 <= n.rr) return { act: 'continue', why: [`pH up from ${n.ph.toFixed(2)} to ${n.ph1.toFixed(2)} and the rate is not rising: improvement within 4 h predicts success.`] };
    return { act: 'adjust', why: ['Little change. Check leak, then raise IPAP toward 20-30 cm H2O, check the backup rate and SpO2 88-92%, and repeat the gas in an hour.'] };
  }
  if (n.ph >= 7.35) return { act: 'none', why: [n.paco2 > 45 ? `PaCO2 ${n.paco2} mmHg with pH ${n.ph.toFixed(2)}: compensated. ERS/ATS advises against NIV for hypercapnia without acidosis in an exacerbation.` : 'No hypercapnic acidosis: nothing for NIV to correct.'] };
  if (n.gcs < 8 && n.ph < 7.15) return { act: 'intubate', why: [`GCS ${n.gcs} with pH ${n.ph.toFixed(2)}: call for intubation now. NIV can bridge while the team prepares.`] };
  if (!n.treated && n.ph >= 7.25) return { act: 'medical', why: ['Give bronchodilators, steroid and oxygen to 88-92% first, and repeat the gas within the hour. Start NIV if the acidosis persists.'] };
  if (n.ph < 7.25 || n.gcs < 13) {
    const w = [n.ph < 7.25 ? `pH ${n.ph.toFixed(2)}, below 7.25: not a contraindication. NIV still comes first if intubation is available at once.` : `GCS ${n.gcs}: drowsiness from CO2 often clears on NIV; it is a reason for close watching, not for refusal.`];
    return { act: 'nivicu', why: w };
  }
  return { act: 'niv', why: [`pH ${n.ph.toFixed(2)} with PaCO2 ${n.paco2} mmHg after medical treatment: start NIV now.`] };
}
/** Predicted PaCO2 and pH over 4 h of NIV. Pressure support lifts alveolar ventilation; leak and failing muscles take it away. */
export function nivTrend(ph0: number, paco20: number, ipap: number, epap: number, leak: boolean, failing: boolean): { h: number; paco2: number; ph: number }[] {
  const ps = Math.max(0, ipap - epap);
  const gain = (1 + 0.022 * ps * (leak ? 0.35 : 1)) * (failing ? 0.76 : 1);
  const hco3 = 0.0307 * paco20 * 10 ** (ph0 - 6.1);
  return [0, 0.5, 1, 1.5, 2, 3, 4].map((h) => { const target = paco20 / gain; const c = clamp(target + (paco20 - target) * Math.exp(-h / 1.1), 30, 160); return { h, paco2: round(c, 1), ph: round(phOf(hco3, c), 3) }; });
}

/* ───────────── antibiotic rule (Anthonisen symptoms as used by GOLD) */
export function wantsAntibiotic(dyspnea: boolean, volume: boolean, purulence: boolean, ventilated: boolean) {
  if (ventilated) return true;
  return purulence && (dyspnea || volume);
}

const O2FALL = romeFlags({ vas: 0, rr: 18, hr: 80, sao2: 93, base: 97, crp: 2, abg: false, ph: 7.4, paco2: 40, pao2: 70 }).sao2;
const demoVent: VentIn = { kg: 70, vtKg: 7, rr: 10, flow: 60, peep: 0, rex: 80 };
export const TESTS: SelfTest[] = [
  // 2 + 2 + 2 (air entry) + 1 (wheeze) + 1 (SpO2 93%) = 8
  ['obstr PRAM sum', pramTotal({ supra: 2, scal: 2, air: 2, wheeze: 1 }, 93), 8, 0],
  ['obstr PRAM max', pramTotal({ supra: 2, scal: 2, air: 3, wheeze: 3 }, 88), 12, 0],
  ['obstr magnesium 50 mg/kg x 20 kg', mgDose(20, false), 1000, 0],
  ['obstr magnesium cap', mgDose(55, false), 2000, 0],
  ['obstr prednisolone cap, child 30 kg at 2 mg/kg', predDose(30, false, 2), 40, 0],
  ['obstr dexamethasone 0.6 x 18 kg', dexDose(18), 10.8, 0.001],
  ['obstr albuterol neb floor', salbNeb(12), 2.5, 0],
  // RR 10, Ti 1 s: 6 - 1 = 5 s
  ['obstr expiratory time', expTime(10, 1), 5, 1e-9],
  // 500 mL at 60 L/min = 0.5 s
  ['obstr inspiratory time', inspTime(500, 60), 0.5, 1e-9],
  ['obstr minute ventilation 12 x 500 mL', minuteVent(12, 500), 6, 1e-9],
  // trapped volume: 490 mL, Te 5.51 s, tau 4.8 s: f = 0.3173, 490 x 0.3173 / 0.6827 = 227.8 mL
  ['obstr trapped gas at RR 10', asthmaVent(demoVent).trapped, 227.8, 0.6],
  ['obstr Rome severe', rome({ vas: 3, rr: 18, hr: 80, sao2: 93, base: 94, crp: 4, abg: true, ph: 7.3, paco2: 60, pao2: 62 }).cls === 'severe' ? 1 : 0, 1, 0],
  ['obstr Rome 3 of 5 is moderate', rome({ vas: 6, rr: 26, hr: 100, sao2: 93, base: 94, crp: 4, abg: false, ph: 7.4, paco2: 40, pao2: 70 }).cls === 'moderate' ? 1 : 0, 1, 0],
  ['obstr Rome 2 of 5 is mild', rome({ vas: 6, rr: 26, hr: 90, sao2: 93, base: 94, crp: 4, abg: false, ph: 7.4, paco2: 40, pao2: 70 }).cls === 'mild' ? 1 : 0, 1, 0],
  ['obstr Rome SaO2 fall of 4 counts', O2FALL ? 1 : 0, 1, 0],
  // pH 7.40 at HCO3 24.5, PaCO2 40: 6.1 + log10(24.5 / 1.228) = 7.40
  ['obstr Henderson-Hasselbalch', phOf(24.5, 40), 7.4, 0.005],
  // Aubier anchor: 23 mmHg rise at full oxygen, 30 min
  ['obstr oxygen rise anchor', o2Rise({ co2: 63, pao2: 37, hco3: 30, rise: 23, top: 218 }, 1, 30).paco2 - 63, 23, 0.4],
  ['obstr NIV not blocked by pH 7.20', nivDecision({ ph: 7.2, paco2: 90, rr: 28, gcs: 14, treated: true, arrest: false, ptx: false, face: false, onNiv: false, ph1: 7.2, rr1: 28, leak: false }).act === 'nivicu' ? 1 : 0, 1, 0],
];
