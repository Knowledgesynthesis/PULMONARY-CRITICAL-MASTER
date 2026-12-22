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

export const TOOLS_VENT: Record<string, () => ReactElement> = {
  'vent-sim': () => <VentSim />,
  'vent-setup': () => <VentSetup />,
  'gas-adjust': () => <GasAdjust />,
};
