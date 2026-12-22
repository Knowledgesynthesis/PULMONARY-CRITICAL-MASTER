import type { SelfTest } from './types';

/* Domain `ards`: definitions, protective ventilation, ECMO. Pure functions, no React.
   Checked facts: /mnt/project-files/pulmonary-critical-work/verified-ards.md
   Parts marked "teaching model" are simplified physiology for the simulators, not bedside predictions. */

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
export const round = (v: number, d = 0) => { const k = 10 ** d; return Math.round((Number.isFinite(v) ? v : 0) * k) / k; };

/* ───────────── oxygenation math */
export type Sex = 'male' | 'female';
/** Predicted body weight (kg), ARDSNet. */
export const pbw = (sex: Sex, cm: number) => Math.max(20, (sex === 'male' ? 50 : 45.5) + 0.91 * (cm - 152.4));
export const pfRatio = (pao2: number, fio2: number) => (fio2 > 0 ? pao2 / fio2 : 0);
export const sfRatio = (spo2: number, fio2: number) => (fio2 > 0 ? spo2 / fio2 : 0);
/** Oxygenation index = MAP x FiO2 x 100 / PaO2 */
export const oxIndex = (map: number, fio2: number, pao2: number) => (pao2 > 0 ? (map * fio2 * 100) / pao2 : 0);
/** Oxygen saturation index = MAP x FiO2 x 100 / SpO2 */
export const osIndex = (map: number, fio2: number, spo2: number) => (spo2 > 0 ? (map * fio2 * 100) / spo2 : 0);
export const alveolarO2 = (fio2: number, paco2: number, pb = 760) => Math.max(0, fio2 * (pb - 47) - paco2 / 0.8);
export const drivingPressure = (pplat: number, peep: number) => Math.max(0, pplat - peep);
/** Severinghaus saturation, 0-1. */
export const satOf = (po2: number) => { const p = Math.max(0.5, po2); return 1 / (23400 / (p ** 3 + 150 * p) + 1); };
/** O2 content, mL/dL. */
export const contentOf = (po2: number, hb: number) => 1.34 * hb * satOf(po2) + 0.003 * Math.max(0, po2);
export function po2OfContent(c: number, hb: number) {
  let lo = 1; let hi = 700;
  if (c >= contentOf(hi, hb)) return hi;
  if (c <= contentOf(lo, hb)) return lo;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (contentOf(m, hb) < c) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
export const phOf = (hco3: number, paco2: number) => 6.1 + Math.log10(Math.max(1, hco3) / (0.0307 * Math.max(5, paco2)));

/* ───────────── Berlin 2012 and Global Definition 2024 side by side */
export type Support = 'low' | 'hfno' | 'niv' | 'vent';
export type Band = 'mild' | 'moderate' | 'severe';
export interface DefIn {
  support: Support; flow: number; peep: number; fio2: number;
  useSpo2: boolean; pao2: number; spo2: number;
  within7: boolean; imaging: 'cxr' | 'us' | 'one' | 'none'; cardiac: boolean; risk: boolean; lowRes: boolean;
}
export interface Check { label: string; ok: boolean; note: string }
export interface DefOut { met: boolean; checks: Check[]; title: string; band: Band | null }
export const bandPF = (pf: number): Band | null => (pf <= 100 ? 'severe' : pf <= 200 ? 'moderate' : pf <= 300 ? 'mild' : null);
export const bandSF = (sf: number): Band | null => (sf <= 148 ? 'severe' : sf <= 235 ? 'moderate' : sf <= 315 ? 'mild' : null);
export const BERLIN_MORT: Record<Band, { pct: number; ci: string }> = { mild: { pct: 27, ci: '24-30' }, moderate: { pct: 32, ci: '29-34' }, severe: { pct: 45, ci: '42-48' } };

export function berlin(x: DefIn): DefOut {
  const pf = pfRatio(x.pao2, x.fio2);
  const b = bandPF(pf);
  const pressure = x.support === 'vent' ? x.peep >= 5 : x.support === 'niv' ? x.peep >= 5 : false;
  const checks: Check[] = [
    { label: 'Within 1 week of the insult', ok: x.within7, note: x.within7 ? 'New or worse symptoms inside 7 days.' : 'Older than 7 days: look for another process.' },
    { label: 'Bilateral opacities on X-ray or CT', ok: x.imaging === 'cxr', note: x.imaging === 'us' ? 'Berlin does not accept ultrasound.' : x.imaging === 'cxr' ? 'Not explained by effusion, collapse or nodules.' : 'One-sided or clear films do not count.' },
    { label: 'Not explained by heart failure or overload', ok: !x.cardiac, note: x.cardiac ? 'Cardiac failure explains it: treat that first.' : x.risk ? 'A risk factor is present.' : 'No risk factor: Berlin asks for echo to exclude hydrostatic edema.' },
    { label: 'PEEP or CPAP of 5 or more', ok: pressure, note: x.support === 'hfno' || x.support === 'low' ? 'Oxygen without PEEP cannot meet Berlin.' : pressure ? `PEEP ${x.peep} cm H2O.` : `PEEP ${x.peep} is under 5.` },
    { label: 'PaO2/FiO2 300 or less', ok: !x.useSpo2 && b !== null, note: x.useSpo2 ? 'Berlin needs a blood gas; SpO2 is not accepted.' : `P/F = ${Math.round(pf)}.` },
  ];
  const met = checks.every((c) => c.ok);
  // On NIV, Berlin only allows the mild category.
  const band = met ? (x.support === 'niv' ? 'mild' : b) : null;
  return { met, checks, band, title: met ? `ARDS, ${band}` : 'Berlin not met' };
}
export function global2024(x: DefIn): DefOut {
  const pf = pfRatio(x.pao2, x.fio2); const sf = sfRatio(x.spo2, x.fio2);
  const spOk = x.spo2 <= 97;
  const b = x.useSpo2 ? (spOk ? bandSF(sf) : null) : bandPF(pf);
  const o2 = x.useSpo2
    ? { ok: b !== null, note: spOk ? `S/F = ${Math.round(sf)} (limit 315).` : 'SpO2 above 97%: S/F is not valid. Lower FiO2 until SpO2 is 97% or less, or send a gas.' }
    : { ok: b !== null, note: `P/F = ${Math.round(pf)} (limit 300).` };
  const sup = x.support === 'vent' ? x.peep >= 5 : x.support === 'niv' ? x.peep >= 5 : x.support === 'hfno' ? x.flow >= 30 : false;
  const supOk = sup || x.lowRes;
  const supNote = sup
    ? (x.support === 'hfno' ? `HFNO at ${x.flow} L/min (30 or more).` : `PEEP ${x.peep} cm H2O (5 or more).`)
    : x.lowRes ? 'Resource-limited setting: no PEEP, flow or device minimum.' : x.support === 'hfno' ? `HFNO ${x.flow} L/min is under 30.` : x.support === 'low' ? 'Simple oxygen counts only in resource-limited settings.' : `PEEP ${x.peep} is under 5.`;
  const img = x.imaging === 'cxr' || x.imaging === 'us';
  const checks: Check[] = [
    { label: 'Within 1 week of the insult', ok: x.within7, note: x.within7 ? 'Same window as Berlin.' : 'The 7-day window did not change.' },
    { label: 'Bilateral opacities on X-ray, CT or ultrasound', ok: img, note: x.imaging === 'us' ? 'Bilateral B-lines or consolidation by a trained operator.' : img ? 'Bilateral on film or CT.' : 'Needs both sides.' },
    { label: 'Risk factor; edema not mainly cardiac or atelectasis', ok: x.risk && !x.cardiac, note: x.cardiac ? 'Cardiac failure or overload is the main cause.' : x.risk ? 'Pneumonia, sepsis, trauma, transfusion, aspiration or shock.' : 'Name the acute risk factor.' },
    { label: 'Enough support to judge the ratio', ok: supOk, note: supNote },
    { label: 'P/F 300 or less, or S/F 315 or less', ok: o2.ok, note: o2.note },
  ];
  const met = checks.every((c) => c.ok);
  const vent = x.support === 'vent' && x.peep >= 5;
  const cat = vent ? `intubated ARDS, ${b}` : (x.support === 'hfno' || x.support === 'niv') && sup ? 'nonintubated ARDS' : 'ARDS, resource-limited definition';
  return { met, checks, band: met && vent ? b : null, title: met ? cat[0].toUpperCase() + cat.slice(1) : 'Global Definition not met' };
}

/* ───────────── alveolus phases (teaching model: 0-1 weights by day) */
const ramp = (d: number, a: number, b: number) => clamp((d - a) / Math.max(0.001, b - a), 0, 1);
const hump = (d: number, a: number, b: number, c: number, e: number) => Math.min(ramp(d, a, b), 1 - ramp(d, c, e));
export interface Phase { edema: number; membrane: number; neutro: number; type2: number; type1: number; fibro: number; clot: number; crs: number; shunt: number; name: 'Normal' | 'Exudative' | 'Proliferative' | 'Fibrotic' | 'Repaired' }
export function phaseAt(day: number, heals: boolean): Phase {
  const d = clamp(day, 0, 28);
  const edema = d <= 0 ? 0 : Math.max(0.05, hump(d, 0, 2, 5, 16)) * (heals && d > 20 ? 1 - ramp(d, 20, 26) : 1);
  const membrane = hump(d, 0.8, 4, 7, 15);
  const neutro = hump(d, 0, 2, 5, 13);
  const type2 = hump(d, 5, 11, 17, heals ? 26 : 30);
  const type1 = d <= 0 ? 1 : heals ? Math.max(1 - ramp(d, 0, 3), ramp(d, 14, 27)) : Math.max(1 - ramp(d, 0, 3), 0.35 * ramp(d, 16, 28));
  const fibro = heals ? 0.35 * hump(d, 9, 15, 17, 28) : ramp(d, 9, 26);
  const clot = hump(d, 0.8, 3, 9, 18);
  const crs = clamp(70 - 42 * Math.max(edema, membrane) - 14 * type2 - 34 * fibro, 15, 70);
  const shunt = clamp(3 + 40 * Math.max(edema, 0.8 * membrane) + 8 * fibro, 3, 45);
  const name = d < 0.5 ? 'Normal' : d <= 7 ? 'Exudative' : d <= 21 ? 'Proliferative' : heals ? 'Repaired' : 'Fibrotic';
  return { edema, membrane, neutro, type2, type1, fibro, clot, crs, shunt, name };
}

/* ───────────── ARDSNet protocol */
export type Row = [number, number];
/** Lower PEEP / higher FiO2 table. */
export const LOW_TABLE: Row[] = [[0.3, 5], [0.4, 5], [0.4, 8], [0.5, 8], [0.5, 10], [0.6, 10], [0.7, 10], [0.7, 12], [0.7, 14], [0.8, 14], [0.9, 14], [0.9, 16], [0.9, 18], [1, 18], [1, 20], [1, 22], [1, 24]];
/** Higher PEEP / lower FiO2 table. */
export const HIGH_TABLE: Row[] = [[0.3, 5], [0.3, 8], [0.3, 10], [0.3, 12], [0.3, 14], [0.4, 14], [0.4, 16], [0.5, 16], [0.5, 18], [0.5, 20], [0.6, 20], [0.7, 20], [0.8, 20], [0.8, 22], [0.9, 22], [1, 22], [1, 24]];
export const nearestRow = (t: Row[], fio2: number, peep: number) => {
  let best = 0; let bd = Infinity;
  t.forEach(([f, p], i) => { const d = Math.abs(f - fio2) * 100 + Math.abs(p - peep); if (d < bd - 1e-9) { bd = d; best = i; } });
  return best;
};
export interface VentState { vt: number; rr: number; peep: number; fio2: number }
export interface VentGas { pplat: number; ph: number; paco2: number; pao2: number; spo2: number }
export interface Order { lane: 'pressure' | 'ph' | 'oxygen'; text: string; rule: string; tone: 'ok' | 'warn' | 'stop'; next: Partial<VentState> }
/** The three protocol lanes, each with the rule that fired and the resulting change. */
export function protocol(s: VentState, g: VentGas, table: Row[]): Order[] {
  const out: Order[] = [];
  const down = Math.max(4, Math.ceil(s.vt) - 1);
  const acid = g.ph < 7.15 && s.rr >= 35;
  // Pressure lane. pH under 7.15 at a rate of 35 outranks the plateau goal.
  if (acid) out.push({ lane: 'pressure', text: `Raise tidal volume to ${Math.min(8, Math.floor(s.vt) + 1)} mL/kg`, rule: 'pH is still under 7.15 with the rate at 35: go up 1 mL/kg at a time until pH passes 7.15. The plateau may exceed 30.', tone: 'stop', next: { vt: Math.min(8, Math.floor(s.vt) + 1) } });
  else if (g.pplat > 30 && s.vt > 4) out.push({ lane: 'pressure', text: `Lower tidal volume to ${down} mL/kg`, rule: 'Plateau above 30: down 1 mL/kg at a time, floor 4 mL/kg.', tone: 'stop', next: { vt: down } });
  else if (s.vt > 6) out.push({ lane: 'pressure', text: `Lower tidal volume to ${down} mL/kg`, rule: 'Reduce by 1 mL/kg at intervals of 2 hours or less until 6 mL/kg, even when the plateau looks fine.', tone: 'warn', next: { vt: down } });
  else if (g.pplat < 25 && s.vt < 6) out.push({ lane: 'pressure', text: `Raise tidal volume to ${Math.min(6, Math.floor(s.vt) + 1)} mL/kg`, rule: 'Plateau under 25 with less than 6 mL/kg: go up 1 mL/kg until plateau passes 25 or volume reaches 6.', tone: 'warn', next: { vt: Math.min(6, Math.floor(s.vt) + 1) } });
  else if (g.pplat > 30) out.push({ lane: 'pressure', text: 'Already at 4 mL/kg: keep it, look at PEEP and rescue', rule: 'The volume floor is reached. Recheck the measurement, treat asynchrony and effusions, then prone if P/F is under 150.', tone: 'stop', next: {} });
  else out.push({ lane: 'pressure', text: `Keep ${s.vt} mL/kg`, rule: 'Plateau 30 or less at the target volume.', tone: 'ok', next: {} });
  // pH lane
  const need = Math.ceil((s.rr * g.paco2) / Math.max(20, g.paco2 * 10 ** (g.ph - 7.32)));
  if (g.ph < 7.15 && s.rr < 35) out.push({ lane: 'ph', text: 'Rate to 35', rule: 'pH under 7.15: go straight to 35 breaths/min.', tone: 'stop', next: { rr: 35 } });
  else if (acid) out.push({ lane: 'ph', text: 'Rate stays at 35', rule: 'The rate is at its limit; tidal volume is the next lever.', tone: 'stop', next: {} });
  else if (g.ph < 7.3 && s.rr < 35) { const r = clamp(Math.max(s.rr + 2, need), s.rr + 1, 35); out.push({ lane: 'ph', text: `Raise rate to ${r}`, rule: 'pH 7.15 to 7.30: raise the rate until pH passes 7.30 or PaCO2 is under 25, maximum 35.', tone: 'warn', next: { rr: r } }); }
  else if (g.ph < 7.3 && g.paco2 < 40) out.push({ lane: 'ph', text: 'Rate is at its limit: treat the metabolic acidosis', rule: 'PaCO2 is already low, so the lungs are not the problem. Source control, perfusion and, if needed, dialysis. Bicarbonate is optional in the protocol.', tone: 'warn', next: {} });
  else if (g.ph < 7.3) out.push({ lane: 'ph', text: 'Accept it: permissive hypercapnia', rule: 'Rate is 35 and pH is 7.15 or more: do not buy a normal pH with a larger breath.', tone: 'warn', next: {} });
  else if (g.ph > 7.45) { const r = clamp(Math.round(s.rr * 0.85), 8, 35); out.push({ lane: 'ph', text: `Lower rate to ${r}`, rule: 'pH above 7.45: slow the rate if the patient allows it.', tone: 'warn', next: { rr: r } }); }
  else out.push({ lane: 'ph', text: `Keep rate ${s.rr}`, rule: 'pH is inside 7.30 to 7.45.', tone: 'ok', next: {} });
  // Oxygen lane
  const i = nearestRow(table, s.fio2, s.peep);
  const on = Math.abs(table[i][0] - s.fio2) < 0.011 && table[i][1] === s.peep;
  const low = g.pao2 < 55 || g.spo2 < 88;
  const high = g.pao2 > 80 && g.spo2 > 95;
  const j = low ? Math.min(table.length - 1, i + 1) : high ? Math.max(0, i - 1) : i;
  const [f, p] = table[j];
  const label = `FiO2 ${f.toFixed(1)} with PEEP ${p}`;
  const step = p - s.peep > 4 ? ' Raise PEEP 2 to 3 cm H2O at a time and watch blood pressure and plateau.' : '';
  if (low && j === i && on) out.push({ lane: 'oxygen', text: 'Top of the table: go to rescue', rule: 'Still under PaO2 55 or SpO2 88% at the last row: prone, then discuss ECMO.', tone: 'stop', next: {} });
  else if (low) out.push({ lane: 'oxygen', text: `Up one row: ${label}`, rule: `PaO2 under 55 or SpO2 under 88%.${step}`, tone: 'stop', next: { fio2: f, peep: p } });
  else if (high && !(j === i && on)) out.push({ lane: 'oxygen', text: `Down one row: ${label}`, rule: `Above PaO2 80 and SpO2 95%: the extra oxygen buys nothing.${step}`, tone: 'warn', next: { fio2: f, peep: p } });
  else if (!on) out.push({ lane: 'oxygen', text: `Move onto the table: ${label}`, rule: `Oxygen is in range, but this FiO2 and PEEP pair is not a row of the table.${step}`, tone: 'warn', next: { fio2: f, peep: p } });
  else out.push({ lane: 'oxygen', text: `Keep ${label}`, rule: 'PaO2 55 to 80 or SpO2 88 to 95%.', tone: 'ok', next: {} });
  return out;
}

/** Simulated ARDS patient (teaching model). */
export interface Sick { crs: number; shunt: number; recruit: number; hco3: number; dead: number; vco2: number; hb: number }
export function sickGas(k: Sick, s: VentState, kg: number, prone = false): VentGas & { crs: number; dp: number; shunt: number; ve: number } {
  const over = Math.max(0, s.peep - 14) * 0.02;
  const crs = clamp(k.crs * (1 + k.recruit * 1.4 * (Math.min(s.peep, 16) - 8) - over) * (prone ? 1.12 : 1), 8, 90);
  const vtMl = s.vt * kg;
  const pplat = s.peep + vtMl / crs;
  const shunt = clamp(k.shunt - k.recruit * (s.peep - 8) * (prone ? 1.2 : 1) - (prone ? 0.1 : 0) + Math.max(0, pplat - 32) * 0.004, 0.04, 0.65);
  const vdvt = clamp((1.5 * kg) / Math.max(1, vtMl) + k.dead + over - (prone ? 0.02 : 0), 0.2, 0.9);
  const ve = (vtMl * s.rr) / 1000;
  const paco2 = clamp((0.863 * k.vco2) / Math.max(0.3, ve * (1 - vdvt)), 18, 150);
  const pA = Math.max(20, alveolarO2(s.fio2, paco2));
  const ca = Math.max(3, contentOf(pA, k.hb) - (shunt / (1 - shunt)) * 4);
  const pao2 = clamp(po2OfContent(ca, k.hb), 20, 600);
  return { crs, dp: vtMl / crs, pplat, shunt, ve, paco2, ph: clamp(phOf(k.hco3, paco2), 6.8, 7.8), pao2, spo2: clamp(100 * satOf(pao2), 30, 100) };
}
/** Disease drift over an interval: injurious settings worsen the lung, protective ones let it recover. */
export function drift(k: Sick, g: { pplat: number; dp: number }, hours: number): Sick {
  const harm = Math.max(0, g.pplat - 30) * 0.002 + Math.max(0, g.dp - 15) * 0.002;
  const h = hours / 2;
  return { ...k, crs: clamp(k.crs * (1 - harm * h + (harm === 0 ? 0.012 * h : 0)), 12, 70), shunt: clamp(k.shunt + harm * 0.5 * h - (harm === 0 ? 0.006 * h : 0), 0.05, 0.6), hco3: clamp(k.hco3 + (k.hco3 < 26 ? 0.25 * h : 0), 8, 34) };
}

/* ───────────── the baby lung: sigmoid pressure-volume curve (teaching model) */
export interface Curve { vmax: number; c: number; d: number; lip: number; uip: number }
export type LungKind = 'normal' | 'mild' | 'moderate' | 'severe';
export const LUNG: Record<LungKind, Curve> = {
  normal: { vmax: 3300, c: 11, d: 5.5, lip: 0, uip: 26 },
  mild: { vmax: 1700, c: 19, d: 6.5, lip: 7, uip: 27 },
  moderate: { vmax: 1150, c: 22, d: 6.3, lip: 11, uip: 30 },
  severe: { vmax: 800, c: 24, d: 6.2, lip: 13, uip: 32 },
};
export const pvAt = (k: Curve, p: number) => k.vmax / (1 + Math.exp(-(p - k.c) / k.d)) - k.vmax / (1 + Math.exp(k.c / k.d));
/** Deflation limb: the same lung holds more gas at the same pressure on the way down. */
export const pvDown = (k: Curve, p: number) => pvAt({ ...k, c: Math.max(1, k.c - (k.lip > 0 ? 5 : 1.5)) }, p);
/** Plateau reached by a breath that starts at PEEP; `limit` marks a breath the lung cannot hold. */
export function breathOn(k: Curve, peep: number, vtMl: number) {
  const v0 = pvAt(k, peep);
  const target = v0 + vtMl;
  if (pvAt(k, 60) <= target) return { v0, v1: pvAt(k, 60), pplat: 60, dp: 60 - peep, crs: vtMl / Math.max(1, 60 - peep), limit: true };
  let lo = peep; let hi = 60;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (pvAt(k, m) < target) lo = m; else hi = m; }
  const pplat = (lo + hi) / 2;
  return { v0, v1: target, pplat, dp: pplat - peep, crs: vtMl / Math.max(0.1, pplat - peep), limit: false };
}
export type Unit = 'open' | 'over' | 'cycle' | 'shut';
/** Alveolar units by height (row 0 = front of the chest when supine). Opening pressure rises toward the back. */
export function units(kind: LungKind, peep: number, pplat: number, prone: boolean): Unit[][] {
  const sev = { normal: 0, mild: 0.45, moderate: 0.75, severe: 1 }[kind];
  const out: Unit[][] = [];
  for (let r = 0; r < 6; r++) {
    const row: Unit[] = [];
    for (let c = 0; c < 8; c++) {
      const jit = ((r * 37 + c * 53) % 11) / 11;
      const depth = prone ? (5 - r) / 5 * 0.62 : r / 5;
      const need = kind === 'normal' ? 1 + 2 * depth : sev * (3 + 36 * depth ** 1.25) + 7 * jit * sev;
      const close = need * 0.42;
      const over = pplat > 24 + 4 * jit + 11 * depth + (kind === 'normal' ? 5 : 0);
      row.push(need > pplat ? 'shut' : close > peep ? 'cycle' : over ? 'over' : 'open');
    }
    out.push(row);
  }
  return out;
}

/* ───────────── prone, EOLIA */
export const proneEligible = (pf: number, fio2: number, peep: number) => pf < 150 && fio2 >= 0.6 && peep >= 5;
export const proneStop = (pf: number, fio2: number, peep: number, hSupine: number) => pf >= 150 && fio2 <= 0.6 && peep <= 10 && hSupine >= 4;
export interface EoliaIn { pf: number; ph: number; paco2: number; hours: number }
export function eolia({ pf, ph, paco2, hours }: EoliaIn) {
  return [
    { label: 'P/F under 50 for more than 3 h', value: pf < 50, time: hours > 3, need: 3 },
    { label: 'P/F under 80 for more than 6 h', value: pf < 80, time: hours > 6, need: 6 },
    { label: 'pH under 7.25 with PaCO2 60 or more for more than 6 h', value: ph < 7.25 && paco2 >= 60, time: hours > 6, need: 6 },
  ].map((c) => ({ ...c, met: c.value && c.time }));
}

/* ───────────── VV and VA ECMO (teaching model: steady-state oxygen content balance) */
export interface VvIn { flow: number; co: number; recirc: number; sweep: number; fdo2: number; native: number; fio2: number; hb: number; vo2: number; vco2: number }
const POST = (fdo2: number) => clamp(fdo2 * 713 - 150, 40, 560);
export function vv(x: VvIn) {
  const co = Math.max(1.5, x.co);
  const eff = Math.min(x.flow * (1 - clamp(x.recirc, 0, 0.8)), 0.92 * co);
  const gas = x.sweep > 0; // no sweep, no gas exchange: the membrane is only a tube
  const e = gas ? eff / co : 0;
  const native = clamp(x.native, 0, 1);
  const s = clamp(0.97 - 0.93 * native, 0.04, 0.97);
  const cPost = contentOf(POST(x.fdo2), x.hb);
  const vaN = 0.15 + 4.6 * native;
  const vaM = x.sweep > 0 && x.flow > 0 ? 1 / (1 / x.sweep + 1 / (4 * x.flow)) : 0;
  const paco2 = clamp((0.863 * x.vco2) / Math.max(0.3, vaN + vaM), 15, 160);
  const cc = contentOf(Math.max(40, alveolarO2(x.fio2, Math.min(paco2, 90))), x.hb);
  const D = x.vo2 / (co * 10);
  let ca = (s * e * cPost - s * (1 - e) * D + (1 - s) * cc) / Math.max(0.03, 1 - s * (1 - e));
  ca = clamp(ca, contentOf(18, x.hb), cc + 5);
  const cv = Math.max(contentOf(10, x.hb), ca - D);
  const cOut = gas ? cPost : cv;
  const cDrain = clamp(x.recirc, 0, 0.8) * cOut + (1 - clamp(x.recirc, 0, 0.8)) * cv;
  const cPa = e * cPost + (1 - e) * cv;
  const pct = (c: number) => clamp(100 * satOf(po2OfContent(c, x.hb)), 5, 100);
  return {
    ratio: x.flow / co, effRatio: e, eff, shunt: s, sao2: pct(ca), pao2: po2OfContent(ca, x.hb), svo2: pct(cv), drain: pct(cDrain), pa: pct(cPa), post: pct(cOut), postPo2: gas ? POST(x.fdo2) : po2OfContent(cv, x.hb),
    paco2, vo2m: Math.max(0, x.flow * (cOut - cDrain) * 10), do2: co * ca * 10, doVo: (co * ca * 10) / Math.max(1, x.vo2),
  };
}
/** Simple bedside mixing: arterial saturation when the native lung adds nothing. */
export const mixSat = (flowShare: number, postSat: number, venSat: number) => clamp(flowShare, 0, 1) * postSat + (1 - clamp(flowShare, 0, 1)) * venSat;

export interface VaIn { flow: number; native: number; heart: number; fio2: number; fdo2: number; hb: number; vo2: number; lpCannula: boolean; vent: boolean; vav: boolean }
export type Site = 'coronary' | 'brainR' | 'armL' | 'gut' | 'legs';
export function va(x: VaIn) {
  const qe = Math.max(0.1, x.flow); const qn = Math.max(0.05, x.heart); const tot = qe + qn;
  const s = clamp(0.97 - 0.93 * clamp(x.native, 0, 1), 0.04, 0.97);
  const cPost = contentOf(POST(x.fdo2), x.hb);
  const cc = contentOf(Math.max(40, alveolarO2(x.fio2, 40)), x.hb);
  // V-AV sends a little under half of the pump flow to the right side, so the blood entering the lungs is already mixed.
  const back = x.vav ? clamp((0.45 * qe) / qn, 0, 0.9) : 0;
  const qa = x.vav ? 0.55 * qe : qe;
  const D = x.vo2 / (tot * 10);
  // cv = mean arterial content - D; mean = (qa cPost + qn cNat)/(qa+qn); cNat = s (back cPost + (1-back) cv) + (1-s) cc
  const w = qn / (qa + qn);
  const kv = w * s * (1 - back);
  const cv = clamp(((1 - w) * cPost + w * (s * back * cPost + (1 - s) * cc) - D) / Math.max(0.05, 1 - kv), contentOf(10, x.hb), cPost);
  const cNat = s * (back * cPost + (1 - back) * cv) + (1 - s) * cc;
  const mix = clamp(w, 0.02, 0.98);
  const pos: Record<Site, number> = { coronary: 0.06, brainR: 0.42, armL: 0.52, gut: 0.75, legs: 0.97 };
  const pct = (c: number) => clamp(100 * satOf(po2OfContent(c, x.hb)), 5, 100);
  const sat = (p: number) => { const k = clamp((p - mix + 0.06) / 0.12, 0, 1); return pct((1 - k) * cNat + k * cPost); };
  const sites = Object.fromEntries((Object.keys(pos) as Site[]).map((k) => [k, sat(pos[k])])) as Record<Site, number>;
  const pp = clamp(11 * qn, 1, 60);
  const distend = pp < 10 && !x.vent;
  return { mix, sites, native: pct(cNat), post: pct(cPost), svo2: pct(cv), total: tot, pp, map: clamp(38 + 7.5 * tot, 35, 105), distend, harlequin: sites.brainR < 90 && sites.legs - sites.brainR > 5, limb: !x.lpCannula };
}

/* ───────────── RESP and SAVE scores */
export type RespDx = 'viral' | 'bacterial' | 'asthma' | 'trauma' | 'aspiration' | 'other' | 'none';
export const RESP_DX: Record<RespDx, { l: string; pts: number }> = {
  viral: { l: 'Viral pneumonia', pts: 3 }, bacterial: { l: 'Bacterial pneumonia', pts: 3 }, asthma: { l: 'Asthma', pts: 11 }, trauma: { l: 'Trauma or burn', pts: 3 },
  aspiration: { l: 'Aspiration pneumonitis', pts: 5 }, other: { l: 'Other acute lung', pts: 1 }, none: { l: 'Nonrespiratory or chronic', pts: 0 },
};
export type RespFlag = 'immuno' | 'cns' | 'infection' | 'nmba' | 'ino' | 'bicarb' | 'arrest' | 'co2' | 'pip';
export const RESP_FLAGS: { k: RespFlag; l: string; pts: number }[] = [
  { k: 'immuno', l: 'Immunocompromised', pts: -2 }, { k: 'cns', l: 'CNS dysfunction (stroke, trauma, encephalopathy, seizures)', pts: -7 },
  { k: 'infection', l: 'Acute infection outside the lung', pts: -3 }, { k: 'nmba', l: 'Neuromuscular blocker before ECMO', pts: 1 },
  { k: 'ino', l: 'Inhaled nitric oxide before ECMO', pts: -1 }, { k: 'bicarb', l: 'Bicarbonate infusion before ECMO', pts: -2 },
  { k: 'arrest', l: 'Cardiac arrest before ECMO', pts: -2 }, { k: 'co2', l: 'PaCO2 75 mmHg or more', pts: -1 }, { k: 'pip', l: 'Peak pressure 42 cm H2O or more', pts: -1 },
];
export const respAge = (a: number) => (a >= 60 ? -3 : a >= 50 ? -2 : 0);
export const respMv = (h: number) => (h < 48 ? 3 : h <= 168 ? 1 : 0);
export const respScore = (age: number, mvHours: number, dx: RespDx, flags: RespFlag[]) => respAge(age) + respMv(mvHours) + RESP_DX[dx].pts + RESP_FLAGS.filter((f) => flags.includes(f.k)).reduce((t, f) => t + f.pts, 0);
export const RESP_CLASS: { c: string; lo: number; hi: number; range: string; surv: number }[] = [
  { c: 'I', lo: 6, hi: 99, range: '6 or more', surv: 92 }, { c: 'II', lo: 3, hi: 5, range: '3 to 5', surv: 76 }, { c: 'III', lo: -1, hi: 2, range: '-1 to 2', surv: 57 },
  { c: 'IV', lo: -5, hi: -2, range: '-5 to -2', surv: 33 }, { c: 'V', lo: -99, hi: -6, range: '-6 or less', surv: 18 },
];
export const respClass = (s: number) => RESP_CLASS.find((r) => s >= r.lo && s <= r.hi) ?? RESP_CLASS[4];
export const SAVE_CLASS: { c: string; range: string; surv: number }[] = [
  { c: 'I', range: 'over 5', surv: 75 }, { c: 'II', range: '1 to 5', surv: 58 }, { c: 'III', range: '-4 to 0', surv: 42 }, { c: 'IV', range: '-9 to -5', surv: 30 }, { c: 'V', range: '-10 or less', surv: 18 },
];

export const TESTS: SelfTest[] = [
  ['P/F 80 on 0.6', pfRatio(80, 0.6), 133.3, 0.1],
  ['OI: MAP 15, FiO2 0.6, PaO2 60', oxIndex(15, 0.6, 60), 15, 0.001],
  ['OSI: MAP 15, FiO2 0.6, SpO2 90', osIndex(15, 0.6, 90), 10, 0.001],
  ['Driving pressure 28 - 12', drivingPressure(28, 12), 16, 0.001],
  ['PBW woman 160 cm', pbw('female', 160), 52.4, 0.05],
  ['PBW man 175 cm', pbw('male', 175), 70.6, 0.05],
  ['Saturation at PO2 26.8', satOf(26.8), 0.5, 0.01],
  ['ECMO mixing: 60% of flow at 100%, rest at 65%', mixSat(0.6, 100, 65), 86, 0.001],
  ['RESP: 45 y, 24 h, viral, NMBA', respScore(45, 24, 'viral', ['nmba']), 7, 0.001],
  ['RESP: 62 y, 8 days, bacterial, arrest, PaCO2 80', respScore(62, 200, 'bacterial', ['arrest', 'co2']), -3, 0.001],
  ['RESP class of -3 survival', respClass(-3).surv, 33, 0.001],
  ['S/F 88 on 0.5 is moderate', bandSF(sfRatio(88, 0.5)) === 'moderate' ? 1 : 0, 1, 0],
  ['Low table row after 0.5/10 is FiO2 0.6', LOW_TABLE[nearestRow(LOW_TABLE, 0.5, 10) + 1][0], 0.6, 0.001],
  ['High table row after 0.4/16 is FiO2 0.5', HIGH_TABLE[nearestRow(HIGH_TABLE, 0.4, 16) + 1][0], 0.5, 0.001],
  ['A-a: PAO2 on 0.21, PaCO2 40', alveolarO2(0.21, 40), 99.7, 0.1],
];
