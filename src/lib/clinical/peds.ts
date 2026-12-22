import type { SelfTest } from './types';

/* Pediatric domain math: bronchiolitis, croup and upper airway, PARDS, newborn lung.
   Every threshold is sourced in /mnt/project-files/pulmonary-critical-work/verified-peds.md.
   Waveforms and the two simulators are teaching models; their constants are marked "model". */

export const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
export const r1 = (v: number) => Math.round(v * 10) / 10;
export const r2 = (v: number) => Math.round(v * 100) / 100;

/** Small deterministic random generator (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ═════════════ Bronchiolitis ═════════════ */

/** Laminar resistance rises with 1/r^4 (Poiseuille). Returns resistance after edema / before. */
export function resistanceRatio(radiusMm: number, edemaMm: number, power: 4 | 5 = 4) {
  const r = clamp(radiusMm, 0.5, 20);
  const e = clamp(edemaMm, 0, r - 0.2);
  return Math.pow(r / (r - e), power);
}
/** Percent of the cross-section lost to edema. */
export const areaLoss = (radiusMm: number, edemaMm: number) => {
  const r = clamp(radiusMm, 0.5, 20);
  const e = clamp(edemaMm, 0, r - 0.2);
  return 100 * (1 - Math.pow((r - e) / r, 2));
};

export type BronchSupport = 'air' | 'low' | 'hfnc';
export interface BronchIn {
  ageWk: number; gestWk: number; spo2: number; rr: number; retractions: 0 | 1 | 2 | 3;
  flaring: boolean; grunting: boolean; apnea: boolean; drowsy: boolean; feedPct: number;
  comorbid: boolean; smoke: boolean; support: BronchSupport;
}
export type BronchPlace = 'home' | 'ward' | 'hfnc' | 'picu';
export interface BronchOut { place: BronchPlace; why: string[]; risks: string[]; o2Below: number; needsO2: boolean; hydration: string }
/** Rule set from PREDICT 2025 (R2, R7, R12b, R14, R18, R20) and AAP 2014. Not a validated score. */
export function bronch(i: BronchIn): BronchOut {
  const young = i.ageWk < 6;
  const o2Below = young || i.comorbid ? 92 : 90;
  const needsO2 = i.spo2 < o2Below;
  const risks: string[] = [];
  if (i.ageWk < 12) risks.push(`Age ${Math.round(i.ageWk)} weeks (under 12 weeks)`);
  if (i.gestWk < 37) risks.push(`Born at ${i.gestWk} weeks (under 37)`);
  if (i.comorbid) risks.push('Heart, chronic lung, neurologic, immune or genetic condition');
  if (i.smoke) risks.push('Tobacco smoke exposure');
  const why: string[] = [];
  let place: BronchPlace = 'home';
  if (i.apnea) why.push('Apnea');
  if (i.drowsy) why.push('Drowsy or exhausted');
  if (i.grunting && i.retractions === 3) why.push('Grunting with severe retractions');
  if (i.support === 'hfnc' && (needsO2 || i.retractions === 3)) why.push('Still failing on high flow');
  if (why.length) place = 'picu';
  else {
    if (i.support !== 'air' && needsO2) why.push(`SpO2 ${i.spo2}% despite low-flow oxygen`);
    if (i.retractions === 3) why.push('Severe work of breathing');
    if (i.grunting) why.push('Grunting');
    if (i.support === 'hfnc') why.push('Already on high flow and holding');
    if (why.length) place = 'hfnc';
    else {
      if (needsO2) why.push(`SpO2 ${i.spo2}% is below ${o2Below}%: start low-flow oxygen`);
      if (i.support === 'low') why.push('Needs oxygen to hold saturation');
      if (i.feedPct < 50) why.push(`Feeding ${i.feedPct}% of usual (needs at least half)`);
      if (i.retractions === 2 && (risks.length > 0 || i.flaring)) why.push('Moderate distress plus a risk factor or flaring');
      if (young && i.retractions >= 1) why.push('Under 6 weeks old with respiratory distress: watch for apnea');
      if (why.length) place = 'ward';
      else {
        why.push('Mild to moderate, stable effort');
        why.push(`SpO2 ${i.spo2}% in room air`);
        why.push(`Feeding ${i.feedPct}% of usual`);
      }
    }
  }
  const hydration = place === 'picu'
    ? 'IV isotonic fluid with glucose; continuous NG feeds only if stable on CPAP.'
    : i.feedPct < 50 || i.rr > 70
      ? 'NG feeds first (higher first-try success than IV); isotonic IV fluid with glucose if NG fails.'
      : 'Small, frequent oral feeds.';
  return { place, why, risks, o2Below, needsO2, hydration };
}

/** HFNC starting flow, L/min. 2 L/kg/min to 12 kg, then fixed bands (PARIS 2 and Queensland). */
export function hfncFlow(weightKg: number) {
  const w = clamp(weightKg, 1.5, 80);
  if (w <= 12) return Math.round(2 * w * 2) / 2;
  if (w < 16) return 30;
  if (w <= 30) return 35;
  if (w <= 50) return 40;
  return 50;
}
export interface Cannula { size: string; lo: number; hi: number; max: number }
/** Optiflow Junior 2 sizes, manufacturer weight guide and maximum flow. */
export const CANNULAS: Cannula[] = [
  { size: 'XS', lo: 0.5, hi: 2.5, max: 8 }, { size: 'S', lo: 0.9, hi: 4, max: 9 }, { size: 'M', lo: 1, hi: 10, max: 10 },
  { size: 'L', lo: 3, hi: 20, max: 23 }, { size: 'XL', lo: 5, hi: 30, max: 25 },
];
export const cannulasFor = (weightKg: number, flow: number) => CANNULAS.filter((c) => weightKg >= c.lo && weightKg <= c.hi && flow <= c.max);
/** Response at 60 min: responders drop both HR and RR; non-responders do not (Mayfield 2014). 5% margin ignores counting noise (tool choice). */
export function hfncResponse(hr0: number, hr1: number, rr0: number, rr1: number, fio2: number, spo2: number) {
  const dHr = hr0 > 0 ? (100 * (hr0 - hr1)) / hr0 : 0;
  const dRr = rr0 > 0 ? (100 * (rr0 - rr1)) / rr0 : 0;
  const flags: string[] = [];
  if (dHr < 5) flags.push('Heart rate has not fallen');
  if (dRr < 5) flags.push('Respiratory rate has not fallen');
  if (fio2 > 0.4) flags.push('FiO2 above 0.40');
  if (spo2 < 90) flags.push('SpO2 below 90%');
  const failing = (dHr < 5 && dRr < 5) || fio2 > 0.4 || spo2 < 90;
  return { dHr: r1(dHr), dRr: r1(dRr), flags, state: failing ? 'failing' as const : flags.length ? 'partial' as const : 'responding' as const };
}

export type MatVax = 'none' | 'under14' | 'over14';
export interface RsvIn { ageMo: number; month: number; weightKg: number; mat: MatVax; highRisk: boolean; had: boolean }
export interface RsvOut { give: 'now' | 'later' | 'no'; title: string; why: string; nirsevimab?: number; clesrovimab?: number; ageAtSeason: number }
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const nirsevimabDose = (weightKg: number, secondSeason = false) => (secondSeason ? 200 : weightKg < 5 ? 50 : 100);
const inWindow = (m: number) => m >= 10 || m <= 3;
/** CDC and AAP 2026-27 rules for most of the continental US (October to March window). */
export function rsvPlan(i: RsvIn): RsvOut {
  const m = Math.round(clamp(i.month, 1, 12));
  const age = clamp(i.ageMo, 0, 30);
  const wait = inWindow(m) ? 0 : 10 - m;
  const at = age + wait;
  const base = { ageAtSeason: at };
  if (at >= 20) return { ...base, give: 'no', title: 'No RSV antibody', why: 'Not recommended from 20 months of age.' };
  if (i.had && wait === 0) return { ...base, give: 'no', title: 'Already protected this season', why: 'One dose per season. An extra dose is given only after cardiopulmonary bypass surgery.' };
  if (at >= 8) {
    if (!i.highRisk) return { ...base, give: 'no', title: 'No RSV antibody', why: 'From 8 months only children at high risk of severe RSV get a second-season dose.' };
    return wait === 0
      ? { ...base, give: 'now', title: 'Nirsevimab 200 mg now', why: 'High-risk child 8 to 19 months entering a second season: two 100 mg injections, any weight. Clesrovimab is not licensed in the US for this.', nirsevimab: 200 }
      : { ...base, give: 'later', title: 'Nirsevimab 200 mg in October', why: `High-risk child who will be ${Math.round(at)} months old when the window opens.`, nirsevimab: 200 };
  }
  if (i.mat === 'over14') return { ...base, give: 'no', title: 'Covered by the maternal vaccine', why: 'Born 14 or more days after maternal RSVpreF: antibody not needed, except in rare cases such as bypass surgery or likely poor antibody transfer.' };
  const d = nirsevimabDose(i.weightKg);
  const reason = i.mat === 'under14' ? 'Born less than 14 days after the maternal vaccine: not enough antibody crossed.' : 'Mother not vaccinated, or status unknown.';
  return wait === 0
    ? { ...base, give: 'now', title: `Nirsevimab ${d} mg or clesrovimab 105 mg now`, why: `${reason} ${age < 0.3 ? 'Newborn in season: within 1 week of birth, ideally before discharge.' : 'Give one dose at this visit.'}`, nirsevimab: d, clesrovimab: 105 }
    : { ...base, give: 'later', title: 'Plan one dose in October', why: `${reason} Weigh again then: nirsevimab 50 mg under 5 kg, 100 mg from 5 kg, or clesrovimab 105 mg at any weight.`, clesrovimab: 105 };
}
/** Maternal RSVpreF (Abrysvo) 2026-27: one dose at 32 0/7 to 36 6/7 weeks, September 1 to March 1, never repeated in a later pregnancy. */
export function matVaxOk(gestWk: number, month: number, prior: boolean) {
  const g = gestWk >= 32 && gestWk < 37;
  const s = month >= 9 || month <= 2;
  return { ok: g && s && !prior, g, s };
}

/* ═════════════ Croup and the upper airway ═════════════ */
export interface Westley { loc: 0 | 5; cyan: 0 | 4 | 5; stridor: 0 | 1 | 2; air: 0 | 1 | 2; retr: 0 | 1 | 2 | 3 }
export const westleyTotal = (w: Westley) => w.loc + w.cyan + w.stridor + w.air + w.retr;
export type CroupBand = 'mild' | 'moderate' | 'severe' | 'impending';
export const croupBand = (t: number): CroupBand => (t <= 2 ? 'mild' : t <= 7 ? 'moderate' : t <= 11 ? 'severe' : 'impending');
/** Dexamethasone for croup, mg, capped at 12 mg (AFP 2026, RCH). */
export function dexCroup(weightKg: number, mgPerKg = 0.6) {
  const raw = clamp(weightKg, 2, 90) * clamp(mgPerKg, 0.15, 0.6);
  return { raw: r2(raw), mg: r2(Math.min(12, raw)), capped: raw > 12 };
}
/** Nebulized epinephrine by weight: racemic 2.25% 0.05 mL/kg max 0.5 mL; L-epinephrine 1 mg/mL 0.5 mL/kg max 5 mL. */
export function epiNeb(weightKg: number) {
  const w = clamp(weightKg, 2, 90);
  return { racemic: r2(Math.min(0.5, 0.05 * w)), lepi: r1(Math.min(5, 0.5 * w)), capped: w >= 10 };
}
/** Prevertebral soft-tissue upper limits on a true lateral neck film, mm. */
export const prevertebralWide = (c2: number, c6: number, child: boolean) => ({ c2: c2 > 7, c6: c6 > (child ? 14 : 22) });

export type Phase = 'insp' | 'biph' | 'exp';
export type Voice = 'normal' | 'muffled' | 'hoarse' | 'weak' | 'none';
export type Onset = 'sudden' | 'hours' | 'days' | 'weeks';
export type AgeBand = 'neonate' | 'infant' | 'toddler' | 'older';
export interface StridorIn { phase: Phase; voice: Voice; bark: boolean; drool: boolean; fever: 'no' | 'low' | 'high'; toxic: boolean; onset: Onset; age: AgeBand; positional: boolean; urticaria: boolean }
export type DxId = 'croup' | 'epi' | 'trach' | 'rpa' | 'pta' | 'fb' | 'mal' | 'vcp' | 'sgs' | 'ana';
/** Pattern match, 0 to 100. Weights are a teaching device, not a validated score. */
const DX_RULES: Record<DxId, (i: StridorIn) => number[]> = {
  croup: (i) => [i.bark ? 4 : -2, i.voice === 'hoarse' ? 2 : 0, i.phase !== 'exp' ? 1 : -2, i.fever === 'low' ? 1 : 0, i.onset === 'days' ? 2 : i.onset === 'hours' ? 1 : -3, i.age === 'toddler' ? 2 : i.age === 'infant' ? 1 : -2, i.drool ? -4 : 0, i.toxic ? -4 : 0, i.urticaria ? -4 : 0],
  epi: (i) => [i.drool ? 4 : -2, i.voice === 'muffled' ? 3 : 0, i.bark ? -4 : 1, i.fever === 'high' ? 2 : -2, i.toxic ? 2 : 0, i.onset === 'hours' ? 2 : -1, i.phase === 'insp' ? 1 : 0, i.age === 'neonate' ? -3 : 0],
  trach: (i) => [i.toxic ? 4 : -3, i.fever === 'high' ? 2 : -2, i.phase === 'biph' ? 2 : 0, i.bark ? 2 : 0, i.voice === 'hoarse' ? 1 : 0, i.drool ? -2 : 1, i.onset === 'days' ? 2 : 0],
  rpa: (i) => [i.drool ? 2 : 0, i.voice === 'muffled' ? 2 : 0, i.fever === 'high' ? 2 : i.fever === 'low' ? 1 : -2, i.onset === 'days' ? 3 : -2, i.age === 'toddler' ? 2 : i.age === 'infant' ? 1 : 0, i.bark ? -4 : 0, i.phase === 'insp' ? 1 : 0],
  pta: (i) => [i.voice === 'muffled' ? 3 : -2, i.drool ? 2 : 0, i.age === 'older' ? 3 : -4, i.fever !== 'no' ? 1 : -1, i.onset === 'days' ? 2 : 0, i.bark ? -4 : 0],
  fb: (i) => [i.onset === 'sudden' ? 5 : -3, i.fever === 'no' ? 2 : -2, i.age === 'toddler' ? 2 : i.age === 'infant' ? 1 : i.age === 'neonate' ? -3 : 0, i.phase !== 'insp' ? 1 : 0, i.voice === 'none' ? 2 : 0, i.urticaria ? -4 : 0],
  mal: (i) => [i.positional ? 4 : -2, i.phase === 'insp' ? 2 : -2, i.fever === 'no' ? 1 : -2, i.onset === 'weeks' ? 3 : -4, i.age === 'neonate' || i.age === 'infant' ? 2 : -4, i.voice === 'normal' ? 1 : -1],
  vcp: (i) => [i.voice === 'weak' ? 5 : -1, i.phase === 'biph' ? 2 : 0, i.onset === 'weeks' ? 2 : -3, i.age === 'neonate' || i.age === 'infant' ? 2 : -1, i.fever === 'no' ? 1 : -2],
  sgs: (i) => [i.phase === 'biph' ? 4 : -2, i.onset === 'weeks' ? 3 : -3, i.voice === 'normal' ? 1 : 0, i.fever === 'no' ? 1 : -2, i.positional ? -2 : 1, i.age === 'infant' ? 1 : 0],
  ana: (i) => [i.urticaria ? 7 : -5, i.onset === 'sudden' ? 3 : i.onset === 'hours' ? 1 : -4, i.fever === 'no' ? 1 : -2, i.voice === 'hoarse' ? 1 : 0],
};
const DX_MAX: Record<DxId, number> = { croup: 12, epi: 15, trach: 14, rpa: 12, pta: 11, fb: 12, mal: 13, vcp: 12, sgs: 11, ana: 12 };
export function stridorRank(i: StridorIn) {
  return (Object.keys(DX_RULES) as DxId[])
    .map((id) => ({ id, fit: Math.round(clamp((100 * DX_RULES[id](i).reduce((a, b) => a + b, 0)) / DX_MAX[id], 0, 100)) }))
    .sort((a, b) => b.fit - a.fit || a.id.localeCompare(b.id));
}

/* ═════════════ Pediatric respiratory failure ═════════════ */
/** Oxygenation index: MAP (cm H2O) x FiO2 (fraction) x 100 / PaO2 (mmHg). */
export const oi = (map: number, fio2: number, pao2: number) => (pao2 > 0 ? (map * fio2 * 100) / pao2 : 0);
/** Oxygen saturation index: MAP x FiO2 x 100 / SpO2 (valid when SpO2 is 97% or lower). */
export const osi = (map: number, fio2: number, spo2: number) => (spo2 > 0 ? (map * fio2 * 100) / spo2 : 0);

export type PSupport = 'imv' | 'mask' | 'nasal' | 'low';
export interface PardsIn { support: PSupport; map: number; fio2: number; useAbg: boolean; pao2: number; spo2: number; ageY: number; flow: number; weightKg: number }
export type PardsCat = 'severe' | 'mildmod' | 'niv-severe' | 'niv-mildmod' | 'possible' | 'risk' | 'none' | 'invalid';
export interface PardsOut { cat: PardsCat; metric: string; value: number; line: string; pf: number; sf: number }
export const riskFlow = (ageY: number) => (ageY < 1 ? 2 : ageY < 6 ? 4 : ageY <= 10 ? 6 : 8);
/** PALICC-2 (2023), oxygenation arm only; timing, imaging and edema criteria are checked separately. */
export function pards(i: PardsIn): PardsOut {
  const f = clamp(i.fio2, 0.21, 1);
  const pf = i.pao2 / f;
  const sf = i.spo2 / f;
  const satOk = i.spo2 <= 97;
  const g = { pf: Math.round(pf), sf: Math.round(sf) };
  if (!i.useAbg && !satOk) return { ...g, cat: 'invalid', metric: 'SpO2', value: i.spo2, line: 'SpO2 above 97%: lower FiO2 until SpO2 is 88 to 97%, then recalculate, or use a PaO2.' };
  if (i.support === 'imv') {
    const v = i.useAbg ? oi(i.map, f, i.pao2) : osi(i.map, f, i.spo2);
    const lo = i.useAbg ? 4 : 5;
    const hi = i.useAbg ? 16 : 12;
    const metric = i.useAbg ? 'OI' : 'OSI';
    if (v >= hi) return { ...g, cat: 'severe', metric, value: r1(v), line: `${metric} ${hi} or more = severe PARDS.` };
    if (v >= lo) return { ...g, cat: 'mildmod', metric, value: r1(v), line: `${metric} ${lo} to under ${hi} = mild/moderate PARDS.` };
    return { ...g, cat: f > 0.21 ? 'risk' : 'none', metric, value: r1(v), line: `${metric} under ${lo}: ${f > 0.21 ? 'at risk for PARDS while on extra oxygen.' : 'PARDS threshold not met.'}` };
  }
  const ratio = i.useAbg ? pf : sf;
  const name = i.useAbg ? 'PaO2/FiO2' : 'SpO2/FiO2';
  const cut = i.useAbg ? 300 : 250;
  const sev = i.useAbg ? 100 : 150;
  if (i.support === 'mask') {
    if (i.map < 5) return { ...g, cat: f > 0.21 ? 'risk' : 'none', metric: name, value: Math.round(ratio), line: 'CPAP or PEEP must be at least 5 cm H2O before NIV-PARDS can be called.' };
    if (ratio <= sev) return { ...g, cat: 'niv-severe', metric: name, value: Math.round(ratio), line: `${name} ${sev} or less on a full face mask = severe NIV-PARDS.` };
    if (ratio <= cut) return { ...g, cat: 'niv-mildmod', metric: name, value: Math.round(ratio), line: `${name} ${cut} or less on a full face mask = mild/moderate NIV-PARDS.` };
    return { ...g, cat: f > 0.21 ? 'risk' : 'none', metric: name, value: Math.round(ratio), line: `${name} above ${cut}: threshold not met.` };
  }
  if (i.support === 'nasal') {
    const enough = i.flow >= 30 || i.flow >= 1.5 * i.weightKg;
    if (enough && ratio <= cut) return { ...g, cat: 'possible', metric: name, value: Math.round(ratio), line: `Nasal support with ${name} ${cut} or less = possible PARDS. Treat it like PARDS.` };
    return { ...g, cat: f > 0.21 ? 'risk' : 'none', metric: name, value: Math.round(ratio), line: enough ? `${name} above ${cut}: threshold not met.` : 'High flow counts from 1.5 L/kg/min or 30 L/min.' };
  }
  const o = f * i.flow;
  const need = riskFlow(i.ageY);
  return { ...g, cat: o >= need ? 'risk' : 'none', metric: 'FiO2 x flow', value: r1(o), line: `${r1(o)} L/min of oxygen; at risk from ${need} L/min at this age.` };
}

/* Vital signs by age (Red Cross PALS 2025, awake) */
export interface VitalBand { label: string; toY: number; rr: [number, number]; hr: [number, number]; sbp: [number, number] }
export const VITALS: VitalBand[] = [
  { label: 'Neonate', toY: 1 / 12, rr: [35, 55], hr: [100, 205], sbp: [67, 84] },
  { label: 'Infant', toY: 1, rr: [30, 53], hr: [100, 180], sbp: [72, 104] },
  { label: 'Toddler (1-2 y)', toY: 3, rr: [22, 37], hr: [98, 140], sbp: [86, 106] },
  { label: 'Preschool (3-5 y)', toY: 6, rr: [20, 29], hr: [80, 120], sbp: [89, 112] },
  { label: 'School age (6-12 y)', toY: 13, rr: [18, 25], hr: [75, 118], sbp: [97, 120] },
  { label: 'Adolescent (13-17 y)', toY: 99, rr: [12, 20], hr: [60, 100], sbp: [110, 131] },
];
export const vitalBand = (ageY: number) => VITALS.find((v) => ageY < v.toY) ?? VITALS[VITALS.length - 1];
/** Systolic pressure below which the child is hypotensive, mmHg. */
export function hypotension(ageY: number) {
  const a = clamp(ageY, 0, 18);
  if (a < 1 / 12) return 60;
  if (a < 1) return 70;
  if (a <= 10) return Math.round(70 + 2 * Math.floor(a));
  return 90;
}
export type RespState = 'normal' | 'distress' | 'failure';
export interface VitalsIn { ageY: number; rr: number; hr: number; sbp: number; effort: 0 | 1 | 2 | 3; mental: 'alert' | 'agitated' | 'drowsy'; airEntry: 'good' | 'poor'; spo2OnO2: number }
export function respState(i: VitalsIn): { state: RespState; why: string[] } {
  const b = vitalBand(i.ageY);
  const fail: string[] = [];
  if (i.mental === 'drowsy') fail.push('Drowsy: carbon dioxide or hypoxemia is reaching the brain');
  if (i.airEntry === 'poor') fail.push('Poor air entry: little gas is moving');
  if (i.rr < b.rr[0] && i.effort > 0) fail.push('Rate falling below normal while still working: tiring, not improving');
  if (i.hr < b.hr[0]) fail.push('Bradycardia: a late sign of hypoxemia');
  if (i.spo2OnO2 < 90) fail.push('SpO2 below 90% despite oxygen');
  if (fail.length) return { state: 'failure', why: fail };
  const d: string[] = [];
  if (i.rr > b.rr[1]) d.push(`Rate above ${b.rr[1]} for age`);
  if (i.effort > 0) d.push('Increased work of breathing');
  if (i.hr > b.hr[1]) d.push(`Heart rate above ${b.hr[1]} for age`);
  if (i.mental === 'agitated') d.push('Agitated');
  return d.length ? { state: 'distress', why: d } : { state: 'normal', why: ['Rate, effort, air entry and alertness fit the age'] };
}

/* Tube size and depth */
export const cuffedTube = (ageY: number) => Math.round((3.5 + clamp(ageY, 1, 14) / 4) * 2) / 2;
export const uncuffedTube = (ageY: number) => Math.round((4 + clamp(ageY, 1, 14) / 4) * 2) / 2;
/** Newborn tube: size by weight, depth at the lip by the NRP-style weight table (MSD Manual). */
export function neoTube(weightKg: number) {
  const w = clamp(weightKg, 0.4, 5);
  const size = w < 1 ? 2.5 : w <= 2 ? 3 : 3.5;
  const T: [number, number][] = [[0.65, 5.5], [0.85, 6], [1.05, 6.5], [1.45, 7], [1.85, 7.5], [2.45, 8], [3.15, 8.5], [99, 9]];
  return { size, depth: (T.find(([k]) => w <= k) ?? T[T.length - 1])[1], rule6: r1(w + 6) };
}

/* Ventilator model: one compartment, volume control with square flow, passive exhalation */
export type LungType = 'normal' | 'pards' | 'obstructive';
/** Model constants per kg: compliance mL/cm H2O/kg and expiratory time constant (s). Illustrative, not patient data. */
export const LUNGS: Record<LungType, { c: number; tau: number; label: string }> = {
  normal: { c: 1, tau: 0.25, label: 'Normal lungs' },
  pards: { c: 0.45, tau: 0.15, label: 'PARDS' },
  obstructive: { c: 0.9, tau: 0.75, label: 'Asthma or bronchiolitis' },
};
export interface VentSet { vtKg: number; rate: number; ti: number; peep: number }
export function ventMech(l: LungType, s: VentSet) {
  const { c, tau } = LUNGS[l];
  const cycle = 60 / clamp(s.rate, 5, 80);
  const ti = clamp(s.ti, 0.2, cycle * 0.8);
  const te = cycle - ti;
  const k = Math.exp(-te / tau);
  const trapped = (s.vtKg * k) / (1 - k); // mL/kg above FRC at end-expiration
  const autoPeep = trapped / c;
  const dp = s.vtKg / c;
  const plat = s.peep + autoPeep + dp;
  return { cycle, ti, te, k, trapped: r1(trapped), autoPeep: r1(autoPeep), dp: r1(dp), plat: r1(plat), ie: r1(te / ti), emptied: Math.round(100 * (1 - k)), mv: Math.round(s.vtKg * s.rate) };
}
/** Volume above FRC (mL/kg) over two breaths, for the scalar. */
export function ventVolume(l: LungType, s: VentSet, n = 160): [number, number][] {
  const { tau } = LUNGS[l];
  const m = ventMech(l, s);
  const v0 = m.trapped;
  const out: [number, number][] = [];
  for (let j = 0; j <= n; j++) {
    const t = (2 * m.cycle * j) / n;
    const x = t % m.cycle;
    const v = x <= m.ti ? v0 + (s.vtKg * x) / m.ti : (v0 + s.vtKg) * Math.exp(-(x - m.ti) / tau);
    out.push([t, v]);
  }
  return out;
}
export const LUNG_LIMITS: Record<LungType, { plat: number; dp: number }> = {
  normal: { plat: 28, dp: 10 }, pards: { plat: 28, dp: 15 }, obstructive: { plat: 30, dp: 15 },
};
/** New rate for a PaCO2 goal with tidal volume unchanged (CO2 clearance proportional to minute ventilation). */
export const rateForCo2 = (rate: number, paco2: number, goal: number) => Math.round(clamp((rate * paco2) / Math.max(20, goal), 5, 80));
/** ARDSNet lower PEEP/higher FiO2 table: lowest PEEP for the FiO2. */
export function lowPeep(fio2: number) {
  const f = Math.round(clamp(fio2, 0.21, 1) * 10) / 10;
  const T: Record<string, number> = { '0.2': 5, '0.3': 5, '0.4': 5, '0.5': 8, '0.6': 10, '0.7': 10, '0.8': 14, '0.9': 14, '1': 18 };
  return T[String(f)] ?? 5;
}

/* Work-of-breathing simulator: 3-year-old, 14 kg, pneumonia. Teaching model. */
export type SimSupport = 'nc' | 'hfnc' | 'cpap' | 'bipap' | 'imv';
export const SIM_RELIEF: Record<SimSupport, { effort: number; ox: number; label: string }> = {
  nc: { effort: 0, ox: 0, label: 'Nasal cannula' }, hfnc: { effort: 15, ox: 6, label: 'High flow 30 L/min' },
  cpap: { effort: 28, ox: 14, label: 'CPAP 6 to 8' }, bipap: { effort: 38, ox: 16, label: 'BiPAP' }, imv: { effort: 100, ox: 26, label: 'Intubated' },
};
export type SimCourse = 'mild' | 'moderate' | 'severe';
const COURSE: Record<SimCourse, { peak: number; tPeak: number }> = { mild: { peak: 48, tPeak: 8 }, moderate: { peak: 74, tPeak: 12 }, severe: { peak: 112, tPeak: 16 } };
/** Disease load over time in hours (model units, 0 to about 112). */
export const simLoad = (c: SimCourse, h: number) => {
  const { peak, tPeak } = COURSE[c];
  const start = 34;
  return h <= tPeak ? start + (peak - start) * (h / tPeak) : Math.max(8, peak * Math.exp(-(h - tPeak) / 16));
};
export interface SimPoint { h: number; support: SimSupport; fio2: number; wob: number; rr: number; hr: number; spo2: number; sf: number; fatigue: number }
export function simStep(c: SimCourse, h: number, support: SimSupport, fio2: number, prevFatigue: number): SimPoint {
  const load = simLoad(c, h);
  const s = SIM_RELIEF[support];
  const wob = Math.round(clamp(load - s.effort, 0, 100));
  const fatigue = support === 'imv' ? 0 : clamp(prevFatigue + (wob > 55 ? (wob - 55) / 2 : -8), 0, 100);
  const tired = fatigue > 45;
  const f = clamp(fio2, 0.21, 1);
  const rr = support === 'imv' ? 25 : Math.round(tired ? 24 - (fatigue - 45) / 8 : 26 + wob * 0.42);
  const hr = Math.round(clamp(112 + wob * 0.62 + (tired ? 10 : 0), 90, 200));
  const shunt = clamp(load - s.ox * 1.3 + (tired ? 18 : 0), 0, 120);
  const spo2 = Math.round(clamp(99.4 - shunt * 0.26 + (f - 0.21) * 30 * (1 - shunt / 190), 62, 100));
  return { h, support, fio2: f, wob, rr, hr, spo2, sf: Math.round(spo2 / f), fatigue: Math.round(fatigue) };
}

/* ═════════════ Newborn lung ═════════════ */
/** Hemoglobin saturation from PO2 (Severinghaus 1979), percent. */
export const sat = (po2: number) => { const p = Math.max(1, po2); return 100 / (23400 / (p * p * p + 150 * p) + 1); };
/** Inverse of sat by bisection, mmHg. */
export function po2FromSat(s: number) {
  const t = clamp(s, 5, 99.7);
  let lo = 1; let hi = 600;
  for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (sat(mid) < t) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

export interface RdsIn { gaWk: number; weightKg: number; cpap: number; fio2: number; ageH: number; intubated: boolean; lusPoor: boolean }
export interface RdsOut { give: boolean; route: 'LISA' | 'tube' | 'none'; reason: string; doseMg: number; volMl: number; repeatMg: number; repeatMl: number; maxMl: number; startFio2: string; caffeine: boolean; cafLoad: number; cafMaint: [number, number]; raiseCpap: boolean }
/** European consensus, 2025 update. */
export function rdsPlan(i: RdsIn): RdsOut {
  const w = clamp(i.weightKg, 0.4, 5);
  const startFio2 = i.gaWk < 29 ? '0.60' : i.gaWk < 32 ? '0.30 or more' : '0.21';
  const thr = i.fio2 >= 0.3 && i.cpap >= 6;
  let give = false; let reason: string; let raiseCpap = false;
  if (i.intubated && i.gaWk < 32) { give = true; reason = 'Under 32 weeks and intubated for stabilization: give surfactant as soon as possible.'; }
  else if (thr) { give = true; reason = `FiO2 ${i.fio2.toFixed(2)} on ${i.cpap} cm H2O meets the threshold (0.30 or more with mean pressure of 6 or more).`; }
  else if (i.lusPoor) { give = true; reason = 'Lung ultrasound shows poor aeration: this is an accepted trigger, even before FiO2 reaches 0.30.'; }
  else if (i.gaWk < 28 && i.ageH <= 1 && i.fio2 > 0.21) { give = true; reason = 'Under 28 weeks with early signs in the first hour: selective early surfactant can be considered (grade B2).'; }
  else if (i.fio2 >= 0.3) { raiseCpap = true; reason = `FiO2 is ${i.fio2.toFixed(2)} but CPAP is only ${i.cpap}: go to 6 to 8 cm H2O first, then reassess.`; }
  else reason = 'Below the threshold: stay on CPAP and recheck FiO2 and effort often.';
  return {
    give, route: give ? (i.intubated ? 'tube' : 'LISA') : 'none', reason, raiseCpap,
    doseMg: Math.round(200 * w), volMl: r2(2.5 * w), repeatMg: Math.round(100 * w), repeatMl: r2(1.25 * w), maxMl: r2(5 * w),
    startFio2, caffeine: i.gaWk < 32, cafLoad: r1(20 * w), cafMaint: [r1(5 * w), r1(10 * w)],
  };
}

export type PphnMode = 'pphn' | 'closed' | 'tga' | 'arch';
export interface PphnOut { pre: number; post: number; gap: number; pao2: number; oi: number; ductRL: number; pfoRL: number; sev: string }
/** Shunt model: PVR/SVR ratio above 1 drives right-to-left flow at the foramen ovale and duct. Saturations are mixed by flow. */
export function pphnLab(mode: PphnMode, ratio: number, map: number, fio2: number): PphnOut {
  const q = clamp(ratio, 0.3, 2);
  const f = clamp(fio2, 0.21, 1);
  const pv = clamp(91 + 9 * f, 90, 99.5); // pulmonary venous saturation, model
  const mv = 58; // mixed venous saturation, model
  const over = clamp(q - 0.8, 0, 1.2);
  const pfo = mode === 'arch' ? 0.02 : clamp(over * 0.35 + (mode === 'closed' ? over * 0.12 : 0), 0, 0.6);
  const duct = mode === 'closed' ? 0 : mode === 'arch' ? 0.85 : clamp((q - 0.95) * 0.75, 0, 0.7);
  let pre: number; let post: number;
  if (mode === 'tga') {
    // Aorta arises from the right ventricle; the pulmonary artery carries oxygenated blood.
    pre = mv + (pv - mv) * 0.35;
    post = pre * (1 - duct) + pv * duct;
  } else {
    pre = pv * (1 - pfo) + mv * pfo;
    post = pre * (1 - duct) + (mode === 'arch' ? 74 : mv) * duct;
  }
  const pao2 = po2FromSat(post);
  const o = oi(clamp(map, 3, 40), f, pao2);
  return { pre: Math.round(pre), post: Math.round(post), gap: Math.round(pre) - Math.round(post), pao2: Math.round(pao2), oi: r1(o), ductRL: duct, pfoRL: pfo, sev: o > 40 ? 'very severe' : o > 25 ? 'severe' : o > 15 ? 'moderate' : 'mild' };
}

/** Pre-ductal SpO2 target by minute after birth (AHA/AAP 2025: rows at 2, 3, 4, 5 and 10 min; linear between 5 and 10). */
export function nrpTarget(min: number): [number, number] {
  const m = clamp(min, 2, 10);
  const lo = m <= 5 ? 65 + 5 * (m - 2) : 80 + (m - 5);
  const hi = m <= 5 ? 70 + 5 * (m - 2) : 85 + 2 * (m - 5);
  return [r1(lo), r1(hi)];
}
export const nrpFio2 = (gaWk: number) => (gaWk >= 35 ? '0.21' : gaWk >= 32 ? '0.21 to 0.30' : '0.30 to 1.00');

export type Cchd = 'pass' | 'repeat' | 'fail';
/** AAP 2025 algorithm: both sites 95% or more and difference 3% or less to pass; under 90% at either site fails at once; one repeat only. */
export function cchd(hand: number, foot: number, attempt: 1 | 2): { result: Cchd; why: string } {
  const gap = Math.abs(hand - foot);
  if (hand < 90 || foot < 90) return { result: 'fail', why: 'Under 90% at either site fails at once, on any attempt.' };
  if (hand >= 95 && foot >= 95 && gap <= 3) return { result: 'pass', why: `Both sites 95% or more and ${gap} points apart (3 or less).` };
  const r = gap > 3 ? `The sites differ by ${gap} points (more than 3).` : 'At least one site is 90 to 94%.';
  return attempt === 1 ? { result: 'repeat', why: `${r} Repeat once in 1 hour.` } : { result: 'fail', why: `${r} This is the second screen, so it counts as a fail.` };
}
/** Bronchopulmonary dysplasia grade at 36 weeks PMA (Jensen 2019). */
export const bpdGrade = (s: 'air' | 'ncLow' | 'ncHigh' | 'nippv' | 'imv') => ({ air: 0, ncLow: 1, ncHigh: 2, nippv: 2, imv: 3 }[s]);

/* ═════════════ Self-tests (hand-worked) ═════════════ */
const wEx: Westley = { loc: 0, cyan: 0, stridor: 2, air: 1, retr: 2 };
const bEx: BronchIn = { ageWk: 20, gestWk: 40, spo2: 95, rr: 50, retractions: 1, flaring: false, grunting: false, apnea: false, drowsy: false, feedPct: 80, comorbid: false, smoke: false, support: 'air' };
const PL: Record<BronchPlace, number> = { home: 0, ward: 1, hfnc: 2, picu: 3 };
const CC: Record<Cchd, number> = { pass: 0, repeat: 1, fail: 2 };
const sEx: StridorIn = { phase: 'insp', voice: 'hoarse', bark: true, drool: false, fever: 'low', toxic: false, onset: 'days', age: 'toddler', positional: false, urticaria: false };
export const TESTS: SelfTest[] = [
  ['Infant airway r 2 mm with 1 mm edema: 16x', resistanceRatio(2, 1), 16, 1e-9],
  ['Adult airway r 4 mm with 1 mm edema: 3.16x', resistanceRatio(4, 1), 3.1605, 0.001],
  ['Infant area loss 75%', areaLoss(2, 1), 75, 1e-9],
  ['Westley 2 + 1 + 2 = 5', westleyTotal(wEx), 5, 0],
  ['Westley maximum 17', westleyTotal({ loc: 5, cyan: 5, stridor: 2, air: 2, retr: 3 }), 17, 0],
  ['Dexamethasone 0.6 x 12 kg = 7.2 mg', dexCroup(12).mg, 7.2, 1e-9],
  ['Dexamethasone 30 kg capped at 12 mg', dexCroup(30).mg, 12, 0],
  ['Racemic epinephrine 8 kg = 0.4 mL', epiNeb(8).racemic, 0.4, 1e-9],
  ['L-epinephrine 14 kg capped at 5 mL', epiNeb(14).lepi, 5, 0],
  ['OI: 15 x 0.6 x 100 / 60 = 15', oi(15, 0.6, 60), 15, 1e-9],
  ['OSI: 15 x 0.6 x 100 / 90 = 10', osi(15, 0.6, 90), 10, 1e-9],
  ['Nirsevimab 4.2 kg = 50 mg', nirsevimabDose(4.2), 50, 0],
  ['Nirsevimab 5 kg = 100 mg', nirsevimabDose(5), 100, 0],
  ['RSV: born Nov, unvaccinated mother, 3.2 kg gives 50 mg now', rsvPlan({ ageMo: 0, month: 11, weightKg: 3.2, mat: 'none', highRisk: false, had: false }).nirsevimab ?? 0, 50, 0],
  ['RSV: high-risk 14-month-old in October 200 mg', rsvPlan({ ageMo: 14, month: 10, weightKg: 9, mat: 'none', highRisk: true, had: false }).nirsevimab ?? 0, 200, 0],
  ['HFNC 6 kg = 12 L/min', hfncFlow(6), 12, 0],
  ['Bronchiolitis: well 20-week-old goes home', PL[bronch(bEx).place], 0, 0],
  ['Bronchiolitis: apnea goes to PICU', PL[bronch({ ...bEx, apnea: true }).place], 3, 0],
  ['Bronchiolitis: feeding 40% goes to ward', PL[bronch({ ...bEx, feedPct: 40 }).place], 1, 0],
  ['Hypotension at 4 y = 78 mmHg', hypotension(4), 78, 0],
  ['Cuffed tube at 4 y = 4.5', cuffedTube(4), 4.5, 0],
  ['PARDS: OI 16 is severe', pards({ support: 'imv', map: 16, fio2: 0.6, useAbg: true, pao2: 60, spo2: 90, ageY: 3, flow: 0, weightKg: 14 }).cat === 'severe' ? 1 : 0, 1, 0],
  ['PARDS: HFNC S/F 180 is possible PARDS', pards({ support: 'nasal', map: 0, fio2: 0.5, useAbg: false, pao2: 60, spo2: 90, ageY: 3, flow: 28, weightKg: 14 }).cat === 'possible' ? 1 : 0, 1, 0],
  ['Vent: PARDS 6 mL/kg at 0.45 mL/cm H2O/kg = 13.3 driving pressure', ventMech('pards', { vtKg: 6, rate: 30, ti: 0.7, peep: 8 }).dp, 13.3, 0.05],
  ['Poractant 200 mg/kg x 1.2 kg = 240 mg', rdsPlan({ gaWk: 29, weightKg: 1.2, cpap: 7, fio2: 0.35, ageH: 2, intubated: false, lusPoor: false }).doseMg, 240, 0],
  ['Poractant volume 1.2 kg = 3 mL', rdsPlan({ gaWk: 29, weightKg: 1.2, cpap: 7, fio2: 0.35, ageH: 2, intubated: false, lusPoor: false }).volMl, 3, 1e-9],
  ['Saturation at PO2 27 mmHg about 50%', sat(27), 50, 1.5],
  ['SpO2 target at 3 min starts at 70%', nrpTarget(3)[0], 70, 0],
  ['CCHD 97/96 passes', CC[cchd(97, 96, 1).result], 0, 0],
  ['CCHD 99/95 repeats (4-point gap)', CC[cchd(99, 95, 1).result], 1, 0],
  ['CCHD 94/96 on second screen fails', CC[cchd(94, 96, 2).result], 2, 0],
  ['Stridor: bark, hoarse, low fever, days, toddler ranks croup first', stridorRank(sEx)[0].id === 'croup' ? 1 : 0, 1, 0],
  ['Newborn tube 1.2 kg: 3.0 mm', neoTube(1.2).size, 3, 0],
  ['Newborn tube depth 1.2 kg: 7 cm', neoTube(1.2).depth, 7, 0],
];
