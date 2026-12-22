import type { SelfTest } from './types';

/* Domain gas: respiratory failure, blood gases, oxygen and noninvasive support. Pure functions only.
   Checked facts: /mnt/project-files/pulmonary-critical-work/verified-gas.md */

export const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
export const round = (v: number, d = 0) => { const k = 10 ** d; return Math.round(v * k) / k; };

/* ═════════════ 1. Alveolar gas */

/** Barometric pressure (mmHg) at an altitude in metres: international standard atmosphere. */
export const patmAt = (m: number) => 760 * (1 - 2.25577e-5 * clamp(m, 0, 9000)) ** 5.25588;
export const pio2 = (fio2: number, patm: number) => fio2 * (patm - 47);
export const pAO2 = (fio2: number, patm: number, paco2: number, r = 0.8) => Math.max(0, pio2(fio2, patm) - paco2 / r);
/** Upper limit of the normal A-a gradient on room air. */
export const aaExpected = (age: number) => age / 4 + 4;

export interface AlvIn { fio2: number; patm: number; paco2: number; pao2: number; age: number; r: number }
export type HypoxMech = 'none' | 'low-pio2' | 'hypovent' | 'hypovent-plus' | 'shunt' | 'mismatch' | 'impossible';
export function alveolar(i: AlvIn) {
  const PI = pio2(i.fio2, i.patm);
  const PA = pAO2(i.fio2, i.patm, i.paco2, i.r);
  const grad = PA - i.pao2;
  const expected = aaExpected(i.age);
  const roomAir = i.fio2 <= 0.215;
  const pf = i.pao2 / i.fio2;
  const lowPi = PI < 135;
  /** On oxygen the age rule no longer applies: use P/F and call the lung abnormal when P/F is under 300. */
  const wide = roomAir ? grad > expected : pf < 300;
  const hypercapnia = i.paco2 > 45;
  const hypoxemia = i.pao2 < 80 || (!roomAir && pf < 300);
  let mech: HypoxMech;
  if (grad < -5) mech = 'impossible';
  else if (hypercapnia && !wide && hypoxemia) mech = 'hypovent';
  else if (hypercapnia && wide) mech = 'hypovent-plus';
  else if (!wide && lowPi && roomAir) mech = 'low-pio2';
  else if (wide && !roomAir && i.fio2 >= 0.5 && pf < 200) mech = 'shunt';
  else if (wide) mech = 'mismatch';
  else mech = 'none';
  const type = i.pao2 < 60 && i.paco2 > 45 ? 'both' : i.pao2 < 60 ? 'type1' : i.paco2 > 45 ? 'type2' : 'none';
  return { PI, PA, grad, expected, roomAir, pf, wide, hypercapnia, hypoxemia, lowPi, mech, type };
}

/* ═════════════ 2. Oxyhemoglobin curve (Dash 2016: P50 shifts and variable Hill coefficient) */

export interface OdcCond { pH: number; pco2: number; temp: number; dpg: number }
export const STD: OdcCond = { pH: 7.4, pco2: 40, temp: 37, dpg: 4.65 };
const P50S = 26.8;
/** Red cell pH from plasma pH. */
const pHrbc = (p: number) => 0.795 * p + 1.357;
export function p50(c: OdcCond) {
  const dH = pHrbc(c.pH) - pHrbc(7.4);
  const dC = c.pco2 - 40;
  const dD = (c.dpg - 4.65) / 1000;
  const dT = c.temp - 37;
  const fH = (P50S - 25.535 * dH + 10.646 * dH ** 2 - 1.764 * dH ** 3) / P50S;
  const fC = (P50S + 0.1273 * dC + 1.083e-4 * dC ** 2) / P50S;
  const fD = (P50S + 795.63 * dD - 19660.89 * dD ** 2) / P50S;
  const fT = (P50S + 1.435 * dT + 0.04163 * dT ** 2 + 6.86e-4 * dT ** 3) / P50S;
  return clamp(P50S * fH * fC * fD * fT, 8, 80);
}
/** Saturation (0-1) at a PO2, for a given P50. */
export function so2(po2: number, p = P50S) {
  if (po2 <= 0) return 0;
  const n = 2.82 - 1.2 * 10 ** (-po2 / 29.25);
  const x = (po2 / p) ** n;
  return x / (1 + x);
}
/** Oxygen content, mL/dL. cohb and methb are fractions that carry no oxygen. */
export const cao2 = (hb: number, sat: number, po2: number) => 1.34 * hb * sat + 0.003 * po2;
/** Carbon monoxide shifts the remaining curve left; teaching scaling: P50 falls in proportion to the bound fraction. */
export const p50WithCO = (p: number, cohb: number, methb: number) => clamp(p * (1 - 0.8 * (cohb + methb)), 8, 80);
/** What a two-wavelength pulse oximeter shows: COHb counts as oxyhemoglobin; metHb pulls the reading to 85%. */
export function spo2Shown(functional: number, cohb: number, methb: number) {
  const hbo2 = functional * (1 - cohb - methb);
  const base = clamp((hbo2 + cohb) / Math.max(0.01, 1 - methb), 0, 1);
  const w = clamp(methb / 0.35, 0, 1);
  return base * (1 - w) + 0.85 * w;
}
/** Oxygen delivery mL/min from cardiac output L/min and content mL/dL. */
export const do2 = (co: number, content: number) => co * content * 10;
/** PO2 that gives a content (bisection). */
export function po2OfContent(content: number, hb: number, p = P50S) {
  let lo = 0, hi = 800;
  for (let k = 0; k < 44; k++) { const m = (lo + hi) / 2; if (cao2(hb, so2(m, p), m) < content) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/* ═════════════ 3. V/Q lab: up to three units plus a 2% anatomical shunt, steady state by mass balance */

export interface VqUnit { v: number; q: number }
export interface VqIn { units: VqUnit[]; fio2: number; hb: number; co: number; va: number; vo2: number; vco2: number; patm?: number }
export interface VqUnitOut { vq: number; po2: number; pco2: number; sat: number; fq: number; fv: number }
export interface VqOut { units: VqUnitOut[]; pao2: number; paco2: number; sao2: number; cao2: number; cvo2: number; svo2: number; admix: number; deadFrac: number; failed: boolean; cvco2: number; pvo2: number; pvco2: number }
const K = 8.63;
/** Teaching CO2 curve: linear in PCO2 with a Haldane term (48 mL/dL at 40 mmHg, 97.5% saturation). */
const cco2 = (p: number, sat: number) => 48 + 0.5 * (p - 40) + 5.5 * (0.975 - sat);
const pco2Of = (c: number, sat: number) => 40 + (c - 48 - 5.5 * (0.975 - sat)) / 0.5;
const ANAT = 0.02;

function solveUnit(vq: number, PI: number, cv: number, cvc: number, hb: number, pvo2: number, pvco2: number, svo2: number) {
  if (vq <= 1e-4) return { po2: pvo2, pco2: pvco2, sat: svo2 };
  if (vq >= 1e3) return { po2: PI, pco2: 0, sat: so2(PI) };
  // O2: (V/Q)(PI - PA) = K (Cc - Cv); the left side falls and the right side rises with PA
  let lo = 0, hi = PI;
  for (let k = 0; k < 40; k++) {
    const m = (lo + hi) / 2;
    if (vq * (PI - m) > K * (cao2(hb, so2(m), m) - cv)) lo = m; else hi = m;
  }
  const po2 = (lo + hi) / 2;
  const sat = so2(po2);
  // CO2: (V/Q) PA = K (Cv - Cc)
  const pco2 = clamp((K * (cvc - 48 - 5.5 * (0.975 - sat) + 20)) / (vq + K * 0.5), 0, 200);
  return { po2, pco2, sat };
}

export function vqLab(i: VqIn): VqOut {
  const PI = pio2(i.fio2, i.patm ?? 760);
  const sv = i.units.reduce((a, u) => a + u.v, 0);
  const sq = i.units.reduce((a, u) => a + u.q, 0);
  const n = i.units.length;
  const fv = i.units.map((u) => (sv > 0 ? u.v / sv : 0));
  const fq = i.units.map((u) => (sq > 0 ? u.q / sq : 1 / n));
  const cap = i.co * (1 - ANAT);
  const vqs = i.units.map((_, k) => { const V = fv[k] * i.va, Q = fq[k] * cap; return Q <= 1e-6 ? (V <= 1e-6 ? 0 : 1e6) : V / Q; });
  const dO = i.vo2 / (i.co * 10), dC = i.vco2 / (i.co * 10);
  let cv = 14.5, cvc = 52, svo2 = 0.75, pvo2 = 40, pvco2 = 46;
  let outs = vqs.map(() => ({ po2: 100, pco2: 40, sat: 0.975 }));
  let ca = 19.5, cac = 48;
  let failed = false;
  for (let it = 0; it < 90; it++) {
    outs = vqs.map((r) => solveUnit(r, PI, cv, cvc, i.hb, pvo2, pvco2, svo2));
    let o = ANAT * cv, c = ANAT * cvc;
    outs.forEach((u, k) => { const w = (1 - ANAT) * fq[k]; o += w * (vqs[k] <= 1e-4 ? cv : cao2(i.hb, u.sat, u.po2)); c += w * (vqs[k] <= 1e-4 ? cvc : cco2(u.pco2, u.sat)); });
    ca = o; cac = c;
    const nv = ca - dO, nc = cac + dC;
    failed = nv < 1.5 || nc > 110;
    const ncv = clamp(nv, 1.5, 60), ncc = clamp(nc, 10, 110);
    const move = Math.abs(ncv - cv) + Math.abs(ncc - cvc);
    cv = cv + 0.7 * (ncv - cv); cvc = cvc + 0.7 * (ncc - cvc);
    pvo2 = po2OfContent(cv, i.hb); svo2 = so2(pvo2); pvco2 = clamp(pco2Of(cvc, svo2), 0, 200);
    if (move < 1e-4) break;
  }
  const pao2 = po2OfContent(ca, i.hb);
  const sao2 = so2(pao2);
  const paco2 = clamp(pco2Of(cac, sao2), 0, 200);
  const PA = Math.max(1, PI - paco2 / 0.8);
  const cc = cao2(i.hb, so2(PA), PA);
  const admix = clamp((cc - ca) / Math.max(0.5, cc - cv), 0, 1);
  // Enghoff-type alveolar dead space: (PaCO2 - mixed alveolar PCO2)/PaCO2
  const mixedA = outs.reduce((a, u, k) => a + fv[k] * (vqs[k] >= 1e3 ? 0 : u.pco2), 0);
  const deadFrac = paco2 > 0 ? clamp((paco2 - mixedA) / paco2, 0, 1) : 0;
  return {
    units: outs.map((u, k) => ({ vq: vqs[k], po2: u.po2, pco2: u.pco2, sat: u.sat, fq: fq[k], fv: fv[k] })),
    pao2, paco2, sao2, cao2: ca, cvo2: cv, svo2, admix, deadFrac, failed, cvco2: cvc, pvo2, pvco2,
  };
}
/** The V/Q line: alveolar PO2 and PCO2 for V/Q from 0 (mixed venous) to infinity (inspired gas), at fixed mixed venous blood. */
export function vqLine(o: VqOut, fio2: number, hb: number, patm = 760): [number, number][] {
  const PI = pio2(fio2, patm);
  const pts: [number, number][] = [[o.pvo2, o.pvco2]];
  for (let k = 0; k <= 40; k++) {
    const u = solveUnit(10 ** (-1.6 + (k / 40) * 3.6), PI, o.cvo2, o.cvco2, hb, o.pvo2, o.pvco2, o.svo2);
    pts.push([u.po2, u.pco2]);
  }
  pts.push([PI, 0]);
  return pts;
}
/** Alveolar ventilation that restores PaCO2 40, limited to 2-20 L/min. */
export function vaForNormalCO2(i: VqIn) {
  let lo = 2, hi = 20;
  for (let k = 0; k < 16; k++) { const m = (lo + hi) / 2; if (vqLab({ ...i, va: m }).paco2 > 40) lo = m; else hi = m; }
  return round((lo + hi) / 2, 1);
}
/** PaO2 on an iso-shunt line: shunt fraction s, PaCO2 40, a-v difference 5 mL/dL. */
export function isoShunt(s: number, fio2: number, hb: number, avd = 5, patm = 760) {
  const PA = pAO2(fio2, patm, 40);
  const cc = cao2(hb, so2(PA), PA);
  const ca = cc - (s / Math.max(0.05, 1 - s)) * avd;
  return po2OfContent(Math.max(0.5, ca), hb);
}

/* ═════════════ 4. Acid-base */

/** [H+] nmol/L from pH. */
export const hOf = (pH: number) => 10 ** (9 - pH);
export const hco3Of = (pH: number, pco2: number) => (24 * pco2) / hOf(pH);
export const phOf = (pco2: number, hco3: number) => 9 - Math.log10((24 * pco2) / Math.max(0.5, hco3));
export const pco2FromPh = (pH: number, hco3: number) => (hOf(pH) * hco3) / 24;
export const winters = (hco3: number) => 1.5 * hco3 + 8;
export const metAlkPco2 = (hco3: number) => Math.min(55, 0.7 * hco3 + 20);
export const acuteHco3 = (pco2: number) => (pco2 >= 40 ? 24 + 0.1 * (pco2 - 40) : 24 - 0.2 * (40 - pco2));
export const chronicHco3 = (pco2: number) => (pco2 >= 40 ? 24 + 0.35 * (pco2 - 40) : 24 - 0.41 * (40 - pco2));
export const anionGap = (na: number, cl: number, hco3: number) => na - cl - hco3;
export const agCorrected = (ag: number, alb: number) => ag + 2.5 * (4 - alb);
export const osmCalc = (na: number, bun: number, glu: number, etoh: number) => 2 * na + bun / 2.8 + glu / 18 + etoh / 3.7;
/** Standard base excess (Van Slyke form for extracellular fluid). */
export const sbe = (pH: number, hco3: number) => 0.93 * (hco3 - 24.4 + 14.8 * (pH - 7.4));

export type Disorder = 'metac' | 'metalk' | 'respac' | 'respalk';
export const DIS_NAME: Record<Disorder, string> = { metac: 'metabolic acidosis', metalk: 'metabolic alkalosis', respac: 'respiratory acidosis', respalk: 'respiratory alkalosis' };
export type Timing = 'acute' | 'chronic' | 'acute-on-chronic' | '';
export interface AbgIn { pH: number; pco2: number; hco3: number; na: number; cl: number; alb: number; agUpper?: number }
export interface AbgOut {
  hCalc: number; hco3Calc: number; diff: number; consistent: 'yes' | 'near' | 'no';
  state: 'acidemia' | 'alkalemia' | 'normal'; primary: Disorder | null; timing: Timing;
  expLo: number; expHi: number; expVar: 'PaCO2' | 'HCO3' | ''; expRule: string; compText: string;
  second: Disorder | null; ag: number; agc: number; agHigh: boolean; delta: number | null; deltaText: string;
  all: Disorder[]; gapAcidosis: boolean; nonGap: boolean; label: string;
}
export function readAbg(i: AbgIn): AbgOut {
  const up = i.agUpper ?? 12;
  const hco3Calc = hco3Of(i.pH, i.pco2);
  const diff = i.hco3 - hco3Calc;
  const consistent = Math.abs(diff) <= 2 ? 'yes' : Math.abs(diff) <= 3 ? 'near' : 'no';
  const P = i.pco2, H = i.hco3;
  const state = i.pH < 7.35 ? 'acidemia' : i.pH > 7.45 ? 'alkalemia' : 'normal';
  const hiP = P > 45, loP = P < 35, hiH = H > 26, loH = H < 22;
  let primary: Disorder | null = null;
  let second: Disorder | null = null;
  if (state === 'acidemia') {
    if (loH && hiP) { primary = 'metac'; second = 'respac'; }
    else if (loH) primary = 'metac';
    else if (hiP) primary = 'respac';
    else primary = (P - 40) / 5 > (24 - H) / 2 ? 'respac' : 'metac';
  } else if (state === 'alkalemia') {
    if (hiH && loP) { primary = 'metalk'; second = 'respalk'; }
    else if (hiH) primary = 'metalk';
    else if (loP) primary = 'respalk';
    else primary = (40 - P) / 5 > (H - 24) / 2 ? 'respalk' : 'metalk';
  } else if (hiP && hiH) primary = i.pH < 7.4 ? 'respac' : 'metalk';
  else if (loP && loH) primary = i.pH < 7.4 ? 'metac' : 'respalk';

  let expLo = NaN, expHi = NaN, expVar: AbgOut['expVar'] = '', expRule = '', compText = '', timing: Timing = '';
  if (primary === 'metac') {
    const e = winters(H); expLo = e - 2; expHi = e + 2; expVar = 'PaCO2'; expRule = `1.5 x ${round(H, 1)} + 8 = ${round(e, 1)} +/- 2`;
    if (P > expHi + 0.5) { second = 'respac'; compText = 'PaCO2 is higher than expected: breathing is not keeping up. Added respiratory acidosis.'; }
    else if (P < expLo - 0.5) { second = 'respalk'; compText = 'PaCO2 is lower than expected: a separate drive to breathe. Added respiratory alkalosis.'; }
    else compText = 'PaCO2 sits in the expected band: appropriate respiratory compensation.';
  } else if (primary === 'metalk') {
    const e = metAlkPco2(H); expLo = e - 5; expHi = Math.min(60, e + 5); expVar = 'PaCO2'; expRule = `0.7 x ${round(H, 1)} + 20 = ${round(e, 1)} +/- 5 (rarely above 55)`;
    if (P > expHi + 0.5) { second = 'respac'; compText = 'PaCO2 is higher than compensation allows: added respiratory acidosis.'; }
    else if (P < expLo - 0.5) { second = 'respalk'; compText = 'PaCO2 is lower than expected: added respiratory alkalosis.'; }
    else compText = 'PaCO2 sits in the expected band: appropriate hypoventilation.';
  } else if (primary === 'respac' || primary === 'respalk') {
    const a = acuteHco3(P), c = chronicHco3(P);
    const lo = Math.min(a, c), hi = Math.max(a, c);
    expLo = lo - 2; expHi = hi + 2; expVar = 'HCO3';
    expRule = primary === 'respac' ? `acute ${round(a, 1)}, chronic ${round(c, 1)}` : `acute ${round(a, 1)}, chronic ${round(c, 1)}`;
    if (H < expLo) { second = 'metac'; compText = 'HCO3 is lower than even the matching compensation: added metabolic acidosis.'; }
    else if (H > expHi) { second = 'metalk'; compText = 'HCO3 is higher than full renal compensation: added metabolic alkalosis.'; }
    else {
      const f = Math.abs(c - a) < 1 ? 0 : clamp((H - a) / (c - a), 0, 1);
      timing = f < 0.34 ? 'acute' : f > 0.75 ? 'chronic' : 'acute-on-chronic';
      compText = timing === 'acute' ? 'HCO3 has moved only as far as blood buffers take it: acute (no renal response yet).'
        : timing === 'chronic' ? 'HCO3 has moved as far as the kidneys take it: chronic, 3-5 days or more.'
          : 'HCO3 sits between the acute and chronic lines: acute-on-chronic, or an acute change caught part way.';
    }
  }
  const ag = anionGap(i.na, i.cl, H);
  const agc = agCorrected(ag, i.alb);
  const agHigh = agc > up;
  const all: Disorder[] = [];
  if (primary) all.push(primary);
  if (second && !all.includes(second)) all.push(second);
  let delta: number | null = null, deltaText = '', gapAcidosis = false, nonGap = false;
  if (agHigh) {
    gapAcidosis = true;
    const dH = 24 - H;
    if (dH >= 1) {
      delta = (agc - up) / dH;
      deltaText = delta < 0.4 ? 'Below 0.4: HCO3 fell far more than the gap rose, so most of the acidosis is non-gap.'
        : delta < 0.8 ? '0.4 to 0.8: gap and non-gap acidosis together.'
          : delta <= 2 ? '0.8 to 2.0: a pure high-gap acidosis.'
            : 'Above 2.0: HCO3 is higher than the gap predicts, so a metabolic alkalosis (or a high baseline HCO3) is hidden.';
      if (delta < 0.8) nonGap = true;
      if (delta > 2 && !all.includes('metalk')) all.push('metalk');
    } else {
      deltaText = 'The gap is raised but HCO3 is not low: a gap acidosis is hidden behind a metabolic alkalosis (or a chronically high HCO3).';
      if (!all.includes('metalk') && primary !== 'respac') all.push('metalk');
    }
    if (!all.includes('metac')) all.push('metac');
  } else if (all.includes('metac')) nonGap = true;
  const names = all.map((d) => {
    if (d === 'metac') return gapAcidosis && nonGap ? 'gap plus non-gap metabolic acidosis' : gapAcidosis ? 'high-gap metabolic acidosis' : 'normal-gap metabolic acidosis';
    if ((d === 'respac' || d === 'respalk') && d === primary && timing) return `${timing} ${DIS_NAME[d]}`;
    return DIS_NAME[d];
  });
  const label = names.length ? names.join(' + ') : 'No acid-base disorder by these numbers';
  return { hCalc: hOf(i.pH), hco3Calc, diff, consistent, state, primary, timing, expLo, expHi, expVar, expRule, compText, second, ag, agc, agHigh, delta, deltaText, all, gapAcidosis, nonGap, label };
}

/* Seeded gases for the drill */
export type DrillKind = 'dka' | 'diarrhea' | 'vomit' | 'opioid' | 'copd' | 'aecopd' | 'panic' | 'altitude' | 'salicylate' | 'dkavomit' | 'arrest' | 'copddiuretic';
export interface DrillCase { kind: DrillKind; stem: string; answer: string; pH: number; pco2: number; hco3: number; na: number; cl: number; alb: number }
const KINDS: DrillKind[] = ['dka', 'diarrhea', 'vomit', 'opioid', 'copd', 'aecopd', 'panic', 'altitude', 'salicylate', 'dkavomit', 'arrest', 'copddiuretic'];
export const DRILL_LABEL: Record<DrillKind, string> = {
  dka: 'High-gap metabolic acidosis, compensated', diarrhea: 'Normal-gap metabolic acidosis, compensated', vomit: 'Metabolic alkalosis, compensated',
  opioid: 'Acute respiratory acidosis', copd: 'Chronic respiratory acidosis', aecopd: 'Acute-on-chronic respiratory acidosis',
  panic: 'Acute respiratory alkalosis', altitude: 'Chronic respiratory alkalosis', salicylate: 'High-gap metabolic acidosis + respiratory alkalosis',
  dkavomit: 'High-gap metabolic acidosis + metabolic alkalosis', arrest: 'High-gap metabolic acidosis + respiratory acidosis', copddiuretic: 'Respiratory acidosis + metabolic alkalosis',
};
export function rng(seed: number) { let s = (Math.floor(Math.abs(seed)) * 2654435761 + 12345) % 4294967296; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
export function drill(seed: number): DrillCase {
  const r = rng(seed + 1);
  for (let k = 0; k < 4; k++) r();
  const u = (a: number, b: number) => a + (b - a) * r();
  const kind = KINDS[Math.floor(r() * KINDS.length) % KINDS.length];
  let P = 40, H = 24, gap = u(7, 10), stem = '', alb = 4;
  const na = Math.round(u(136, 142));
  switch (kind) {
    case 'dka': H = u(6, 14); P = winters(H) + u(-1, 1); gap = 10 + (24 - H) * u(1, 1.2) + 2; stem = 'A 9-year-old with 3 weeks of thirst and weight loss breathes deeply and smells of ketones.'; break;
    case 'diarrhea': H = u(10, 17); P = winters(H) + u(-1, 1); stem = 'A 4-year-old has had 6 days of watery diarrhea.'; break;
    case 'vomit': H = u(33, 42); P = 0.7 * H + 20 + u(-2, 2); stem = 'A 5-week-old boy has had a week of projectile nonbilious vomiting.'; break;
    case 'opioid': P = u(62, 85); H = acuteHco3(P) + u(-0.6, 0.6); stem = 'A 24-year-old is found with pinpoint pupils, breathing 6 times a minute.'; break;
    case 'copd': P = u(56, 70); H = chronicHco3(P) + u(-0.5, 1); stem = 'A 71-year-old with severe COPD attends a stable clinic visit.'; break;
    case 'aecopd': P = u(68, 86); H = acuteHco3(P) + 0.55 * (chronicHco3(P) - acuteHco3(P)); stem = 'A 68-year-old with COPD has 3 days of worse breathlessness and is now drowsy.'; break;
    case 'panic': P = u(20, 28); H = acuteHco3(P) + u(-0.3, 0.5); stem = 'A 27-year-old has had sudden breathlessness and chest pain for 40 minutes.'; break;
    case 'altitude': P = u(22, 28); H = chronicHco3(P) + u(-0.5, 0.3); stem = 'A healthy trekker has spent 10 days above 4,500 m.'; break;
    case 'salicylate': H = u(11, 16); P = winters(H) - u(6, 9); gap = 12 + (24 - H) * u(1, 1.2); stem = 'A 16-year-old took a bottle of tablets 8 hours ago: tinnitus, vomiting, RR 34.'; break;
    case 'dkavomit': H = u(18, 21); P = winters(H) + u(-1, 1); gap = 12 + (24 - H) * u(2.6, 3.2) + 1; stem = 'A 31-year-old with type 1 diabetes has vomited for 2 days and has ketones of 6 mmol/L.'; break;
    case 'arrest': H = u(9, 14); P = u(52, 66); gap = 12 + (24 - H) * u(1, 1.2); stem = 'A 58-year-old is intubated after a 12-minute cardiac arrest.'; break;
    default: P = u(58, 72); H = chronicHco3(P) + u(5, 9); stem = 'A 74-year-old with chronic hypercapnia takes a high-dose loop diuretic for edema.';
  }
  H = Math.round(H); P = Math.round(P);
  if (kind === 'dka' && r() > 0.6) { alb = 2.6; gap -= 2.5 * 1.4; }
  const pH = round(phOf(P, H), 2);
  return { kind, stem, answer: DRILL_LABEL[kind], pH, pco2: P, hco3: H, na, cl: Math.round(na - H - gap), alb };
}
/** Four answer options, the right one included, in a seeded order. */
export function drillOptions(c: DrillCase, seed: number): string[] {
  const r = rng(seed * 7 + 3);
  const near: Partial<Record<DrillKind, DrillKind[]>> = {
    dka: ['salicylate', 'arrest', 'diarrhea'], diarrhea: ['dka', 'altitude', 'arrest'], vomit: ['copddiuretic', 'copd', 'altitude'], opioid: ['copd', 'aecopd', 'arrest'],
    copd: ['opioid', 'aecopd', 'copddiuretic'], aecopd: ['opioid', 'copd', 'copddiuretic'], panic: ['altitude', 'salicylate', 'vomit'], altitude: ['panic', 'diarrhea', 'salicylate'],
    salicylate: ['dka', 'altitude', 'arrest'], dkavomit: ['dka', 'diarrhea', 'salicylate'], arrest: ['dka', 'opioid', 'salicylate'], copddiuretic: ['copd', 'vomit', 'aecopd'],
  };
  const opts = [c.kind, ...(near[c.kind] ?? [])].map((k) => DRILL_LABEL[k]);
  for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
  return opts;
}
/** Does the reader agree with the generator? Used by the self-test. */
export function drillAgrees(seed: number) {
  const c = drill(seed);
  const a = readAbg(c);
  const has = (d: Disorder) => a.all.includes(d);
  switch (c.kind) {
    case 'dka': return a.all.length === 1 && a.gapAcidosis && !a.nonGap && has('metac');
    case 'diarrhea': return a.all.length === 1 && !a.gapAcidosis && has('metac');
    case 'vomit': return a.all.length === 1 && has('metalk');
    case 'opioid': return a.all.length === 1 && has('respac') && a.timing === 'acute';
    case 'copd': return a.all.length === 1 && has('respac') && a.timing === 'chronic';
    case 'aecopd': return a.all.length === 1 && has('respac') && a.timing === 'acute-on-chronic';
    case 'panic': return a.all.length === 1 && has('respalk') && a.timing === 'acute';
    case 'altitude': return a.all.length === 1 && has('respalk') && a.timing === 'chronic';
    case 'salicylate': return a.all.length === 2 && a.gapAcidosis && has('metac') && has('respalk');
    case 'dkavomit': return a.gapAcidosis && has('metac') && has('metalk') && a.all.length === 2;
    case 'arrest': return a.all.length === 2 && has('metac') && has('respac') && a.gapAcidosis;
    default: return a.all.length === 2 && has('respac') && has('metalk');
  }
}

/** Venous to arterial estimate. pH and HCO3: McKeever 2016 limits; PCO2: Byrne 2014 prediction interval. */
export function vbg(pH: number, pvco2: number, hco3: number) {
  return {
    pH: { mid: pH + 0.03, lo: pH - 0.05, hi: pH + 0.11 },
    pco2: { mid: Math.max(5, pvco2 - 4.2), lo: Math.max(5, pvco2 - 10.7), hi: pvco2 + 2.4 },
    hco3: { mid: hco3, lo: Math.max(1, hco3 - 2.9), hi: hco3 + 2.8 },
    excluded: pvco2 <= 45,
  };
}

/* ═════════════ 5. Oxygen devices */

export type Device = 'nasal' | 'simple' | 'venturi' | 'nrb' | 'hfnc';
export const VENTURI = [
  { f: 0.24, color: 'Blue', hue: 215, o2: 2 }, { f: 0.28, color: 'White', hue: 0, o2: 4 }, { f: 0.35, color: 'Yellow', hue: 48, o2: 8 },
  { f: 0.4, color: 'Red', hue: 0, o2: 10 }, { f: 0.6, color: 'Green', hue: 145, o2: 15 },
];
/** Total gas flow leaving a Venturi valve that entrains room air. */
export const venturiTotal = (o2: number, f: number) => (o2 * 0.79) / Math.max(0.01, f - 0.21);
export interface DevIn { device: Device; flow: number; setF: number; rr: number; vt: number }
/** Sine inspiration, I:E 1:2. Returns the breath-averaged FiO2 and the share of the breath that is entrained room air. */
export function deliver(i: DevIn) {
  const ve = (i.rr * i.vt) / 1000;
  const mean = ve * 3;
  const peak = mean * (Math.PI / 2);
  let fio2 = 0.21, supply = i.flow, deviceF = 1;
  const mix = (flow: number, f: number) => {
    let sum = 0, tot = 0;
    for (let k = 0; k < 60; k++) { const q = peak * Math.sin(((k + 0.5) / 60) * Math.PI); const d = Math.min(q, flow); sum += d * f + (q - d) * 0.21; tot += q; }
    return tot > 0 ? sum / tot : f;
  };
  if (i.device === 'nasal') fio2 = mix(i.flow, 1);
  else if (i.device === 'simple') { const share = clamp((i.flow / 3 + i.rr * 0.05) / Math.max(1, ve), 0, 0.43); fio2 = 0.21 + 0.79 * share; }
  else if (i.device === 'nrb') { const share = 0.87 * clamp(i.flow / Math.max(1, ve), 0, 1); fio2 = 0.21 + 0.79 * share; supply = share * peak; }
  else if (i.device === 'venturi') { supply = venturiTotal(i.flow, i.setF); deviceF = i.setF; fio2 = mix(supply, i.setF); }
  else { deviceF = i.setF; fio2 = mix(i.flow, i.setF); }
  const roomShare = deviceF <= 0.211 ? 0 : clamp((deviceF - fio2) / (deviceF - 0.21), 0, 1);
  return { ve, mean, peak, fio2: clamp(fio2, 0.21, 1), supply, deviceF, roomShare };
}

/* ═════════════ 6. ROX and HACOR */

export const rox = (spo2: number, fio2: number, rr: number) => spo2 / Math.max(0.21, fio2) / Math.max(1, rr);
export const ROX_FAIL: Record<2 | 6 | 12, number> = { 2: 2.85, 6: 3.47, 12: 3.85 };
export const ROX_OK = 4.88;
export function roxBand(v: number, h: 2 | 6 | 12): 'ok' | 'grey' | 'fail' { return v >= ROX_OK ? 'ok' : v < ROX_FAIL[h] ? 'fail' : 'grey'; }

export interface HacorIn { hr: number; pH: number; gcs: number; pf: number; rr: number }
export function hacor(i: HacorIn) {
  const parts = [
    { k: 'Heart rate', v: i.hr >= 121 ? 1 : 0 },
    { k: 'Acidosis (pH)', v: i.pH >= 7.35 ? 0 : i.pH >= 7.3 ? 2 : i.pH >= 7.25 ? 3 : 4 },
    { k: 'Consciousness (GCS)', v: i.gcs >= 15 ? 0 : i.gcs >= 13 ? 2 : i.gcs >= 11 ? 5 : 10 },
    { k: 'Oxygenation (P/F)', v: i.pf > 200 ? 0 : i.pf > 175 ? 2 : i.pf > 150 ? 3 : i.pf > 125 ? 4 : i.pf > 100 ? 5 : 6 },
    { k: 'Respiratory rate', v: i.rr <= 30 ? 0 : i.rr <= 35 ? 1 : i.rr <= 40 ? 2 : i.rr <= 45 ? 3 : 4 },
  ];
  return { parts, total: parts.reduce((a, p) => a + p.v, 0) };
}

/* ═════════════ 7. Bilevel model (single compartment, teaching) */

export type NivLung = 'copd' | 'ohs' | 'edema' | 'nmd';
export const NIV_LUNG: Record<NivLung, { name: string; r: number; c: number; pmus: number; shunt: number; vdAlv: number; autopeep: number; hco3: number; epapGain: number }> = {
  copd: { name: 'COPD exacerbation', r: 18, c: 56, pmus: 14, shunt: 0.12, vdAlv: 0.42, autopeep: 8, hco3: 32, epapGain: 0.004 },
  ohs: { name: 'Obesity hypoventilation', r: 10, c: 35, pmus: 13, shunt: 0.22, vdAlv: 0.34, autopeep: 3, hco3: 34, epapGain: 0.022 },
  edema: { name: 'Cardiogenic pulmonary edema', r: 10, c: 30, pmus: 20, shunt: 0.35, vdAlv: 0.3, autopeep: 0, hco3: 23, epapGain: 0.032 },
  nmd: { name: 'Neuromuscular weakness', r: 6, c: 50, pmus: 8, shunt: 0.08, vdAlv: 0.25, autopeep: 0, hco3: 30, epapGain: 0.014 },
};
export interface NivIn { lung: NivLung; ipap: number; epap: number; rr: number; leak: number; fio2: number; kg: number }
/** Single-compartment bilevel model: pressure support fills the lung, the patient unloads as support rises,
 *  dead space grows with tidal volume, and the ventilation response is damped (exponent 0.7) so one step of
 *  support does not swing PaCO2 further than a bedside hour would. */
export function niv(i: NivIn) {
  const L = NIV_LUNG[i.lung];
  const ps = Math.max(0, i.ipap - i.epap);
  const kept = 1 - clamp(i.leak, 0, 60) / 100;
  const rr = clamp(i.rr, 6, 40);
  const ti = 60 / rr / 3;
  const tau = (L.r * L.c) / 1000;
  const fill = 1 - Math.exp(-ti / tau);
  /** Effort spent against auto-PEEP that EPAP does not counterbalance. */
  const wasted = Math.max(0, L.autopeep - i.epap);
  const effort = (p: number) => Math.max(1, L.pmus * (1 - (0.75 * p) / (p + 8)) - 0.3 * wasted);
  const vtAt = (p: number) => clamp((p * kept + effort(p)) * L.c * fill, 50, 1600);
  const vaAt = (p: number) => {
    const vt = vtAt(p);
    const vd = 150 * (i.kg / 70) + L.vdAlv * vt;
    return { vt, vd, va: clamp(((vt - vd) * rr) / 1000, 0.15, 20) };
  };
  const base = vaAt(0);
  const now = vaAt(ps);
  const vaEff = base.va * (now.va / base.va) ** 0.7;
  const vco2 = 3.1 * i.kg;
  /** Once PaCO2 passes below 38 the patient breathes less, so the fall is damped. */
  const raw = clamp((0.863 * vco2) / vaEff, 15, 130);
  const paco2 = raw < 38 ? 38 - 0.4 * (38 - raw) : raw;
  const pH = clamp(phOf(paco2, L.hco3), 6.9, 7.7);
  const shunt = clamp(L.shunt - L.epapGain * Math.max(0, i.epap - 4), 0.03, 0.6);
  const pao2 = isoShuntAt(shunt, i.fio2, paco2);
  const sat = so2(pao2, p50({ ...STD, pH, pco2: paco2 }));
  return { ps, vt: now.vt, vtKg: now.vt / i.kg, vd: now.vd, va: vaEff, paco2, pH, pao2, sat, wasted, ti, shunt };
}
/** Two breaths of mask pressure (cmH2O) against time (s). */
export function nivWave(ipap: number, epap: number, rr: number): [number, number][] {
  const T = 60 / clamp(rr, 6, 40), ti = T / 3, pts: [number, number][] = [];
  for (let k = 0; k <= 240; k++) {
    const t = (k / 240) * 2 * T, u = t % T;
    const p = u < ti ? epap + (ipap - epap) * (1 - Math.exp(-u / 0.075)) : epap + (ipap - epap) * Math.exp(-(u - ti) / 0.09);
    pts.push([t, p]);
  }
  return pts;
}
function isoShuntAt(s: number, fio2: number, paco2: number) {
  const PA = pAO2(fio2, 760, paco2);
  const cc = cao2(14, so2(PA), PA);
  return po2OfContent(Math.max(0.5, cc - (s / (1 - s)) * 5), 14);
}
/* ═════════════ Self-tests */
const healthy = vqLab({ units: [{ v: 1, q: 1 }, { v: 1, q: 1 }, { v: 1, q: 1 }], fio2: 0.21, hb: 15, co: 5, va: 4.3, vo2: 250, vco2: 200 });
const shunted = (f: number) => vqLab({ units: [{ v: 0, q: 1 }, { v: 1, q: 1 }, { v: 1, q: 1 }], fio2: f, hb: 15, co: 5, va: 4.3, vo2: 250, vco2: 200 });
const agree = Array.from({ length: 400 }, (_, k) => (drillAgrees(k) ? 1 : 0)).reduce((a: number, b) => a + b, 0);
export const TESTS: SelfTest[] = [
  // 0.21 x 713 = 149.73; 40/0.8 = 50; 99.73
  ['PAO2 sea level room air PaCO2 40', pAO2(0.21, 760, 40, 0.8), 99.7, 0.1],
  // 1.34 x 15 x 0.98 = 19.698; 0.003 x 95 = 0.285
  ['CaO2 Hb 15 SaO2 98 PaO2 95', cao2(15, 0.98, 95), 19.98, 0.02],
  // H+ = 10^1.72 = 52.48; 24 x 68 / 52.48 = 31.1
  ['HCO3 at pH 7.28 PaCO2 68', hco3Of(7.28, 68), 31.1, 0.1],
  ['Winter HCO3 12', winters(12), 26, 0.001],
  ['Metabolic alkalosis HCO3 40', metAlkPco2(40), 48, 0.001],
  // 140 - 104 - 24 = 12; albumin 2: + 5
  ['Corrected gap albumin 2', agCorrected(anionGap(140, 104, 24), 2), 17, 0.001],
  // 92/0.5 = 184; /30 = 6.13
  ['ROX 92/0.5/30', rox(92, 0.5, 30), 6.13, 0.01],
  ['Expected A-a at 60 y', aaExpected(60), 19, 0.001],
  ['P50 at standard conditions', p50(STD), 26.8, 0.001],
  ['SO2 at the P50', so2(26.8), 0.5, 0.0001],
  ['SO2 at 40 mmHg', so2(40), 0.75, 0.01],
  ['SO2 at 60 mmHg', so2(60), 0.905, 0.01],
  ['Acidosis and heat raise P50', p50({ ...STD, pH: 7.2, temp: 39 }) > 33 ? 1 : 0, 1, 0],
  ['Denver pressure 1609 m', patmAt(1609), 626, 2],
  // 24% valve at 2 L/min: 2 x 0.79 / 0.03 = 52.7
  ['Venturi 24% total flow', venturiTotal(2, 0.24), 52.7, 0.1],
  ['HACOR worst case', hacor({ hr: 130, pH: 7.1, gcs: 8, pf: 80, rr: 50 }).total, 25, 0],
  ['HACOR example 7.28, GCS 14, P/F 180, RR 32, HR 110', hacor({ hr: 110, pH: 7.28, gcs: 14, pf: 180, rr: 32 }).total, 8, 0],
  ['V/Q lab: healthy PaO2', healthy.pao2, 95, 9],
  ['V/Q lab: healthy PaCO2', healthy.paco2, 40, 2],
  ['V/Q lab: one-third shunt stays under 150 mmHg on 100% oxygen', shunted(1).pao2 < 150 ? 1 : 0, 1, 0],
  ['V/Q lab: mass balance, a-v difference 5 mL/dL', healthy.cao2 - healthy.cvo2, 5, 0.05],
  ['Iso-shunt 0% on 100% oxygen', isoShunt(0, 1, 15), 663, 5],
  ['Reader agrees with 400 generated gases', agree, 400, 0],
  ['Osmolality 140, BUN 14, glucose 90', osmCalc(140, 14, 90, 0), 290, 0.001],
  // The V/Q line must run from the mixed venous point to inspired gas
  ['V/Q line starts at mixed venous PO2', vqLine(healthy, 0.21, 15)[0][0], healthy.pvo2, 0.001],
  ['V/Q line ends at inspired PO2 on air', vqLine(healthy, 0.21, 15).slice(-1)[0][0], 149.7, 0.1],
  // Bilevel: support must raise tidal volume and clear CO2 (COPD lung, 10/5 vs 20/5)
  ['Bilevel: more support lowers PaCO2', niv({ lung: 'copd', ipap: 20, epap: 5, rr: 24, leak: 10, fio2: 0.35, kg: 70 }).paco2 < niv({ lung: 'copd', ipap: 10, epap: 5, rr: 24, leak: 10, fio2: 0.35, kg: 70 }).paco2 - 10 ? 1 : 0, 1, 0],
  ['Bilevel: 60% leak cuts tidal volume', niv({ lung: 'copd', ipap: 20, epap: 5, rr: 24, leak: 60, fio2: 0.35, kg: 70 }).vt < niv({ lung: 'copd', ipap: 20, epap: 5, rr: 24, leak: 0, fio2: 0.35, kg: 70 }).vt - 80 ? 1 : 0, 1, 0],
  // Reservoir mask at 15 L/min in a calm adult: 60-90% published range
  ['Reservoir mask 15 L/min FiO2', deliver({ device: 'nrb', flow: 15, setF: 1, rr: 14, vt: 500 }).fio2, 0.9, 0.01],
  ['Nasal 2 L/min in a calm adult sits in the 24-28% band', deliver({ device: 'nasal', flow: 2, setF: 1, rr: 14, vt: 500 }).fio2, 0.28, 0.025],
];
