/* eslint-disable react-refresh/only-export-components */
import { useEffect, useId, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Check, Pause, Play, RotateCcw } from 'lucide-react';
import { Frame, Stat } from './Frame';
import { Slider, Toggle, Segmented, Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Plot, type Scale } from '@/components/ui/Plot';
import { pathOf } from '@/lib/plot';
import { cn } from '@/lib/utils';
import * as V from '@/lib/clinical/vent';

/* ───────────────────────── shared bits */
const BLUE = 'hsl(215 75% 55%)';
const RED = 'hsl(0 70% 52%)';
const GREEN = 'hsl(150 60% 40%)';
const AMBER = 'hsl(38 92% 50%)';
const VIOLET = 'hsl(265 60% 58%)';
const TEAL = 'hsl(175 70% 40%)';
const n0 = (v: number) => String(Math.round(Number.isFinite(v) ? v : 0));
const n1 = (v: number) => (Number.isFinite(v) ? v : 0).toFixed(1);

function Chips<K extends string>({ items, onPick, label, active }: { items: { v: K; l: string }[]; onPick: (v: K) => void; label: string; active?: K | null }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      <span className="text-xs text-muted-foreground">{label}:</span>
      {items.map((p) => (
        <button key={p.v} type="button" onClick={() => onPick(p.v)} aria-pressed={active === p.v}
          className={cn('rounded-full border px-2.5 py-1 text-xs font-medium transition hover:border-primary hover:bg-primary/5', active === p.v && 'border-primary bg-primary/10')}>
          {p.l}
        </button>
      ))}
    </div>
  );
}

/** A tappable yes/no item. */
function Item({ label, on, onChange, hint, tag }: { label: string; on: boolean; onChange: (v: boolean) => void; hint?: string; tag?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)}
      className={cn('flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition', on ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>
      <span className="min-w-0">{label}{hint && <span className="block text-xs text-muted-foreground">{hint}</span>}</span>
      <span aria-hidden className={cn('flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md px-1 text-xs font-bold', on ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>{tag ?? (on ? <Check className="h-3.5 w-3.5" /> : '')}</span>
    </button>
  );
}

function Note({ tone, title, children }: { tone: Tone; title: string; children?: ReactNode }) {
  const cls: Record<Tone, string> = {
    ok: 'border-emerald-500/50 bg-emerald-500/10', warn: 'border-amber-500/50 bg-amber-500/10', stop: 'border-rose-500/50 bg-rose-500/10', info: 'border-sky-500/50 bg-sky-500/10',
  };
  return (
    <div className={cn('min-w-0 rounded-xl border p-2 text-sm', cls[tone])}>
      <div className="font-semibold">{title}</div>
      {children && <div className="mt-0.5 text-xs opacity-90">{children}</div>}
    </div>
  );
}

const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Animation clock (s): rAF loop that stops on unmount, pauses while hidden, starts paused under reduced motion. About 30 updates a second. */
function useClock(period: number, speed = 1, on = true) {
  const [playing, setPlaying] = useState(() => !prefersReduced());
  const [t, setT] = useState(0);
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!playing || !on || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return;
    let raf = 0;
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      if (document.hidden) { last.current = null; return; }
      if (last.current === null) { last.current = now; return; }
      const d = now - last.current;
      if (d < 32) return;
      last.current = now;
      setT((x) => (period > 0 ? (x + Math.min(0.1, d / 1000) * speed) % period : 0));
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); last.current = null; };
  }, [playing, period, speed, on]);
  const safeT = Number.isFinite(t) ? Math.min(Math.max(0, t), Math.max(0, period - 1e-6)) : 0;
  return { t: safeT, playing, setPlaying };
}

function PlayButton({ playing, onToggle }: { playing: boolean; onToggle: () => void }) {
  return (
    <Button variant="outline" onClick={onToggle} aria-label={playing ? 'Pause animation' : 'Play animation'}>
      {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {playing ? 'Pause' : 'Play'}
    </Button>
  );
}

const zip = (a: number[], b: number[]): [number, number][] => a.map((x, i) => [x, b[i] ?? 0]);
const niceTicks = (lo: number, hi: number, n = 4) => {
  const raw = Math.max(1e-6, (hi - lo) / n);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw) ?? raw;
  const o: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) o.push(Number(v.toFixed(4)));
  return o;
};

/** A line that brightens up to the sweep time; the rest stays faint. */
function Sweep({ d, t, color, sx, top, bottom, id }: { d: string; t: number; color: string; sx: Scale; top: number; bottom: number; id: string }) {
  const x0 = sx(0);
  return (
    <g>
      <clipPath id={id}><rect x={x0} y={top - 4} width={Math.max(0, sx(t) - x0)} height={Math.max(1, bottom - top + 8)} /></clipPath>
      <path d={d} fill="none" stroke={color} strokeWidth={1.5} strokeOpacity={0.3} />
      <path d={d} fill="none" stroke={color} strokeWidth={2} clipPath={`url(#${id})`} />
      <line x1={sx(t)} x2={sx(t)} y1={top} y2={bottom} stroke="currentColor" strokeOpacity={0.35} />
    </g>
  );
}

/* ═════════════════════════ TOPIC 1: BASICS */

/* ───────────── the live ventilator */
type PatId = 'normal' | 'ards' | 'copd' | 'asthma' | 'obese' | 'child';
interface Pat { l: string; kg: number; c: number; r: number; rexK: number; shunt: number; recruit: number; dead: number; vco2: number; set: { vtKg: number; rr: number; flow: number; peep: number; fio2: number; pinsp: number; ti: number } }
const PATS: Record<PatId, Pat> = {
  normal: { l: 'Healthy lungs', kg: 70, c: 60, r: 9, rexK: 1.1, shunt: 0.05, recruit: 0, dead: 0.1, vco2: 200, set: { vtKg: 7, rr: 14, flow: 60, peep: 5, fio2: 0.4, pinsp: 9, ti: 1 } },
  ards: { l: 'ARDS', kg: 70, c: 28, r: 12, rexK: 1.1, shunt: 0.42, recruit: 0.016, dead: 0.35, vco2: 210, set: { vtKg: 6, rr: 24, flow: 60, peep: 10, fio2: 0.6, pinsp: 15, ti: 0.8 } },
  copd: { l: 'COPD', kg: 65, c: 70, r: 18, rexK: 1.7, shunt: 0.1, recruit: 0, dead: 0.35, vco2: 200, set: { vtKg: 7, rr: 12, flow: 70, peep: 5, fio2: 0.35, pinsp: 13, ti: 0.9 } },
  asthma: { l: 'Severe asthma', kg: 60, c: 55, r: 28, rexK: 1.4, shunt: 0.06, recruit: 0, dead: 0.25, vco2: 210, set: { vtKg: 7, rr: 11, flow: 80, peep: 0, fio2: 0.5, pinsp: 20, ti: 1 } },
  obese: { l: 'Obesity, PBW 60', kg: 60, c: 36, r: 13, rexK: 1.2, shunt: 0.3, recruit: 0.014, dead: 0.2, vco2: 240, set: { vtKg: 7, rr: 20, flow: 50, peep: 12, fio2: 0.5, pinsp: 13, ti: 0.9 } },
  child: { l: 'Child, 20 kg', kg: 20, c: 18, r: 22, rexK: 1.1, shunt: 0.08, recruit: 0, dead: 0.1, vco2: 110, set: { vtKg: 7, rr: 22, flow: 11, peep: 5, fio2: 0.4, pinsp: 9, ti: 0.8 } },
};
interface SimState { pat: PatId; mode: V.Mode; ramp: boolean; vtKg: number; rr: number; flow: number; peep: number; fio2: number; pinsp: number; ti: number; c: number; r: number; effort: number; cyc: number }
const fromPat = (p: PatId): SimState => ({ pat: p, mode: 'VC', ramp: false, ...PATS[p].set, c: PATS[p].c, r: PATS[p].r, effort: 0, cyc: 25 });
type MissionId = 'plateau' | 'trap' | 'stiff' | 'oxygen';
interface SimOut { tr: V.Trace; paco2: number; ph: number; pao2: number; spo2: number; vtKg: number; dp: number; ve: number }
const MISSIONS: Record<MissionId, { l: string; brief: string; start: Partial<SimState> & { pat: PatId }; ok: (o: SimOut, s: SimState) => boolean; win: string }> = {
  plateau: { l: 'Protect the ARDS lung', brief: 'Goal: plateau 30 or less, driving pressure 15 or less, and pH at least 7.25. Someone set 11 mL/kg.', start: { pat: 'ards', vtKg: 11, rr: 14 }, ok: (o) => o.tr.pplat <= 30.4 && o.dp <= 15.4 && o.ph >= 7.25, win: 'A smaller breath protects the lung; the faster rate pays for the lost CO2 clearance.' },
  trap: { l: 'Let the COPD lung empty', brief: 'Goal: auto-PEEP of 2 cm H2O or less with pH at least 7.20. The rate was set at 26.', start: { pat: 'copd', rr: 26, vtKg: 8, flow: 40 }, ok: (o) => o.tr.autoPeep <= 2 && o.ph >= 7.2, win: 'Expiratory time did it: a lower rate first, then faster inspiratory flow and a smaller breath.' },
  stiff: { l: 'Pressure control, stiffer lung', brief: 'Pressure control at 9 cm H2O. Compliance has just halved. Goal: tidal volume 6-8 mL/kg with plateau 30 or less.', start: { pat: 'normal', mode: 'PC', c: 25, pinsp: 9, rr: 18 }, ok: (o, s) => s.mode === 'PC' && s.c <= 30 && o.vtKg >= 6 && o.vtKg <= 8 && o.tr.pplat <= 30.4, win: 'In pressure control a stiff lung shows up as a small breath, not as a high-pressure alarm. Watch exhaled volume.' },
  oxygen: { l: 'Oxygenate without 100%', brief: 'Goal: SpO2 92% or more with FiO2 0.6 or less. PEEP is 0 in a patient with obesity.', start: { pat: 'obese', peep: 0, fio2: 0.6 }, ok: (o, s) => o.spo2 >= 92 && s.fio2 <= 0.6, win: 'PEEP reopened collapsed lung. Shunted blood never meets the extra oxygen, so FiO2 alone could not do it.' },
};

function runSim(s: SimState, hold: 'none' | 'insp' | 'exp'): SimOut {
  const p = PATS[s.pat];
  const set: V.VentSet = { mode: s.mode, vt: s.vtKg * p.kg, flow: s.flow, ramp: s.ramp, pause: 0, pinsp: s.pinsp, ti: s.ti, rr: s.rr, peep: s.peep, rise: 0.12, cycleOff: s.cyc / 100, trig: 1.5 };
  const eff = s.mode === 'PS' ? Math.max(4, s.effort) : s.effort;
  const lung: V.Lung = { c: s.c, r: s.r, rex: s.r * p.rexK, effort: eff, effRate: eff > 0 ? (s.mode === 'PS' ? (s.pat === 'child' ? 26 : 18) : s.rr + 3) : 0, effTi: s.pat === 'child' ? 0.6 : 0.9 };
  const tr = V.simulate(set, lung, 12, hold);
  const vtKg = tr.vte / p.kg;
  const paco2 = V.paco2Model(tr.vte, tr.rate, p.kg, p.dead, p.vco2);
  const over = Math.max(0, tr.pplat - 32) * 0.004;
  const shunt = V.clamp(p.shunt - p.recruit * Math.min(16, tr.totPeep) + over, 0.02, 0.55);
  const g = V.gasEstimate(s.fio2, paco2, shunt);
  return { tr, paco2, ph: V.phOf(s.pat === 'copd' ? 30 : 24, paco2), pao2: g.pao2, spo2: g.spo2, vtKg, dp: tr.pplat - tr.totPeep, ve: (tr.vte * tr.rate) / 1000 };
}

/** Three scalars and two loops with a moving cursor. */
function Scope({ tr, hold, loops = true, speed = 1, label }: { tr: V.Trace; hold?: 'none' | 'insp' | 'exp'; loops?: boolean; speed?: number; label: string }) {
  const uid = useId().replace(/:/g, '');
  const { t, playing, setPlaying } = useClock(12, speed);
  const pMax = Math.max(20, Math.ceil((tr.paw.reduce((a, b) => Math.max(a, b), 0) + 3) / 10) * 10);
  const fPk = tr.flow.reduce((a, b) => Math.max(a, Math.abs(b)), 10);
  const fMax = fPk > 60 ? Math.ceil(fPk / 40) * 40 : fPk > 20 ? 60 : 20;
  const vPk = tr.vol.reduce((a, b) => Math.max(a, b), 50);
  const vMax = vPk > 400 ? Math.ceil(vPk / 400) * 400 : vPk > 200 ? 400 : 200;
  const W = 640;
  const pad = { l: 44, r: 10, t: 12, b: 16 };
  const sx: Scale = (v) => pad.l + (v / 12) * (W - pad.l - pad.r);
  const mk = (arr: number[], lo: number, hi: number, h: number) => pathOf(zip(tr.t, arr), sx, (v) => h - pad.b - ((v - lo) / (hi - lo)) * (h - pad.t - pad.b));
  const paths = useMemo(() => ({ p: mk(tr.paw, 0, pMax, 150), f: mk(tr.flow, -fMax, fMax, 130), v: mk(tr.vol, 0, vMax, 110) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tr, pMax, fMax, vMax]);
  const i = Math.min(tr.t.length - 1, Math.max(0, Math.round(t / 0.02)));
  const b = [...tr.breaths].reverse().find((x) => x.t <= t) ?? tr.breaths[0];
  const loop = useMemo(() => {
    const k = b ? tr.breaths.indexOf(b) : -1;
    const n = tr.breaths[k + 1];
    const a = b ? Math.round(b.t / 0.02) : 0;
    const z = n ? Math.round(n.t / 0.02) : tr.t.length - 1;
    return { a, z: Math.max(a + 2, z) };
  }, [b, tr]);
  const seg = (xs: number[], ys: number[]): [number, number][] => { const o: [number, number][] = []; for (let k = loop.a; k <= loop.z && k < xs.length; k += 2) o.push([xs[k], ys[k]]); return o; };
  const time = [0, 2, 4, 6, 8, 10, 12];
  const strips = [
    { k: 'p', h: 150, lo: 0, hi: pMax, d: paths.p, c: AMBER, y: 'cm H2O', name: 'Pressure', now: tr.paw[i], ticks: niceTicks(0, pMax, 4) },
    { k: 'f', h: 130, lo: -fMax, hi: fMax, d: paths.f, c: GREEN, y: 'L/min', name: 'Flow', now: tr.flow[i], ticks: [-fMax, -fMax / 2, 0, fMax / 2, fMax] },
    { k: 'v', h: 110, lo: 0, hi: vMax, d: paths.v, c: BLUE, y: 'mL', name: 'Volume', now: tr.vol[i], ticks: niceTicks(0, vMax, 3) },
  ];
  return (
    <div className="min-w-0">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{label}</span>
        <PlayButton playing={playing} onToggle={() => setPlaying(!playing)} />
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[340px] space-y-1">
          {strips.map((q) => (
            <Plot key={q.k} w={W} h={q.h} x={[0, 12]} y={[q.lo, q.hi]} xTicks={q.k === 'v' ? time : []} yTicks={q.ticks} pad={pad} yLabel={q.y} title={`${q.name} against time over 12 seconds`}>
              {(sX, sY) => (
                <g>
                  {q.k === 'p' && tr.holdI && <HoldMark x0={sX(tr.holdI[0])} x1={sX(Math.min(12, tr.holdI[1]))} h={q.h} label="inspiratory hold" />}
                  {q.k === 'p' && tr.holdE && <HoldMark x0={sX(tr.holdE[0])} x1={sX(Math.min(12, tr.holdE[1]))} h={q.h} label="expiratory hold" />}
                  {q.k === 'f' && <line x1={sX(0)} x2={sX(12)} y1={sY(0)} y2={sY(0)} stroke="currentColor" strokeOpacity={0.5} />}
                  <Sweep d={q.d} t={t} color={q.c} sx={sX} top={pad.t} bottom={q.h - pad.b} id={`${uid}${q.k}`} />
                  {q.k === 'p' && tr.breaths.map((x) => <path key={x.t} d={`M${sX(x.t) - 4},${q.h - pad.b + 9} h8 l-4,-7 z`} fill={x.by === 'patient' ? VIOLET : x.by === 'auto' ? RED : 'currentColor'} fillOpacity={0.8}><title>{x.by === 'time' ? 'started by the clock' : x.by === 'patient' ? 'started by the patient' : 'started by noise'}</title></path>)}
                  <text x={pad.l + 6} y={pad.t + 8} fontSize={11} fontWeight={600} fill={q.c}>{q.name} {n0(q.now ?? 0)}</text>
                </g>
              )}
            </Plot>
          ))}
        </div>
      </div>
      {loops && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Plot w={300} h={220} x={[0, pMax]} y={[0, vMax]} xTicks={niceTicks(0, pMax, 4)} yTicks={niceTicks(0, vMax, 4)} xLabel="Pressure, cm H2O" yLabel="Volume, mL" title="Pressure-volume loop of the current breath">
            {(sX, sY) => (<g><path d={pathOf(seg(tr.paw, tr.vol), sX, sY)} fill="none" stroke={AMBER} strokeWidth={2} /><circle cx={sX(V.clamp(tr.paw[i] ?? 0, 0, pMax))} cy={sY(V.clamp(tr.vol[i] ?? 0, 0, vMax))} r={4} fill={RED} /></g>)}
          </Plot>
          <Plot w={300} h={220} x={[0, vMax]} y={[-fMax, fMax]} xTicks={niceTicks(0, vMax, 4)} yTicks={[-fMax, 0, fMax]} xLabel="Volume, mL" yLabel="Flow, L/min" title="Flow-volume loop of the current breath">
            {(sX, sY) => (<g><line x1={sX(0)} x2={sX(vMax)} y1={sY(0)} y2={sY(0)} stroke="currentColor" strokeOpacity={0.4} /><path d={pathOf(seg(tr.vol, tr.flow), sX, sY)} fill="none" stroke={GREEN} strokeWidth={2} /><circle cx={sX(V.clamp(tr.vol[i] ?? 0, 0, vMax))} cy={sY(V.clamp(tr.flow[i] ?? 0, -fMax, fMax))} r={4} fill={RED} /></g>)}
          </Plot>
        </div>
      )}
      <p className="mt-1 text-xs text-muted-foreground">Triangles under the pressure trace: <span style={{ color: VIOLET }}>violet</span> = started by the patient, gray = by the clock.{hold === 'none' || !hold ? '' : ' The shaded band is the hold.'}</p>
    </div>
  );
}
function HoldMark({ x0, x1, h, label }: { x0: number; x1: number; h: number; label: string }) {
  return (
    <g>
      <rect x={x0} y={12} width={Math.max(2, x1 - x0)} height={h - 28} fill={VIOLET} fillOpacity={0.18} />
      <text x={(x0 + x1) / 2} y={h - 20} fontSize={10} textAnchor="middle" fill="currentColor">{label}</text>
    </g>
  );
}

function VentSim() {
  const [s, setS] = useState<SimState>(() => fromPat('normal'));
  const [hold, setHold] = useState<'none' | 'insp' | 'exp'>('none');
  const [seen, setSeen] = useState<{ plat: boolean; tot: boolean }>({ plat: false, tot: false });
  const [mission, setMission] = useState<MissionId | null>(null);
  const set = <K extends keyof SimState>(k: K, v: SimState[K]) => { setS((p) => ({ ...p, [k]: v })); setHold('none'); setSeen({ plat: false, tot: false }); };
  const load = (next: SimState, m: MissionId | null) => { setS(next); setMission(m); setHold('none'); setSeen({ plat: false, tot: false }); };
  const o = useMemo(() => runSim(s, hold), [s, hold]);
  const p = PATS[s.pat];
  const { tr } = o;
  const passive = s.effort === 0 && s.mode !== 'PS';
  const press = (h: 'insp' | 'exp') => { setHold(h); setSeen((x) => (h === 'insp' ? { ...x, plat: true } : { ...x, tot: true })); };
  const vcPeakFlow = s.flow / 60;
  const parts = s.mode === 'VC'
    ? [{ l: 'PEEP', v: s.peep, c: VIOLET }, { l: 'Auto-PEEP', v: tr.autoPeep, c: RED }, { l: 'Volume / compliance', v: tr.vte / s.c, c: BLUE }, { l: 'Flow x resistance', v: Math.max(0, tr.ppeak - tr.pplat), c: AMBER }]
    : [{ l: 'PEEP', v: s.peep, c: VIOLET }, { l: 'Set pressure above PEEP', v: s.pinsp, c: BLUE }];
  const total = Math.max(1, parts.reduce((a, b) => a + b.v, 0));
  const lim = s.pat === 'child' ? 28 : 30;
  const alarms: { tone: Tone; t: string; b: string }[] = [];
  if (tr.ppeak > 40) alarms.push(tr.ppeak - tr.pplat > 15 ? { tone: 'stop', t: `High pressure: peak ${n0(tr.ppeak)}`, b: 'Most of it is flow x resistance. Hold inspiration: if the plateau is fine, treat the airway or slow the flow.' } : { tone: 'stop', t: `High pressure: peak ${n0(tr.ppeak)}`, b: 'The plateau is high too, so the lung or chest wall is the problem.' });
  if (tr.pplat > lim + 0.4) alarms.push({ tone: 'stop', t: `Plateau ${n0(tr.pplat)}, limit ${lim}`, b: tr.autoPeep > 3 ? 'Trapped gas is lifting it: give more time to exhale.' : 'Cut tidal volume by 1 mL/kg at a time.' });
  if (o.dp > 15.4) alarms.push({ tone: 'warn', t: `Driving pressure ${n0(o.dp)}`, b: 'Above 15. The breath is too big for this lung.' });
  if (tr.autoPeep > 2) alarms.push({ tone: tr.autoPeep > 5 ? 'stop' : 'warn', t: `Auto-PEEP ${n1(tr.autoPeep)}`, b: `Expiration lasts ${n1(tr.te)} s, but one time constant is ${n1(V.tau(s.c, s.r * p.rexK))} s. Flow never reaches zero. Lower the rate.` });
  if (o.vtKg > 8.4) alarms.push({ tone: 'warn', t: `VT ${n1(o.vtKg)} mL/kg PBW`, b: 'Above the 6-8 mL/kg range.' });
  if (o.vtKg < 4) alarms.push({ tone: 'warn', t: `Low tidal volume: ${n1(o.vtKg)} mL/kg`, b: s.mode === 'VC' ? 'Mostly dead space.' : 'In a pressure mode a stiff lung or blocked tube shows up as a small breath.' });
  if (s.mode === 'VC' && s.effort >= 6) alarms.push({ tone: 'warn', t: 'Scooped pressure curve', b: 'The patient is pulling against a fixed flow: flow starvation. Raise flow or use a pressure mode.' });
  if (o.ph < 7.2) alarms.push({ tone: 'stop', t: `pH near ${o.ph.toFixed(2)}`, b: 'Too little alveolar ventilation. Raise rate or volume, unless gas is trapped.' });
  if (o.paco2 < 32) alarms.push({ tone: 'warn', t: `PaCO2 near ${n0(o.paco2)}`, b: 'Overventilated. Lower the rate.' });
  if (o.spo2 < 88) alarms.push({ tone: 'stop', t: `SpO2 near ${n0(o.spo2)}%`, b: p.recruit > 0 ? 'Shunt: PEEP helps more than FiO2 here.' : 'Raise FiO2 first.' });
  const m = mission ? MISSIONS[mission] : null;
  const won = m ? m.ok(o, s) : false;
  return (
    <Frame id="vent-sim" title="Live ventilator" sub="A single-compartment lung on a ventilator you control. Change one thing, watch the trace, then hold a breath to see what is inside." src={['vt-walter2018', 'vt-emrath2021', 'vt-tau2025']}>
      <div className="space-y-2">
        <Chips label="Patient" active={mission ? null : s.pat} onPick={(k) => load(fromPat(k), null)} items={(Object.keys(PATS) as PatId[]).map((k) => ({ v: k, l: PATS[k].l }))} />
        <Chips label="Challenge" active={mission} onPick={(k) => load({ ...fromPat(MISSIONS[k].start.pat), ...MISSIONS[k].start }, k)} items={(Object.keys(MISSIONS) as MissionId[]).map((k) => ({ v: k, l: MISSIONS[k].l }))} />
      </div>
      {m && <div className="mt-2"><Verdict tone={won ? 'ok' : 'info'} title={won ? 'Solved' : m.l}>{won ? m.win : m.brief}</Verdict></div>}
      <div className="mt-3 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0">
          <Scope tr={tr} hold={hold} label={`${p.l}, PBW ${p.kg} kg, ${s.mode === 'VC' ? `volume control, ${s.ramp ? 'ramp' : 'square'} flow` : s.mode === 'PC' ? 'pressure control' : 'pressure support'}`} />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant={hold === 'insp' ? 'primary' : 'outline'} onClick={() => press('insp')}>Inspiratory hold</Button>
            <Button variant={hold === 'exp' ? 'primary' : 'outline'} onClick={() => press('exp')}>Expiratory hold</Button>
            <Button variant="ghost" onClick={() => setHold('none')} disabled={hold === 'none'}>Release</Button>
          </div>
        </div>
        <div className="min-w-0 space-y-2">
          <Segmented label="Mode" value={s.mode} onChange={(v) => set('mode', v)} options={[{ v: 'VC', l: 'Volume' }, { v: 'PC', l: 'Pressure' }, { v: 'PS', l: 'Support' }]} />
          {s.mode === 'VC' ? (
            <>
              <Slider label="Tidal volume" value={s.vtKg} min={3} max={12} step={0.5} unit=" mL/kg" onChange={(v) => set('vtKg', v)} hint={`${n0(s.vtKg * p.kg)} mL`} accent={BLUE} />
              <Slider label="Peak flow" value={s.flow} min={s.pat === 'child' ? 5 : 20} max={s.pat === 'child' ? 40 : 100} step={1} unit=" L/min" onChange={(v) => set('flow', v)} hint={`Inspiration lasts ${n1(tr.ti)} s`} accent={GREEN} />
              <Toggle label="Ramp (decelerating) flow" on={s.ramp} onChange={(v) => set('ramp', v)} />
            </>
          ) : (
            <Slider label={s.mode === 'PC' ? 'Inspiratory pressure above PEEP' : 'Pressure support'} value={s.pinsp} min={4} max={30} unit=" cm H2O" onChange={(v) => set('pinsp', v)} accent={AMBER} />
          )}
          {s.mode === 'PC' && <Slider label="Inspiratory time" value={s.ti} min={0.4} max={2} step={0.1} unit=" s" onChange={(v) => set('ti', v)} />}
          {s.mode === 'PS' && <Slider label="Cycle off at" value={s.cyc} min={5} max={70} step={5} unit="% of peak flow" onChange={(v) => set('cyc', v)} />}
          {s.mode !== 'PS' && <Slider label="Set rate" value={s.rr} min={6} max={40} unit=" /min" onChange={(v) => set('rr', v)} />}
          <div className="grid grid-cols-2 gap-3">
            <Slider label="PEEP" value={s.peep} min={0} max={20} onChange={(v) => set('peep', v)} accent={VIOLET} />
            <Slider label="FiO2" value={s.fio2} min={0.21} max={1} step={0.01} onChange={(v) => set('fio2', v)} />
          </div>
          <div className="rounded-xl border p-2">
            <div className="mb-1 text-sm font-semibold">The patient</div>
            <div className="grid grid-cols-2 gap-3">
              <Slider label="Compliance" value={s.c} min={s.pat === 'child' ? 5 : 10} max={s.pat === 'child' ? 30 : 100} onChange={(v) => set('c', v)} hint="mL/cm H2O" />
              <Slider label="Resistance" value={s.r} min={4} max={45} onChange={(v) => set('r', v)} hint="cm H2O/L/s" />
            </div>
            <Slider label="Patient effort" value={s.effort} min={0} max={15} unit=" cm H2O" onChange={(v) => set('effort', v)} hint={s.mode === 'PS' ? 'Support needs a breathing patient: at least 4 is used' : '0 = passive'} />
          </div>
        </div>
      </div>
      <div className="mt-3 rounded-xl border p-3">
        <div className="mb-1 text-sm font-semibold">Where the peak pressure goes{s.mode === 'VC' ? '' : ' (in pressure modes the machine fixes it; volume is the result)'}</div>
        <div className="flex h-7 w-full overflow-hidden rounded-lg" role="img" aria-label={parts.map((x) => `${x.l} ${n1(x.v)}`).join(', ')}>
          {parts.map((x) => <div key={x.l} className="flex items-center justify-center text-[11px] font-bold text-white" style={{ width: `${(100 * x.v) / total}%`, background: x.c }}>{x.v / total > 0.08 ? n0(x.v) : ''}</div>)}
        </div>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">{parts.map((x) => <span key={x.l} className="inline-flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: x.c }} />{x.l} {n1(x.v)}</span>)}</div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-live="polite">
        <Stat label="Peak" value={n0(tr.ppeak)} tone={tr.ppeak > 40 ? RED : undefined} />
        <Stat label="Plateau (needs a hold)" value={seen.plat ? n0(tr.pplat) : '?'} tone={seen.plat && tr.pplat > lim + 0.4 ? RED : undefined} />
        <Stat label="Total PEEP (needs a hold)" value={seen.tot ? n1(tr.totPeep) : '?'} tone={seen.tot && tr.autoPeep > 2 ? RED : undefined} />
        <Stat label="Exhaled VT" value={`${n0(tr.vte)} mL`} tone={o.vtKg > 8.4 || o.vtKg < 4 ? AMBER : undefined} />
        <Stat label="Rate / I:E" value={`${n0(tr.rate)} / 1:${n1(tr.ti > 0 ? tr.te / tr.ti : 0)}`} />
        <Stat label="Minute volume" value={`${n1(o.ve)} L`} />
        <Stat label="PaCO2, pH (model)" value={`${n0(o.paco2)}, ${o.ph.toFixed(2)}`} tone={o.ph < 7.2 ? RED : undefined} />
        <Stat label="PaO2, SpO2 (model)" value={`${n0(o.pao2)}, ${n0(o.spo2)}%`} tone={o.spo2 < 88 ? RED : undefined} />
      </div>
      {seen.plat && (
        <p className="mt-2 rounded-xl bg-muted/60 p-2 text-sm">
          <b>From the hold:</b> compliance = {n0(tr.vte)} / ({n0(tr.pplat)} - {n1(tr.totPeep)}) = <b>{n0(V.compliance(tr.vte, tr.pplat, tr.totPeep))} mL/cm H2O</b>
          {s.mode === 'VC' && !s.ramp && <>; resistance = ({n0(tr.ppeak)} - {n0(tr.pplat)}) / {vcPeakFlow.toFixed(2)} L/s = <b>{n0(V.resistance(tr.ppeak, tr.pplat, s.flow))} cm H2O/L/s</b></>}.
          {!passive && ' The patient is breathing, so at the bedside this plateau would not be reliable.'}
        </p>
      )}
      <div className="mt-3 grid gap-2 sm:grid-cols-2" aria-live="polite">
        {alarms.length ? alarms.map((a) => <Note key={a.t} tone={a.tone} title={a.t}>{a.b}</Note>) : <Note tone="ok" title="No alarm">Plateau {n0(tr.pplat)}, driving pressure {n0(o.dp)}, no trapping, and the gas model is in range.</Note>}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">One linear compartment, passive exponential exhalation. Compliance, resistance, shunt and dead space are teaching values, and the gas numbers are model estimates for seeing direction, not for predicting a patient.</p>
    </Frame>
  );
}

/* ───────────── starting settings */
const DIS: { v: V.Disease; l: string }[] = [{ v: 'normal', l: 'Healthy lungs' }, { v: 'ards', l: 'ARDS' }, { v: 'obstr', l: 'Asthma / COPD' }, { v: 'obese', l: 'Obesity' }, { v: 'acid', l: 'Metabolic acidosis' }];
const AGES: { v: V.AgeBand; l: string }[] = [{ v: 'infant', l: '< 1 y' }, { v: 'toddler', l: '1-2 y' }, { v: 'preschool', l: '2-6 y' }, { v: 'school', l: '6-12 y' }, { v: 'adult', l: 'Adult' }];
const KG0: Record<V.AgeBand, [number, number, number]> = { infant: [3, 10, 6], toddler: [8, 15, 11], preschool: [11, 24, 16], school: [18, 45, 28], adult: [40, 90, 70] };
const WHY: Record<V.Disease, { vt: string; rr: string; peep: string; fio2: string; first: string }> = {
  normal: { vt: 'Physiologic breath on predicted weight.', rr: 'Gives a normal minute ventilation.', peep: 'Prevents collapse at end-expiration.', fio2: 'Start high, then cut to the lowest FiO2 that holds SpO2 90-96%.', first: 'PaCO2 off target: change the rate with RR x PaCO2 / target.' },
  ards: { vt: 'The ARDSNet trial used 6 mL/kg; go to 4 if the plateau stays above the limit.', rr: 'A fast rate replaces the CO2 clearance lost with small breaths; the ceiling is 35.', peep: 'Holds the injured lung open; pair it with FiO2 by table.', fio2: 'Goal PaO2 55-80 mmHg or SpO2 88-95%.', first: 'Plateau above the limit: cut VT by 1 mL/kg. pH under 7.30: raise the rate.' },
  obstr: { vt: 'Small enough to empty before the next breath.', rr: 'The strongest lever for expiratory time.', peep: 'Low in a passive patient: extra PEEP can add to hyperinflation.', fio2: 'COPD: aim for SpO2 88-92%. Asthma usually needs little oxygen once ventilated.', first: 'Expiratory flow not at zero or total PEEP rising: lower the rate, even if PaCO2 climbs. pH 7.20 is acceptable.' },
  obese: { vt: 'Lungs did not grow with the weight. Use height.', rr: 'CO2 production is higher, so minute ventilation must be too.', peep: 'Abdomen and chest wall squeeze the lung; 7-20 cm H2O if blood pressure allows, head up.', fio2: 'Raise PEEP before accepting a high FiO2.', first: 'A plateau slightly over 30 may be chest wall: look at the driving pressure.' },
  acid: { vt: 'Upper end of the safe range.', rr: 'Match the minute ventilation the patient had before intubation, or pH collapses.', peep: 'Standard; the lung is not the problem.', fio2: 'Rarely limiting.', first: 'Recheck the gas within 30 min; if pH fell, raise the rate toward 35 and watch for trapping.' },
};
function VentSetup() {
  const [age, setAge] = useState<V.AgeBand>('adult');
  const [sex, setSex] = useState<V.Sex>('female');
  const [cm, setCm] = useState(165);
  const [act, setAct] = useState(95);
  const [kgC, setKgC] = useState(16);
  const [d, setD] = useState<V.Disease>('ards');
  const child = age !== 'adult';
  const kg = child ? kgC : V.pbw(sex, cm);
  const st = V.starter(d, age, kg);
  const wrong = child ? 0 : Math.round((st.vtKg * act) / 5) * 5;
  const w = WHY[d];
  const pickAge = (a: V.AgeBand) => { setAge(a); if (a !== 'adult') setKgC(KG0[a][2]); };
  const rows = [
    { k: 'Tidal volume', v: `${st.vt} mL`, s: `${n1(st.vt / kg)} mL/kg; range ${st.vtLo}-${st.vtHi}`, why: w.vt },
    { k: 'Rate', v: `${st.rr} /min`, s: child ? `age range ${V.RATE_BAND[age as Exclude<V.AgeBand, 'adult'>].join('-')}` : `minute volume ${n1(st.ve)} L`, why: w.rr },
    { k: 'Inspiratory time', v: `${st.ti.toFixed(2)} s`, s: `I:E 1:${n1(st.te / st.ti)}; mean flow ${n0(st.flow)} L/min`, why: `Leaves ${n1(st.te)} s to exhale. Three time constants empty 95% of the breath.` },
    { k: 'PEEP', v: `${st.peep} cm H2O`, s: 'recheck blood pressure', why: w.peep },
    { k: 'FiO2', v: d === 'normal' || d === 'acid' ? '1.0, then 0.4' : `1.0, then ${st.fio2.toFixed(1)}`, s: 'cut within minutes', why: w.fio2 },
    { k: 'Plateau limit', v: `${st.pplatMax} cm H2O`, s: 'driving pressure 15 or less', why: child ? 'PALICC-2 limit; up to 32 only with a stiff chest wall.' : 'Measure it now, after every change, and every 4 hours.' },
  ];
  const fat = child ? 1 : V.clamp(act / kg, 0.8, 2.4);
  const tall = child ? 90 : 96 + (cm - 140) * 0.6;
  return (
    <Frame id="vent-setup" title="First settings, with reasons" sub="Size, age and lung problem in; a full starting set out, plus the first thing to change after the gas." src={['vt-ardsnet', 'vt-walter2018', 'vt-palicc2', 'vt-pemvecc2017', 'vt-gayen2024', 'vt-bts2016', 'vt-obese2020']}>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-3">
          <Segmented label="Age" value={age} onChange={pickAge} options={AGES} />
          <Segmented label="Lungs" value={d} onChange={setD} options={DIS} />
          {child ? (
            <Slider label="Weight (ideal for height)" value={kgC} min={KG0[age][0]} max={KG0[age][1]} unit=" kg" onChange={setKgC} hint="In a child with obesity use the weight expected for height" />
          ) : (
            <>
              <Segmented label="Sex (for the formula)" value={sex} onChange={setSex} options={[{ v: 'female', l: 'Female' }, { v: 'male', l: 'Male' }]} />
              <Slider label="Height" value={cm} min={140} max={205} unit=" cm" onChange={setCm} />
              <Slider label="Actual weight" value={act} min={40} max={200} unit=" kg" onChange={setAct} hint="Only to show the error it causes" />
            </>
          )}
        </div>
        <div className="min-w-0">
          <svg viewBox="0 0 320 210" className="h-auto w-full" role="img" aria-label="Two bodies of the same height have the same lungs whatever their weight">
            {[{ x: 85, f: 1, t: child ? 'Weight for height' : 'Predicted weight' }, { x: 235, f: fat, t: child ? 'Same lungs' : 'Actual weight' }].map((b, i) => (
              <g key={b.t} className="text-muted-foreground">
                <circle cx={b.x} cy={178 - tall - 14} r={12} fill="currentColor" fillOpacity={0.25} />
                <path d={`M${b.x - 20 * b.f},${178 - tall + 8} Q${b.x},${178 - tall - 8} ${b.x + 20 * b.f},${178 - tall + 8} L${b.x + 23 * b.f},178 L${b.x - 23 * b.f},178 Z`} fill="currentColor" fillOpacity={0.18} stroke="currentColor" strokeOpacity={0.4} />
                {[-1, 1].map((k) => <ellipse key={k} cx={b.x + k * 9} cy={178 - tall + 34} rx={7} ry={tall * 0.17} fill={BLUE} fillOpacity={0.75} />)}
                <text x={b.x} y={194} textAnchor="middle" fontSize={11} fill="currentColor">{b.t}</text>
                <text x={b.x} y={207} textAnchor="middle" fontSize={12} fontWeight={700} fill={i ? RED : GREEN}>{i ? (child ? `${kgC} kg` : `${act} kg`) : `${n1(kg)} kg`}</text>
              </g>
            ))}
          </svg>
          {!child && (
            <Verdict tone={wrong / kg > 8.4 ? 'stop' : 'info'} title={`PBW ${n1(kg)} kg, not ${act} kg`}>
              {sex === 'male' ? '50' : '45.5'} + 0.91 x ({cm} - 152.4). Dosing {st.vtKg} mL/kg on actual weight would give {wrong} mL, which is {n1(wrong / kg)} mL/kg of lung size.
            </Verdict>
          )}
          {child && <Verdict tone="info" title={`${kgC} kg: ${n0(kgC * 6)}-${n0(kgC * 8)} mL a breath`}>Never above 10 mL/kg ({n0(kgC * 10)} mL). Use a cuffed tube with cuff pressure at or under 20 cm H2O.</Verdict>}
        </div>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r) => (
          <div key={r.k} className="rounded-xl border p-3">
            <div className="text-xs text-muted-foreground">{r.k}</div>
            <div className="text-xl font-bold tabular-nums">{r.v}</div>
            <div className="text-xs font-medium">{r.s}</div>
            <div className="mt-1 text-xs text-muted-foreground">{r.why}</div>
          </div>
        ))}
      </div>
      <div className="mt-3"><Verdict tone="warn" title="After the first gas (about 30 min)">{w.first}</Verdict></div>
      <p className="mt-2 text-xs text-muted-foreground">Rates for children come from a secondary table of normal ranges by age; set the inspiratory time from the flow curve.</p>
    </Frame>
  );
}

/* ───────────── gas to knob */
interface GasIn { vtKg: number; kg: number; rr: number; peep: number; fio2: number; pplat: number; ti: number; ph: number; co2: number; o2: number; target: number; obstr: boolean }
const GAS: Record<string, GasIn> = {
  od: { vtKg: 7, kg: 65, rr: 12, peep: 5, fio2: 0.5, pplat: 16, ti: 1, ph: 7.24, co2: 62, o2: 190, target: 42, obstr: false },
  ards: { vtKg: 6, kg: 70, rr: 24, peep: 8, fio2: 0.5, pplat: 27, ti: 0.8, ph: 7.25, co2: 56, o2: 52, target: 45, obstr: false },
  copd: { vtKg: 8, kg: 60, rr: 22, peep: 5, fio2: 0.4, pplat: 26, ti: 0.9, ph: 7.23, co2: 78, o2: 66, target: 60, obstr: true },
  hyper: { vtKg: 8, kg: 60, rr: 20, peep: 5, fio2: 0.6, pplat: 17, ti: 1, ph: 7.52, co2: 28, o2: 240, target: 40, obstr: false },
};
function GasAdjust() {
  const [s, setS] = useState<GasIn>(GAS.ards);
  const set = <K extends keyof GasIn>(k: K, v: GasIn[K]) => setS((p) => ({ ...p, [k]: v }));
  const vt = s.vtKg * s.kg;
  const hco3 = V.hco3Of(s.ph, s.co2);
  const want = V.newRate(s.rr, s.co2, s.target);
  const cap = s.obstr ? 14 : 35;
  const up = want > s.rr + 0.5, down = want < s.rr - 0.5;
  const okPh = s.ph >= (s.obstr ? 7.2 : 7.3) && s.ph <= 7.45;
  const rr = s.obstr ? Math.min(s.rr, cap) : V.clamp(Math.round(want), 6, cap);
  const co2At = (r: number) => (s.co2 * s.rr) / Math.max(1, r);
  const newCo2 = V.clamp(s.obstr ? s.co2 : co2At(rr), 10, 160);
  const newPh = V.phOf(hco3, newCo2);
  const roomP = s.pplat <= 28 && s.vtKg < 8;
  const step = V.peepStep(s.fio2, s.peep);
  const lowO2 = s.o2 < 55, highO2 = s.o2 > 80;
  const next = V.LOW_PEEP[V.clamp(step + (lowO2 ? 1 : highO2 ? -1 : 0), 0, V.LOW_PEEP.length - 1)];
  const te = 60 / s.rr - s.ti, te2 = 60 / rr - s.ti;
  const cards: { tone: Tone; t: string; b: string }[] = [];
  if (s.obstr) {
    cards.push(s.ph < 7.2
      ? { tone: 'stop', t: `pH ${s.ph.toFixed(2)}: treat the airway, keep the rate low`, b: 'Bronchodilators, steroids, suction, deeper sedation. Trapping limits CO2 removal, so a faster rate can make both worse.' }
      : { tone: 'ok', t: `Accept PaCO2 ${s.co2}`, b: 'pH 7.20 or more is tolerable in obstruction while the airways open.' });
    if (s.rr > cap) cards.push({ tone: 'warn', t: `Lower the rate from ${s.rr} to ${cap} or less`, b: `Expiratory time goes from ${n1(te)} to ${n1(60 / cap - s.ti)} s. Check that expiratory flow reaches zero.` });
    if (s.vtKg > 8) cards.push({ tone: 'warn', t: 'Cut tidal volume to 6-8 mL/kg', b: 'Smaller breaths empty sooner.' });
  } else if (okPh && Math.abs(want - s.rr) < 3) cards.push({ tone: 'ok', t: 'Leave ventilation alone', b: `pH ${s.ph.toFixed(2)} is inside 7.30-7.45.` });
  else if (up) {
    cards.push({ tone: 'warn', t: `Raise the rate from ${s.rr} to ${rr}`, b: `${s.rr} x ${s.co2} / ${s.target} = ${n1(want)}${want > cap ? `, above the ARDSNet ceiling of ${cap}` : ''}. Expiratory time falls to ${n1(te2)} s.` });
    if (want > cap) cards.push(roomP ? { tone: 'warn', t: `Then raise VT toward 8 mL/kg (${n0(8 * s.kg)} mL)`, b: 'There is room under a plateau of 30. Re-measure after each 1 mL/kg.' } : { tone: 'stop', t: 'No room in tidal volume', b: 'Plateau or volume is at its limit. Cut dead space (remove extra tubing, use a heated humidifier), accept pH 7.20 or more, and treat the cause.' });
  } else if (down) cards.push({ tone: 'warn', t: `Lower the rate from ${s.rr} to ${rr}`, b: `${s.rr} x ${s.co2} / ${s.target} = ${n1(want)}. ${s.vtKg > 8 ? 'Cut VT to 8 mL/kg or less first.' : 'Alkalosis lowers potassium, drive and cerebral blood flow.'}` });
  if (lowO2) cards.push({ tone: 'stop', t: `Oxygen: go to FiO2 ${next[0].toFixed(1)} with PEEP ${next[1]}`, b: 'PaO2 is under 55. This is the next step up the ARDSNet lower-PEEP table. Recheck plateau and blood pressure after PEEP.' });
  else if (highO2) cards.push({ tone: 'info', t: s.fio2 > 0.3 ? `Oxygen: come down to FiO2 ${Math.min(s.fio2, next[0]).toFixed(1)}, PEEP ${Math.min(s.peep, next[1])}` : 'Oxygen is already at the lowest step', b: 'PaO2 above 80 buys nothing here. Lower FiO2 first, then PEEP.' });
  else cards.push({ tone: 'ok', t: 'Oxygen on target', b: 'PaO2 55-80 mmHg is the ARDSNet goal. Do not chase a higher number.' });
  if (s.pplat > 30) cards.push({ tone: 'stop', t: `Plateau ${s.pplat}: cut VT by 1 mL/kg first`, b: `From ${n0(vt)} to ${n0(Math.max(4, s.vtKg - 1) * s.kg)} mL, down to 4 mL/kg if needed.` });
  const curve = Array.from({ length: 60 }, (_, i) => { const r = 6 + i * 0.6; return [r, V.clamp(co2At(r), 0, 120)] as [number, number]; });
  return (
    <Frame id="gas-adjust" title="From blood gas to knob" sub="Enter settings and gas. The engine picks the knob, does the arithmetic, and stops at the safety limits." src={['vt-paco2', 'vt-ardsnet', 'vt-bts2016']}>
      <Chips label="Patients" onPick={(k) => setS(GAS[k])} items={[{ v: 'ards', l: 'ARDS, hypoxemic and acidotic' }, { v: 'od', l: 'Overdose, underventilated' }, { v: 'copd', l: 'COPD at rate 22' }, { v: 'hyper', l: 'Overventilated' }]} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
          <Slider label="Rate" value={s.rr} min={6} max={40} onChange={(v) => set('rr', v)} hint="per min" />
          <Slider label="VT" value={s.vtKg} min={4} max={10} step={0.5} onChange={(v) => set('vtKg', v)} hint={`mL/kg PBW: ${n0(vt)} mL`} />
          <Slider label="PBW" value={s.kg} min={10} max={95} onChange={(v) => set('kg', v)} hint="kg" />
          <Slider label="Plateau" value={s.pplat} min={8} max={45} onChange={(v) => set('pplat', v)} hint="cm H2O" />
          <Slider label="PEEP" value={s.peep} min={0} max={24} onChange={(v) => set('peep', v)} />
          <Slider label="FiO2" value={s.fio2} min={0.21} max={1} step={0.01} onChange={(v) => set('fio2', v)} />
          <Slider label="pH" value={s.ph} min={6.9} max={7.7} step={0.01} onChange={(v) => set('ph', v)} accent={RED} />
          <Slider label="PaCO2" value={s.co2} min={15} max={120} onChange={(v) => set('co2', v)} hint="mmHg" accent={RED} />
          <Slider label="PaO2" value={s.o2} min={35} max={400} step={5} onChange={(v) => set('o2', v)} hint="mmHg" accent={RED} />
          <Slider label="Target PaCO2" value={s.target} min={30} max={80} onChange={(v) => set('target', v)} hint="mmHg" accent={GREEN} />
          <div className="col-span-2"><Toggle label="Asthma or COPD" hint="Expiratory time comes before PaCO2" on={s.obstr} onChange={(v) => set('obstr', v)} /></div>
        </div>
        <div className="min-w-0">
          <Plot w={360} h={250} x={[5, 42]} y={[0, 120]} xTicks={[10, 20, 30, 40]} yTicks={[20, 40, 60, 80, 100, 120]} xLabel="Rate, per min (same tidal volume)" yLabel="PaCO2, mmHg" title="PaCO2 falls as a hyperbola when the rate rises">
            {(sx, sy) => (
              <g>
                <rect x={sx(cap)} y={sy(120)} width={Math.max(0, sx(42) - sx(cap))} height={sy(0) - sy(120)} fill={RED} fillOpacity={0.1} />
                <text x={sx(cap) + 3} y={sy(112)} fontSize={9} fill={RED}>{s.obstr ? 'traps gas' : 'over 35'}</text>
                <line x1={sx(5)} x2={sx(42)} y1={sy(s.target)} y2={sy(s.target)} stroke={GREEN} strokeDasharray="4 3" />
                <text x={sx(41)} y={sy(s.target) - 4} fontSize={10} textAnchor="end" fill={GREEN}>target {s.target}</text>
                <path d={pathOf(curve, sx, sy)} fill="none" stroke={BLUE} strokeWidth={2.5} />
                <circle cx={sx(s.rr)} cy={sy(Math.min(120, s.co2))} r={6} fill={RED} />
                <text x={sx(s.rr) + 8} y={sy(Math.min(116, s.co2)) - 4} fontSize={11} fontWeight={700} fill={RED}>now</text>
                {rr !== s.rr && <><circle cx={sx(rr)} cy={sy(Math.min(120, co2At(rr)))} r={6} fill={GREEN} /><text x={sx(rr) + 8} y={sy(Math.min(116, co2At(rr))) + 12} fontSize={11} fontWeight={700} fill={GREEN}>{s.obstr ? 'if nothing trapped' : 'next'}</text></>}
              </g>
            )}
          </Plot>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Stat label="New rate" value={rr} />
            <Stat label="PaCO2 after" value={s.obstr ? 'recheck' : n0(newCo2)} />
            <Stat label="pH after" value={s.obstr ? 'recheck' : newPh.toFixed(2)} tone={!s.obstr && newPh < 7.2 ? RED : undefined} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Bicarbonate from this gas: {n0(hco3)} mmol/L, held constant. The curve assumes stable CO2 production and dead space.</p>
        </div>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2" aria-live="polite">{cards.map((c) => <Note key={c.t} tone={c.tone} title={c.t}>{c.b}</Note>)}</div>
    </Frame>
  );
}

/* ═════════════════════════ TOPIC 2: ALARMS, AUTO-PEEP, ASYNCHRONY */

/* ───────────── peak against plateau */
interface PresIn { peak: number; plat: number; set: number; tot: number; flow: number; vt: number }
const PRES: Record<string, PresIn> = {
  plug: { peak: 48, plat: 18, set: 5, tot: 5, flow: 60, vt: 450 },
  ptx: { peak: 52, plat: 43, set: 5, tot: 6, flow: 60, vt: 450 },
  ards: { peak: 38, plat: 29, set: 12, tot: 12, flow: 60, vt: 400 },
  asthma: { peak: 58, plat: 27, set: 5, tot: 14, flow: 70, vt: 450 },
  leak: { peak: 9, plat: 8, set: 5, tot: 5, flow: 60, vt: 450 },
};
function PressureDecoder() {
  const [s, setS] = useState<PresIn>(PRES.plug);
  const set = <K extends keyof PresIn>(k: K, v: number) => setS((p) => {
    const n = { ...p, [k]: v };
    if (k === 'set') n.tot = Math.max(n.tot, v);
    if (k === 'tot') n.set = Math.min(n.set, v);
    n.plat = Math.max(n.plat, n.tot + 1);
    if (k === 'peak') { n.peak = Math.max(v, n.tot + 1); n.plat = Math.min(n.plat, n.peak); } else n.peak = Math.max(n.peak, n.plat);
    return n;
  });
  const R = V.resistance(s.peak, s.plat, s.flow), C = V.compliance(s.vt, s.plat, s.tot), dp = s.plat - s.tot, auto = s.tot - s.set;
  const low = s.peak < 12;
  const hiR = R > 15, loC = !low && (C < 40 || s.plat > 30), trap = auto >= 3;
  const tIns = V.clamp(s.vt / 1000 / (s.flow / 60), 0.2, 3);
  const T = tIns + 3.4;
  const start = s.tot + (s.peak - s.plat);
  const wave: [number, number][] = [[-0.4, s.set], [-0.02, s.set], [0, Math.min(start, s.peak)], [tIns, s.peak], [tIns + 0.04, s.plat], [tIns + 0.8, s.plat]];
  for (let k = 0; k <= 20; k++) { const x = tIns + 0.82 + k * 0.07; if (x <= T) wave.push([x, s.set + (s.plat - s.set) * 0.35 * Math.exp(-(x - tIns - 0.82) / 0.25)]); }
  const yMax = Math.max(30, Math.ceil((s.peak + 4) / 10) * 10);
  const v: { tone: Tone; t: string; b: string } = low ? { tone: 'stop', t: 'Low pressure: gas is escaping', b: 'Disconnection, cuff leak, tube out, or a hole in the circuit. Compare inspired with exhaled volume and look at the patient first.' }
    : hiR && loC ? { tone: 'stop', t: 'Two problems: airway and lung', b: `Resistance is ${n0(R)} and compliance ${n0(C)}. ${trap ? 'Trapped gas explains part of the high plateau: total PEEP is above set PEEP.' : 'Fix the airway first; it is the quick win. Then remeasure.'}` }
      : hiR ? { tone: 'warn', t: 'Airway problem: resistance is high', b: `The ${n0(s.peak - s.plat)} cm H2O gap is flow x resistance: ${n0(R)} cm H2O/L/s, normal under 15. The plateau is safe, so do not cut tidal volume for this alarm.` }
        : loC ? { tone: 'stop', t: 'Lung or chest wall problem: compliance is low', b: `Peak and plateau rise together. Compliance ${n0(C)} mL/cm H2O, normal 60-80 on a ventilator. Exclude pneumothorax and auto-PEEP first.` }
          : { tone: 'ok', t: 'Nothing is blocked and nothing is stiff', b: `Resistance ${n0(R)}, compliance ${n0(C)}, driving pressure ${n0(dp)}.` };
  const causes = low ? [['Circuit apart or loose', 'Trace the tubing from the machine to the tube'], ['Cuff leak', 'Exhaled volume below inspired; gurgle at the mouth'], ['Tube out of the trachea', 'Flat capnogram']]
    : [
      ...(hiR ? [['Kink or bite', 'Look in the mouth; pass a suction catheter'], ['Secretions, plug, clot', 'Catheter will not pass; saw-tooth flow curve'], ['Bronchospasm', 'Wheeze; slow expiratory flow that misses zero'], ['Narrow tube or wet filter', 'Swap the filter; check tube size']] : []),
      ...(trap ? [['Auto-PEEP', `Total PEEP ${n0(s.tot)} against ${n0(s.set)} set: slow the rate, or disconnect if hypotensive`]] : []),
      ...(loC ? [['Pneumothorax', 'One silent side, hypotension; ultrasound shows no sliding'], ['Mainstem tube', 'Tube too deep at the lips; left side silent'], ['Edema, ARDS, collapse, pneumonia', 'Ultrasound, then chest film'], ['Abdomen or chest wall', 'Tense belly, obesity, burns, rigid chest']] : []),
    ];
  return (
    <Frame id="pressure-decoder" title="Peak against plateau" sub="One hold splits the alarm in two. The amber gap belongs to the airway, the blue one to the lung." src={['vt-walter2018', 'vt-emrath2021', 'vt-statpearls']}>
      <Chips label="Alarms" onPick={(k) => setS(PRES[k])} items={[{ v: 'plug', l: 'Peak 48, plateau 18' }, { v: 'ptx', l: 'Peak 52, plateau 43' }, { v: 'ards', l: 'ARDS' }, { v: 'asthma', l: 'Asthma' }, { v: 'leak', l: 'Peak 9' }]} />
      <div className="mt-3 grid gap-4 md:grid-cols-[1.3fr_1fr]">
        <div className="min-w-0">
          <Plot w={420} h={270} x={[-0.4, T]} y={[0, yMax]} xTicks={[0, 1, 2, 3, 4, 5, 6].filter((x) => x <= T)} yTicks={niceTicks(0, yMax, 5)} xLabel="Time, s (constant flow, then a hold)" yLabel="Airway pressure, cm H2O" title={`Pressure curve with peak ${s.peak} and plateau ${s.plat}`}>
            {(sx, sy) => {
              const bx = sx(T - 1);
              const bar = (a: number, b: number, c: string, t: string) => b - a > 0.4 && (
                <g key={t}><rect x={bx} y={sy(b)} width={9} height={Math.max(1, sy(a) - sy(b))} fill={c} />{b - a > yMax * 0.045 && <text x={bx + 13} y={(sy(a) + sy(b)) / 2 + 4} fontSize={11} fontWeight={600} fill={c}>{t}</text>}</g>
              );
              return (
                <g>
                  <rect x={sx(-0.4)} y={sy(s.set)} width={sx(T) - sx(-0.4)} height={sy(0) - sy(s.set)} fill={VIOLET} fillOpacity={0.12} />
                  <line x1={sx(tIns)} x2={bx} y1={sy(s.peak)} y2={sy(s.peak)} stroke={AMBER} strokeDasharray="3 3" />
                  <path d={pathOf(wave, sx, sy)} fill="none" stroke={hiR && !loC ? AMBER : loC ? BLUE : GREEN} strokeWidth={2.5} />
                  {bar(s.plat, s.peak, AMBER, `airway ${n0(s.peak - s.plat)}`)}
                  {bar(s.tot, s.plat, BLUE, `driving ${n0(dp)}`)}
                  {bar(s.set, s.tot, RED, `auto-PEEP ${n0(auto)}`)}
                  {bar(0, s.set, VIOLET, `PEEP ${n0(s.set)}`)}
                </g>
              );
            }}
          </Plot>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Stat label="Resistance (< 15)" value={n0(R)} tone={hiR ? AMBER : undefined} />
            <Stat label="Compliance (60-80)" value={n0(C)} tone={loC ? RED : undefined} />
            <Stat label="Driving pressure" value={n0(dp)} tone={dp > 15 ? RED : undefined} />
          </div>
        </div>
        <div className="space-y-2">
          <Slider label="Peak" value={s.peak} min={6} max={80} unit=" cm H2O" onChange={(x) => set('peak', x)} accent={AMBER} />
          <Slider label="Plateau (inspiratory hold)" value={s.plat} min={3} max={60} unit=" cm H2O" onChange={(x) => set('plat', x)} accent={BLUE} />
          <Slider label="Total PEEP (expiratory hold)" value={s.tot} min={0} max={24} unit=" cm H2O" onChange={(x) => set('tot', x)} accent={RED} />
          <Slider label="Set PEEP" value={s.set} min={0} max={20} unit=" cm H2O" onChange={(x) => set('set', x)} accent={VIOLET} />
          <Slider label="Flow" value={s.flow} min={20} max={100} step={5} unit=" L/min" onChange={(x) => set('flow', x)} />
          <Slider label="Tidal volume" value={s.vt} min={100} max={800} step={10} unit=" mL" onChange={(x) => set('vt', x)} />
        </div>
      </div>
      <div className="mt-3"><Verdict tone={v.tone} title={v.t}>{v.b}</Verdict></div>
      {causes.length > 0 && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {causes.map(([a, b]) => <div key={a} className="rounded-xl border p-2 text-sm"><b>{a}</b><span className="block text-xs text-muted-foreground">{b}</span></div>)}
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">Valid for constant flow in a passive patient. This tool calls the lung stiff when compliance is under 40 or the plateau is over 30.</p>
    </Frame>
  );
}

/* ───────────── asynchrony lab */
const ASY: Record<V.AsynKind, { l: string; look: string; why: string; fix: string; wrong: string }> = {
  ineffective: { l: 'Ineffective effort', look: 'A bump toward zero in expiratory flow with a small pressure dip, and no breath follows.', why: 'Big, long breaths leave gas behind. The muscles must first cancel auto-PEEP before the ventilator can feel them.', fix: 'Less support (smaller breath), earlier cycling off, treat the obstruction, PEEP near 75% of the intrinsic level.', wrong: 'Here the patient tries and the machine stays silent.' },
  starvation: { l: 'Flow starvation', look: 'Pressure is scooped out in mid-inspiration instead of climbing in a line.', why: 'Volume control delivers a fixed flow. The patient wants more, so they drag the pressure down.', fix: 'Raise the flow, use a pressure-targeted mode, and treat the cause of the high drive.', wrong: 'The breath is started and counted correctly; the shape during inspiration is the fault.' },
  double: { l: 'Double triggering', look: 'Two breaths back to back with almost no exhalation between them.', why: 'The machine finishes while the patient is still inhaling, so the same effort fires a second breath. The lung holds both volumes.', fix: 'A longer inspiratory time (slower flow or a slightly larger breath), pressure support, or a lower drive.', wrong: 'One effort produced two full breaths, less than half a second apart.' },
  auto: { l: 'Auto-triggering', look: 'Breaths start with no effort. The baseline ripples with the heartbeat, water or a leak.', why: 'The trigger is so sensitive that noise fires it.', fix: 'Make the trigger less sensitive, drain the circuit, find the leak.', wrong: 'No effort precedes these breaths. Turn on the effort trace to see it.' },
  delayed: { l: 'Delayed cycling', look: 'The breath runs on after the effort has ended; inspiratory flow has a long tail.', why: 'In obstruction the flow decays slowly, so it takes too long to reach the 25% cycle-off point.', fix: 'Raise the cycle-off threshold or shorten inspiratory time.', wrong: 'The machine keeps blowing after the patient has stopped inhaling.' },
  premature: { l: 'Premature cycling', look: 'The breath ends early. Expiratory flow is pulled back toward zero right after the switch.', why: 'In a stiff lung the flow decays fast and hits the cycle-off point while the patient still inhales.', fix: 'Lower the cycle-off threshold or lengthen inspiratory time.', wrong: 'The machine stops while the patient is still pulling.' },
  reverse: { l: 'Reverse triggering', look: 'The clock starts every breath, and an effort follows at the same delay each time.', why: 'In a deeply sedated patient the inflation itself sets off the diaphragm.', fix: 'Lighten sedation so that the patient triggers, or, where the effort harms a severely injured lung, abolish it with paralysis. No trial has settled which.', wrong: 'The order is reversed here: machine first, effort second.' },
};
const KNOB: Record<V.Knob, { l: string; min: number; max: number; step: number; unit: string }> = {
  pinsp: { l: 'Pressure support', min: 5, max: 24, step: 1, unit: ' cm H2O' }, cyc: { l: 'Cycle off at', min: 5, max: 70, step: 5, unit: '% of peak flow' },
  trig: { l: 'Trigger threshold', min: 0.5, max: 5, step: 0.5, unit: ' cm H2O' }, flow: { l: 'Inspiratory flow', min: 20, max: 80, step: 5, unit: ' L/min' },
  vt: { l: 'Tidal volume', min: 220, max: 520, step: 10, unit: ' mL' }, effort: { l: 'Patient drive (pain, fever, acidosis, sedation)', min: 3, max: 15, step: 1, unit: ' cm H2O' },
};
const knobGet = (c: V.AsynCase, k: V.Knob) => (k === 'cyc' ? Math.round(c.set.cycleOff * 100) : k === 'effort' ? c.lung.effort : c.set[k]);
const knobSet = (c: V.AsynCase, k: V.Knob, v: number): V.AsynCase => (k === 'effort' ? { ...c, lung: { ...c.lung, effort: v } } : { ...c, set: { ...c.set, [k === 'cyc' ? 'cycleOff' : k]: k === 'cyc' ? v / 100 : v } });

function AsynTrace({ tr, events, showMus, mark, onTap, tapped }: { tr: V.Trace; events: V.AsynEvent[]; showMus: boolean; mark: boolean; onTap?: (w: number) => void; tapped: number | null }) {
  const W = 640, pad = { l: 44, r: 10, t: 12, b: 16 };
  const pMax = Math.max(20, Math.ceil((tr.paw.reduce((a, b) => Math.max(a, b), 0) + 2) / 10) * 10);
  const fMax = Math.max(40, Math.ceil(tr.flow.reduce((a, b) => Math.max(a, Math.abs(b)), 0) / 40) * 40);
  const strips = [
    { k: 'Pressure', h: 140, lo: 0, hi: pMax, a: tr.paw, c: AMBER, y: 'cm H2O', ticks: niceTicks(0, pMax, 4) },
    { k: 'Flow', h: 140, lo: -fMax, hi: fMax, a: tr.flow, c: GREEN, y: 'L/min', ticks: [-fMax, 0, fMax] },
    ...(showMus ? [{ k: 'Patient effort (Pmus)', h: 96, lo: -1, hi: 16, a: tr.mus, c: VIOLET, y: 'cm H2O', ticks: [0, 5, 10, 15] }] : []),
  ];
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[340px] space-y-1">
        {strips.map((q, i) => (
          <Plot key={q.k} w={W} h={q.h} x={[0, 12]} y={[q.lo, q.hi]} pad={pad} yLabel={q.y} yTicks={q.ticks} xTicks={i === strips.length - 1 ? [0, 2, 4, 6, 8, 10, 12] : []} title={`${q.k} over 12 seconds`}>
            {(sx, sy) => (
              <g>
                {mark && events.map((e) => <rect key={e.t} x={sx(V.clamp(e.t, 0, 12))} y={pad.t} width={Math.max(2, sx(V.clamp(e.end, 0, 12)) - sx(V.clamp(e.t, 0, 12)))} height={q.h - pad.t - pad.b} fill={RED} fillOpacity={0.16} />)}
                {tapped !== null && !mark && <rect x={sx(tapped * 2)} y={pad.t} width={sx(2) - sx(0)} height={q.h - pad.t - pad.b} fill={BLUE} fillOpacity={0.12} />}
                {q.k === 'Flow' && <line x1={sx(0)} x2={sx(12)} y1={sy(0)} y2={sy(0)} stroke="currentColor" strokeOpacity={0.5} />}
                <path d={pathOf(zip(tr.t, q.a.map((v) => V.clamp(v, q.lo, q.hi))), sx, sy)} fill="none" stroke={q.c} strokeWidth={2} />
                <text x={pad.l + 6} y={q.k === 'Flow' ? q.h - pad.b - 6 : pad.t + 8} fontSize={11} fontWeight={600} fill={q.c}>{q.k}</text>
                {onTap && [0, 1, 2, 3, 4, 5].map((w) => <rect key={w} x={sx(w * 2)} y={0} width={sx(2) - sx(0)} height={q.h} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => onTap(w)} />)}
              </g>
            )}
          </Plot>
        ))}
        {onTap && (
          <div className="grid grid-cols-6 gap-1 pl-[7%]" role="group" aria-label="Tap the stretch that holds the problem">
            {[0, 1, 2, 3, 4, 5].map((w) => <button key={w} type="button" onClick={() => onTap(w)} aria-pressed={tapped === w} className={cn('rounded-lg border px-1 py-1 text-xs hover:border-primary', tapped === w && 'border-primary bg-primary/10')}>{w * 2}-{w * 2 + 2} s</button>)}
          </div>
        )}
      </div>
    </div>
  );
}
function AsynchronyLab() {
  const [i, setI] = useState(0);
  const [cs, setCs] = useState<V.AsynCase>(V.ASYN_CASES[0]);
  const [sed, setSed] = useState<V.Sedation>('deep');
  const [phase, setPhase] = useState<'find' | 'name' | 'fix'>('find');
  const [tapped, setTapped] = useState<number | null>(null);
  const [guess, setGuess] = useState<V.AsynKind | null>(null);
  const [mus, setMus] = useState(false);
  const [solved, setSolved] = useState<V.AsynKind[]>([]);
  const o = useMemo(() => V.runAsyn(V.sedate(cs, sed)), [cs, sed]);
  const kind = cs.kind, info = ASY[kind];
  const load = (k: number) => { const n = (k + V.ASYN_CASES.length) % V.ASYN_CASES.length; setI(n); setCs(V.ASYN_CASES[n]); setSed('deep'); setPhase('find'); setTapped(null); setGuess(null); setMus(false); };
  const hit = tapped !== null && o.events.some((e) => e.t < tapped * 2 + 2 && e.end > tapped * 2 + 0.15);
  const tap = (w: number) => setTapped(w);
  const name = (k: V.AsynKind) => { setGuess(k); if (k === kind) { setPhase('fix'); setMus(true); } };
  // premature end of a volume breath is a normal finding when the learner has just ended double triggering or starvation
  const side = o.others.filter((x) => !((kind === 'double' || kind === 'starvation') && x === 'premature'));
  const volOk = o.vtKg >= 4 && o.vtKg <= 8.4;
  const fixed = o.events.length === 0 && side.length === 0 && volOk;
  useEffect(() => { if (phase === 'fix' && fixed) setSolved((s) => (s.includes(kind) ? s : [...s, kind])); }, [phase, fixed, kind]);
  const verdict: { tone: Tone; t: string; b: string } = fixed ? { tone: 'ok', t: `Fixed: asynchrony index ${n0(o.index)}%`, b: info.fix }
    : o.events.length ? { tone: 'stop', t: `${o.events.length} events in 12 s, asynchrony index ${n0(o.index)}%`, b: `Try: ${info.fix.charAt(0).toLowerCase()}${info.fix.slice(1)}` }
      : !volOk ? { tone: 'warn', t: `Events gone, but the breath is ${n1(o.vtKg)} mL/kg`, b: o.vtKg < 4 ? 'Too little volume, or the trigger no longer feels the patient.' : 'Too large. Keep it at 8 mL/kg or less.' }
        : { tone: 'warn', t: `You traded it for: ${side.map((x) => ASY[x].l.toLowerCase()).join(', ')}`, b: ASY[side[0] ?? kind].fix };
  return (
    <Frame id="asynchrony-lab" title="Asynchrony lab" sub="Seven patients fight seven ventilators. Find the event, name it, then turn the knob that ends it." src={['vt-synapse2026', 'vt-oliveira2021', 'vt-thille2006', 'vt-thille2008', 'vt-jolliet2006']}>
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Patients">
        {V.ASYN_CASES.map((c, k) => (
          <button key={c.kind} type="button" onClick={() => load(k)} aria-pressed={i === k} className={cn('flex h-8 min-w-8 items-center justify-center rounded-full border px-2 text-xs font-semibold', i === k && 'border-primary bg-primary/10', solved.includes(c.kind) && 'text-emerald-600 dark:text-emerald-400')}>
            {solved.includes(c.kind) ? <><Check className="mr-0.5 h-3.5 w-3.5" />{ASY[c.kind].l}</> : k + 1}
          </button>
        ))}
        <span className="text-xs text-muted-foreground">{solved.length} of 7 fixed</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-semibold">Patient {i + 1}: {V.sedate(cs, sed).set.mode === 'VC' ? 'volume control' : 'pressure support'}, PBW {cs.pbw} kg</div>
        <div className="w-full sm:w-64"><Toggle label="Show patient effort" on={mus} onChange={setMus} /></div>
      </div>
      <div className="mt-2"><AsynTrace tr={o.tr} events={o.events} showMus={mus} mark={phase === 'fix' || (phase === 'name' && hit)} onTap={phase === 'find' ? tap : undefined} tapped={tapped} /></div>
      {phase === 'find' && (
        <div className="mt-3 space-y-2">
          {tapped === null ? <Note tone="info" title="Step 1. Tap the stretch where patient and machine disagree">Read pressure and flow together. The effort trace is a hint.</Note>
            : hit ? <Note tone="ok" title="Yes, there is an event there">Now name it.</Note> : <Note tone="warn" title={`${tapped * 2}-${tapped * 2 + 2} s looks synchronous`}>Look for a dip, a scoop, a pair, or a breath that ends at the wrong moment.</Note>}
          <Button onClick={() => setPhase('name')} disabled={tapped === null}>{hit ? 'Name it' : 'Show me and move on'}</Button>
        </div>
      )}
      {phase === 'name' && (
        <div className="mt-3">
          <div className="mb-2 text-sm font-medium">Step 2. Which asynchrony is it?</div>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(ASY) as V.AsynKind[]).map((k) => <button key={k} type="button" onClick={() => name(k)} className={cn('rounded-xl border px-3 py-1.5 text-sm hover:border-primary', guess === k && k !== kind && 'border-rose-500 bg-rose-500/10')}>{ASY[k].l}</button>)}
          </div>
          {guess && guess !== kind && <div className="mt-2"><Note tone="warn" title={`Not ${ASY[guess].l.toLowerCase()}`}>That one looks like this: {ASY[guess].look} {info.wrong}</Note></div>}
        </div>
      )}
      {phase === 'fix' && (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <Note tone="info" title={info.l}><b>See:</b> {info.look}<br /><b>Why:</b> {info.why}</Note>
            <Verdict tone={verdict.tone} title={verdict.t}>{verdict.b}</Verdict>
          </div>
          <div className="space-y-2">
            <div className="text-sm font-medium">Step 3. Turn the right knob</div>
            {kind === 'reverse'
              ? <Segmented label="Sedation" value={sed} onChange={setSed} options={[{ v: 'deep', l: 'Deep' }, { v: 'light', l: 'Lighter, pressure support' }, { v: 'paralyzed', l: 'Paralyzed' }]} />
              : cs.knobs.map((k) => <Slider key={k} label={KNOB[k].l} value={knobGet(cs, k)} min={KNOB[k].min} max={KNOB[k].max} step={KNOB[k].step} unit={KNOB[k].unit} onChange={(v) => setCs((c) => knobSet(c, k, v))} />)}
            <div className="grid grid-cols-2 gap-2">
              <Stat label="Tidal volume" value={`${n1(o.vtKg)} mL/kg`} tone={volOk ? undefined : RED} />
              <Stat label="Asynchrony index" value={`${n0(o.index)}%`} tone={o.index > 10 ? RED : undefined} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => { setCs(V.ASYN_CASES[i]); setSed('deep'); }}><RotateCcw className="h-4 w-4" /> Reset knobs</Button>
              <Button onClick={() => load(i + 1)}>Next patient</Button>
            </div>
          </div>
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">Index = events / (ventilator breaths + missed efforts). Above 10% counts as high. In real patients it needs minutes of recording, not 12 seconds; these tracings come from the lung model in the live ventilator.</p>
    </Frame>
  );
}

/* ───────────── breath stacking */
interface StackIn { vt: number; rr: number; flow: number; r: number; c: number }
const STK: Record<string, StackIn> = {
  asthma: { vt: 550, rr: 24, flow: 50, r: 50, c: 75 }, copd: { vt: 480, rr: 22, flow: 45, r: 26, c: 80 }, normal: { vt: 450, rr: 16, flow: 60, r: 10, c: 60 },
};
function BreathStack() {
  const [s, setS] = useState<StackIn>(STK.asthma);
  const [off, setOff] = useState(false);
  const set = (k: keyof StackIn, v: number) => { setS((p) => ({ ...p, [k]: v })); setOff(false); };
  const peep = 5;
  const tt = 60 / s.rr, ti = Math.min(tt - 0.2, s.vt / 1000 / (s.flow / 60)), te = tt - ti, tc = V.tau(s.c, s.r);
  const n = Math.max(4, Math.floor(40 / tt));
  const rows = V.stack(s.vt, s.rr, ti, s.c, s.r, peep, n);
  const last = rows[rows.length - 1];
  const steady = (x: StackIn) => { const t2 = 60 / x.rr, i2 = Math.min(t2 - 0.2, x.vt / 1000 / (x.flow / 60)); return V.trapped(x.vt, t2 - i2, V.tau(x.c, x.r)) / x.c; };
  const now = steady(s), vei = now * s.c + s.vt, plat = peep + vei / s.c, vr = V.venousReturn(now);
  const pts: [number, number][] = [[0, 0]];
  rows.forEach((b, k) => { const t0 = k * tt; pts.push([t0, b.vee], [t0 + ti, b.vei]); for (let j = 1; j <= 8; j++) { const d = (te * j) / 8; pts.push([t0 + ti + d, V.emptying(b.vei, d, tc)]); } });
  const tEnd = n * tt, xMax = off ? 100 : tEnd;
  if (off) for (let j = 1; j <= 40; j++) { const d = ((xMax - tEnd) * j) / 40; pts.push([tEnd + d, V.emptying(last.vei * Math.exp(-te / tc), d, tc)]); }
  const yMax = Math.max(1600, Math.ceil((Math.max(vei, last.vei) + 100) / 400) * 400);
  const fixes = [
    { l: 'Rate down by 6', v: steady({ ...s, rr: Math.max(6, s.rr - 6) }) }, { l: 'Tidal volume down by 100 mL', v: steady({ ...s, vt: Math.max(100, s.vt - 100) }) },
    { l: 'Flow up by 30 L/min', v: steady({ ...s, flow: s.flow + 30 }) }, { l: 'Bronchodilator: resistance halved', v: steady({ ...s, r: s.r / 2 }) },
  ];
  const best = fixes.reduce((a, b) => (b.v < a.v ? b : a));
  const inflate = V.clamp(vei / 1600, 0.1, 1.15), heart = off ? 1 : V.clamp(vr / 100, 0.35, 1);
  const showVr = off ? 100 : vr;
  return (
    <Frame id="breath-stack" title="Breath stacking" sub="When a breath starts before the last one has left, volume climbs, pressure climbs, and blood stops returning." src={['vt-tuxen1987', 'vt-williams1992', 'vt-gayen2024', 'vt-tau2025', 'vt-alviar2018']}>
      <Chips label="Patient" onPick={(k) => { setS(STK[k]); setOff(false); }} items={[{ v: 'asthma', l: 'Severe asthma, rate 24' }, { v: 'copd', l: 'COPD, rate 22' }, { v: 'normal', l: 'Healthy lungs' }]} />
      <div className="mt-3 grid gap-4 md:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0">
          <Plot w={480} h={280} x={[0, xMax]} y={[0, yMax]} xTicks={niceTicks(0, xMax, 5)} yTicks={niceTicks(0, yMax, 4)} xLabel={off ? 'Time, s (disconnected at the dashed line)' : 'Time, s'} yLabel="Volume above resting level, mL" title="Lung volume rising breath by breath">
            {(sx, sy) => (
              <g>
                <rect x={sx(0)} y={sy(yMax)} width={sx(xMax) - sx(0)} height={Math.max(0, sy(1400) - sy(yMax))} fill={RED} fillOpacity={0.1} />
                <line x1={sx(0)} x2={sx(xMax)} y1={sy(1400)} y2={sy(1400)} stroke={RED} strokeDasharray="5 3" />
                <text x={sx(xMax) - 4} y={sy(1400) - 4} fontSize={10} textAnchor="end" fill={RED}>1.4 L: complications in asthma (Williams 1992)</text>
                <path d={pathOf(pts, sx, sy)} fill="none" stroke={BLUE} strokeWidth={2} />
                <path d={pathOf(rows.map((b, k) => [k * tt, b.vee] as [number, number]), sx, sy)} fill="none" stroke={RED} strokeWidth={2} strokeDasharray="4 3" />
                <text x={sx(xMax) - 4} y={sy(0) - 5} fontSize={10} textAnchor="end" fill={RED}>dashed red = trapped gas</text>
                {off && <line x1={sx(tEnd)} x2={sx(tEnd)} y1={sy(0)} y2={sy(yMax)} stroke="currentColor" strokeDasharray="4 3" />}
              </g>
            )}
          </Plot>
          <Button variant={off ? 'primary' : 'outline'} onClick={() => setOff(!off)}>{off ? 'Reconnect' : 'Disconnect the ventilator'}</Button>
        </div>
        <div className="min-w-0">
          <svg viewBox="0 -14 220 196" className="h-auto w-full" role="img" aria-label={`Chest schematic: lungs ${inflate > 0.8 ? 'overinflated' : 'normal'}, venous return ${n0(showVr)} percent`}>
            <path d="M40,20 Q110,2 180,20 L192,150 Q110,168 28,150 Z" fill="none" stroke="currentColor" strokeOpacity={0.4} strokeWidth={2} />
            {[-1, 1].map((k) => <ellipse key={k} cx={110 + k * 42} cy={82} rx={18 + 16 * (off ? 0.35 : inflate)} ry={42 + 18 * (off ? 0.35 : inflate)} fill={BLUE} fillOpacity={0.25} stroke={BLUE} strokeWidth={2} />)}
            <ellipse cx={110} cy={98} rx={17 * heart} ry={22 * heart} fill={RED} fillOpacity={0.85} />
            <line x1={110} x2={110} y1={160} y2={124} stroke={BLUE} strokeWidth={Math.max(1.5, 9 * (showVr / 100))} />
            <text x={110} y={176} fontSize={12} textAnchor="middle" fill="currentColor">venous return {n0(showVr)}%</text>
            <text x={110} y={-1} fontSize={12} textAnchor="middle" fill="currentColor">{off ? 'chest emptying' : `trapped ${n0(now * s.c)} mL`}</text>
          </svg>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Auto-PEEP" value={`${n1(now)} cm H2O`} tone={now > 10 ? RED : now > 3 ? AMBER : undefined} />
            <Stat label="Plateau" value={n0(plat)} tone={plat > 30 ? RED : undefined} />
            <Stat label="Time to exhale" value={`${n1(te)} s`} />
            <Stat label="Time constants" value={n1(te / tc)} tone={te / tc < 3 ? AMBER : undefined} />
          </div>
        </div>
      </div>
      <div className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-2">
        <Slider label="Rate" value={s.rr} min={6} max={32} unit=" /min" onChange={(v) => set('rr', v)} />
        <Slider label="Tidal volume" value={s.vt} min={200} max={800} step={10} unit=" mL" onChange={(v) => set('vt', v)} />
        <Slider label="Inspiratory flow" value={s.flow} min={30} max={100} step={5} unit=" L/min" onChange={(v) => set('flow', v)} hint={`Inspiration ${n1(ti)} s, I:E 1:${n1(te / ti)}`} />
        <Slider label="Expiratory resistance" value={s.r} min={6} max={60} unit=" cm H2O/L/s" onChange={(v) => set('r', v)} hint={`Time constant ${n1(tc)} s`} />
        <Slider label="Compliance" value={s.c} min={20} max={100} unit=" mL/cm H2O" onChange={(v) => set('c', v)} />
      </div>
      <div className="mt-3 rounded-xl border p-3">
        <div className="mb-2 text-sm font-semibold">What each fix does to auto-PEEP (now {n1(now)})</div>
        <div className="space-y-1.5">
          {fixes.map((f) => (
            <div key={f.l} className="text-xs">
              <div className="flex justify-between"><span>{f.l}</span><b className="tabular-nums">{n1(f.v)}</b></div>
              <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full" style={{ width: `${V.clamp(now > 0.05 ? (100 * f.v) / now : 0, 0, 100)}%`, background: f.l === best.l ? GREEN : BLUE }} /></div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3">
        {off ? <Verdict tone="info" title="The disconnect test">Volume falls back within {n0(Math.max(1, 3 * tc))} s (three time constants). If blood pressure recovers during a 30-60 s apnea, trapped gas was the cause. If it does not, look for a tension pneumothorax.</Verdict>
          : vei >= 1400 ? <Verdict tone="stop" title={`End-inspiratory volume ${(vei / 1000).toFixed(1)} L`}>At 1.4 L or more, 11 of 17 asthma patients had complications; below it, none of 5. Lower the rate now.</Verdict>
            : now > 3 ? <Verdict tone="warn" title="Trapping">Only {n1(te / tc)} time constants to exhale; three are needed to empty 95%. Biggest gain here: {best.l.toLowerCase()}.</Verdict>
              : <Verdict tone="ok" title="The lung empties">{n1(te / tc)} time constants of expiration.</Verdict>}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">One compartment with a fixed time constant. Venous return is a teaching estimate: half of alveolar pressure reaches the pleura, against a normal gradient of 8 mmHg.</p>
    </Frame>
  );
}

/* ───────────── sudden desaturation drill */
type ActId = 'bag' | 'co2' | 'depth' | 'suction' | 'listen' | 'circuit' | 'us' | 'film';
type FixId = 'pull' | 'swap' | 'needle' | 'reconnect' | 'empty' | 'reintubate';
const ACTS: Record<ActId, { l: string; s: number; d?: string }> = {
  bag: { l: 'Disconnect, bag by hand with 100% oxygen', s: 10, d: 'E, S' }, co2: { l: 'Look at the capnogram', s: 5, d: 'D' }, depth: { l: 'Read tube depth at the lips', s: 5, d: 'D' }, suction: { l: 'Pass a suction catheter', s: 10, d: 'O' },
  listen: { l: 'Watch and listen to both sides', s: 10, d: 'P' }, circuit: { l: 'Check circuit and ventilator', s: 15, d: 'E' }, us: { l: 'Lung ultrasound', s: 30, d: 'P' }, film: { l: 'Order a chest film and wait', s: 240 },
};
const FIXES: Record<FixId, { l: string; s: number }> = {
  pull: { l: 'Pull the tube back until both sides ventilate', s: 10 }, swap: { l: 'Suction with saline, change the tube if still blocked', s: 40 }, needle: { l: 'Decompress the chest', s: 25 },
  reconnect: { l: 'Repair or replace the circuit', s: 10 }, empty: { l: 'Stay disconnected 30-60 s, press on the chest', s: 40 }, reintubate: { l: 'Tube out, mask ventilation, reintubate', s: 60 },
};
interface Crash { l: string; story: string; fall: number; fix: FixId; dx: string; find: Record<ActId, string>; learn: string }
const N = { co2: 'Normal waveform, 36 mmHg. The tube is in the airway.', depth: '22 cm at the lips, as charted.', suction: 'Passes easily to the end of the tube.', listen: 'Both sides rise, equal breath sounds.', circuit: 'Circuit tight, alarms explained, oxygen connected.', us: 'Lung sliding on both sides.', film: 'Four minutes later the film arrives. The patient has not waited.', bag: 'Easy to squeeze. Saturation does not recover.' };
const CRASH: Crash[] = [
  { l: 'After a turn', story: 'Adult with pneumonia, just rolled for a wash. High-pressure alarm, SpO2 falling.', fall: 0.16, fix: 'pull', dx: 'Displaced: right mainstem tube', find: { ...N, bag: 'Stiff bag. Saturation keeps drifting down.', depth: '27 cm at the lips. It was charted at 22.', listen: 'Right chest rises, left is silent.', us: 'No sliding on the left, but a lung pulse is present: lung not ventilated, no pneumothorax.' }, learn: 'Silence on the left after a move means a deep tube until the depth is read. A needle here would create the pneumothorax.' },
  { l: 'Thick secretions', story: 'Day 6, thick yellow secretions, dry circuit. Peak 55, plateau 19.', fall: 0.2, fix: 'swap', dx: 'Obstructed: mucus plug in the tube', find: { ...N, bag: 'Very hard to squeeze, little air enters.', co2: 'Small, slurred waveform.', suction: 'Stops at 20 cm. It will not pass.', listen: 'Faint sounds on both sides, no wheeze.' }, learn: 'High peak, normal plateau and a catheter that stops: the tube is blocked. If suction fails, change it at once.' },
  { l: 'After a line', story: 'Subclavian line placed 10 minutes ago. Peak and plateau both up, BP 70/40.', fall: 0.28, fix: 'needle', dx: 'Pneumothorax under tension', find: { ...N, bag: 'Very stiff bag. BP 65/35.', listen: 'Right side hyperexpanded and silent, neck veins full.', us: 'No sliding and no lung pulse on the right.', film: 'Cardiac arrest while waiting for the film.' }, learn: 'Shock with one silent, overfilled side is treated on the examination. Decompress, then place a drain.' },
  { l: 'Low-pressure alarm', story: 'Back from the scanner. Low-pressure and low-volume alarms, exhaled volume 90 mL.', fall: 0.22, fix: 'reconnect', dx: 'Equipment: the circuit is apart', find: { ...N, bag: 'Easy to bag. SpO2 climbs to 97%. The patient is fine off the machine.', co2: 'Flat on the ventilator, normal with the bag.', circuit: 'The expiratory limb is loose at the water trap.' }, learn: 'If bagging fixes it, the machine or the circuit is the problem.' },
  { l: 'Asthma, just intubated', story: 'Severe asthma, rate 24 since intubation 15 minutes ago. BP 60/30, SpO2 falling.', fall: 0.2, fix: 'empty', dx: 'Stacked breaths: auto-PEEP', find: { ...N, bag: 'A long sigh of air escapes for many seconds as you disconnect. BP starts to rise.', co2: 'Shark-fin waveform.', listen: 'Both sides overinflated, faint wheeze, equal.', circuit: 'Flow never reaches zero; total PEEP 19.' }, learn: 'Disconnection is both the test and the treatment. Restart at 10-14 a minute, with volume loading. No recovery within a minute: look for a pneumothorax.' },
  { l: 'Infant, taped tube', story: 'A 4-month-old coughs during suctioning. Low exhaled volume, SpO2 falling fast.', fall: 0.55, fix: 'reintubate', dx: 'Displaced: tube out of the trachea', find: { ...N, bag: 'Gurgling, no chest rise.', co2: 'Flat line.', depth: '7 cm at the lips. It was taped at 11.', listen: 'No breath sounds, air entry over the stomach.', us: 'No sliding on either side.' }, learn: 'A flat capnogram means the tube is not in the trachea. Take it out and use a mask. Infants desaturate fastest: high oxygen use, small reserve.' },
];
function DesatDrill() {
  const [k, setK] = useState(0);
  const [log, setLog] = useState<{ id: ActId | FixId; t: number; txt: string; fix: boolean }[]>([]);
  const c = CRASH[k];
  const done = log.some((x) => x.id === c.fix);
  const load = (n: number) => { setK((n + CRASH.length) % CRASH.length); setLog([]); };
  const hist = useMemo(() => {
    let t = 0, sat = 92, bag = false, ok = false;
    const pts: [number, number][] = [[0, sat]];
    log.forEach((e) => {
      const d = e.fix ? FIXES[e.id as FixId].s : ACTS[e.id as ActId].s;
      const helps = e.id === c.fix;
      for (let j = 1; j <= 6; j++) {
        const step = d / 6;
        t += step;
        const machine = bag && c.fix === 'reconnect';
        sat = V.clamp(sat + (machine ? 0.5 : -c.fall * (bag ? 0.6 : 1)) * step, 30, 97);
        pts.push([t, sat]);
      }
      if (e.id === 'bag') bag = true;
      if (helps) ok = true;
    });
    const low = pts.reduce((a, b) => Math.min(a, b[1]), 100);
    if (ok) for (let j = 1; j <= 10; j++) { t += 6; sat = Math.min(97, sat + Math.max(2, (97 - sat) * 0.3)); pts.push([t, sat]); }
    return { pts, t, sat, low };
  }, [log, c]);
  const act = (id: ActId | FixId, fix: boolean) => {
    if (done || log.some((x) => x.id === id)) return;
    const d = fix ? FIXES[id as FixId].s : ACTS[id as ActId].s;
    const t = log.length ? log[log.length - 1].t + d : d;
    const txt = !fix ? c.find[id as ActId] : id === c.fix ? `${c.dx}. Treated.` : id === 'needle' ? 'No air escapes. You may have caused a pneumothorax.' : 'No change. That was not the cause.';
    setLog((l) => [...l, { id, t, txt, fix }]);
  };
  const seen = new Set(log.map((x) => x.id));
  const secs = log.length ? log[log.length - 1].t : 0;
  const letters: { l: string; n: string; on: boolean }[] = [
    { l: 'D', n: 'Displaced', on: seen.has('co2') || seen.has('depth') }, { l: 'O', n: 'Obstructed', on: seen.has('suction') }, { l: 'P', n: 'Pneumothorax', on: seen.has('listen') || seen.has('us') }, { l: 'E', n: 'Equipment', on: seen.has('bag') || seen.has('circuit') }, { l: 'S', n: 'Stacked breaths', on: seen.has('bag') || seen.has('circuit') },
  ];
  const wrongFix = log.filter((x) => x.fix && x.id !== c.fix).length;
  const notes = done ? [
    log[0]?.id === 'bag' ? 'You took the patient off the machine first. Good: that treats two of the five causes.' : 'Next time disconnect and bag first: it treats equipment failure and stacking, and buys time.',
    seen.has('co2') ? 'You used the capnogram.' : 'You never looked at the capnogram, the 5-second test of tube position.',
    ...(seen.has('film') ? ['The film cost four minutes. This is a bedside diagnosis.'] : []),
    ...(wrongFix ? [`${wrongFix} treatment${wrongFix > 1 ? 's' : ''} did not match the findings.`] : []),
  ] : [];
  const xMax = Math.max(60, Math.ceil((hist.t + 5) / 60) * 60);
  const col = hist.sat < 80 ? RED : hist.sat < 90 ? AMBER : GREEN;
  return (
    <Frame id="desat-drill" title="Crash drill: the ventilated patient desaturates" sub="Every action costs seconds. Work DOPES, find the cause, treat it." src={['vt-walter2018', 'vt-statpearls', 'vt-gayen2024']}>
      <Chips label="Patient" active={String(k)} onPick={(v) => load(Number(v))} items={CRASH.map((x, i) => ({ v: String(i), l: x.l }))} />
      <div className="mt-3 rounded-xl border-l-4 border-rose-500 bg-muted/50 p-3 text-sm font-medium">{c.story}</div>
      <div className="mt-3 grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <Plot w={420} h={200} x={[0, xMax]} y={[30, 100]} xTicks={niceTicks(0, xMax, 5)} yTicks={[40, 60, 80, 90, 100]} xLabel="Seconds since the alarm" yLabel="SpO2, %" title={`Oxygen saturation, now ${n0(hist.sat)} percent`}>
          {(sx, sy) => (
            <g>
              <rect x={sx(0)} y={sy(80)} width={sx(xMax) - sx(0)} height={sy(30) - sy(80)} fill={RED} fillOpacity={0.08} />
              <path d={pathOf(hist.pts, sx, sy)} fill="none" stroke={col} strokeWidth={3} />
              <circle cx={sx(Math.min(xMax, hist.t))} cy={sy(hist.sat)} r={5} fill={col} />
              {log.map((e, i) => <circle key={`${e.id}${i}`} cx={sx(Math.min(xMax, e.t))} cy={sy(hist.pts[Math.min(hist.pts.length - 1, (i + 1) * 6)][1])} r={4} fill={e.fix ? (e.id === c.fix ? GREEN : RED) : BLUE}><title>{e.fix ? FIXES[e.id as FixId].l : ACTS[e.id as ActId].l}</title></circle>)}
              <text x={sx(xMax) - 4} y={sy(94)} fontSize={26} fontWeight={800} textAnchor="end" fill={col}>{n0(hist.sat)}</text>
            </g>
          )}
        </Plot>
        <div className="min-w-0">
          <div className="grid grid-cols-5 gap-1" aria-label="DOPES causes checked">
            {letters.map((x) => <div key={x.l} className={cn('rounded-lg border p-1 text-center', x.on ? 'border-emerald-500 bg-emerald-500/10' : 'opacity-60')}><div className="text-lg font-bold">{x.l}</div><div className="break-words text-[10px] leading-tight">{x.n}</div></div>)}
          </div>
          <ol className="mt-2 space-y-1 text-sm" aria-live="polite">
            {log.map((e, i) => <li key={`${e.id}${i}`} className={cn('rounded-lg bg-muted/50 px-2 py-1', e.fix && (e.id === c.fix ? 'bg-emerald-500/15' : 'bg-rose-500/15'))}><b className="tabular-nums">{e.t} s</b> {e.txt}</li>)}
            {!log.length && <li className="text-xs text-muted-foreground">Findings appear here.</li>}
          </ol>
        </div>
      </div>
      {!done ? (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div><div className="mb-1 text-sm font-semibold">Assess</div><div className="grid gap-1.5">{(Object.keys(ACTS) as ActId[]).map((a) => <button key={a} type="button" disabled={seen.has(a)} onClick={() => act(a, false)} className="flex justify-between gap-2 rounded-xl border px-3 py-1.5 text-left text-sm hover:border-primary disabled:opacity-40"><span>{ACTS[a].l}</span><span className="shrink-0 text-xs text-muted-foreground">{ACTS[a].s} s</span></button>)}</div></div>
          <div><div className="mb-1 text-sm font-semibold">Treat</div><div className="grid gap-1.5">{(Object.keys(FIXES) as FixId[]).map((a) => <button key={a} type="button" disabled={seen.has(a)} onClick={() => act(a, true)} className="flex justify-between gap-2 rounded-xl border px-3 py-1.5 text-left text-sm hover:border-primary disabled:opacity-40"><span>{FIXES[a].l}</span><span className="shrink-0 text-xs text-muted-foreground">{FIXES[a].s} s</span></button>)}</div></div>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <Verdict tone={hist.low >= 80 && !wrongFix ? 'ok' : 'warn'} title={`${c.dx}. Fixed in ${secs} s, lowest SpO2 ${n0(hist.low)}%`}>{c.learn}</Verdict>
          <ul className="list-disc space-y-0.5 pl-5 text-sm">{notes.map((x) => <li key={x}>{x}</li>)}</ul>
          <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setLog([])}><RotateCcw className="h-4 w-4" /> Try again</Button><Button onClick={() => load(k + 1)}>Next patient</Button></div>
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">Times and the rate of desaturation are teaching values. Bag adults at 8-10 breaths a minute.</p>
    </Frame>
  );
}

/* ═════════════════════════ TOPIC 3: LIBERATION */

/** A number against its limit: green side passes. */
function Bullet({ label, value, min, max, limit, lowGood, unit, text }: { label: string; value: number; min: number; max: number; limit: number; lowGood: boolean; unit: string; text?: string }) {
  const pc = (v: number) => V.clamp((100 * (v - min)) / (max - min), 0, 100);
  const ok = lowGood ? value <= limit : value >= limit;
  return (
    <div className="min-w-0 text-xs">
      <div className="flex justify-between gap-2"><span>{label}</span><span className="shrink-0 tabular-nums"><b className={ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>{text ?? value}{unit}</b> <span className="text-muted-foreground">({lowGood ? 'max' : 'min'} {limit}{unit})</span></span></div>
      <div className="relative mt-1 h-3 overflow-hidden rounded-full" style={{ background: 'hsl(0 70% 52% / .22)' }}>
        <div className="absolute inset-y-0" style={{ left: lowGood ? 0 : `${pc(limit)}%`, right: lowGood ? `${100 - pc(limit)}%` : 0, background: 'hsl(150 60% 40% / .35)' }} />
        <div className="absolute inset-y-0 w-1.5 -translate-x-1/2 rounded-full bg-foreground" style={{ left: `${V.clamp(pc(value), 1.5, 98.5)}%` }} />
      </div>
    </div>
  );
}

/* ───────────── readiness for a breathing trial */
interface Ready { child: boolean; pf: number; fio2: number; peep: number; spo2: number; rr: number; ne: number; pip: number; cause: boolean; awake: boolean; cough: boolean; secr: boolean; effort: boolean; hard: boolean }
const READY: Record<string, Ready> = {
  go: { child: false, pf: 240, fio2: 0.35, peep: 6, spo2: 96, rr: 20, ne: 0, pip: 18, cause: true, awake: true, cough: true, secr: true, effort: true, hard: false },
  shock: { child: false, pf: 170, fio2: 0.4, peep: 8, spo2: 94, rr: 24, ne: 0.45, pip: 20, cause: false, awake: true, cough: true, secr: true, effort: true, hard: true },
  deep: { child: false, pf: 260, fio2: 0.3, peep: 5, spo2: 98, rr: 14, ne: 0.05, pip: 18, cause: true, awake: false, cough: true, secr: true, effort: false, hard: false },
  child: { child: true, pf: 260, fio2: 0.4, peep: 6, spo2: 97, rr: 28, ne: 0, pip: 18, cause: true, awake: true, cough: true, secr: true, effort: true, hard: false },
};
function Readiness() {
  const [s, setS] = useState<Ready>(READY.go);
  const set = <K extends keyof Ready>(k: K, v: Ready[K]) => setS((p) => ({ ...p, [k]: v }));
  const blocks: { t: string; b: string }[] = [];
  if (!s.cause) blocks.push({ t: 'The reason for ventilation is not improving', b: 'Treat it first. A trial now only tires the patient.' });
  if (s.child) {
    if (s.fio2 > 0.45) blocks.push({ t: `FiO2 ${s.fio2.toFixed(2)} is over 0.45`, b: 'Wean FiO2 before the trial.' });
    if (s.spo2 < 95) blocks.push({ t: `SpO2 ${s.spo2}% is under 95%`, b: 'Exception: a child with cyanotic heart disease has an individual target.' });
    if (s.pip > 22) blocks.push({ t: `Peak pressure ${s.pip} is over 22`, b: 'Still too much support to remove.' });
  } else {
    if (s.fio2 > 0.4 && s.pf < 150) blocks.push({ t: `PaO2/FiO2 ${s.pf} on FiO2 ${s.fio2.toFixed(2)}`, b: 'Needs SpO2 90% on FiO2 0.40 or less, or PaO2/FiO2 of 150 or more.' });
    if (s.spo2 < 90) blocks.push({ t: `SpO2 ${s.spo2}% is under 90%`, b: 'Fix oxygenation first.' });
    if (s.rr > 35) blocks.push({ t: `Rate ${s.rr} is over 35`, b: 'Already in distress on support. Look for pain, fever, acidosis, asynchrony.' });
    if (s.ne > 0.3) blocks.push({ t: `Vasopressor ${s.ne.toFixed(2)} mcg/kg/min`, b: 'TIP-EX accepted norepinephrine up to 0.3 mcg/kg/min; ARDSNet wanted none.' });
  }
  if (s.peep > 8) blocks.push({ t: `PEEP ${s.peep} is over 8`, b: 'Step PEEP down first.' });
  if (!s.effort) blocks.push({ t: 'No breathing effort', b: 'Stop sedation, look for overventilation and opioid effect.' });
  if (!s.awake) blocks.push({ t: 'Not awake enough', b: 'Pause sedation today and pair the awakening with the trial.' });
  if (!s.cough) blocks.push({ t: 'Weak cough', b: 'This blocks extubation more than the trial. You may test breathing, but plan the airway.' });
  if (!s.secr) blocks.push({ t: 'Suction 3 or more times in 8 h', b: 'Subira required fewer than 3. Treat the chest; plan the airway before removing the tube.' });
  const hardStops = blocks.filter((b) => b.t !== 'Weak cough' && !b.t.startsWith('Suction'));
  const go = hardStops.length === 0;
  const lights: { l: string; ok: boolean }[] = [
    { l: 'Cause', ok: s.cause }, { l: 'Oxygen', ok: s.child ? s.fio2 <= 0.45 && s.spo2 >= 95 && s.peep <= 8 : (s.fio2 <= 0.4 || s.pf >= 150) && s.spo2 >= 90 && s.peep <= 8 },
    { l: s.child ? 'Pressure' : 'Circulation', ok: s.child ? s.pip <= 22 : s.ne <= 0.3 }, { l: 'Drive', ok: s.effort && s.awake && (s.child || s.rr <= 35) }, { l: 'Airway', ok: s.cough && s.secr },
  ];
  return (
    <Frame id="readiness" title="Ready for a breathing trial?" sub="The daily screen. It names what stops the trial, and writes the trial order when nothing does." src={['vt-tipexprot', 'vt-subira2019', 'vt-ardsnet', 'vt-aarc2024', 'vt-chest2017', 'vt-sandwich2021', 'vt-peds2023']}>
      <Chips label="Patients" onPick={(k) => setS(READY[k])} items={[{ v: 'go', l: 'Pneumonia, day 4' }, { v: 'shock', l: 'Septic shock, day 2' }, { v: 'deep', l: 'Oversedated' }, { v: 'child', l: 'Child, bronchiolitis' }]} />
      <div className="mt-3"><Segmented label="Patient group" value={s.child ? 'child' : 'adult'} onChange={(v) => setS((p) => ({ ...p, child: v === 'child' }))} options={[{ v: 'adult', l: 'Adult' }, { v: 'child', l: 'Child' }]} /></div>
      <svg viewBox="0 0 500 84" className="mt-3 h-auto w-full" role="img" aria-label={lights.map((x) => `${x.l} ${x.ok ? 'passes' : 'stops'}`).join(', ')}>
        <line x1={20} x2={480} y1={30} y2={30} stroke="currentColor" strokeOpacity={0.25} strokeWidth={8} strokeLinecap="round" />
        <line x1={20} x2={20 + 460 * (lights.findIndex((x) => !x.ok) < 0 ? 1 : (lights.findIndex((x) => !x.ok) * 92 + 40) / 460)} y1={30} y2={30} stroke={GREEN} strokeWidth={8} strokeLinecap="round" />
        {lights.map((x, i) => (
          <g key={x.l}>
            <circle cx={60 + i * 92} cy={30} r={17} fill={x.ok ? GREEN : RED} />
            <text x={60 + i * 92} y={36} fontSize={17} fontWeight={800} textAnchor="middle" fill="white">{x.ok ? '✓' : '!'}</text>
            <text x={60 + i * 92} y={68} fontSize={13} textAnchor="middle" fill="currentColor">{x.l}</text>
          </g>
        ))}
        <path d="M470,18 l16,12 l-16,12 z" fill={go ? GREEN : 'currentColor'} fillOpacity={go ? 1 : 0.3} />
      </svg>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Slider label="FiO2" value={s.fio2} min={0.21} max={1} step={0.01} onChange={(v) => set('fio2', v)} />
          <Slider label="PEEP" value={s.peep} min={0} max={18} unit=" cm H2O" onChange={(v) => set('peep', v)} />
          <Slider label="SpO2" value={s.spo2} min={80} max={100} unit="%" onChange={(v) => set('spo2', v)} />
          {s.child ? <Slider label="Peak inspiratory pressure" value={s.pip} min={8} max={40} unit=" cm H2O" onChange={(v) => set('pip', v)} /> : (
            <>
              <Slider label="PaO2/FiO2" value={s.pf} min={50} max={450} step={5} unit=" mmHg" onChange={(v) => set('pf', v)} />
              <Slider label="Respiratory rate" value={s.rr} min={8} max={50} unit=" /min" onChange={(v) => set('rr', v)} />
              <Slider label="Norepinephrine" value={s.ne} min={0} max={1} step={0.05} unit=" mcg/kg/min" onChange={(v) => set('ne', v)} />
            </>
          )}
        </div>
        <div className="space-y-2">
          <div className="space-y-2 rounded-xl border p-3">
            <Bullet label="FiO2" value={s.fio2} min={0.21} max={1} limit={s.child ? 0.45 : 0.4} lowGood unit="" text={s.fio2.toFixed(2)} />
            {!s.child && <Bullet label="or PaO2/FiO2" value={s.pf} min={50} max={450} limit={150} lowGood={false} unit="" />}
            <Bullet label="PEEP" value={s.peep} min={0} max={18} limit={8} lowGood unit="" />
            <Bullet label="SpO2" value={s.spo2} min={80} max={100} limit={s.child ? 95 : 90} lowGood={false} unit="%" />
            {s.child ? <Bullet label="Peak pressure" value={s.pip} min={8} max={40} limit={22} lowGood unit="" /> : <Bullet label="Rate" value={s.rr} min={8} max={50} limit={35} lowGood unit="" />}
          </div>
          <Item label="Cause of respiratory failure is improving" on={s.cause} onChange={(v) => set('cause', v)} />
          <Item label="Breathes on their own" on={s.effort} onChange={(v) => set('effort', v)} />
          <Item label="Awake or easily woken" hint="Adults: RASS +1 to -2" on={s.awake} onChange={(v) => set('awake', v)} />
          <Item label="Effective cough" on={s.cough} onChange={(v) => set('cough', v)} />
          <Item label="Suction fewer than 3 times in 8 h" on={s.secr} onChange={(v) => set('secr', v)} />
          <Item label="High risk of extubation failure" hint={s.child ? 'Weakness, heart or lung disease, long ventilation' : 'Over 65, chronic heart or lung disease'} on={s.hard} onChange={(v) => set('hard', v)} />
        </div>
      </div>
      <div className="mt-3 space-y-2">
        {go ? (
          <Verdict tone="ok" title="Start the trial today">
            {s.child
              ? s.hard ? 'CPAP without pressure support, for 60-120 min: support would hide the effort of a high-risk child. Follow a written screening protocol.' : 'Pressure support or CPAP for 30 min. Pass: SpO2 95% or more, exhaled volume at least 5 mL/kg, rate in range for age.'
              : `Pressure support 5-8 cm H2O for 30 min, before noon, with FiO2 unchanged. ${s.hard ? 'High risk: a T-piece is no better (TIP-EX). Plan noninvasive support for after extubation now.' : 'A T-piece is acceptable but fewer patients end up extubated.'}`}
          </Verdict>
        ) : <Verdict tone="stop" title={`Not yet: ${hardStops.length} thing${hardStops.length > 1 ? 's' : ''} to fix`}>Screen again tomorrow, or sooner if these change.</Verdict>}
        <div className="grid gap-2 sm:grid-cols-2">{blocks.map((b) => <Note key={b.t} tone={hardStops.includes(b) ? 'stop' : 'warn'} title={b.t}>{b.b}</Note>)}</div>
        {!s.child && go && <p className="text-xs text-muted-foreground">You do not need an RSBI to start (AARC 2024). In WEAN SAFE, 22.4% of patients waited 5 days or more between first being eligible and their first attempt.</p>}
      </div>
    </Frame>
  );
}

/* ───────────── the breathing trial */
const SBT: { kind: V.SbtCase; l: string; story: string }[] = [
  { kind: 'cardiac', l: 'Bed 1', story: '71, COPD and an ejection fraction of 30%. Positive fluid balance of 6 L. Pressure support 7.' },
  { kind: 'pass', l: 'Bed 2', story: '48, pneumonia, day 4. Awake, strong cough. Pressure support 7.' },
  { kind: 'anxious', l: 'Bed 3', story: '35, asthma, sedation just stopped. Wide-eyed, gripping the rails. Pressure support 7.' },
  { kind: 'weak', l: 'Bed 4', story: '62, day 16 after septic shock. Lifts arms off the bed only briefly. Pressure support 7.' },
];
const CAUSE: Record<V.SbtCase, { l: string; why: string; next: string }> = {
  pass: { l: 'Passing', why: 'Every trace settles within minutes and stays flat; RSBI stays far below 105.', next: 'Check cough, secretions, airway and mental state, then extubate. An hour back on the ventilator to rest cut reintubation from 14% to 5% in one trial.' },
  cardiac: { l: 'Heart cannot take the load', why: 'Blood pressure and heart rate rise together, then saturation falls. Losing positive pressure raises venous return and left ventricular afterload: weaning-induced pulmonary edema.', next: 'Back on support. Echo or BNP, diuresis, treat ischemia and hypertension, then repeat. Edema was behind 59% of failed trials in one study.' },
  weak: { l: 'Weak breathing muscles', why: 'Tidal volume shrinks while the rate climbs, so RSBI passes 105 and end-tidal CO2 rises. Blood pressure barely moves.', next: 'Back on full support to rest. Score limb strength (MRC sum under 48 of 60 = ICU-acquired weakness), keep glucose controlled, lighten sedation, mobilize. Retry daily.' },
  anxious: { l: 'Anxiety', why: 'Fast but deep breaths, falling end-tidal CO2, normal saturation, and it fades after coaching.', next: 'Stay at the bedside, explain, treat pain, let the family in. Dexmedetomidine if agitation keeps blocking trials.' },
};
const SPARK: { k: string; l: string; y: [number, number]; lim?: [number, string][]; f: (r: V.Trend) => number; c: string }[] = [
  { k: 'rr', l: 'Rate, /min', y: [10, 50], lim: [[35, 'stop over 35']], f: (r) => r.rr, c: AMBER }, { k: 'vt', l: 'Tidal volume, mL', y: [100, 600], f: (r) => r.vt, c: BLUE },
  { k: 'rsbi', l: 'RSBI, /min/L', y: [0, 250], lim: [[105, '105']], f: (r) => V.rsbi(r.rr, r.vt), c: VIOLET }, { k: 'spo2', l: 'SpO2, %', y: [80, 100], lim: [[90, 'stop under 90']], f: (r) => r.spo2, c: TEAL },
  { k: 'hr', l: 'Heart rate, /min', y: [60, 160], lim: [[140, 'stop over 140']], f: (r) => r.hr, c: RED }, { k: 'sbp', l: 'Systolic BP, mmHg', y: [80, 220], lim: [[180, 'stop over 180']], f: (r) => r.sbp, c: RED },
  { k: 'et', l: 'End-tidal CO2, mmHg', y: [20, 70], f: (r) => r.etco2, c: GREEN },
];
function SbtMonitor() {
  const [i, setI] = useState(0);
  const [m, setM] = useState(0);
  const [run, setRun] = useState(false);
  const [end, setEnd] = useState<'stopped' | 'finished' | null>(null);
  const [coach, setCoach] = useState<number | null>(null);
  const [guess, setGuess] = useState<V.SbtCase | null>(null);
  const p = SBT[i];
  const rows = useMemo(() => V.sbtTrend(p.kind), [p.kind]);
  const row = rows[m], stops = V.sbtStops(row, rows[0]);
  const first = rows.findIndex((r) => V.sbtStops(r, rows[0]).length > 0);
  const load = (k: number) => { setI((k + SBT.length) % SBT.length); setM(0); setRun(false); setEnd(null); setCoach(null); setGuess(null); };
  const go = (d: number) => { if (end) return; const n = Math.min(30, m + d); setM(n); if (n >= 30) { setEnd('finished'); setRun(false); } };
  useEffect(() => {
    if (!run || end) return;
    const id = window.setInterval(() => { if (!document.hidden) setM((x) => Math.min(30, x + 1)); }, 700);
    return () => window.clearInterval(id);
  }, [run, end]);
  useEffect(() => { if (m >= 30 && !end) { setEnd('finished'); setRun(false); } }, [m, end]);
  const c = CAUSE[p.kind];
  let judge: { tone: Tone; t: string; b: string } | null = null;
  if (end === 'stopped') judge = p.kind === 'pass' ? { tone: 'warn', t: `Stopped at ${m} min without a reason`, b: 'No stop criterion was met. A needless stop costs a day on the ventilator.' }
    : p.kind === 'anxious' ? { tone: 'warn', t: `Stopped at ${m} min`, b: 'By the numbers this counts as failure, but volumes are large, CO2 is falling and oxygen is normal. Coach first; it settles.' }
      : m < first ? { tone: 'info', t: `Stopped at ${m} min, before any criterion`, b: `The first stop criterion comes at ${first} min. The trend was real, but the reason is clearer if you wait for it.` }
        : { tone: m - first <= 3 ? 'ok' : 'warn', t: m - first <= 3 ? 'Right call' : `${m - first} minutes late`, b: `First criterion at ${first} min: ${V.sbtStops(rows[first], rows[0]).join(', ')}. ${m - first <= 3 ? 'Return to support at once and rest.' : 'Going on past failure exhausts the diaphragm.'}` };
  if (end === 'finished') judge = p.kind === 'pass' ? { tone: 'ok', t: 'Trial passed', b: '30 minutes are enough: longer trials do not extubate more patients.' }
    : p.kind === 'anxious' ? { tone: 'ok', t: coach === null ? 'It settled' : 'Coaching worked, trial passed', b: 'Rate, heart rate and blood pressure came back to baseline while volumes stayed large.' }
      : { tone: 'stop', t: 'You let a failing patient run on', b: `Stop criteria were met from ${first} min. ${V.sbtStops(rows[30], rows[0]).join(', ')} at the end.` };
  return (
    <Frame id="sbt-monitor" title="Run the breathing trial" sub="Thirty simulated minutes on minimal support. Decide when to stop, then say why the trial failed." src={['vt-subira2019', 'vt-tipexprot', 'vt-yang1991', 'vt-aarc2024', 'vt-liu2016', 'vt-icuaw2020', 'vt-reconnect2017', 'vt-padis2025']}>
      <Chips label="Patient" active={String(i)} onPick={(v) => load(Number(v))} items={SBT.map((x, k) => ({ v: String(k), l: x.l }))} />
      <p className="mt-2 rounded-xl bg-muted/50 p-2 text-sm">{p.story}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="rounded-xl border px-3 py-1.5 text-sm font-bold tabular-nums">{m} / 30 min</span>
        <Button variant="outline" disabled={!!end} onClick={() => setRun(!run)}>{run ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{run ? 'Pause' : 'Run'}</Button>
        <Button variant="outline" disabled={!!end} onClick={() => go(1)}>+1 min</Button>
        <Button variant="outline" disabled={!!end} onClick={() => go(5)}>+5 min</Button>
        <Button variant="outline" disabled={!!end || coach !== null} onClick={() => setCoach(m)}>Coach, treat pain</Button>
        <Button disabled={!!end} onClick={() => { setEnd('stopped'); setRun(false); }}>Stop the trial</Button>
      </div>
      {coach !== null && !end && <p className="mt-2 text-xs text-muted-foreground">Coached at {coach} min. {p.kind === 'anxious' ? 'The grip loosens. Watch the next minutes.' : 'No change in effort. Keep watching the traces.'}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {SPARK.map((q) => {
          const v = q.f(row);
          return (
            <div key={q.k} className="min-w-0 rounded-xl border p-1.5">
              <div className="flex items-baseline justify-between gap-1 px-1 text-xs"><span className="text-muted-foreground">{q.l}</span><b className="text-base tabular-nums" style={{ color: q.c }}>{n0(v)}</b></div>
              <Plot w={240} h={120} x={[0, 30]} y={q.y} xTicks={[0, 10, 20, 30]} yTicks={[q.y[0], (q.y[0] + q.y[1]) / 2, q.y[1]]} pad={{ l: 30, r: 6, t: 8, b: 18 }} title={`${q.l} over the trial`}>
                {(sx, sy) => (
                  <g>
                    {q.lim?.map(([x, t]) => <g key={t}><line x1={sx(0)} x2={sx(30)} y1={sy(x)} y2={sy(x)} stroke={RED} strokeDasharray="4 3" /><text x={sx(30)} y={sy(x) - 3} fontSize={9} textAnchor="end" fill={RED}>{t}</text></g>)}
                    <path d={pathOf(rows.slice(0, m + 1).map((r) => [r.min, V.clamp(q.f(r), q.y[0], q.y[1])] as [number, number]), sx, sy)} fill="none" stroke={q.c} strokeWidth={2.5} />
                    <circle cx={sx(m)} cy={sy(V.clamp(v, q.y[0], q.y[1]))} r={3.5} fill={q.c} />
                  </g>
                )}
              </Plot>
            </div>
          );
        })}
        <div className="col-span-1 rounded-xl border p-2 text-xs" aria-live="polite">
          <div className="font-semibold">Stop criteria now</div>
          {stops.length ? <ul className="mt-1 list-disc pl-4 text-rose-600 dark:text-rose-400">{stops.map((x) => <li key={x}>{x}</li>)}</ul> : <div className="mt-1 text-emerald-600 dark:text-emerald-400">None met</div>}
        </div>
      </div>
      {judge && (
        <div className="mt-3 space-y-2">
          <Verdict tone={judge.tone} title={judge.t}>{judge.b}</Verdict>
          <div className="text-sm font-medium">What did the traces show?</div>
          <div className="flex flex-wrap gap-2">{(['weak', 'pass', 'cardiac', 'anxious'] as V.SbtCase[]).map((k) => <button key={k} type="button" onClick={() => setGuess(k)} aria-pressed={guess === k} className={cn('rounded-xl border px-3 py-1.5 text-sm hover:border-primary', guess === k && (k === p.kind ? 'border-emerald-500 bg-emerald-500/10' : 'border-rose-500 bg-rose-500/10'))}>{CAUSE[k].l}</button>)}</div>
          {guess && (guess === p.kind
            ? <Note tone="ok" title={c.l}>{c.why} <b>Next:</b> {c.next}</Note>
            : <Note tone="warn" title={`Not ${CAUSE[guess].l.toLowerCase()}`}>That pattern would be: {CAUSE[guess].why}</Note>)}
          <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => load(i)}><RotateCcw className="h-4 w-4" /> Repeat</Button><Button onClick={() => load(i + 1)}>Next bed</Button></div>
        </div>
      )}
    </Frame>
  );
}

/* ───────────── extubation plan */
const JIT = [14, -6, 22, -12, 4, -9];
type XF = 'age' | 'heart' | 'co2' | 'bmi' | 'cough' | 'long' | 'multi' | 'women' | 'dur' | 'big' | 'trauma' | 'cuff';
const FAILR: { k: XF; l: string }[] = [{ k: 'age', l: 'Older than 65' }, { k: 'heart', l: 'Chronic heart or lung disease' }, { k: 'co2', l: 'PaCO2 over 45 in the trial' }, { k: 'bmi', l: 'BMI over 30' }, { k: 'multi', l: 'More than one comorbidity' }, { k: 'long', l: 'Difficult or prolonged weaning' }, { k: 'cough', l: 'Weak cough or many secretions' }];
const STRID: { k: XF; l: string }[] = [{ k: 'women', l: 'Female sex' }, { k: 'dur', l: 'Tube in for days (36 h to 6 days by study)' }, { k: 'big', l: 'Large tube for the larynx' }, { k: 'trauma', l: 'Difficult or traumatic intubation' }, { k: 'cuff', l: 'High cuff pressure' }];
function ExtubationPlan() {
  const [child, setChild] = useState(false);
  const [on, setOn] = useState<XF[]>(['age', 'heart', 'dur', 'women']);
  const [vti, setVti] = useState(450);
  const [leak, setLeak] = useState(80);
  const [kg, setKg] = useState(12);
  const [air, setAir] = useState(30);
  const [inf, setInf] = useState(false);
  const has = (k: XF) => on.includes(k);
  const flip = (k: XF) => setOn((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]));
  const vte = JIT.map((j) => Math.max(0, Math.min(vti, vti - leak + Math.round((j * leak) / 200))));
  const low3 = vte.map((v, k) => ({ v, k })).sort((a, b) => a.v - b.v).slice(0, 3);
  const cl = V.cuffLeak(vti, low3.map((x) => x.v));
  const nStrid = STRID.filter((x) => has(x.k)).length, nFail = FAILR.filter((x) => has(x.k)).length;
  const cough = has('cough');
  const test = child ? true : nStrid > 0;
  const fails = child ? air > 25 || has('trauma') || has('big') : test && cl.ml < 110;
  const near = !child && test && !fails && (cl.ml < 140 || cl.pct < 24);
  const high = nFail > 0;
  const dose = V.dexaChild(kg);
  const steps: { tone: Tone; t: string; b: string }[] = [];
  if (cough) steps.push({ tone: 'stop', t: 'Hold on: can this patient clear the airway?', b: 'Weak cough with many secretions predicts failure that a mask will not fix. Physiotherapy and suction first; discuss tracheostomy if it persists.' });
  if (child) {
    steps.push(fails ? { tone: 'warn', t: `High risk of upper airway obstruction: dexamethasone ${n1(dose)} mg IV`, b: `0.5 mg/kg, maximum 10 mg, every 6 h for 6 doses in the Anene trial. Give the first dose at least 6 h before extubation; 12 h or more works best.` } : { tone: 'ok', t: 'Leak at 25 cm H2O or less: no steroid needed', b: 'Dexamethasone is for children at high risk only.' });
    steps.push(high ? { tone: 'warn', t: inf ? 'Extubate to CPAP or NIV' : 'Extubate to HFNC, CPAP or NIV', b: inf ? 'Under 1 year the guideline prefers CPAP over HFNC.' : 'Start it at once, not after the work of breathing rises.' } : { tone: 'ok', t: 'Extubate to conventional oxygen if needed', b: 'Standard-risk children fail in about 8%, high-risk children in about 25%.' });
  } else {
    steps.push(!test ? { tone: 'ok', t: 'No cuff leak test', b: 'ATS/CHEST suggest it only for patients at high risk of stridor. In the rest, a false alarm delays extubation.' }
      : fails ? { tone: 'warn', t: 'Leak test failed: steroid, then extubate', b: 'Methylprednisolone 20 mg IV every 4 h for 4 doses starting 12 h before, the last at extubation (edema 3% against 22%). If time is short, give a dose at least 4 h before. No repeat test is needed.' }
        : near ? { tone: 'info', t: 'Leak near the cutoff', b: 'Published cutoffs run from 88 to 140 mL and 10 to 24%. With several risk factors, treat as failed.' }
          : { tone: 'ok', t: 'Leak present: stridor is unlikely', b: 'The negative predictive value is above 90%.' });
    steps.push(high ? { tone: 'warn', t: 'Straight to NIV, with high-flow oxygen between sessions', b: `HIGH-WEAN: first session 4 h or longer, at least 12 h a day for 48 h, HFNC 50 L/min between. Reintubation 11.8% against 18.2% with HFNC alone.${nFail >= 4 ? ' With four or more risk factors, humidified NIV cut reintubation from 39% to 23%.' : ''}` }
      : { tone: 'ok', t: 'Extubate to high-flow nasal oxygen', b: 'Low-risk patients: reintubation 4.9% with HFNC against 12.2% with conventional oxygen. ATS 2026 suggests it.' });
  }
  const gap = child ? V.clamp((40 - air) / 3, 0.5, 11) : V.clamp(cl.pct / 3, 0.5, 13);
  const yMax = Math.max(300, Math.ceil(vti / 100) * 100);
  return (
    <Frame id="extubation-plan" title="Extubation plan" sub="Two separate questions: will the larynx stay open, and will the lungs hold up?" src={['vt-ats2017', 'vt-chest2017', 'vt-ats2026', 'vt-pluijms2015', 'vt-kuriyama2020', 'vt-francois2007', 'vt-highwean2019', 'vt-hernandez2016', 'vt-hernandez2022', 'vt-peds2023', 'vt-anene1996', 'vt-dexanma2023']}>
      <Segmented label="Patient" value={child ? 'child' : 'adult'} onChange={(v) => setChild(v === 'child')} options={[{ v: 'adult', l: 'Adult' }, { v: 'child', l: 'Child' }]} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <div className="text-sm font-semibold">Will the larynx swell?</div>
          {(child ? STRID.filter((x) => x.k === 'big' || x.k === 'trauma') : STRID).map((x) => <Item key={x.k} label={x.l} on={has(x.k)} onChange={() => flip(x.k)} />)}
          <div className="pt-1 text-sm font-semibold">Will the lungs fail?</div>
          {(child ? [{ k: 'heart' as XF, l: 'Heart, lung or neuromuscular disease' }, { k: 'long' as XF, l: 'Long ventilation or a failed trial' }, { k: 'cough' as XF, l: 'Weak cough or many secretions' }] : FAILR).map((x) => <Item key={x.k} label={x.l} on={has(x.k)} onChange={() => flip(x.k)} />)}
          {child && <Item label="Younger than 1 year" on={inf} onChange={setInf} />}
        </div>
        <div className="min-w-0 space-y-2">
          <svg viewBox="0 0 260 150" className="h-auto w-full" role="img" aria-label={`Cuff deflated in the trachea, gas gap ${gap > 6 ? 'wide' : 'narrow'}`}>
            <rect x={60} y={10} width={12} height={130} fill={RED} fillOpacity={0.35} /><rect x={188} y={10} width={12} height={130} fill={RED} fillOpacity={0.35} />
            <path d={`M72,45 q${Math.max(2, 28 - gap * 2)},25 0,50 z`} fill={RED} fillOpacity={0.6} /><path d={`M188,45 q${-Math.max(2, 28 - gap * 2)},25 0,50 z`} fill={RED} fillOpacity={0.6} />
            <rect x={106} y={0} width={48} height={128} rx={4} fill={BLUE} fillOpacity={0.2} stroke={BLUE} strokeWidth={2} />
            <path d="M106,100 q-8,10 0,20 M154,100 q8,10 0,20" fill="none" stroke={BLUE} strokeWidth={2} />
            {[-1, 1].map((k) => <g key={k}><line x1={130 + k * 42} x2={130 + k * 34} y1={138} y2={16} stroke={GREEN} strokeWidth={Math.max(0.8, gap)} strokeOpacity={0.8} /><path d={`M${130 + k * 34 - 5},18 l5,-11 l5,11 z`} fill={GREEN} fillOpacity={gap > 1 ? 1 : 0.2} /></g>)}
            <text x={130} y={70} fontSize={12} textAnchor="middle" fill="currentColor">tube</text><text x={52} y={74} fontSize={11} textAnchor="end" fill="currentColor">swelling</text><text x={208} y={24} fontSize={11} fill={GREEN}>leak</text>
          </svg>
          {child ? (
            <>
              <Slider label="Weight" value={kg} min={3} max={60} unit=" kg" onChange={setKg} hint={`Dexamethasone 0.5 mg/kg = ${n1(0.5 * kg)} mg${0.5 * kg > 10 ? ', capped at 10 mg' : ''}`} />
              <Slider label="Pressure at which air leaks around the tube" value={air} min={5} max={40} unit=" cm H2O" onChange={setAir} hint="Cuffed tube, cuff deflated. Over 25 = high risk" />
            </>
          ) : (
            <>
              <Plot w={300} h={150} x={[0, 7]} y={[0, yMax]} yTicks={niceTicks(0, yMax, 3)} pad={{ l: 38, r: 6, t: 8, b: 20 }} yLabel="mL" title="Six exhaled volumes with the cuff down">
                {(sx, sy) => (
                  <g>
                    <line x1={sx(0)} x2={sx(7)} y1={sy(vti)} y2={sy(vti)} stroke={BLUE} strokeWidth={2} />
                    {vte.map((v, k) => <g key={k}><rect x={sx(k + 0.65)} y={sy(v)} width={sx(0.7) - sx(0)} height={Math.max(0, sy(0) - sy(v))} fill={low3.some((x) => x.k === k) ? AMBER : 'currentColor'} fillOpacity={low3.some((x) => x.k === k) ? 0.9 : 0.25} /><text x={sx(k + 1)} y={sy(0) + 13} fontSize={10} textAnchor="middle" fill="currentColor">{v}</text></g>)}
                  </g>
                )}
              </Plot>
              <p className="text-xs text-muted-foreground">Blue line: inspired volume. Amber: the three lowest of six exhaled breaths.</p>
              <Slider label="Inspired tidal volume" value={vti} min={300} max={700} step={10} unit=" mL" onChange={setVti} />
              <Slider label="Gas escaping past the tube" value={leak} min={0} max={250} step={5} unit=" mL" onChange={setLeak} />
              <div className="grid grid-cols-2 gap-2"><Stat label="Cuff leak" value={`${n0(cl.ml)} mL`} tone={cl.ml < 110 ? RED : undefined} /><Stat label="Share of breath" value={`${n0(cl.pct)}%`} /></div>
            </>
          )}
        </div>
      </div>
      <div className="mt-3 grid gap-2" aria-live="polite">{steps.map((x) => <Verdict key={x.t} tone={x.tone} title={x.t}>{x.b}</Verdict>)}</div>
      {!child && <p className="mt-2 text-xs text-muted-foreground">The test is specific but not sensitive for airway obstruction: 87% and 62% in 28 studies, with a median cutoff of 110 mL. Stridor after extubation: methylprednisolone 20-40 mg IV and nebulized epinephrine 1 mg in 5 mL, and do not delay reintubation.</p>}
    </Frame>
  );
}

/* ───────────── tracheostomy timing */
const TRIALS: { k: string; l: string; who: string; e: [number, number]; d: [number, number]; got: [number, number]; rows: [string, string, string][]; read: string }[] = [
  { k: 'tracman', l: 'TracMan 2013', who: '909 general ICU patients', e: [1, 4], d: [10, 20], got: [91.9, 44.9], rows: [['Death at 30 days', '30.8%', '31.5%'], ['Death at 2 years', '51.0%', '53.7%'], ['ICU days, survivors', '13.0', '13.1']], read: 'Nobody lived longer, and more than half of the late group never needed the operation.' },
  { k: 'terragni', l: 'Terragni 2010', who: '419 adults without pneumonia', e: [6, 8], d: [13, 15], got: [69.4, 56.7], rows: [['Pneumonia', '14%', '21%'], ['Hazard of staying ventilated', '0.70', '1 (ref)'], ['Hazard of death', '0.80 (0.56-1.15)', '1 (ref)']], read: 'The fall in pneumonia missed significance (P = .07).' },
  { k: 'setpoint', l: 'SETPOINT2 2022', who: '382 with severe stroke', e: [1, 5], d: [10, 20], got: [95.2, 67], rows: [['mRS 0-4 at 6 months', '43.5%', '47.1%'], ['Death at 6 months', '35.0%', '29.6%']], read: 'Early tracheostomy did not improve function after severe stroke.' },
];
function TrachTiming() {
  const [day, setDay] = useState(4);
  const [k, setK] = useState('tracman');
  const t = TRIALS.find((x) => x.k === k) ?? TRIALS[0];
  const spared = Math.round(100 - t.got[1]);
  const arm = (x: (typeof TRIALS)[number]) => (day >= x.e[0] && day <= x.e[1] ? 'early arm' : day >= x.d[0] && day <= x.d[1] ? 'late arm' : day < x.e[0] ? 'before the early arm' : day > x.d[1] ? 'after the late arm' : 'between the arms');
  const v: { tone: Tone; t: string; b: string } = day <= 5 ? { tone: 'warn', t: `Day ${day}: usually too early`, b: 'You cannot yet tell who will need it. A blocked upper airway is a different question: there the airway decides, not the calendar.' }
    : day <= 9 ? { tone: 'info', t: `Day ${day}: keep trying to liberate`, b: 'Run the daily screen and trial. Early tracheostomy (within 7-10 days) shortens ICU stay in pooled trials, with low certainty and no clear effect on pneumonia.' }
      : { tone: 'ok', t: `Day ${day}: a reasonable time to decide`, b: 'If trials keep failing and recovery is expected, discuss it with the patient or family: comfort, speech, less sedation, against the operation and its scars.' };
  return (
    <Frame id="trach-timing" title="When to do a tracheostomy" sub="Slide the day and see where it falls in each trial, then what the trial found. Late means: only if still needed." src={['vt-tracman2013', 'vt-terragni2010', 'vt-setpoint2022', 'vt-merola2024', 'vt-skr2026', 'vt-redecap2020', 'vt-saudi2026']}>
      <Slider label="Day of ventilation" value={day} min={1} max={20} onChange={setDay} accent={VIOLET} />
      <Plot w={480} h={190} x={[0.5, 20.5]} y={[0, 3]} xTicks={[1, 4, 7, 10, 13, 16, 20]} pad={{ l: 10, r: 10, t: 8, b: 34 }} xLabel="Day of ventilation" title="Early and late windows of three trials">
        {(sx, sy) => (
          <g>
            {TRIALS.map((x, i) => {
              const y = sy(3 - i) + 4;
              return (
                <g key={x.k} opacity={x.k === k ? 1 : 0.55} onClick={() => setK(x.k)} style={{ cursor: 'pointer' }}>
                  <text x={sx(0.5) + 4} y={y + 10} fontSize={11} fontWeight={700} fill="currentColor">{x.l}: {arm(x)}</text>
                  <rect x={sx(x.e[0] - 0.5)} y={y + 16} width={sx(x.e[1] + 0.5) - sx(x.e[0] - 0.5)} height={20} rx={5} fill={TEAL} /><text x={(sx(x.e[0] - 0.5) + sx(x.e[1] + 0.5)) / 2} y={y + 30} fontSize={11} textAnchor="middle" fill="white">early</text>
                  <rect x={sx(x.d[0] - 0.5)} y={y + 16} width={sx(x.d[1] + 0.5) - sx(x.d[0] - 0.5)} height={20} rx={5} fill={AMBER} /><text x={(sx(x.d[0] - 0.5) + sx(x.d[1] + 0.5)) / 2} y={y + 30} fontSize={11} textAnchor="middle" fill="black">late</text>
                </g>
              );
            })}
            <line x1={sx(day)} x2={sx(day)} y1={sy(3)} y2={sy(0)} stroke={VIOLET} strokeWidth={3} />
          </g>
        )}
      </Plot>
      <div className="mt-2"><Verdict tone={v.tone} title={v.t}>{v.b}</Verdict></div>
      <div className="mt-3"><Segmented label="Trial" value={k} onChange={setK} options={TRIALS.map((x) => ({ v: x.k, l: x.l }))} /></div>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0">
          <div className="mb-1 text-sm font-semibold">Wait, and {spared} of 100 never need one</div>
          <svg viewBox="0 0 204 84" className="h-auto w-full" role="img" aria-label={`${spared} of 100 patients in the late arm of ${t.l} never had a tracheostomy`}>
            {Array.from({ length: 100 }, (_, i) => <circle key={i} cx={6 + (i % 20) * 10} cy={10 + Math.floor(i / 20) * 16} r={4} fill={i < spared ? GREEN : AMBER} />)}
          </svg>
          <p className="text-xs text-muted-foreground">Late arm of {t.l}: green avoided it (weaned or died first), amber had it. In the early arm {t.got[0]}% had it.</p>
        </div>
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="mb-1 text-left text-xs text-muted-foreground">{t.who}</caption>
            <thead><tr className="border-b text-left text-xs"><th className="py-1 pr-2">Outcome</th><th className="pr-2">Early</th><th>Late</th></tr></thead>
            <tbody>{t.rows.map((r) => <tr key={r[0]} className="border-b"><td className="py-1 pr-2">{r[0]}</td><td className="pr-2 font-semibold tabular-nums">{r[1]}</td><td className="font-semibold tabular-nums">{r[2]}</td></tr>)}</tbody>
          </table>
          <p className="mt-1 text-sm">{t.read}</p>
        </div>
      </div>
      <div className="mt-3 rounded-xl border p-3 text-sm">
        <div className="font-semibold">Getting the tube out again (French consensus 2026)</div>
        <ol className="mt-1 list-decimal space-y-0.5 pl-5">
          <li>Keep cuff pressure 20-30 cm H2O while ventilated.</li>
          <li>Deflate the cuff during time off the ventilator, once an occlusion test shows an open upper airway. A speaking valve goes on only with the cuff down.</li>
          <li>Up to 12 h off on days 1-2, up to 24 h from day 3.</li>
          <li>Decannulate on suction frequency (2 or fewer per 8 h over 24 h), after a 5-minute capping test and a 50 mL water swallow. In REDECAP this route took 6 days against 13 with 24-hour capping.</li>
        </ol>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Advice differs: a 2026 Saudi guideline conditionally favors early tracheostomy; trials of 3,586 patients pooled in 2024 stayed inconclusive.</p>
    </Frame>
  );
}

export const TOOLS_VENT: Record<string, () => ReactElement> = {
  'vent-sim': () => <VentSim />,
  'vent-setup': () => <VentSetup />,
  'gas-adjust': () => <GasAdjust />,
  'pressure-decoder': () => <PressureDecoder />,
  'asynchrony-lab': () => <AsynchronyLab />,
  'breath-stack': () => <BreathStack />,
  'desat-drill': () => <DesatDrill />,
  'readiness': () => <Readiness />,
  'sbt-monitor': () => <SbtMonitor />,
  'extubation-plan': () => <ExtubationPlan />,
  'trach-timing': () => <TrachTiming />,
};
