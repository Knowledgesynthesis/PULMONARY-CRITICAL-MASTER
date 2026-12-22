import type { SelfTest } from './types';

/* Domain `icu`: shock hemodynamics, sepsis scores, the daily ICU bundle.
   Checked values: /mnt/project-files/pulmonary-critical-work/verified-icu.md */

export const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
const safe = (v: number, alt = 0) => (Number.isFinite(v) ? v : alt);

/* ═════════ 1. Bedside hemodynamic formulas */

/** Mean arterial pressure = diastolic + 1/3 pulse pressure. */
export const map = (sbp: number, dbp: number) => dbp + (sbp - dbp) / 3;
/** Systemic vascular resistance, dyn*s*cm^-5. Normal 800-1200. */
export const svr = (meanAP: number, cvp: number, co: number) => (co > 0.05 ? ((meanAP - cvp) / co) * 80 : NaN);
/** Pulmonary vascular resistance, dyn*s*cm^-5. Normal 155-255. */
export const pvr = (mpap: number, pawp: number, co: number) => (co > 0.05 ? ((mpap - pawp) / co) * 80 : NaN);
/** Cardiac output from stroke volume (mL) and rate. */
export const cardiacOutput = (sv: number, hr: number) => (sv * hr) / 1000;
/** Cardiac power output in watts: MAP x CO / 451. Below 0.6 W marks severe cardiogenic shock. */
export const cpo = (meanAP: number, co: number) => (meanAP * co) / 451;
/** Arterial oxygen content, mL/dL. */
export const cao2 = (hb: number, sao2: number, pao2 = 90) => 1.34 * hb * (sao2 / 100) + 0.003 * pao2;
/** Oxygen delivery, mL/min. */
export const do2 = (co: number, hb: number, sao2: number) => co * 10 * cao2(hb, sao2);
/** Central venous saturation from the Fick relation (%). */
export const scvo2 = (co: number, hb: number, sao2: number, vo2: number) =>
  co > 0.05 && hb > 1 ? clamp(sao2 - (vo2 / (1.34 * hb * co * 10)) * 100, 1, 99) : 1;
/** Body surface area, Du Bois (m2). */
export const bsa = (kg: number, cm: number) => 0.007184 * Math.pow(Math.max(1, kg), 0.425) * Math.pow(Math.max(30, cm), 0.725);
/** Predicted body weight (ARDSNet), kg. */
export const pbw = (cm: number, male: boolean) => Math.max(10, (male ? 50 : 45.5) + 0.91 * (cm - 152.4));
/** Shock index = HR / systolic. Above 0.9 flags occult hypoperfusion in trauma. */
export const shockIndex = (hr: number, sbp: number) => (sbp > 10 ? hr / sbp : NaN);
/** SSC 2026 initial bolus: 30 mL/kg, by adjusted body weight once BMI is above 30. */
export function fluidBolus(kg: number, cm: number, male: boolean) {
  const bmi = kg / Math.pow(Math.max(0.5, cm / 100), 2);
  const ideal = pbw(cm, male);
  const weight = bmi > 30 ? ideal + 0.4 * (kg - ideal) : kg;
  return { bmi, weight, mL: Math.round(30 * weight), basis: bmi > 30 ? 'adjusted body weight' : 'actual body weight' };
}

/* ═════════ 2. Live hemodynamic model (a teaching model, not a validated simulator) */

export type ObsType = 'none' | 'tamponade' | 'pe';
export interface HemoIn {
  /** stressed venous volume, % of normal */ preload: number;
  /** LV contractility, % of normal */ contractility: number;
  /** arteriolar tone, % of normal SVR */ tone: number;
  /** obstruction severity 0-100 */ obstruction: number;
  obsType: ObsType;
  hr: number;
  hb: number;
  /** microcirculatory shunting 0-100 (sepsis) */ shunt: number;
  vo2: number;
  sao2: number;
  /** mean airway pressure, cm H2O */ pmean: number;
}
export interface HemoOut {
  pmsf: number; cvp: number; co: number; ci: number; sv: number; svrV: number; mapV: number; sbp: number; dbp: number;
  pawp: number; scvo2V: number; lactate: number; crt: number; do2V: number; cpoV: number; mottled: boolean; urine: number;
}

export const DEFAULT_HEMO: HemoIn = { preload: 100, contractility: 100, tone: 100, obstruction: 0, obsType: 'none', hr: 75, hb: 13, shunt: 0, vo2: 250, sao2: 98, pmean: 0 };

/** Mean systemic filling pressure: volume in the stressed compartment, raised by venous tone. */
export const pmsfOf = (i: Pick<HemoIn, 'preload' | 'tone' | 'pmean'>) =>
  7 * (clamp(i.preload, 10, 240) / 100) * (0.8 + 0.2 * (clamp(i.tone, 20, 250) / 100)) + 0.25 * clamp(i.pmean, 0, 30);
/** Resistance to venous return, mmHg per L/min (normal about 1). */
export const rvrOf = (tone: number) => 0.75 + 0.25 * (clamp(tone, 20, 250) / 100);
/** Venous return curve: flow at a given right atrial pressure. */
export function venousReturn(pra: number, i: Pick<HemoIn, 'preload' | 'tone' | 'pmean'>) {
  const pmsf = pmsfOf(i);
  const flow = (pmsf - pra) / rvrOf(i.tone);
  // The great veins collapse, so flow plateaus once Pra falls a couple of mmHg below pleural pressure.
  const plateau = (pmsf + 2 + 0.25 * clamp(i.pmean, 0, 30)) / rvrOf(i.tone);
  return clamp(Math.min(flow, plateau), 0, 25);
}
/** Cardiac function curve: the output the heart makes at a given filling pressure. */
export function cardiacFunction(pra: number, i: Pick<HemoIn, 'contractility' | 'tone' | 'obstruction' | 'hr' | 'pmean'>) {
  const c = clamp(i.contractility, 5, 220) / 100;
  // Afterload: vasodilation helps a failing ventricle most, vasoconstriction hurts it most.
  const after = clamp(1 + 0.3 * ((100 - clamp(i.tone, 20, 250)) / 100) * (1.6 - c), 0.4, 1.45);
  const obs = clamp(i.obstruction, 0, 100) / 100;
  const rateF = clamp(0.55 + 0.45 * (clamp(i.hr, 30, 200) / 75), 0.5, 1.35);
  const coMax = 12 * c * after * (1 - 0.9 * obs) * rateF;
  const p0 = -1.5 + 8 * obs + 0.3 * clamp(i.pmean, 0, 30);
  const k = 4 + 3 * obs;
  return pra <= p0 ? 0 : clamp(coMax * (1 - Math.exp(-(pra - p0) / k)), 0, 25);
}
/** Operating point: the one filling pressure where venous return equals cardiac output. */
export function operatingPoint(i: HemoIn) {
  let lo = -4, hi = 32;
  for (let n = 0; n < 60; n++) {
    const mid = (lo + hi) / 2;
    if (venousReturn(mid, i) > cardiacFunction(mid, i)) lo = mid; else hi = mid;
  }
  const cvp = (lo + hi) / 2;
  return { cvp: safe(cvp), co: safe(Math.min(venousReturn(cvp, i), cardiacFunction(cvp, i))) };
}

export function hemodynamics(input: Partial<HemoIn> = {}): HemoOut {
  const i: HemoIn = { ...DEFAULT_HEMO, ...input };
  const { cvp, co } = operatingPoint(i);
  const svrV = 1250 * (clamp(i.tone, 20, 250) / 100);
  const mapV = clamp((co * svrV) / 80 + cvp, 20, 160);
  // Pulse pressure follows stroke volume divided by arterial compliance, which is why a small, fast
  // heart gives a narrow pulse pressure and a dilated, bradycardic circulation a wide one.
  const svMl = (co * 1000) / clamp(i.hr, 30, 200);
  const pp = clamp(svMl * 0.62 * (1 - 0.18 * Math.max(0, (clamp(i.tone, 20, 250) - 100) / 100)), 8, 90);
  const sbp = clamp(mapV + (2 / 3) * pp, 25, 220);
  const dbp = clamp(sbp - pp, 15, 140);
  // Tamponade equalizes the filling pressures; a pulmonary embolus leaves the left side underfilled,
  // so its wedge follows transpulmonary flow instead of right-sided volume.
  const pawp =
    i.obsType === 'tamponade' ? clamp(cvp + 1 + 0.2 * clamp(i.pmean, 0, 30), 1, 40)
    : i.obsType === 'pe' ? clamp(2 + 2.2 * co + 0.2 * clamp(i.pmean, 0, 30), 1, 40)
    : clamp(1 + 8 * (clamp(i.preload, 10, 240) / 100) + 0.14 * (100 - clamp(i.contractility, 5, 220)) + 0.2 * clamp(i.pmean, 0, 30), 1, 40);
  const d0 = do2(co, i.hb, i.sao2);
  // Below a critical delivery, consumption becomes supply-dependent instead of extraction rising without limit.
  const base = scvo2(co, i.hb, i.sao2, Math.min(i.vo2, 0.72 * d0));
  const scvo2V = clamp(base + (clamp(i.shunt, 0, 100) / 100) * (i.sao2 - 6 - base) * 0.75, 1, 99);
  const d = d0;
  const ci = co / 1.9;
  // Lactate climbs when delivery falls toward consumption (extraction above about 40%), and again
  // when septic shunting means the oxygen that arrives never reaches the cells that need it.
  const supply = d / Math.max(50, i.vo2);
  const lactate = clamp(0.9 + 6 * clamp((2.6 - supply) / 2, 0, 1) + 4 * (clamp(i.shunt, 0, 100) / 100), 0.5, 18);
  const crt = clamp(1.6 + 3.6 * clamp((2.5 - ci) / 2.5, 0, 1) + 0.9 * Math.max(0, (clamp(i.tone, 20, 250) - 130) / 100) + 2.6 * (clamp(i.shunt, 0, 100) / 100), 1, 9);
  const urine = clamp(1.1 * Math.pow(clamp((mapV - 45) / 40, 0, 1.6), 1.3) * clamp(ci / 2.5, 0.2, 1.3), 0, 2);
  return { pmsf: pmsfOf(i), cvp, co, ci, sv: (co * 1000) / clamp(i.hr, 30, 200), svrV, mapV, sbp, dbp, pawp, scvo2V, lactate, crt, do2V: d, cpoV: cpo(mapV, co), mottled: crt > 3, urine };
}

export type ShockId = 'normal' | 'hypovolemic' | 'hemorrhagic' | 'cardiogenic' | 'septic' | 'anaphylactic' | 'tamponade' | 'pe' | 'neurogenic';
export interface ShockPreset { id: ShockId; label: string; kind: string; input: Partial<HemoIn>; story: string; tell: string }
export const SHOCK_PRESETS: ShockPreset[] = [
  { id: 'normal', label: 'Normal circulation', kind: 'none', input: {}, story: 'No shock: warm, lactate normal, urine flowing.', tell: 'CVP 1-6, PAWP 6-12, CI 2.5-4, ScvO2 65-75%.' },
  { id: 'hypovolemic', label: 'Dehydration', kind: 'hypovolemic', input: { preload: 42, tone: 150, hr: 122, shunt: 0 }, story: 'Four days of vomiting, flat neck veins, dark urine.', tell: 'Low CVP and PAWP, low output, high SVR, low ScvO2.' },
  { id: 'hemorrhagic', label: 'Hemorrhage (class III)', kind: 'hypovolemic', input: { preload: 34, tone: 155, hr: 130, hb: 7, shunt: 0 }, story: 'Pelvic fracture, about 1800 mL lost, narrow pulse pressure.', tell: 'The same pattern as dehydration plus anemia, so oxygen delivery falls first and furthest.' },
  { id: 'cardiogenic', label: 'Cardiogenic (anterior MI)', kind: 'cardiogenic', input: { preload: 150, contractility: 28, tone: 140, hr: 108 }, story: 'Anterior STEMI, crackles, cold mottled knees.', tell: 'High CVP and PAWP, low output and low cardiac power, high SVR, low ScvO2.' },
  { id: 'septic', label: 'Septic shock', kind: 'distributive', input: { preload: 105, contractility: 115, tone: 52, hr: 124, shunt: 62, vo2: 300 }, story: 'Pyelonephritis, warm peripheries, lactate up, knees mottled.', tell: 'Low SVR with normal or high output; ScvO2 normal or high from shunting while lactate climbs.' },
  { id: 'anaphylactic', label: 'Anaphylaxis', kind: 'distributive', input: { preload: 70, contractility: 105, tone: 55, hr: 132, shunt: 25 }, story: 'Peanut, wheeze and urticaria, minutes old.', tell: 'Distributive with profound venodilation and capillary leak: it answers to epinephrine, not to litres alone.' },
  { id: 'tamponade', label: 'Tamponade', kind: 'obstructive', input: { preload: 230, contractility: 100, obstruction: 80, obsType: 'tamponade', tone: 130, hr: 126 }, story: 'After cardiac surgery: quiet heart sounds, pulsus 18 mmHg.', tell: 'CVP and PAWP equalized, tiny stroke volume, pulsus paradoxus.' },
  { id: 'pe', label: 'Pulmonary embolism', kind: 'obstructive', input: { preload: 195, contractility: 95, obstruction: 70, obsType: 'pe', tone: 135, hr: 118, sao2: 88 }, story: 'Syncope after a long flight, dilated right ventricle on echo.', tell: 'High CVP with a LOW wedge: the block sits between the two.' },
  { id: 'neurogenic', label: 'Neurogenic (T4 injury)', kind: 'distributive', input: { preload: 78, contractility: 92, tone: 72, hr: 52, shunt: 10 }, story: 'High cord injury: warm, pink and bradycardic.', tell: 'Hypotension WITHOUT tachycardia, because sympathetic outflow is cut.' },
];
export const presetOf = (id: ShockId) => SHOCK_PRESETS.find((p) => p.id === id) ?? SHOCK_PRESETS[0];

/** Which pattern the numbers fit: the teaching 2x2 read off output, resistance and filling pressures. */
export function classifyShock(o: HemoOut): { kind: string; why: string } {
  if (o.mapV >= 70 && o.lactate < 2 && o.ci >= 2.2) return { kind: 'no shock', why: 'Pressure, cardiac index and lactate are all normal.' };
  if (o.svrV < 1000 && o.ci >= 2.2) return { kind: 'distributive', why: `SVR ${Math.round(o.svrV)} with cardiac index ${o.ci.toFixed(1)}: vasodilation, not pump failure.` };
  if (o.pawp > 18 && o.ci < 2.2) return { kind: 'cardiogenic', why: `Wedge ${o.pawp.toFixed(0)} mmHg with cardiac index ${o.ci.toFixed(1)}: a full, failing left ventricle.` };
  if (o.cvp >= 10 && o.pawp < 15 && o.ci < 2.4) return { kind: 'obstructive', why: `CVP ${o.cvp.toFixed(0)} but wedge only ${o.pawp.toFixed(0)}: the obstruction sits between them.` };
  if (o.cvp > 14 && o.ci < 2.2) return { kind: 'obstructive', why: `Filling pressures equalized (CVP ${o.cvp.toFixed(0)}, wedge ${o.pawp.toFixed(0)}) with a small output.` };
  if (o.cvp < 6 && o.pawp < 10 && o.ci < 2.5) return { kind: 'hypovolemic', why: `CVP ${o.cvp.toFixed(0)} and wedge ${o.pawp.toFixed(0)} both low with a high SVR: an empty tank.` };
  return { kind: 'mixed', why: 'The numbers straddle two patterns, which is what most late shock looks like.' };
}

/* ═════════ 3. Generated tracings */

/** One arterial pressure beat, 0 <= phase < 1. */
function beat(phase: number, sbpV: number, dbpV: number, stiff: number) {
  const pp = sbpV - dbpV;
  if (phase < 0.14) return dbpV + pp * Math.sin((phase / 0.14) * (Math.PI / 2));
  if (phase < 0.32) {
    const p = (phase - 0.14) / 0.18;
    return sbpV - pp * (0.33 + 0.07 * stiff) * p;
  }
  if (phase < 0.38) {
    const p = (phase - 0.32) / 0.06;
    const notch = sbpV - pp * (0.4 + 0.07 * stiff);
    return notch + pp * 0.1 * Math.sin(p * Math.PI);
  }
  const p = (phase - 0.38) / 0.62;
  const start = sbpV - pp * (0.4 + 0.07 * stiff);
  return dbpV + (start - dbpV) * Math.exp(-2.6 * p);
}

export interface TraceOpts { hr: number; sbp: number; dbp: number; seconds?: number; ppvPct?: number; respRate?: number; stiff?: number; step?: number }
/** Deterministic arterial line trace: [seconds, mmHg]. ppvPct drives the respiratory swing (PPV, or pulsus paradoxus). */
export function arterialTrace({ hr, sbp, dbp, seconds = 4, ppvPct = 0, respRate = 15, stiff = 0, step = 0.008 }: TraceOpts): [number, number][] {
  const T = 60 / clamp(hr, 25, 220);
  const out: [number, number][] = [];
  for (let t = 0; t <= seconds + 1e-9; t += step) {
    const beatIdx = Math.floor(t / T);
    const phase = t / T - beatIdx;
    const respPhase = Math.sin(2 * Math.PI * (clamp(respRate, 5, 40) / 60) * (beatIdx * T));
    const swing = (clamp(ppvPct, 0, 60) / 100) * respPhase;
    const s = sbp * (1 + swing * 0.5);
    const d = dbp * (1 + swing * 0.18);
    out.push([Number(t.toFixed(4)), Number(beat(phase, s, d, clamp(stiff, 0, 1)).toFixed(2))]);
  }
  return out;
}
/** Central venous trace with a, c and v waves; cannon a waves when the atrium meets a shut valve. */
export function cvpTrace(hr: number, mean: number, seconds = 4, cannon = false, step = 0.01): [number, number][] {
  const T = 60 / clamp(hr, 25, 220);
  const out: [number, number][] = [];
  const amp = cannon ? 7 : 2.4;
  for (let t = 0; t <= seconds + 1e-9; t += step) {
    const p = (t / T) % 1;
    const a = amp * Math.exp(-Math.pow((p - 0.05) / 0.07, 2));
    const c = 1.1 * Math.exp(-Math.pow((p - 0.22) / 0.05, 2));
    const v = 2.0 * Math.exp(-Math.pow((p - 0.68) / 0.09, 2));
    out.push([Number(t.toFixed(3)), Number((mean + a + c + v - 1.3).toFixed(2))]);
  }
  return out;
}

/* ═════════ 4. Vasoactive drugs */

export type Recep = 'a1' | 'b1' | 'b2' | 'v1' | 'da' | 'at1' | 'pde3';
export interface Pressor {
  id: string; name: string; unit: 'mcg/kg/min' | 'units/min' | 'ng/kg/min';
  low: number; high: number; start: number; step: number;
  receptors: Partial<Record<Recep, number>>;
  /** mcg (or units, or ng) per mL of the usual bag */ conc: number; concLabel: string;
  weightBased: boolean;
  effect: { hr: number; svr: number; co: number; pvr: number };
  note: string; src: string[];
}
/** Dose ranges are label ranges where the label gives one; practice ranges are flagged in `note`. */
export const PRESSORS: Pressor[] = [
  { id: 'norepinephrine', name: 'Norepinephrine', unit: 'mcg/kg/min', low: 0.01, high: 1, start: 0.05, step: 0.01, receptors: { a1: 5, b1: 3, b2: 1 }, conc: 64, concLabel: '16 mg in 250 mL = 64 mcg/mL', weightBased: true,
    effect: { hr: 1, svr: 4, co: 1, pvr: 1 }, note: 'First line in septic shock. The label gives 8-12 mcg/min to start and 2-4 mcg/min to maintain; weight-based dosing is practice, not label. Start it peripherally rather than wait for a central line.', src: ['ic-ne-label', 'ic-ssc2026'] },
  { id: 'epinephrine', name: 'Epinephrine', unit: 'mcg/kg/min', low: 0.01, high: 2, start: 0.05, step: 0.02, receptors: { a1: 4, b1: 5, b2: 3 }, conc: 16, concLabel: '4 mg in 250 mL = 16 mcg/mL', weightBased: true,
    effect: { hr: 4, svr: 3, co: 4, pvr: 1 }, note: 'Label 0.05-2 mcg/kg/min in septic shock, titrated every 10-15 min by 0.05-0.2. Raises lactate and heart rate. First choice in anaphylaxis and in cold pediatric shock.', src: ['ic-epi-label'] },
  { id: 'vasopressin', name: 'Vasopressin', unit: 'units/min', low: 0.01, high: 0.07, start: 0.03, step: 0.01, receptors: { v1: 5 }, conc: 0.2, concLabel: '20 units in 100 mL = 0.2 units/mL', weightBased: false,
    effect: { hr: 0, svr: 4, co: 0, pvr: 0 }, note: 'Given as a fixed 0.03 units/min, not titrated. Label 0.01-0.07 units/min in septic shock. Added while norepinephrine is escalating; the 2021 text named 0.25-0.5 mcg/kg/min as the usual point.', src: ['ic-vaso-label', 'ic-ssc2021'] },
  { id: 'phenylephrine', name: 'Phenylephrine', unit: 'mcg/kg/min', low: 0.5, high: 6, start: 0.5, step: 0.25, receptors: { a1: 5 }, conc: 200, concLabel: '50 mg in 250 mL = 200 mcg/mL', weightBased: true,
    effect: { hr: -2, svr: 4, co: -2, pvr: 1 }, note: 'Pure alpha-1: raises pressure and drops output through reflex bradycardia. Label 0.5-6 mcg/kg/min; above 6 adds no pressure. Its place is tachyarrhythmia that blocks the other agents.', src: ['ic-phenyl-label', 'ic-statpearls-pressors'] },
  { id: 'dobutamine', name: 'Dobutamine', unit: 'mcg/kg/min', low: 2, high: 20, start: 2.5, step: 2.5, receptors: { b1: 5, b2: 2, a1: 1 }, conc: 2000, concLabel: '500 mg in 250 mL = 2000 mcg/mL', weightBased: true,
    effect: { hr: 3, svr: -2, co: 4, pvr: -1 }, note: 'Label 2-20 mcg/kg/min, starting at 0.5-1. An inotrope and a vasodilator, so it can drop the pressure. ANDROMEDA-SHOCK-2 used a one-hour 5 mcg/kg/min test for persistently abnormal capillary refill.', src: ['ic-dobut-label', 'ic-andromeda2'] },
  { id: 'milrinone', name: 'Milrinone', unit: 'mcg/kg/min', low: 0.125, high: 0.75, start: 0.375, step: 0.125, receptors: { pde3: 5 }, conc: 200, concLabel: '20 mg in 100 mL = 200 mcg/mL', weightBased: true,
    effect: { hr: 1, svr: -3, co: 4, pvr: -3 }, note: 'Label 0.375-0.75 mcg/kg/min. Renally cleared, so cut the dose (0.33 at CrCl 30, 0.23 at CrCl 10). It lowers pulmonary vascular resistance, which suits right ventricular failure, but it accumulates and drops pressure.', src: ['ic-milrinone-label'] },
  { id: 'dopamine', name: 'Dopamine', unit: 'mcg/kg/min', low: 2, high: 20, start: 5, step: 2.5, receptors: { da: 3, b1: 4, a1: 3 }, conc: 3200, concLabel: '800 mg in 250 mL = 3200 mcg/mL', weightBased: true,
    effect: { hr: 4, svr: 2, co: 3, pvr: 1 }, note: 'Second line at best: SOAP II found twice the arrhythmias of norepinephrine (24.1% vs 12.4%) and more deaths in the cardiogenic shock subgroup. SSC recommends norepinephrine over it.', src: ['ic-soap2', 'ic-ssc2026'] },
  { id: 'angiotensin2', name: 'Angiotensin II', unit: 'ng/kg/min', low: 1.25, high: 80, start: 20, step: 5, receptors: { at1: 5 }, conc: 5000, concLabel: '2.5 mg in 500 mL = 5000 ng/mL', weightBased: true,
    effect: { hr: 0, svr: 5, co: 0, pvr: 2 }, note: 'Start 20 ng/kg/min, maximum 80 in the first 3 h and 40 after that. ATHOS-3 (entry above 0.2 mcg/kg/min of norepinephrine equivalent) raised MAP in 69.9% vs 23.4% with no mortality difference; thrombosis 13% vs 5%, so give VTE prophylaxis.', src: ['ic-giapreza', 'ic-athos3'] },
  { id: 'methylene', name: 'Methylene blue', unit: 'mcg/kg/min', low: 0.25, high: 2, start: 0.5, step: 0.25, receptors: {}, conc: 1000, concLabel: '100 mg in 100 mL = 1000 mcg/mL', weightBased: true,
    effect: { hr: 0, svr: 3, co: 0, pvr: 1 }, note: 'Blocks nitric-oxide signalling. One 91-patient trial shortened vasopressor time (69 vs 94 h) with no change in death; SSC 2026 called the evidence insufficient. Avoid with serotonergic drugs and in G6PD deficiency.', src: ['ic-methylene', 'ic-ssc2026'] },
];
export const pressorOf = (id: string) => PRESSORS.find((p) => p.id === id) ?? PRESSORS[0];

/** Infusion rate in mL/h for a given dose. */
export function pumpRate(p: Pressor, dose: number, kg: number) {
  const perMin = p.weightBased ? dose * clamp(kg, 1, 300) : dose;
  const rate = (perMin * 60) / p.conc;
  return { perMin, mlPerHour: safe(rate) };
}
/** Norepinephrine-equivalent dose, mcg/kg/min (the usual conversion set). */
export function neEquivalent(doses: Record<string, number>, kg: number) {
  const w = clamp(kg, 1, 300);
  return (
    (doses.norepinephrine ?? 0) +
    (doses.epinephrine ?? 0) +
    (doses.phenylephrine ?? 0) / 10 +
    (doses.dopamine ?? 0) / 100 +
    (doses.vasopressin ?? 0) * (2.5 / w) +
    (doses.angiotensin2 ?? 0) / 10 / w
  );
}

/* ═════════ 5. Fluid responsiveness */

export type FrTest = 'plr' | 'ppv' | 'eeo' | 'ivc' | 'mini' | 'cvp';
export interface FrContext { spontaneous: boolean; arrhythmia: boolean; vtPerKg: number; coMonitor: boolean; abdominalHypertension: boolean; openChest: boolean; rvFailure: boolean }
export interface FrVerdict { usable: boolean; threshold: string; why: string; tone: 'ok' | 'warn' | 'stop' }
/** ESICM 2025 conditions for each test of preload responsiveness. */
export function frValidity(test: FrTest, c: FrContext): FrVerdict {
  switch (test) {
    case 'plr':
      if (!c.coMonitor) return { usable: false, threshold: 'cardiac output rise of 10% or more', why: 'A passive leg raise needs a real-time cardiac output or stroke volume signal. Judging it by blood pressure alone has a sensitivity of only 0.56.', tone: 'warn' };
      if (c.abdominalHypertension) return { usable: false, threshold: 'cardiac output rise of 10% or more', why: 'Intra-abdominal hypertension blocks the transfer of blood from the legs, so the test reads falsely negative.', tone: 'warn' };
      return { usable: true, threshold: 'cardiac output rise of 10 +/- 2%', why: 'Valid with spontaneous effort and with arrhythmia, because it is a reversible 300 mL self-transfusion. Pooled sensitivity 0.85, specificity 0.91; strongly recommended in 2025.', tone: 'ok' };
    case 'ppv':
      if (c.spontaneous) return { usable: false, threshold: 'PPV above 13%', why: 'Spontaneous effort makes the swing meaningless. ESICM 2025 suggests against PPV alone here.', tone: 'stop' };
      if (c.arrhythmia) return { usable: false, threshold: 'PPV above 13%', why: 'Beat-to-beat variation from the arrhythmia is read as respiratory variation.', tone: 'stop' };
      if (c.vtPerKg < 8) return { usable: false, threshold: 'PPV above 13% (the figure in common use)', why: 'Below 8 mL/kg the heart-lung interaction is too small: the AUROC falls from 0.94 to 0.74. Use a tidal-volume challenge or a leg raise.', tone: 'warn' };
      if (c.openChest) return { usable: false, threshold: 'PPV above 13%', why: 'An open chest removes the pressure swing that PPV depends on.', tone: 'stop' };
      return { usable: true, threshold: 'PPV above 13% (the figure in common use)', why: 'Controlled breaths, sinus rhythm and a tidal volume of 8 mL/kg or more: pooled AUROC 0.94, strongly recommended in 2025. The guideline endorses the test but prints no percentage cut-off, so read a value near the threshold as a grey zone, not an answer.', tone: 'ok' };
    case 'eeo':
      if (c.spontaneous) return { usable: false, threshold: 'cardiac output rise of about 5%', why: 'A 15-second end-expiratory occlusion needs a patient who will not interrupt it.', tone: 'warn' };
      return { usable: true, threshold: 'cardiac output rise of about 5%', why: 'Holding expiration for about 15 seconds (the usual protocol; the guideline prints a 5% threshold but no duration) stops the cyclic drop in venous return, so output rises if the heart is preload responsive. The alternative to a leg raise in a passive patient.', tone: 'ok' };
    case 'ivc':
      return { usable: false, threshold: 'no reliable cut-off', why: 'ESICM 2025 suggests against IVC diameter change alone: AUROC 0.63 overall, 0.60 in hypotensive patients with a high lactate. A flat vena cava still supports fluid when the story fits.', tone: 'warn' };
    case 'mini':
      return { usable: true, threshold: 'cardiac output rise of 5% or more after 100-150 mL', why: 'No recommendation either way in 2025 (pooled sensitivity 0.73, specificity 0.90): the change is small, so it needs a precise output signal.', tone: 'warn' };
    default:
      return { usable: false, threshold: 'none', why: 'A single central venous pressure does not predict the response to fluid. Use it as a safety limit, never as a target.', tone: 'stop' };
  }
}

/* ═════════ 6. SOFA-2 (JAMA 2025) */

export interface Sofa2In {
  pfRatio?: number; sfRatio?: number; spo2?: number; advSupport: boolean; ecmo: boolean;
  platelets: number; bilirubin: number;
  mapV: number; neEpi: number; otherPressor: boolean; dopamine: number; mcs: boolean; noVasoAvailable: boolean;
  gcs: number; delirium: boolean;
  creatinine: number; urine: 'normal' | 'low6' | 'low12' | 'low24' | 'anuria'; rrt: boolean;
}
export const SOFA2_ORGANS = ['Brain', 'Respiration', 'Cardiovascular', 'Liver', 'Kidney', 'Hemostasis'] as const;
export type Sofa2Organ = (typeof SOFA2_ORGANS)[number];

export function sofa2(i: Sofa2In): { total: number; parts: Record<Sofa2Organ, number>; why: Record<Sofa2Organ, string> } {
  const parts = {} as Record<Sofa2Organ, number>;
  const why = {} as Record<Sofa2Organ, string>;

  const g = clamp(i.gcs, 3, 15);
  let b = g >= 15 ? 0 : g >= 13 ? 1 : g >= 9 ? 2 : g >= 6 ? 3 : 4;
  if (b === 0 && i.delirium) { b = 1; why.Brain = 'GCS 15 but on drug treatment for delirium: 1 point.'; }
  else why.Brain = `GCS ${g}${i.delirium ? ', and on drug treatment for delirium' : ''}.`;
  parts.Brain = b;

  let r = 0; let rWhy = '';
  if (i.pfRatio !== undefined && i.pfRatio > 0) {
    const pf = i.pfRatio;
    r = pf > 300 ? 0 : pf > 225 ? 1 : pf > 150 ? 2 : pf > 75 ? 3 : 4;
    if (r >= 3 && !i.advSupport && !i.ecmo) { r = 2; rWhy = 'No advanced support, so the score is capped at 2. '; }
    if (i.ecmo) { r = 4; rWhy = 'On ECMO: 4 points. '; }
    rWhy += `PaO2/FiO2 ${Math.round(pf)} mmHg.`;
  } else if (i.sfRatio !== undefined && i.sfRatio > 0 && (i.spo2 ?? 97) < 98) {
    const sf = i.sfRatio;
    r = sf > 300 ? 0 : sf > 250 ? 1 : sf > 200 ? 2 : sf > 120 ? 3 : 4;
    if (r >= 3 && !i.advSupport && !i.ecmo) { r = 2; rWhy = 'No advanced support, so the score is capped at 2. '; }
    if (i.ecmo) r = 4;
    rWhy += `SpO2/FiO2 ${Math.round(sf)}, the substitute ratio, valid only while SpO2 is below 98%.`;
  } else rWhy = 'No usable ratio, so scored 0.';
  parts.Respiration = r; why.Respiration = rWhy;

  const ne = Math.max(0, i.neEpi);
  let cv = 0; let cvWhy = '';
  if (i.mcs) { cv = 4; cvWhy = 'Mechanical circulatory support: 4 points.'; }
  else if (ne > 0.4) { cv = 4; cvWhy = `Norepinephrine plus epinephrine ${ne.toFixed(2)} mcg/kg/min, the high-dose band: 4 points.`; }
  else if (ne > 0.2) { cv = i.otherPressor ? 4 : 3; cvWhy = `Medium dose ${ne.toFixed(2)} mcg/kg/min${i.otherPressor ? ' plus a second agent, which moves it one level up' : ''}.`; }
  else if (ne > 0) { cv = i.otherPressor ? 3 : 2; cvWhy = `Low dose ${ne.toFixed(2)} mcg/kg/min${i.otherPressor ? ' plus a second agent, which moves it one level up' : ''}.`; }
  else if (i.otherPressor) { cv = 2; cvWhy = 'Any dose of another vasopressor or inotrope: 2 points.'; }
  else if (i.dopamine > 0) { cv = i.dopamine > 40 ? 4 : i.dopamine > 20 ? 3 : 2; cvWhy = `Dopamine alone at ${i.dopamine} mcg/kg/min.`; }
  else if (i.noVasoAvailable) { const m = i.mapV; cv = m >= 70 ? 0 : m >= 60 ? 1 : m >= 50 ? 2 : m >= 40 ? 3 : 4; cvWhy = `No vasoactive drug available or wanted, so scored on MAP ${Math.round(m)} mmHg.`; }
  else { cv = i.mapV < 70 ? 1 : 0; cvWhy = `MAP ${Math.round(i.mapV)} mmHg with no vasopressor.`; }
  parts.Cardiovascular = cv; why.Cardiovascular = cvWhy;

  const bil = Math.max(0, i.bilirubin);
  parts.Liver = bil <= 1.2 ? 0 : bil <= 3 ? 1 : bil <= 6 ? 2 : bil <= 12 ? 3 : 4;
  why.Liver = `Bilirubin ${bil.toFixed(1)} mg/dL.`;

  const cr = Math.max(0, i.creatinine);
  let k = cr <= 1.2 ? 0 : cr <= 2.0 ? 1 : cr <= 3.5 ? 2 : 3;
  const uMap: Record<Sofa2In['urine'], number> = { normal: 0, low6: 1, low12: 2, low24: 3, anuria: 3 };
  k = Math.max(k, uMap[i.urine]);
  if (i.rrt) k = 4;
  parts.Kidney = k;
  why.Kidney = i.rrt ? 'On renal replacement therapy, or meeting the criteria for it: 4 points.' : `Creatinine ${cr.toFixed(1)} mg/dL scores ${cr <= 1.2 ? 0 : cr <= 2.0 ? 1 : cr <= 3.5 ? 2 : 3}, the urine band scores ${uMap[i.urine]}; the worse of the two counts.`;

  const plt = Math.max(0, i.platelets);
  parts.Hemostasis = plt > 150 ? 0 : plt > 100 ? 1 : plt > 80 ? 2 : plt > 50 ? 3 : 4;
  why.Hemostasis = `Platelets ${Math.round(plt)} x10^3/uL.`;

  const total = SOFA2_ORGANS.reduce((s, o) => s + parts[o], 0);
  return { total, parts, why };
}

/* ═════════ 7. Phoenix sepsis score (children) */

export const PHOENIX_MAP_BANDS: { label: string; maxMonths: number; one: [number, number]; two: number }[] = [
  { label: 'under 1 month', maxMonths: 1, one: [17, 30], two: 17 },
  { label: '1-11 months', maxMonths: 12, one: [25, 38], two: 25 },
  { label: '1 to under 2 years', maxMonths: 24, one: [31, 43], two: 31 },
  { label: '2 to under 5 years', maxMonths: 60, one: [32, 44], two: 32 },
  { label: '5 to under 12 years', maxMonths: 144, one: [36, 48], two: 36 },
  { label: '12 to 17 years', maxMonths: 216, one: [38, 51], two: 38 },
];
export const mapBandFor = (months: number) => PHOENIX_MAP_BANDS.find((b) => months < b.maxMonths) ?? PHOENIX_MAP_BANDS[5];

export interface PhoenixIn {
  ageMonths: number;
  pf?: number; sf?: number; spo2?: number; support: 'none' | 'any' | 'imv';
  vasoactives: number; lactate: number; mapV: number;
  platelets: number; inr: number; dDimer: number; fibrinogen: number;
  gcs: number; pupilsFixed: boolean;
}
export function phoenix(i: PhoenixIn) {
  let resp = 0; let rWhy = 'No hypoxemia on the ratios given.';
  const pf = i.pf && i.pf > 0 ? i.pf : undefined;
  const sf = i.sf && i.sf > 0 && (i.spo2 ?? 97) <= 97 ? i.sf : undefined;
  if (i.support === 'imv' && ((pf !== undefined && pf < 100) || (sf !== undefined && sf < 148))) { resp = 3; rWhy = 'PF below 100 or SF below 148 on invasive ventilation: 3 points.'; }
  else if (i.support === 'imv' && ((pf !== undefined && pf <= 200) || (sf !== undefined && sf <= 220))) { resp = 2; rWhy = 'PF 100-200 or SF 148-220 on invasive ventilation: 2 points.'; }
  else if (i.support !== 'none' && ((pf !== undefined && pf < 400) || (sf !== undefined && sf < 292))) { resp = 1; rWhy = 'PF below 400 or SF below 292 on any respiratory support: 1 point.'; }
  const band = mapBandFor(clamp(i.ageMonths, 0, 215));
  const vaso = clamp(i.vasoactives, 0, 5);
  const vasoPts = vaso >= 2 ? 2 : vaso === 1 ? 1 : 0;
  const lac = Math.max(0, i.lactate);
  const lacPts = lac >= 11 ? 2 : lac >= 5 ? 1 : 0;
  const mapPts = i.mapV < band.two ? 2 : i.mapV <= band.one[1] ? 1 : 0;
  const cv = vasoPts + lacPts + mapPts;
  const coagItems = [i.platelets < 100, i.inr > 1.3, i.dDimer > 2, i.fibrinogen < 100].filter(Boolean).length;
  const coag = Math.min(2, coagItems);
  const neuro = i.pupilsFixed ? 2 : i.gcs <= 10 ? 1 : 0;
  const total = resp + cv + coag + neuro;
  return {
    total, resp, cv, coag, neuro, band,
    sepsis: total >= 2, shock: total >= 2 && cv >= 1,
    why: {
      resp: rWhy,
      cv: `Vasoactive drugs ${vaso} (${vasoPts}), lactate ${lac.toFixed(1)} mmol/L (${lacPts}), MAP ${Math.round(i.mapV)} against the ${band.label} band of ${band.one[0]}-${band.one[1]} mmHg (${mapPts}).`,
      coag: `${coagItems} of the 4 coagulation items abnormal (platelets under 100, INR over 1.3, D-dimer over 2 mg/L FEU, fibrinogen under 100 mg/dL), capped at 2.`,
      neuro: i.pupilsFixed ? 'Bilaterally fixed pupils: 2 points.' : i.gcs <= 10 ? `GCS ${i.gcs}, so 10 or less: 1 point.` : `GCS ${i.gcs}.`,
    },
  };
}

/* ═════════ 8. Nutrition, prophylaxis, transfusion, kidneys */

export interface FeedIn { kg: number; cm: number; male: boolean; icuDay: number; refeedRisk: boolean; propofolMlPerHr: number; formulaKcalPerMl: number; proteinPerL: number; neDose: number }
export function feeding(i: FeedIn) {
  const ideal = pbw(i.cm, i.male);
  const bmi = i.kg / Math.pow(Math.max(0.5, i.cm / 100), 2);
  const adjusted = ideal + 0.4 * (i.kg - ideal);
  let weight = i.kg, basis = 'actual body weight';
  if (bmi > 50) { weight = ideal; basis = 'ideal body weight, because BMI is above 50'; }
  else if (bmi >= 30) { weight = i.kg; basis = 'actual body weight, at 11-14 kcal/kg for BMI 30-50'; }
  let kcalPerKg = bmi >= 30 ? (bmi > 50 ? 23 : 12.5) : i.icuDay <= 3 ? 15 : 22;
  let note = bmi >= 30
    ? 'ASPEN/SCCM obesity: 11-14 kcal/kg of actual weight at BMI 30-50, 22-25 kcal/kg of ideal weight above 50, with protein 2.0-2.5 g/kg of ideal weight.'
    : i.icuDay <= 3
    ? 'Early phase: ASPEN gives 12-25 kcal/kg and ESPEN caps the first days near 70% of measured expenditure. NUTRIREA-3 found no harm, and less bowel ischemia, from starting low.'
    : 'After day 3, move toward 80-100% of measured expenditure.';
  if (i.refeedRisk) { kcalPerKg = Math.min(kcalPerKg, 10); note = 'Refeeding risk: start near 40-50% of goal (roughly 10 kcal/kg), advance by about a third of goal every 1-2 days, give thiamine before the first calories and check phosphate, magnesium and potassium daily.'; }
  if (i.neDose >= 0.3) note += ' Norepinephrine at 0.3 mcg/kg/min or more: keep feeds trophic until the vasopressor comes down.';
  const kcalGoal = Math.round(kcalPerKg * weight);
  const proteinBase = bmi >= 30 ? ideal : weight;
  const proteinLow = (bmi >= 30 ? 2.0 : 1.2) * proteinBase;
  const proteinHigh = (bmi >= 40 ? 2.5 : bmi >= 30 ? 2.0 : 2.0) * proteinBase;
  const propofolKcal = Math.round(i.propofolMlPerHr * 24 * 1.1);
  const fromFeed = Math.max(0, kcalGoal - propofolKcal);
  const rate = i.formulaKcalPerMl > 0 ? fromFeed / i.formulaKcalPerMl / 24 : 0;
  const proteinDelivered = (safe(rate) * 24 * i.proteinPerL) / 1000;
  return { ideal, adjusted, bmi, weight, basis, kcalPerKg, kcalGoal, propofolKcal, fromFeed, rate: safe(rate), proteinLow, proteinHigh, proteinDelivered: safe(proteinDelivered), note };
}

export interface SupVteIn { coagulopathy: boolean; ventilated: boolean; shock: boolean; liver: boolean; enteralFeeds: boolean; crCl: number; kg: number; activeBleed: boolean; hit: boolean; epidural: boolean; neuro: boolean }
export function supVte(i: SupVteIn) {
  const supRisk = [i.coagulopathy && 'coagulopathy', i.shock && 'shock', i.liver && 'chronic liver disease', i.ventilated && 'invasive ventilation', i.neuro && 'neurocritical illness'].filter(Boolean) as string[];
  const sup = supRisk.length > 0
    ? { give: true, drug: 'Pantoprazole 40 mg IV or enterally once daily (an H2 blocker is an accepted alternative)', why: `Risk factors present: ${supRisk.join(', ')}. REVISE cut clinically important bleeding from 3.5% to 1.0% in ventilated patients with no change in death. Use the low dose, and stop it when the risk factor goes or at ICU transfer.` }
    : { give: false, drug: 'No stress ulcer prophylaxis', why: 'None of the SCCM/ASHP risk factors (coagulopathy, shock, chronic liver disease) and the patient is fed: the guideline advises against prophylaxis in fed low-risk patients, and enteral nutrition itself lowers bleeding.' };
  let vte: { give: boolean; drug: string; why: string };
  if (i.activeBleed) vte = { give: false, drug: 'Mechanical only: intermittent pneumatic compression', why: 'Active major bleeding contraindicates anticoagulant prophylaxis. Review daily and start the drug once bleeding has stopped.' };
  else if (i.hit) vte = { give: false, drug: 'A non-heparin agent (argatroban or fondaparinux) with the hematology team', why: 'Immune heparin-induced thrombocytopenia within 100 days, or circulating antibodies, contraindicates both enoxaparin and heparin.' };
  else if (i.crCl < 30) vte = { give: true, drug: `Enoxaparin 30 mg SC once daily (CrCl ${Math.round(i.crCl)} mL/min), or heparin 5000 units SC every 8-12 h`, why: 'The label halves the medical prophylaxis dose below a creatinine clearance of 30 mL/min. Unfractionated heparin needs no renal adjustment.' };
  else vte = { give: true, drug: i.kg > 100 ? 'Enoxaparin 40 mg SC every 12 h (practice in class III obesity; the label dose is 40 mg daily)' : 'Enoxaparin 40 mg SC once daily', why: 'SSC recommends drug prophylaxis, and LMWH over unfractionated heparin (both strong). PREVENT showed that adding pneumatic compression to the drug adds nothing: 3.9% vs 4.2% proximal DVT.' };
  if (i.epidural && vte.give) vte.why += ' An epidural catheter is in place, so time the doses with the anesthesia team: the boxed warning is spinal hematoma.';
  return { sup, vte };
}

export interface TransfuseIn { hb: number; platelets: number; inr: number; bleeding: boolean; procedure: 'none' | 'cvc' | 'lp' | 'surgery' | 'ir-high'; cardiac: boolean; acuteMi: boolean; brainInjury: boolean; child: boolean; cyanotic: boolean }
export function transfuse(i: TransfuseIn) {
  let rbcT = 7, rbcWhy = 'AABB 2023: transfuse below 7 g/dL in a stable hospitalized adult (strong, moderate certainty).';
  if (i.acuteMi) { rbcT = 10; rbcWhy = 'Acute myocardial infarction: AABB 2025 recommends a liberal strategy, transfusing below 10 g/dL (conditional). MINT found death or reinfarction in 16.9% with a restrictive threshold versus 14.5% with a liberal one (RR 1.15, CI 0.99-1.34); the point estimate, not statistical significance, drove the recommendation.'; }
  else if (i.brainInjury) { rbcT = 9; rbcWhy = 'Acute brain injury: TRAIN found fewer unfavourable neurological outcomes with a 9 g/dL trigger (62.6% vs 72.6%, P=.002). HEMOTION and SAHaRA pointed the same way without reaching significance.'; }
  else if (i.cardiac) { rbcT = 8; rbcWhy = 'Pre-existing cardiovascular disease or orthopedic surgery: AABB 2023 allows 8 g/dL, and 7.5 g/dL after cardiac surgery.'; }
  else if (i.child && i.cyanotic) { rbcT = 9; rbcWhy = 'Cyanotic heart disease: the restrictive 7 g/dL rule excludes these children. Single-ventricle palliation uses about 9 g/dL, uncorrected disease 7-9.'; }
  else if (i.child) { rbcT = 7; rbcWhy = 'TRIPICU: 7 g/dL was as safe as 9.5 g/dL in stable critically ill children, with 44% fewer transfusions and the same rate of new organ dysfunction (12% in both arms). Excludes hemoglobinopathy, cyanotic disease and severe hypoxemia.'; }
  const pltT = i.bleeding ? 50 : i.procedure === 'lp' ? 20 : i.procedure === 'ir-high' ? 50 : i.procedure === 'surgery' ? 50 : 10;
  const pltWhy = i.bleeding ? 'Active bleeding: keep platelets above 50 x10^3/uL, and above 100 for central nervous system bleeding.'
    : i.procedure === 'lp' ? 'AABB/ICTMG 2025: transfuse below 20 x10^3/uL before a lumbar puncture (strong recommendation).'
    : i.procedure === 'cvc' ? 'Central line at a compressible site: the 2025 threshold is 10 x10^3/uL. PACER withheld platelets between 10 and 50 and saw more grade 2-4 catheter bleeding (11.9% vs 4.8%), so 20 is also defensible.'
    : i.procedure === 'ir-high' ? 'High-risk interventional radiology: transfuse below 50 x10^3/uL.'
    : i.procedure === 'surgery' ? 'Major non-neuraxial surgery: transfuse below 50 x10^3/uL.'
    : 'Non-bleeding patient with no procedure: below 10 x10^3/uL.';
  return {
    rbc: { threshold: rbcT, transfuse: i.hb < rbcT, why: rbcWhy },
    plt: { threshold: pltT, transfuse: i.platelets < pltT, why: pltWhy },
    plasma: { transfuse: i.inr > 1.8 && (i.bleeding || i.procedure === 'surgery'), why: i.inr > 1.8 ? 'INR above about 1.8 with bleeding or surgery: plasma, or a prothrombin complex concentrate when a vitamin K antagonist is the cause. An abnormal INR on its own does not need plasma.' : 'The INR does not call for plasma; it predicts bleeding poorly, especially in liver disease.' },
  };
}

export interface AkiIn { creatinine: number; baseline: number; urineMlKgHr: number; urineHours: number; rrt: boolean; k: number; ph: number; overload: boolean; uremia: boolean; toxin: boolean; bun: number; oliguriaHours: number }
export function kdigo(i: AkiIn) {
  const ratio = i.baseline > 0 ? i.creatinine / i.baseline : 1;
  const rise = i.creatinine - i.baseline;
  let crStage = 0;
  if (i.creatinine >= 4.0 || ratio >= 3) crStage = 3;
  else if (ratio >= 2) crStage = 2;
  else if (ratio >= 1.5 || rise >= 0.3) crStage = 1;
  let uoStage = 0;
  if ((i.urineMlKgHr < 0.3 && i.urineHours >= 24) || (i.urineMlKgHr === 0 && i.urineHours >= 12)) uoStage = 3;
  else if (i.urineMlKgHr < 0.5 && i.urineHours >= 12) uoStage = 2;
  else if (i.urineMlKgHr < 0.5 && i.urineHours >= 6) uoStage = 1;
  const stage = Math.max(crStage, uoStage, i.rrt ? 3 : 0);
  const emergent = [i.k >= 6.5 && 'potassium 6.5 mmol/L or more', i.ph <= 7.15 && 'pH 7.15 or less', i.overload && 'refractory fluid overload with hypoxemia', i.uremia && 'uremic encephalopathy, pericarditis or bleeding', i.toxin && 'a dialysable poison'].filter(Boolean) as string[];
  const watch = [i.bun > 112 && 'blood urea nitrogen above 112 mg/dL', i.oliguriaHours > 72 && 'oliguria for more than 72 hours'].filter(Boolean) as string[];
  const verdict = emergent.length
    ? { tone: 'stop' as const, call: 'Start renal replacement now', why: `Emergent indication: ${emergent.join('; ')}. Indications of this kind mandated immediate therapy in both AKIKI and STARRT-AKI; the exact numbers used here (potassium 6.5 mmol/L, pH 7.15) are the thresholds in common use rather than trial criteria, and no trial has tested waiting past them.` }
    : watch.length
    ? { tone: 'warn' as const, call: 'Start renal replacement, do not wait longer', why: `${watch.join(' and ')}: AKIKI-2 showed that postponing beyond this point gave no extra RRT-free days and carried a higher 60-day mortality (HR 1.65, CI 1.09-2.50).` }
    : stage >= 2
    ? { tone: 'info' as const, call: 'Wait and watch', why: 'STARRT-AKI: starting within 12 h of stage 2-3 injury did not change 90-day mortality (43.9% vs 43.7%) and left more survivors dialysis-dependent (10.4% vs 6.0%). In AKIKI, 49% of the delayed arm never needed renal replacement at all.' }
    : { tone: 'ok' as const, call: 'No renal replacement', why: 'No emergent trigger and the injury is early: treat the cause, stop nephrotoxins, restore perfusion and recheck.' };
  return { stage, crStage, uoStage, ratio, verdict, emergent, watch };
}

/* ═════════ 9. Sepsis clock (the SSC 2026 bundle, scored) */

export interface ClockAction { id: string; label: string; minutes: number }
export const CLOCK_ITEMS: { id: string; label: string; dueMin: number; weight: number; strength: string; why: string }[] = [
  { id: 'cultures', label: 'Blood cultures before antibiotics', dueMin: 60, weight: 2, strength: 'good practice', why: 'Two sets before the first dose, as long as they do not delay it. An hour of antibiotics sterilizes about half the bottles.' },
  { id: 'abx', label: 'Broad-spectrum antimicrobials', dueMin: 60, weight: 4, strength: 'strong', why: 'Septic shock, and probable or definite sepsis: within 1 hour. Possible sepsis without shock: a time-limited work-up, then within 3 hours if infection still fits.' },
  { id: 'lactate', label: 'Lactate, then repeat it', dueMin: 60, weight: 1, strength: 'conditional', why: 'Measure it and repeat it to guide resuscitation. A lactate that keeps rising on treatment is the cue to re-examine the source.' },
  { id: 'fluid', label: 'Balanced crystalloid 30 mL/kg', dueMin: 180, weight: 3, strength: 'conditional', why: 'At least 30 mL/kg in the first 3 h for hypoperfusion or shock, by adjusted or ideal weight once BMI is above 30. Balanced fluid over saline since 2026.' },
  { id: 'pressor', label: 'Norepinephrine for MAP 65', dueMin: 120, weight: 3, strength: 'strong (the MAP target)', why: 'Start it peripherally rather than wait for central access. Target 65 mmHg, or 60-65 at age 65 and over.' },
  { id: 'source', label: 'Source control', dueMin: 360, weight: 3, strength: 'conditional', why: 'Ideally within 6 hours of diagnosis: drain the abscess, pull the line, decompress the obstructed kidney.' },
  { id: 'steroid', label: 'Hydrocortisone 200 mg/day', dueMin: 480, weight: 1, strength: 'conditional', why: 'Once norepinephrine or epinephrine reaches 0.25 mcg/kg/min, and at least 4 h after vasopressors started.' },
  { id: 'vaso', label: 'Add vasopressin 0.03 units/min', dueMin: 300, weight: 1, strength: 'conditional', why: 'Added while norepinephrine is escalating, to spare catecholamine dose.' },
];
export function clockScore(done: ClockAction[]) {
  let earned = 0, possible = 0;
  const rows = CLOCK_ITEMS.map((it) => {
    possible += it.weight;
    const hit = done.find((d) => d.id === it.id);
    const onTime = hit ? hit.minutes <= it.dueMin : false;
    if (onTime) earned += it.weight;
    else if (hit) earned += it.weight * 0.5;
    return { ...it, at: hit?.minutes ?? null, onTime };
  });
  return { rows, earned: Math.round(earned * 10) / 10, possible, pct: possible > 0 ? Math.round((earned / possible) * 100) : 0 };
}

/* ═════════ 10. Empiric regimen builder */

export type SepsisSource = 'lung' | 'urine' | 'abdomen' | 'skin' | 'cns' | 'line' | 'unknown';
export interface AbxIn { source: SepsisSource; mrsaRisk: boolean; pseudomonasRisk: boolean; fungalRisk: boolean; severeAllergy: boolean; child: boolean; weightKg: number; shock: boolean }
export interface AbxOut { regimen: { drug: string; dose: string; why: string }[]; sourceControl: string; stop: string[] }
export function empiric(i: AbxIn): AbxOut {
  const kg = clamp(i.weightKg, 2, 150);
  const mg = (perKg: number, max: number) => `${Math.round(Math.min(perKg * kg, max))} mg`;
  const r: AbxOut['regimen'] = [];
  const backbone = i.pseudomonasRisk || i.source === 'line'
    ? i.severeAllergy
      ? { drug: 'Aztreonam', dose: i.child ? `${mg(30, 2000)} IV every 8 h` : '2 g IV every 8 h', why: 'The antipseudomonal choice after anaphylaxis to a penicillin or cephalosporin (it shares a side chain with ceftazidime alone). It has no gram-positive activity, so pair it.' }
      : { drug: 'Cefepime (or piperacillin-tazobactam)', dose: i.child ? `${mg(50, 2000)} IV every 8 h (piperacillin-tazobactam ${mg(100, 4500)} every 8 h)` : '2 g IV every 8 h; piperacillin-tazobactam 4.5 g every 6 h', why: 'Pseudomonal cover is indicated: intravenous antibiotics in the last 90 days, structural lung disease, neutropenia, or a prior isolate.' }
    : i.source === 'cns'
    ? { drug: 'Ceftriaxone, meningeal dose', dose: i.child ? `${mg(50, 2000)} IV every 12 h` : '2 g IV every 12 h', why: 'Meningeal dosing for a central nervous system source; add ampicillin for Listeria at the extremes of age or with immunosuppression.' }
    : { drug: 'Ceftriaxone', dose: i.child ? `${mg(50, 2000)} IV every 12-24 h (100 mg/kg/day)` : '2 g IV once daily', why: 'Covers the usual community gram-negative organisms and pneumococcus when there is no resistance risk.' };
  r.push(backbone);
  if (i.source === 'abdomen' || i.source === 'cns' || (i.source === 'skin' && i.shock)) {
    if (!/piperacillin/i.test(backbone.drug) || i.source === 'cns') {
      r.push({ drug: 'Metronidazole', dose: i.child ? `${mg(10, 500)} IV every 8 h` : '500 mg IV every 8 h', why: 'SSC 2026 adds anaerobic cover only for a risk factor: an intra-abdominal or gynecologic source, necrotizing soft-tissue infection, head and neck infection, or a brain abscess or empyema.' });
    }
  }
  if (i.mrsaRisk || i.source === 'line' || (i.source === 'skin' && i.shock)) {
    r.push({ drug: 'Vancomycin', dose: i.child ? `${mg(20, 2000)} IV load, then area-under-curve dosing` : '25-30 mg/kg IV load, then AUC-guided (target AUC/MIC 400-600)', why: 'MRSA cover for a prior isolate, a high unit prevalence, a line infection or a necrotizing infection. Stop it at 48 h if cultures are negative; a negative nasal MRSA swab argues against MRSA pneumonia and is used the same way.' });
  }
  if (i.source === 'skin' && i.shock) r.push({ drug: 'Clindamycin', dose: i.child ? `${mg(13, 900)} IV every 8 h` : '900 mg IV every 8 h', why: 'Added to suppress toxin production in suspected streptococcal or staphylococcal toxic shock and in necrotizing fasciitis.' });
  if (i.fungalRisk) r.push({ drug: 'Echinocandin (micafungin)', dose: i.child ? `${mg(2, 100)} IV once daily` : '100 mg IV once daily', why: 'SSC 2026 suggests against routine empiric antifungals. Reserve them for a case-by-case risk: neutropenia, recent abdominal surgery with a leak, or a colonized line with candidemia risk.' });
  const sourceControl =
    i.source === 'abdomen' ? 'Image now, then drain or operate, ideally within 6 hours; percutaneous drainage first for a localized collection.'
    : i.source === 'line' ? 'Remove the catheter once alternative access exists: a confirmed line source is a strong recommendation to remove.'
    : i.source === 'urine' ? 'Relieve obstruction: a nephrostomy or stent for an obstructed infected kidney cannot wait for the antibiotics to work.'
    : i.source === 'skin' ? 'Explore surgically without delay if a necrotizing infection is possible; imaging must not hold up the knife.'
    : i.source === 'lung' ? 'Drain an empyema or a large parapneumonic effusion; otherwise there is nothing to cut.'
    : 'Hunt the source: examine everything, image what fits, and look at every line. Shock that will not settle usually means an undrained focus.';
  const stop = [
    'Narrow the regimen as soon as susceptibilities return (strong recommendation in 2026).',
    'Give beta-lactams as a prolonged infusion after the loading dose (strong in 2026; BLING III: 90-day death 24.9% vs 26.8% and more clinical cures).',
    'Shorter courses once the source is controlled: BALANCE made 7 days noninferior to 14 in bacteremia, and procalcitonin with clinical judgement helps stop (ADAPT-Sepsis saved 0.9 days).',
  ];
  return { regimen: r, sourceControl, stop };
}

/* ═════════ 11. Self-tests (the build fails if any is off) */

const s1 = sofa2({ pfRatio: 180, advSupport: true, ecmo: false, platelets: 90, bilirubin: 4.0, mapV: 62, neEpi: 0.3, otherPressor: false, dopamine: 0, mcs: false, noVasoAvailable: false, gcs: 11, delirium: false, creatinine: 2.4, urine: 'low12', rrt: false });
const p1 = phoenix({ ageMonths: 30, pf: 180, support: 'imv', vasoactives: 1, lactate: 6, mapV: 30, platelets: 80, inr: 1.5, dDimer: 1, fibrinogen: 200, gcs: 12, pupilsFixed: false });
const f1 = feeding({ kg: 70, cm: 175, male: true, icuDay: 5, refeedRisk: false, propofolMlPerHr: 0, formulaKcalPerMl: 1.5, proteinPerL: 63, neDose: 0 });
const r1 = pumpRate(pressorOf('norepinephrine'), 0.1, 80);
const k1 = kdigo({ creatinine: 2.6, baseline: 1.0, urineMlKgHr: 0.4, urineHours: 8, rrt: false, k: 5.0, ph: 7.3, overload: false, uremia: false, toxin: false, bun: 60, oliguriaHours: 20 });
const h1 = hemodynamics(presetOf('hemorrhagic').input);

export const TESTS: SelfTest[] = [
  ['MAP of 90/50 is 63.3 mmHg', map(90, 50), 63.33, 0.05],
  ['SVR with MAP 75, CVP 10 and CO 5 is 1040', svr(75, 10, 5), 1040, 1],
  ['Cardiac power with MAP 65 and CO 4.0 is 0.58 W', cpo(65, 4), 0.577, 0.01],
  ['30 mL/kg for a 70 kg adult is 2100 mL', fluidBolus(70, 175, true).mL, 2100, 0],
  ['30 mL/kg uses adjusted weight at BMI 41: 120 kg and 170 cm gives 2628 mL', fluidBolus(120, 170, true).mL, 2628, 2],
  ['Predicted body weight of a man 175 cm tall is 70.6 kg', pbw(175, true), 70.56, 0.05],
  ['SOFA-2 worked case totals 13', s1.total, 13, 0],
  ['SOFA-2 cardiovascular at 0.3 mcg/kg/min is 3', s1.parts.Cardiovascular, 3, 0],
  ['SOFA-2 respiration, PF 180 on advanced support, is 2', s1.parts.Respiration, 2, 0],
  ['Phoenix worked case totals 8', p1.total, 8, 0],
  ['Phoenix cardiovascular part is 4: one vasoactive, lactate 6, MAP 30 at age 2-5', p1.cv, 4, 0],
  ['Norepinephrine 0.1 mcg/kg/min at 80 kg from a 64 mcg/mL bag runs at 7.5 mL/h', r1.mlPerHour, 7.5, 0.05],
  ['Feeding: 70 kg on day 5 at 22 kcal/kg is 1540 kcal', f1.kcalGoal, 1540, 0],
  ['Feeding: 1540 kcal from 1.5 kcal/mL formula is 42.8 mL/h', f1.rate, 42.8, 0.2],
  ['Propofol at 20 mL/h carries 528 kcal a day', feeding({ kg: 70, cm: 175, male: true, icuDay: 5, refeedRisk: false, propofolMlPerHr: 20, formulaKcalPerMl: 1.5, proteinPerL: 63, neDose: 0 }).propofolKcal, 528, 0],
  ['KDIGO stage 2 from a creatinine 2.6 times baseline', k1.stage, 2, 0],
  ['ScvO2 with CO 5, Hb 10, SaO2 98 and VO2 250 is 61%', scvo2(5, 10, 98, 250), 60.7, 0.5],
  ['The class III hemorrhage preset gives a cardiac index below 2.2', h1.ci, 1.55, 0.45],
  ['Tamponade equalizes the filling pressures within 2 mmHg', Math.abs(hemodynamics(presetOf('tamponade').input).pawp - hemodynamics(presetOf('tamponade').input).cvp), 1, 1],
  ['Pulmonary embolism leaves CVP at least 2 mmHg above the wedge', hemodynamics(presetOf('pe').input).cvp - hemodynamics(presetOf('pe').input).pawp, 2.5, 2.4],
  ['The generated arterial trace stays inside its pressure bounds', Math.max(...arterialTrace({ hr: 120, sbp: 85, dbp: 55 }).map((p) => p[1])), 85, 2],
  ['Class III hemorrhage drives lactate above 4 mmol/L', h1.lactate, 5.5, 1.5],
  ['Class III hemorrhage narrows the pulse pressure below 25 mmHg', h1.sbp - h1.dbp, 16, 9],
  ['Septic shock keeps a normal-to-high ScvO2 while lactate rises', hemodynamics(presetOf('septic').input).scvo2V, 82, 8],
  ['A 120 kg, 170 cm adult is fed 12.5 kcal/kg of actual weight: 1500 kcal', feeding({ kg: 120, cm: 170, male: true, icuDay: 4, refeedRisk: false, propofolMlPerHr: 0, formulaKcalPerMl: 1.5, proteinPerL: 63, neDose: 0 }).kcalGoal, 1500, 0],
];
