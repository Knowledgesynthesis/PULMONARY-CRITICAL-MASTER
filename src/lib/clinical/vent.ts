import type { SelfTest } from './types';

/* Domain `vent`: ventilator mechanics, a single-compartment lung model, asynchrony detection, weaning math.
   Pure functions only. Pressures cm H2O, volumes mL unless named L, flow L/min at the controls and L/s inside. */

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
export const round = (v: number, d = 0) => { const k = 10 ** d; return Math.round((Number.isFinite(v) ? v : 0) * k) / k; };

/* ───────────── body size and bedside mechanics */
export type Sex = 'male' | 'female';
/** Predicted body weight (kg): ARDSNet, 2.3 kg per inch over 60 in, metric form. */
export const pbw = (sex: Sex, cm: number) => Math.max(1, (sex === 'male' ? 50 : 45.5) + 0.91 * (cm - 152.4));
/** Static compliance, mL/cm H2O. */
export const compliance = (vtMl: number, pplat: number, peepTot: number) => (pplat - peepTot > 0 ? vtMl / (pplat - peepTot) : 0);
/** Airway resistance, cm H2O/L/s, from a constant flow in L/min. */
export const resistance = (ppeak: number, pplat: number, flowLpm: number) => (flowLpm > 0 ? (ppeak - pplat) / (flowLpm / 60) : 0);
/** Expiratory time constant (s): compliance (L/cm H2O) x resistance. */
export const tau = (cMl: number, r: number) => (cMl / 1000) * r;
/** Rapid shallow breathing index, breaths/min/L. */
export const rsbi = (rr: number, vtMl: number) => (vtMl > 0 ? rr / (vtMl / 1000) : 0);
/** New rate that brings PaCO2 to target if VT, dead space and CO2 production hold. */
export const newRate = (rr: number, paco2: number, target: number) => (target > 0 ? (rr * paco2) / target : rr);
/** Mechanical power (J/min), simplified equation for volume control. */
export const mechPower = (rr: number, vtMl: number, ppeak: number, dp: number) => 0.098 * rr * (vtMl / 1000) * (ppeak - dp / 2);
/** Henderson-Hasselbalch. */
export const phOf = (hco3: number, paco2: number) => 6.1 + Math.log10(Math.max(1, hco3) / (0.0307 * Math.max(5, paco2)));
export const hco3Of = (ph: number, paco2: number) => 0.0307 * paco2 * 10 ** (ph - 6.1);
/** Steady-state trapped volume (mL) with full passive exponential exhalation: VT f/(1-f), f = e^(-Te/tau). */
export function trapped(vtMl: number, te: number, tauS: number) {
  if (tauS <= 0) return 0;
  const f = Math.exp(-Math.max(0.05, te) / tauS);
  return (vtMl * f) / Math.max(0.02, 1 - f);
}
/** Pmus and dynamic transpulmonary driving pressure from an expiratory occlusion swing (positive number), Bertoni 2019. */
export const pmusFromOcc = (occ: number) => 0.75 * occ;
export const dynTpDriving = (ppeak: number, peep: number, occ: number) => ppeak - peep + (2 / 3) * occ;

/* ───────────── oxygen: alveolar gas, shunt, saturation (Severinghaus) */
export const satOf = (po2: number) => { const p = Math.max(1, po2); return 1 / (23400 / (p ** 3 + 150 * p) + 1); };
export function po2Of(sat: number) {
  let lo = 1, hi = 700;
  const s = clamp(sat, 0.05, 0.9999);
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (satOf(m) < s) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
/** Arterial PO2 and SpO2 from FiO2, PaCO2 and a shunt fraction (Hb 12 g/dL, arteriovenous difference 5 mL/dL). */
export function gasEstimate(fio2: number, paco2: number, shunt: number) {
  const pA = Math.max(30, fio2 * 713 - paco2 / 0.8);
  const hb = 12 * 1.34;
  const cc = hb * satOf(pA) + 0.0031 * pA;
  const q = clamp(shunt, 0, 0.6);
  const ca = cc - (q / (1 - q)) * 5;
  // solve content for PO2
  let lo = 10, hi = 700;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (hb * satOf(m) + 0.0031 * m < ca) lo = m; else hi = m; }
  const pao2 = clamp((lo + hi) / 2, 10, 700);
  return { pao2, spo2: clamp(satOf(pao2) * 100, 20, 100), pA };
}

/* ───────────── single-compartment ventilator model */
export type Mode = 'VC' | 'PC' | 'PS';
export interface VentSet {
  mode: Mode; vt: number; flow: number; ramp: boolean; pause: number;
  pinsp: number; ti: number; rr: number; peep: number; rise: number; cycleOff: number; trig: number;
}
export interface Lung {
  c: number; r: number; rex: number;
  /** peak inspiratory muscle pressure (0 = passive), efforts per min, neural inspiratory time (s) */
  effort: number; effRate: number; effTi: number;
  /** expiratory muscle push at the end of neural inspiration (cm H2O) */
  expPush?: number;
  /** cardiogenic or leak-driven oscillation of airway pressure that can trip a sensitive trigger (cm H2O) */
  osc?: number;
  /** effort that follows each mandatory breath after this delay (s): reverse triggering */
  entrain?: number;
}
export type StartBy = 'time' | 'patient' | 'auto';
export interface Breath { t: number; by: StartBy; end: number; peak: number; vti: number; expT: number }
export interface Effort { t: number; ti: number; met: boolean; entrained: boolean }
export interface Trace {
  t: number[]; paw: number[]; flow: number[]; vol: number[]; mus: number[];
  breaths: Breath[]; efforts: Effort[];
  ppeak: number; pplat: number; totPeep: number; autoPeep: number; meanPaw: number; vte: number; rate: number; ti: number; te: number;
  holdI: [number, number] | null; holdE: [number, number] | null; endExpFlow: number;
}
const REL = 0.1; // relaxation time constant of the inspiratory muscles, s
const musAt = (dt: number, peak: number, ti: number, push: number) => {
  if (dt < 0) return 0;
  if (dt < ti) return peak * Math.sin((Math.PI / 2) * (dt / ti));
  const d = dt - ti;
  const rel = peak * Math.exp(-d / REL);
  const ex = push > 0 && d < 0.7 ? push * Math.sin((Math.PI * d) / 0.7) : 0;
  return rel - ex;
};

/** Run the model to a steady state, then record `span` seconds from the start of a breath. */
export function simulate(s: VentSet, l: Lung, span = 12, hold: 'none' | 'insp' | 'exp' = 'none'): Trace {
  const dt = 0.01;
  const c = Math.max(3, l.c) / 1000; // L/cm H2O
  const r = Math.max(2, l.r), rex = Math.max(2, l.rex);
  const flowS = Math.max(3, s.flow) / 60;
  const vtL = Math.max(20, s.vt) / 1000;
  const cycle = 60 / Math.max(4, s.rr);
  const tiVC = s.ramp ? vtL / (flowS * 0.625) : vtL / flowS; // ramp falls from 100% to 25% of peak flow
  const effCycle = l.effRate > 0 ? 60 / l.effRate : 1e9;
  const warm = Math.max(30, 14 * cycle);
  const out: Trace = { t: [], paw: [], flow: [], vol: [], mus: [], breaths: [], efforts: [], ppeak: 0, pplat: 0, totPeep: s.peep, autoPeep: 0, meanPaw: 0, vte: 0, rate: 0, ti: 0, te: 0, holdI: null, holdE: null, endExpFlow: 0 };
  let v = 0; // litres above the relaxed volume at the set PEEP
  let phase: 'insp' | 'pause' | 'exp' | 'holdI' | 'holdE' = 'exp';
  let tb = 0, tPhase = 10, nextMand = 0, pkFlow = 0, vStart = 0;
  let effT = -1e9, nextEff = l.entrain === undefined && l.effort > 0 ? 1.1 : 1e9;
  let entrained = false;
  let rec = false, t0 = 0;
  let cur: Breath | null = null;
  let holdDone = hold === 'none';
  let nBreath = 0;
  const all: Breath[] = [], effs: Effort[] = [];
  let curEff: Effort | null = null;
  const maxT = warm + span + 3 * cycle + 6;
  let paw = s.peep, q = 0;
  for (let k = 0; k * dt < maxT; k++) {
    const t = k * dt;
    if (l.entrain === undefined && t >= nextEff) {
      effT = t; nextEff = t + effCycle; entrained = false;
      curEff = { t, ti: l.effTi, met: phase === 'insp' || phase === 'pause', entrained }; effs.push(curEff);
    }
    const mus = l.effort > 0 ? musAt(t - effT, l.effort, l.effTi, l.expPush ?? 0) : 0;
    const osc = (l.osc ?? 0) * Math.sin(2 * Math.PI * 1.35 * t);
    const palv = s.peep + v / c - mus - osc;
    // start a breath?
    const canTrig = phase === 'exp' && tPhase > 0.15;
    const pt = canTrig && palv < s.peep - s.trig;
    const mand = s.mode !== 'PS' && (phase === 'exp') && t >= nextMand;
    const wantHoldE = hold === 'exp' && !holdDone && rec && nBreath >= 2 && phase === 'exp' && (mand || (s.mode === 'PS' && pt));
    if (wantHoldE) { phase = 'holdE'; tPhase = 0; out.holdE = [t - t0, t - t0]; }
    else if (pt || mand) {
      const by: StartBy = mand && !pt ? 'time' : mus > 0.4 ? 'patient' : 'auto';
      if (cur) cur.expT = t - cur.end;
      if (!rec && t >= warm) { rec = true; t0 = t; }
      cur = { t: t - t0, by, end: t, peak: 0, vti: 0, expT: 0 };
      if (rec) { all.push(cur); nBreath++; }
      if (curEff && by !== 'time' && t - effT < l.effTi + 0.2) curEff.met = true;
      phase = 'insp'; tb = 0; tPhase = 0; pkFlow = 0; vStart = v; nextMand = t + cycle;
      if (l.entrain !== undefined && l.effort > 0) {
        effT = t + l.entrain; entrained = true;
        curEff = { t: effT, ti: l.effTi, met: true, entrained }; effs.push(curEff);
      }
    }
    // pressures and flows for this step
    if (phase === 'insp') {
      if (s.mode === 'VC') {
        q = s.ramp ? flowS * (1 - 0.75 * clamp(tb / tiVC, 0, 1)) : flowS;
        paw = palv + r * q;
        if (tb >= tiVC - dt / 2) { phase = s.pause > 0 ? 'pause' : 'exp'; tPhase = 0; }
      } else {
        const target = s.peep + s.pinsp * (1 - Math.exp(-tb / Math.max(0.02, s.rise / 3)));
        paw = target;
        q = (paw - palv) / r;
        pkFlow = Math.max(pkFlow, q);
        if (l.expPush && t - effT > l.effTi && t - effT < l.effTi + 0.7) paw += Math.max(0, (l.expPush ?? 0) * Math.sin((Math.PI * (t - effT - l.effTi)) / 0.7)) * 0.7;
        const off = s.mode === 'PS' ? (tb > 0.2 && q <= s.cycleOff * pkFlow) || tb >= 3 : tb >= s.ti - dt / 2;
        if (off) { phase = 'exp'; tPhase = 0; }
      }
      if (phase === 'exp' || phase === 'pause') {
        if (hold === 'insp' && !holdDone && rec && nBreath >= 2) { phase = 'holdI'; tPhase = 0; out.holdI = [t - t0, t - t0]; }
        else if (phase === 'exp' && cur) cur.end = t;
      }
    } else if (phase === 'pause') {
      q = 0; paw = palv;
      if (tPhase >= s.pause) { phase = 'exp'; tPhase = 0; if (cur) cur.end = t; }
    } else if (phase === 'holdI') {
      q = 0; paw = palv;
      if (tPhase >= 1) { phase = 'exp'; tPhase = 0; holdDone = true; if (cur) cur.end = t; if (out.holdI) out.holdI[1] = t - t0; nextMand = Math.max(nextMand, t + cycle * 0.6); }
    } else if (phase === 'holdE') {
      q = 0; paw = s.peep + (palv - s.peep) * (1 - Math.exp(-tPhase / 0.15));
      if (tPhase >= 1.5) { phase = 'exp'; tPhase = 1; holdDone = true; if (out.holdE) out.holdE[1] = t - t0; nextMand = t; }
    }
    if (phase === 'exp' && tPhase >= 0 && !(tb === 0 && tPhase === 0)) {
      q = -(palv - s.peep) / rex;
      paw = s.peep - Math.max(0, mus) * 0.12 - osc * 0.5 + (tPhase < 0.03 ? 1 : 0);
      if (q > 0) q *= 0.6; // the demand valve only partly follows an effort that has not triggered
    }
    v = Math.max(-0.4, v + q * dt);
    if (cur && phase === 'insp') { cur.peak = Math.max(cur.peak, paw); cur.vti = Math.max(cur.vti, v - vStart); }
    if (rec && t - t0 <= span) {
      if (k % 2 === 0) { out.t.push(t - t0); out.paw.push(paw); out.flow.push(q * 60); out.vol.push(v * 1000); out.mus.push(mus); }
    } else if (rec && t - t0 > span + 0.1) break;
    tb += dt; tPhase += dt;
  }
  out.breaths = all.filter((b) => b.t <= span);
  out.efforts = effs.map((e) => ({ ...e, t: e.t - t0 })).filter((e) => e.t >= 0 && e.t < span - 0.4);
  // summary numbers from the recorded window
  const full = out.breaths.filter((b) => b.expT > 0);
  const use = full.length ? full : out.breaths;
  const mean = (f: (b: Breath) => number) => (use.length ? use.reduce((a, b) => a + f(b), 0) / use.length : 0);
  out.ppeak = Math.max(s.peep, out.breaths.reduce((a, b) => Math.max(a, b.peak), 0));
  out.vte = mean((b) => b.vti) * 1000;
  out.ti = clamp(mean((b) => Math.max(0, b.end - t0 - b.t)), 0, 10);
  out.te = clamp(mean((b) => b.expT), 0, 30);
  out.rate = out.ti + out.te > 0 ? 60 / (out.ti + out.te) : 0;
  out.meanPaw = out.paw.length ? out.paw.reduce((a, b) => a + b, 0) / out.paw.length : s.peep;
  // passive holds, computed from volume so they do not need the manoeuvre
  const firsts = out.breaths.length > 1 ? out.breaths.slice(1) : out.breaths;
  const vEnd = firsts.length ? firsts.map((b) => { const i = out.t.findIndex((x) => x >= b.t - 1e-9); return i >= 0 ? out.vol[i] : 0; }).reduce((a, b) => a + b, 0) / firsts.length : 0;
  out.autoPeep = Math.max(0, vEnd / 1000 / c);
  out.totPeep = s.peep + out.autoPeep;
  out.pplat = s.peep + Math.max(0, vEnd / 1000 + out.vte / 1000) / c;
  const endIdx = firsts.length ? out.t.findIndex((x) => x >= firsts[0].t - 0.03) : -1;
  out.endExpFlow = endIdx > 0 ? out.flow[endIdx - 1] : 0;
  return out;
}

/* ───────────── asynchrony detection on a simulated trace */
export type Asyn = 'none' | 'ineffective' | 'auto' | 'double' | 'reverse' | 'starvation' | 'premature' | 'delayed';
export interface AsynEvent { t: number; end: number }
/** Flags each event of one kind with fixed, stated rules. */
export function detect(kind: Asyn, tr: Trace, s: VentSet, l: Lung): AsynEvent[] {
  const ev: AsynEvent[] = [];
  const span = tr.t.length ? tr.t[tr.t.length - 1] : 0;
  const at = (x: number) => clamp(Math.round(x / 0.02), 0, Math.max(0, tr.t.length - 1));
  if (kind === 'ineffective') tr.efforts.forEach((e) => { if (!e.entrained && !e.met) ev.push({ t: e.t, end: e.t + e.ti + 0.2 }); });
  if (kind === 'auto') tr.breaths.forEach((b) => { if (b.by === 'auto') ev.push({ t: b.t, end: b.t + 0.6 }); });
  if (kind === 'double') tr.breaths.forEach((b, i) => { const p = tr.breaths[i - 1]; if (p && p.expT > 0 && p.expT < 0.5) ev.push({ t: p.t, end: b.t + 0.9 }); });
  if (kind === 'reverse') tr.efforts.forEach((e) => { if (e.entrained && l.effort > 1) ev.push({ t: e.t, end: e.t + e.ti + 0.5 }); });
  if (kind === 'starvation' && s.mode === 'VC') tr.breaths.forEach((b) => {
    // airway pressure dragged to within 2 cm H2O of PEEP in mid-inspiration: the patient wants more flow than is set
    const mid = at(b.t + Math.min(0.35, tr.ti * 0.6));
    if (b.t + 0.5 < span && (tr.mus[mid] ?? 0) > 3 && (tr.paw[mid] ?? 99) < s.peep + 2) ev.push({ t: b.t, end: b.t + Math.max(0.6, tr.ti) });
  });
  if (kind === 'premature' || kind === 'delayed') tr.breaths.forEach((b) => {
    if (b.t + tr.ti > span) return;
    const e = tr.efforts.find((x) => x.t <= b.t + 0.05 && x.t > b.t - 1);
    if (!e) return;
    const gap = b.t + (b.expT > 0 ? lenOf(b, tr) : tr.ti) - (e.t + e.ti);
    if (kind === 'premature' && gap < -0.2) ev.push({ t: b.t, end: e.t + e.ti + 0.4 });
    if (kind === 'delayed' && gap > 0.35) ev.push({ t: b.t, end: b.t + lenOf(b, tr) + 0.3 });
  });
  return ev;
}
function lenOf(b: Breath, tr: Trace) {
  const i = tr.breaths.indexOf(b);
  const n = tr.breaths[i + 1];
  return n && b.expT > 0 ? Math.max(0.1, n.t - b.t - b.expT) : tr.ti;
}
/** Asynchrony index (%): events over ventilator cycles plus missed efforts. */
export function asyncIndex(events: number, tr: Trace) {
  const missed = tr.efforts.filter((e) => !e.met && !e.entrained).length;
  const total = tr.breaths.length + missed;
  return total > 0 ? clamp((100 * events) / total, 0, 100) : 0;
}

/* ───────────── asynchrony scenarios: a patient, a wrong setting, and the knobs that fix it */
export type AsynKind = Exclude<Asyn, 'none'>;
export type Knob = 'pinsp' | 'cyc' | 'trig' | 'flow' | 'vt' | 'effort';
export interface AsynCase { kind: AsynKind; pbw: number; set: VentSet; lung: Lung; knobs: Knob[] }
const PS0: VentSet = { mode: 'PS', vt: 400, flow: 60, ramp: false, pause: 0, pinsp: 10, ti: 1, rr: 14, peep: 5, rise: 0.12, cycleOff: 0.25, trig: 1.5 };
const VC0: VentSet = { ...PS0, mode: 'VC' };
export const ASYN_CASES: AsynCase[] = [
  { kind: 'ineffective', pbw: 55, set: { ...PS0, pinsp: 18, peep: 3 }, lung: { c: 65, r: 15, rex: 32, effort: 6, effRate: 24, effTi: 0.8 }, knobs: ['pinsp', 'cyc', 'trig'] },
  { kind: 'starvation', pbw: 65, set: { ...VC0, vt: 450, flow: 30, rr: 14 }, lung: { c: 50, r: 10, rex: 14, effort: 10, effRate: 22, effTi: 0.7 }, knobs: ['flow', 'effort', 'trig'] },
  { kind: 'double', pbw: 55, set: { ...VC0, vt: 330, flow: 60, rr: 16 }, lung: { c: 30, r: 12, rex: 12, effort: 13, effRate: 20, effTi: 1.1 }, knobs: ['vt', 'flow', 'effort'] },
  { kind: 'auto', pbw: 65, set: { ...PS0, trig: 0.5 }, lung: { c: 50, r: 12, rex: 14, effort: 6, effRate: 12, effTi: 0.9, osc: 0.9 }, knobs: ['trig', 'pinsp', 'cyc'] },
  { kind: 'delayed', pbw: 65, set: { ...PS0, pinsp: 12, cycleOff: 0.25 }, lung: { c: 90, r: 20, rex: 24, effort: 6, effRate: 13, effTi: 0.8 }, knobs: ['cyc', 'pinsp', 'trig'] },
  { kind: 'premature', pbw: 55, set: { ...PS0, pinsp: 9, cycleOff: 0.6 }, lung: { c: 27, r: 10, rex: 10, effort: 8, effRate: 20, effTi: 1.1 }, knobs: ['cyc', 'trig', 'pinsp'] },
  { kind: 'reverse', pbw: 60, set: { ...VC0, vt: 380, flow: 60, rr: 20 }, lung: { c: 35, r: 12, rex: 12, effort: 7, effRate: 20, effTi: 0.8, entrain: 0.35 }, knobs: [] },
];
export type Sedation = 'deep' | 'light' | 'paralyzed';
/** Applies the reverse-triggering answer: lighter sedation returns the trigger to the patient; paralysis removes the effort. */
export function sedate(c: AsynCase, sed: Sedation): AsynCase {
  if (c.kind !== 'reverse' || sed === 'deep') return c;
  return sed === 'paralyzed'
    ? { ...c, lung: { ...c.lung, effort: 0, effRate: 0, entrain: undefined } }
    : { ...c, set: { ...PS0, pinsp: 9 }, lung: { ...c.lung, effort: 7, effRate: 22, entrain: undefined } };
}
export function runAsyn(c: AsynCase) {
  const tr = simulate(c.set, c.lung, 12);
  const events = detect(c.kind, tr, c.set, c.lung);
  const others = ASYN_CASES.map((x) => x.kind).filter((k) => k !== c.kind && detect(k, tr, c.set, c.lung).length >= 2);
  return { tr, events, others, index: asyncIndex(events.length, tr), vtKg: tr.vte / c.pbw };
}

/** Venous return (% of baseline) when auto-PEEP lifts right atrial pressure: half of alveolar pressure reaches the pleura, gradient 8 mmHg (teaching model). */
export const venousReturn = (autoPeep: number) => clamp(100 * (1 - (Math.max(0, autoPeep) * 0.735 * 0.5) / 8), 5, 100);
/** Volume (mL) still trapped after t seconds off the ventilator. */
export const emptying = (v0: number, t: number, tauS: number) => Math.max(0, v0) * Math.exp(-Math.max(0, t) / Math.max(0.05, tauS));

/* ───────────── breath stacking, breath by breath */
export interface Stack { n: number; vee: number; vei: number; auto: number; pplat: number }
export function stack(vt: number, rr: number, ti: number, c: number, r: number, peep: number, n = 14): Stack[] {
  const tt = 60 / Math.max(4, rr);
  const te = Math.max(0.15, tt - ti);
  const f = Math.exp(-te / Math.max(0.05, tau(c, r)));
  let vee = 0;
  return Array.from({ length: n }, (_, i) => {
    const vei = vee + vt;
    const row = { n: i + 1, vee, vei, auto: vee / c, pplat: peep + vei / c };
    vee = vei * f;
    return row;
  });
}

/* ───────────── weaning */
export interface Trend { min: number; rr: number; vt: number; spo2: number; hr: number; sbp: number; etco2: number }
export type SbtCase = 'pass' | 'cardiac' | 'weak' | 'anxious';
const noise = (seed: number) => { const x = Math.sin(seed * 127.1) * 43758.5453; return (x - Math.floor(x) - 0.5) * 2; };
const ramp = (m: number, a: number, b: number) => clamp((m - a) / (b - a), 0, 1);
/** Deterministic 30-min SBT trend, one row a minute. */
export function sbtTrend(kind: SbtCase): Trend[] {
  return Array.from({ length: 31 }, (_, m) => {
    const j = (k: number, amp: number) => noise(m * 7.3 + k + kind.length * 11) * amp;
    let rr = 18, vt = 440, spo2 = 96, hr = 84, sbp = 126, et = 39;
    if (kind === 'pass') { rr += 4 * ramp(m, 0, 6); vt -= 30 * ramp(m, 0, 5); hr += 6 * ramp(m, 0, 8); sbp += 6 * ramp(m, 0, 8); }
    if (kind === 'cardiac') { const x = ramp(m, 6, 20); rr += 3 + 18 * x; vt -= 20 + 90 * x; hr = 92 + 34 * x; sbp = 138 + 52 * x; spo2 -= 9 * ramp(m, 9, 20); et -= 3 * x; }
    if (kind === 'weak') { const x = ramp(m, 1, 18); rr += 2 + 22 * x; vt -= 40 + 210 * x; hr += 24 * x; sbp += 14 * x; et += 15 * ramp(m, 5, 24); spo2 -= 5 * ramp(m, 12, 26); }
    if (kind === 'anxious') { const x = ramp(m, 0, 2) * (1 - ramp(m, 8, 15)); rr += 3 + 17 * x; vt += 60 * x; hr += 8 + 30 * x; sbp += 6 + 26 * x; et -= 8 * x; }
    return { min: m, rr: round(rr + j(1, 1)), vt: round((vt + j(2, 10)) / 5) * 5, spo2: clamp(round(spo2 + j(3, 0.6)), 70, 100), hr: round(hr + j(4, 2)), sbp: round(sbp + j(5, 3)), etco2: round(et + j(6, 0.8)) };
  });
}
/** Which stop criteria a trend row meets (Subira 2019 set; heart rate also over 20% above baseline). */
export function sbtStops(row: Trend, base: Trend): string[] {
  const o: string[] = [];
  if (row.rr > 35) o.push('RR over 35/min');
  if (row.spo2 < 90) o.push('SpO2 under 90%');
  if (row.hr > 140 || row.hr > base.hr * 1.2) o.push(row.hr > 140 ? 'HR over 140/min' : 'HR up more than 20%');
  if (row.sbp < 90) o.push('Systolic BP under 90');
  if (row.sbp > 180) o.push('Systolic BP over 180');
  return o;
}
/** Cuff leak (mL and % of inspired VT). */
export function cuffLeak(vti: number, lowest3: number[]) {
  const m = lowest3.length ? lowest3.reduce((a, b) => a + b, 0) / lowest3.length : vti;
  const ml = Math.max(0, vti - m);
  return { ml, pct: vti > 0 ? (100 * ml) / vti : 0 };
}
/** Dexamethasone for children at high risk of post-extubation obstruction: 0.5 mg/kg/dose, max 10 mg (Anene 1996). */
export const dexaChild = (kg: number) => Math.min(10, 0.5 * kg);

/* ───────────── ARDSNet lower PEEP / higher FiO2 steps */
export const LOW_PEEP: [number, number][] = [[0.3, 5], [0.4, 5], [0.4, 8], [0.5, 8], [0.5, 10], [0.6, 10], [0.7, 10], [0.7, 12], [0.7, 14], [0.8, 14], [0.9, 14], [0.9, 16], [0.9, 18], [1.0, 18], [1.0, 20], [1.0, 22], [1.0, 24]];
/** Nearest step at or above the present FiO2 and PEEP support. */
export function peepStep(fio2: number, peep: number) {
  let best = 0, d = Infinity;
  LOW_PEEP.forEach(([f, p], i) => { const x = Math.abs(f - fio2) * 40 + Math.abs(p - peep); if (x < d) { d = x; best = i; } });
  return best;
}

/* ───────────── starting settings */
export type Disease = 'normal' | 'ards' | 'obstr' | 'obese' | 'acid';
export type AgeBand = 'infant' | 'toddler' | 'preschool' | 'school' | 'adult';
/** Starting rate range by age (WikEM); adults by disease. */
export const RATE_BAND: Record<Exclude<AgeBand, 'adult'>, [number, number]> = { infant: [35, 55], toddler: [25, 45], preschool: [20, 30], school: [20, 25] };
export interface Start { vtKg: number; vt: number; rr: number; ti: number; flow: number; peep: number; fio2: number; ve: number; te: number; vtLo: number; vtHi: number; pplatMax: number }
export function starter(d: Disease, age: AgeBand, kg: number): Start {
  const child = age !== 'adult';
  let vtKg = 7, rr = 14, ti = 1, peep = 5, fio2 = 0.5, vtLo = 6, vtHi = 8, pplatMax = 30;
  if (!child) {
    if (d === 'ards') { vtKg = 6; rr = 22; ti = 0.9; peep = 10; fio2 = 0.6; vtLo = 4; vtHi = 8; }
    if (d === 'obstr') { vtKg = 7; rr = 12; ti = 0.8; peep = 5; }
    if (d === 'obese') { vtKg = 6; rr = 18; peep = 10; }
    if (d === 'acid') { vtKg = 8; rr = 28; ti = 0.8; }
  } else {
    const [lo, hi] = RATE_BAND[age];
    pplatMax = 28; vtHi = 8; vtLo = 6; vtKg = 7;
    rr = Math.round(lo + (hi - lo) * 0.25);
    if (d === 'ards') { vtKg = 6; vtLo = 4; rr = Math.round((lo + hi) / 2); peep = 8; fio2 = 0.6; }
    if (d === 'obstr') { rr = lo; vtKg = 6; }
    if (d === 'obese') { vtKg = 6; peep = 8; }
    if (d === 'acid') { rr = hi; }
    ti = 60 / rr / (d === 'obstr' ? 4 : 3);
  }
  const vt = Math.round((vtKg * kg) / 5) * 5 || 5;
  const te = 60 / rr - ti;
  return { vtKg, vt, rr, ti, flow: (vt / 1000 / ti) * 60, peep, fio2, ve: (vt * rr) / 1000, te, vtLo, vtHi, pplatMax };
}

/* ───────────── simple gas model for the simulator */
/** PaCO2 (mmHg) from CO2 production and alveolar ventilation; instrument plus anatomic dead space 1.6 mL/kg. */
export function paco2Model(vtMl: number, rr: number, kg: number, deadFrac: number, vco2: number) {
  const vd = 1.6 * kg + deadFrac * Math.max(0, vtMl - 1.6 * kg);
  const va = (Math.max(0, vtMl - vd) * rr) / 1000;
  return clamp(va > 0 ? (0.863 * vco2) / va : 150, 12, 150);
}

export const TESTS: SelfTest[] = [
  ['vent PBW male 175 cm', pbw('male', 175), 70.57, 0.01],
  ['vent PBW female 160 cm', pbw('female', 160), 52.42, 0.01],
  ['vent compliance 420/(25-10)', compliance(420, 25, 10), 28, 1e-9],
  ['vent resistance (40-25)/1 L/s', resistance(40, 25, 60), 15, 1e-9],
  ['vent RSBI 25/0.4', rsbi(25, 400), 62.5, 1e-9],
  ['vent new RR 20 x 60/45', newRate(20, 60, 45), 26.667, 0.001],
  ['vent time constant 60 mL x 10', tau(60, 10), 0.6, 1e-9],
  ['vent mechanical power', mechPower(20, 420, 30, 15), 18.522, 0.001], // 0.098 x 20 x 0.42 x 22.5
  ['vent trapped volume at Te = tau', trapped(500, 1, 1), 290.99, 0.01], // 500 x 0.36788/0.63212
  ['vent stack converges to trapped', stack(500, 12, 1, 60, 40, 5, 60)[59].vee, trapped(500, 4, 2.4), 0.01],
  ['vent pH from HCO3 24, PaCO2 40', phOf(24, 40), 7.391, 0.002],
  ['vent cuff leak 500 vs 380/390/400', cuffLeak(500, [380, 390, 400]).ml, 110, 1e-9],
  ['vent dexamethasone 30 kg capped', dexaChild(30), 10, 1e-9],
  ['vent PaCO2 model, VA 4 L/min, VCO2 200', paco2Model(612, 8, 70, 0, 200), 43.15, 0.01], // 0.863 x 200 / 4.0
  ['vent saturation at PO2 27', satOf(27) * 100, 50, 1.5],
  ['vent sim VC peak = PEEP + VT/C + RQ', simulate({ mode: 'VC', vt: 480, flow: 60, ramp: false, pause: 0, pinsp: 15, ti: 1, rr: 12, peep: 5, rise: 0.1, cycleOff: 0.25, trig: 2 }, { c: 60, r: 10, rex: 10, effort: 0, effRate: 0, effTi: 1 }).ppeak, 23, 0.35],
  ['vent sim auto-PEEP matches formula', simulate({ mode: 'VC', vt: 500, flow: 60, ramp: false, pause: 0, pinsp: 15, ti: 1, rr: 20, peep: 5, rise: 0.1, cycleOff: 0.25, trig: 2 }, { c: 60, r: 20, rex: 35, effort: 0, effRate: 0, effTi: 1 }).autoPeep, trapped(500, 2.5, 2.1) / 60, 0.5],
  ['vent asynchrony cases all start wrong', ASYN_CASES.filter((c) => runAsyn(c).events.length >= 2).length, 7, 0],
  ['vent flow 60 ends starvation', runAsyn({ ...ASYN_CASES[1], set: { ...ASYN_CASES[1].set, flow: 60 } }).events.length, 0, 0],
  ['vent PS 10 ends ineffective efforts', runAsyn({ ...ASYN_CASES[0], set: { ...ASYN_CASES[0].set, pinsp: 10 } }).events.length, 0, 0],
  ['vent venous return at auto-PEEP 10', venousReturn(10), 54.06, 0.01], // 1 - 3.675/8
];
