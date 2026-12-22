/* eslint-disable react-refresh/only-export-components */
import { useEffect, useId, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Check, Pause, Play, RotateCcw } from 'lucide-react';
import { Frame, Stat } from './Frame';
import { Slider, Toggle, Segmented, Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Plot, type Scale } from '@/components/ui/Plot';
import { pathOf } from '@/lib/plot';
import { cn } from '@/lib/utils';
import * as C from '@/lib/clinical/icu';

/* ───────────────────────── shared bits */
const RED = 'hsl(0 72% 52%)';
const BLUE = 'hsl(215 75% 55%)';
const GREEN = 'hsl(150 60% 40%)';
const AMBER = 'hsl(38 92% 50%)';
const VIOLET = 'hsl(265 60% 58%)';
const TEAL = 'hsl(175 70% 38%)';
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

/** A labeled bar, 0-100%. */
function Bar({ label, pct, color, value }: { label: string; pct: number; color: string; value?: string }) {
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2 text-xs"><span className="truncate">{label}</span><span className="tabular-nums font-semibold">{value}</span></div>
      <div className="mt-0.5 h-2 w-full rounded-full bg-muted">
        <div className="h-2 rounded-full transition-all" style={{ width: `${C.clamp(pct, 0, 100)}%`, background: color }} />
      </div>
    </div>
  );
}

const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Animation clock in seconds: stops on unmount, pauses while the tab is hidden, starts paused under reduced motion. */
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
    <Button variant="outline" onClick={onToggle} aria-label={playing ? 'Pause the tracing' : 'Play the tracing'}>
      {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {playing ? 'Pause' : 'Play'}
    </Button>
  );
}

/** A trace that brightens up to the sweep time. */
function Sweep({ d, t, color, sx, top, bottom, id }: { d: string; t: number; color: string; sx: Scale; top: number; bottom: number; id: string }) {
  const x0 = sx(0);
  return (
    <g>
      <clipPath id={id}><rect x={x0} y={top - 4} width={Math.max(0, sx(t) - x0)} height={Math.max(1, bottom - top + 8)} /></clipPath>
      <path d={d} fill="none" stroke={color} strokeWidth={1.4} strokeOpacity={0.28} />
      <path d={d} fill="none" stroke={color} strokeWidth={2} clipPath={`url(#${id})`} />
      <line x1={sx(t)} x2={sx(t)} y1={top} y2={bottom} stroke="currentColor" strokeOpacity={0.35} />
    </g>
  );
}

/* ═════════════════════════ TOPIC 1: SHOCK AND HEMODYNAMICS */

/* ───────────── showpiece: the live circulation */
type Mode2x2 = 'model' | 'quiz';
const KIND_LABEL: Record<string, string> = { hypovolemic: 'Hypovolemic', cardiogenic: 'Cardiogenic', distributive: 'Distributive', obstructive: 'Obstructive', none: 'No shock' };

function BodyPicture({ o }: { o: C.HemoOut }) {
  const warm = !(o.ci < 2.2 && o.svrV > 1000);
  const skin = o.crt > 3 ? (warm ? 'hsl(10 55% 62%)' : 'hsl(220 18% 62%)') : warm ? 'hsl(15 75% 70%)' : 'hsl(25 55% 74%)';
  const ivcW = C.clamp(2 + o.cvp * 1.1, 2, 18);
  const lvCav = C.clamp(16 - (o.cpoV - 0.6) * 6, 9, 26);
  const rvW = C.clamp(14 + (o.cvp - 4) * 1.6, 10, 34);
  return (
    <svg viewBox="0 0 300 150" className="h-auto w-full" role="img" aria-label="Skin, vena cava and echocardiogram picture for the current state">
      <g className="text-muted-foreground" fontSize={9} fill="currentColor">
        <text x={4} y={10}>Skin and refill</text>
        <text x={108} y={10}>Vena cava</text>
        <text x={190} y={10}>Echo, short axis</text>
      </g>
      {/* skin patch with mottling */}
      <rect x={6} y={16} width={90} height={92} rx={10} fill={skin} />
      {o.crt > 3 && [...Array(9)].map((_, k) => (
        <circle key={k} cx={18 + (k % 3) * 30 + (k * 7) % 11} cy={30 + Math.floor(k / 3) * 26} r={8 + (k % 3) * 2} fill="hsl(300 30% 40%)" fillOpacity={C.clamp((o.crt - 3) / 4, 0.05, 0.42)} />
      ))}
      <text x={51} y={124} textAnchor="middle" fontSize={10} fill="currentColor" className="text-foreground" fontWeight={600}>{n1(o.crt)} s refill</text>
      <text x={51} y={136} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted-foreground">{warm ? 'warm' : 'cold'}{o.crt > 3 ? ', mottled' : ''}</text>
      {/* IVC */}
      <rect x={126} y={20} width={22} height={86} rx={4} fill="currentColor" className="text-muted-foreground" fillOpacity={0.12} />
      <rect x={137 - ivcW / 2} y={20} width={ivcW} height={86} rx={3} fill={BLUE} fillOpacity={0.75} />
      <text x={137} y={124} textAnchor="middle" fontSize={10} fill="currentColor" className="text-foreground" fontWeight={600}>CVP {n0(o.cvp)}</text>
      <text x={137} y={136} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted-foreground">{o.cvp < 0.5 ? 'collapsing' : o.cvp > 12 ? 'plethoric' : 'normal'}</text>
      {/* echo short axis: LV circle, RV crescent */}
      <circle cx={243} cy={62} r={30} fill="none" stroke="currentColor" strokeWidth={6} strokeOpacity={0.5} />
      <circle cx={243} cy={62} r={lvCav} fill={RED} fillOpacity={0.3} />
      <path d={`M ${243 - 30} ${62 - 20} A ${rvW} 30 0 0 0 ${243 - 30} ${62 + 20} Z`} fill={BLUE} fillOpacity={0.35} stroke="currentColor" strokeOpacity={0.4} />
      <text x={243} y={124} textAnchor="middle" fontSize={10} fill="currentColor" className="text-foreground" fontWeight={600}>CPO {n1(o.cpoV)} W</text>
      <text x={243} y={136} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted-foreground">{rvW > 24 ? 'RV dilated' : lvCav > 20 ? 'LV dilated, poor' : 'LV vigorous'}</text>
    </svg>
  );
}

function Shock2x2(): ReactElement {
  const uid = useId().replace(/:/g, '');
  const [mode, setMode] = useState<Mode2x2>('model');
  const [s, setS] = useState<C.HemoIn>({ ...C.DEFAULT_HEMO });
  const [preset, setPreset] = useState<C.ShockId | null>('normal');
  const [guess, setGuess] = useState<string | null>(null);
  const [score, setScore] = useState({ right: 0, asked: 0 });
  const [round, setRound] = useState(0);

  const quizPreset = useMemo(() => {
    const pool = C.SHOCK_PRESETS.filter((p) => p.kind !== 'none');
    return pool[(round * 5 + 3) % pool.length];
  }, [round]);
  const active = useMemo<C.HemoIn>(() => (mode === 'quiz' ? { ...C.DEFAULT_HEMO, ...quizPreset.input } : s), [mode, quizPreset, s]);
  const o = useMemo(() => C.hemodynamics(active), [active]);
  const verdict = C.classifyShock(o);
  const art = useMemo(() => C.arterialTrace({ hr: active.hr, sbp: o.sbp, dbp: o.dbp, seconds: 4, ppvPct: active.obsType === 'tamponade' ? active.obstruction * 0.5 : active.pmean > 0 ? 10 : 0 }), [active, o.sbp, o.dbp]);
  const cvpT = useMemo(() => C.cvpTrace(active.hr, o.cvp, 4), [active.hr, o.cvp]);
  const { t, playing, setPlaying } = useClock(4, 1, true);

  const set = (k: keyof C.HemoIn) => (v: number) => { setS((p) => ({ ...p, [k]: v })); setPreset(null); };
  const apply = (id: C.ShockId) => { setS({ ...C.DEFAULT_HEMO, ...C.presetOf(id).input }); setPreset(id); };

  const nextStep =
    verdict.kind === 'hypovolemic' ? 'Give volume, and find where it went: blood for hemorrhage, balanced crystalloid for everything else.'
    : verdict.kind === 'cardiogenic' ? 'Fluid will not help a wedge of this size. Think revascularization, an inotrope, and mechanical support if cardiac power stays under 0.6 W.'
    : verdict.kind === 'distributive' ? 'Source control plus antimicrobials, 30 mL/kg of balanced crystalloid, then norepinephrine for a MAP of 65.'
    : verdict.kind === 'obstructive' ? 'Relieve the obstruction: drain the pericardium, lyse or pull the clot, decompress the chest. Vasopressors only buy minutes.'
    : 'Measure before you treat: filling pressures, an echo and a lactate will tell you which tank, pump or pipe has failed.';

  return (
    <Frame id="shock-2x2" title="The live circulation" sub="Move preload, pump, pipes and obstruction and watch the whole bedside picture answer" src={['ic-esicm2025', 'ic-statpearls-pressors', 'ic-hemo-card', 'ic-scai']}>
      <Segmented value={mode} onChange={(v) => { setMode(v); setGuess(null); }} label="Mode" options={[{ v: 'model', l: 'Build a state' }, { v: 'quiz', l: 'Name that shock' }]} />
      {mode === 'model' && (
        <div className="mt-3">
          <Chips label="Presets" active={preset} onPick={apply} items={C.SHOCK_PRESETS.map((p) => ({ v: p.id, l: p.label }))} />
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Slider label="Preload (stressed volume)" value={s.preload} min={10} max={240} step={2} unit="%" onChange={set('preload')} accent={BLUE} hint="Volume that actually presses on the vessel wall" />
            <Slider label="Contractility" value={s.contractility} min={5} max={200} step={5} unit="%" onChange={set('contractility')} accent={RED} />
            <Slider label="Arteriolar tone (SVR)" value={s.tone} min={20} max={250} step={5} unit="%" onChange={set('tone')} accent={VIOLET} />
            <Slider label="Heart rate" value={s.hr} min={35} max={190} step={1} unit=" /min" onChange={set('hr')} accent={GREEN} />
            <Slider label="Obstruction" value={s.obstruction} min={0} max={100} step={5} unit="%" onChange={set('obstruction')} accent={AMBER} />
            <Segmented value={s.obsType} onChange={(v) => { setS((p) => ({ ...p, obsType: v })); setPreset(null); }} label="Obstruction site" options={[{ v: 'none', l: 'None' }, { v: 'tamponade', l: 'Pericardium' }, { v: 'pe', l: 'Pulmonary artery' }]} />
            <Slider label="Hemoglobin" value={s.hb} min={4} max={18} step={0.5} unit=" g/dL" onChange={set('hb')} accent={RED} />
            <Slider label="Microcirculatory shunting" value={s.shunt} min={0} max={100} step={5} unit="%" onChange={set('shunt')} accent={TEAL} hint="Sepsis: blood bypasses the capillaries that need it" />
            <Slider label="Mean airway pressure" value={s.pmean} min={0} max={28} step={1} unit=" cm H2O" onChange={set('pmean')} accent={BLUE} hint="Positive pressure raises the pressure the heart must fill against" />
          </div>
        </div>
      )}
      {mode === 'quiz' && (
        <div className="mt-3">
          <div className="rounded-xl bg-muted/60 p-3 text-sm"><span className="font-semibold">Case {score.asked + 1}. </span>{quizPreset.story}</div>
          {!guess ? (
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {['hypovolemic', 'cardiogenic', 'distributive', 'obstructive'].map((k) => (
                <button key={k} type="button" className="rounded-xl border p-2.5 text-left text-sm transition hover:border-primary hover:bg-primary/5"
                  onClick={() => { setGuess(k); setScore((p) => ({ right: p.right + (k === quizPreset.kind ? 1 : 0), asked: p.asked + 1 })); }}>
                  {KIND_LABEL[k]}
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-2">
              <Verdict tone={guess === quizPreset.kind ? 'ok' : 'stop'} title={guess === quizPreset.kind ? `Right: ${quizPreset.label}` : `It was ${quizPreset.label}, not ${KIND_LABEL[guess]}`}>
                {quizPreset.tell} <span className="block mt-1">{verdict.why}</span>
              </Verdict>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="font-semibold">{score.right} of {score.asked} right</span>
                <Button onClick={() => { setRound((r) => r + 1); setGuess(null); }}>Next case</Button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" aria-live="polite">
        <Stat label="MAP mmHg" value={`${n0(o.mapV)}`} tone={o.mapV < 65 ? RED : undefined} />
        <Stat label="Cardiac index" value={n1(o.ci)} tone={o.ci < 2.2 ? RED : undefined} />
        <Stat label="CVP mmHg" value={n0(o.cvp)} />
        <Stat label="Wedge mmHg" value={n0(o.pawp)} tone={o.pawp > 18 ? RED : undefined} />
        <Stat label="SVR" value={n0(o.svrV)} tone={o.svrV < 800 ? AMBER : undefined} />
        <Stat label="ScvO2 %" value={n0(o.scvo2V)} tone={o.scvo2V < 65 ? AMBER : undefined} />
        <Stat label="Lactate mmol/L" value={n1(o.lactate)} tone={o.lactate >= 2 ? RED : undefined} />
        <Stat label="Refill s" value={n1(o.crt)} tone={o.crt > 3 ? RED : undefined} />
        <Stat label="Urine mL/kg/h" value={n1(o.urine)} tone={o.urine < 0.5 ? AMBER : undefined} />
        <Stat label="DO2 mL/min" value={n0(o.do2V)} tone={o.do2V < 450 ? RED : undefined} />
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="text-sm font-medium">Arterial line and central venous trace</div>
        <PlayButton playing={playing} onToggle={() => setPlaying(!playing)} />
      </div>
      <div className="mt-1 grid gap-2 lg:grid-cols-2">
        <Plot w={360} h={150} x={[0, 4]} y={[0, 200]} xLabel="seconds" yLabel="mmHg" xTicks={[0, 1, 2, 3, 4]} yTicks={[0, 50, 100, 150, 200]} title="Arterial pressure">
          {(sx, sy) => (
            <>
              <line x1={sx(0)} x2={sx(4)} y1={sy(65)} y2={sy(65)} stroke={AMBER} strokeDasharray="4 3" strokeOpacity={0.8} />
              <text x={sx(4) - 2} y={sy(65) - 3} textAnchor="end" fontSize={9} fill={AMBER}>MAP 65 target</text>
              <Sweep id={`${uid}a`} d={pathOf(art, sx, sy)} t={t} color={RED} sx={sx} top={sy(200)} bottom={sy(0)} />
            </>
          )}
        </Plot>
        <Plot w={360} h={150} x={[0, 4]} y={[-4, 26]} xLabel="seconds" yLabel="CVP (mmHg)" xTicks={[0, 1, 2, 3, 4]} yTicks={[0, 8, 16, 24]} title="Central venous pressure">
          {(sx, sy) => (
            <>
              <line x1={sx(0)} x2={sx(4)} y1={sy(o.pawp)} y2={sy(o.pawp)} stroke={RED} strokeDasharray="4 3" strokeOpacity={0.7} />
              <text x={sx(0) + 3} y={sy(o.pawp) - 3} fontSize={9} fill={RED}>wedge {n0(o.pawp)}</text>
              <Sweep id={`${uid}v`} d={pathOf(cvpT, sx, sy)} t={t} color={BLUE} sx={sx} top={sy(26)} bottom={sy(-4)} />
            </>
          )}
        </Plot>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <BodyPicture o={o} />
        <Plot w={320} h={200} x={[200, 2400]} y={[0.6, 5]} xLabel="SVR dyn*s*cm^-5" yLabel="cardiac index" xTicks={[400, 1000, 1600, 2200]} yTicks={[1, 2, 3, 4, 5]} title="The shock 2x2">
          {(sx, sy) => (
            <>
              <line x1={sx(1200)} x2={sx(1200)} y1={sy(5)} y2={sy(0.6)} stroke="currentColor" strokeOpacity={0.3} />
              <line x1={sx(200)} x2={sx(2400)} y1={sy(2.2)} y2={sy(2.2)} stroke="currentColor" strokeOpacity={0.3} />
              <text x={sx(500)} y={sy(4.4)} fontSize={10} fill={AMBER}>Distributive</text>
              <text x={sx(1500)} y={sy(4.4)} fontSize={10} fill="currentColor" className="text-muted-foreground">High output, tight pipes</text>
              <text x={sx(300)} y={sy(1.1)} fontSize={10} fill={VIOLET}>Mixed, late</text>
              <text x={sx(2380)} y={sy(1.28)} textAnchor="end" fontSize={10} fill={RED}>Cardiogenic, obstructive,</text>
              <text x={sx(2380)} y={sy(1.0)} textAnchor="end" fontSize={10} fill={RED}>hypovolemic</text>
              <circle cx={sx(C.clamp(o.svrV, 200, 2400))} cy={sy(C.clamp(o.ci, 0.6, 5))} r={7} fill={RED} fillOpacity={0.85} />
              <circle cx={sx(C.clamp(o.svrV, 200, 2400))} cy={sy(C.clamp(o.ci, 0.6, 5))} r={12} fill="none" stroke={RED} strokeOpacity={0.4} />
            </>
          )}
        </Plot>
      </div>

      <div className="mt-3">
        <Verdict tone={verdict.kind === 'no shock' ? 'ok' : verdict.kind === 'mixed' ? 'warn' : 'stop'} title={`Pattern: ${verdict.kind}`}>
          {verdict.why} <span className="mt-1 block"><b>Next: </b>{nextStep}</span>
        </Verdict>
        <p className="mt-2 text-xs text-muted-foreground">The numbers come from a teaching model built on the measured relations (MAP = CO x SVR / 80 + CVP, the Fick equation, the venous return curve), not from a patient database. Patterns and directions are what to learn here; exact values in a real patient vary.</p>
      </div>
    </Frame>
  );
}

/* ───────────── Guyton: venous return meets cardiac function */
function GuytonTool(): ReactElement {
  const [preload, setPreload] = useState(100);
  const [tone, setTone] = useState(100);
  const [contractility, setContractility] = useState(100);
  const [pmean, setPmean] = useState(0);
  const base = useMemo<C.HemoIn>(() => ({ ...C.DEFAULT_HEMO, preload, tone, contractility, pmean }), [preload, tone, contractility, pmean]);
  const pt = C.operatingPoint(base);
  const prev = C.operatingPoint({ ...base, preload: Math.max(10, preload - 25) });
  const gain = pt.co - prev.co;
  const xs = useMemo(() => [...Array(61)].map((_, k) => -4 + k * 0.5), []);
  const vrLine = useMemo(() => xs.map((x) => [x, C.venousReturn(x, base)] as [number, number]), [xs, base]);
  const cfLine = useMemo(() => xs.map((x) => [x, C.cardiacFunction(x, base)] as [number, number]), [xs, base]);
  const pmsf = C.pmsfOf(base);
  return (
    <Frame id="guyton" title="Venous return and cardiac function" sub="Two curves, one operating point: why the next liter stops working" src={['ic-guyton2022', 'ic-esicm2025']}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Slider label="Stressed volume (fluid)" value={preload} min={10} max={240} step={5} unit="%" onChange={setPreload} accent={BLUE} />
        <Slider label="Venous and arterial tone" value={tone} min={20} max={250} step={5} unit="%" onChange={setTone} accent={VIOLET} hint="Norepinephrine squeezes unstressed volume into the stressed compartment" />
        <Slider label="Contractility" value={contractility} min={5} max={200} step={5} unit="%" onChange={setContractility} accent={RED} />
        <Slider label="Mean airway pressure" value={pmean} min={0} max={28} step={1} unit=" cm H2O" onChange={setPmean} accent={TEAL} />
      </div>
      <div className="mt-3">
        <Plot w={380} h={250} x={[-4, 26]} y={[0, 14]} xLabel="right atrial pressure (mmHg)" yLabel="flow (L/min)" xTicks={[-4, 0, 5, 10, 15, 20, 25]} yTicks={[0, 2, 4, 6, 8, 10, 12, 14]} title="Guyton diagram">
          {(sx, sy) => (
            <>
              <path d={pathOf(vrLine, sx, sy)} fill="none" stroke={BLUE} strokeWidth={2} />
              <path d={pathOf(cfLine, sx, sy)} fill="none" stroke={RED} strokeWidth={2} />
              <circle cx={sx(C.clamp(pmsf, -4, 26))} cy={sy(0)} r={4} fill={BLUE} />
              <text x={sx(C.clamp(pmsf, -4, 26))} y={sy(0) - 7} dx={5} fontSize={9} fill={BLUE}>Pmsf {n1(pmsf)}</text>
              <circle cx={sx(C.clamp(pt.cvp, -4, 26))} cy={sy(C.clamp(pt.co, 0, 14))} r={6} fill={VIOLET} />
              <line x1={sx(C.clamp(pt.cvp, -4, 26))} x2={sx(C.clamp(pt.cvp, -4, 26))} y1={sy(C.clamp(pt.co, 0, 14))} y2={sy(0)} stroke={VIOLET} strokeDasharray="3 3" strokeOpacity={0.6} />
              <text x={sx(-3.8)} y={sy(C.clamp(C.venousReturn(-4, base), 0.6, 13)) - 5} fontSize={10} fill={BLUE}>venous return</text>
              <text x={sx(25.8)} y={sy(C.clamp(C.cardiacFunction(26, base), 1.2, 13)) - 5} fontSize={10} fill={RED} textAnchor="end">cardiac function</text>
            </>
          )}
        </Plot>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-live="polite">
        <Stat label="Pmsf mmHg" value={n1(pmsf)} />
        <Stat label="Right atrial P" value={n1(pt.cvp)} />
        <Stat label="Cardiac output" value={`${n1(pt.co)} L/min`} />
        <Stat label="Gain from the last 25%" value={`${gain >= 0 ? '+' : ''}${n1(gain)} L/min`} tone={gain < 0.3 ? AMBER : GREEN} />
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Note tone={gain < 0.3 ? 'warn' : 'ok'} title={gain < 0.3 ? 'Fluid has stopped paying' : 'Still on the steep part'}>
          {gain < 0.3
            ? 'The operating point has climbed onto the flat part of the cardiac function curve: each liter now raises filling pressure (and lung water, and gut edema) rather than flow. This is the physiology under the restrictive arms of CLASSIC and CLOVERS, where less fluid changed no outcome.'
            : 'Venous return crosses the function curve where it is steep, so a rise in stressed volume still buys output. This is what a positive leg raise detects.'}
        </Note>
        <Note tone="info" title="What each slider does to the curves">
          Fluid and venoconstriction push the venous return line to the right (a higher Pmsf, the x-intercept) without changing its slope. Arteriolar dilation flattens its slope by cutting resistance to venous return. Contractility swings the cardiac function curve up or down. Positive airway pressure shifts the function curve to the right: the same flow now needs a higher measured filling pressure. Pmsf is 2-10 mmHg normally and 15-33 mmHg has been reported in septic shock and after cardiac surgery.
        </Note>
      </div>
    </Frame>
  );
}

/* ───────────── pressor laboratory */
function PressorLab(): ReactElement {
  const [id, setId] = useState('norepinephrine');
  const [dose, setDose] = useState(0.05);
  const [kg, setKg] = useState(70);
  const p = C.pressorOf(id);
  useEffect(() => { setDose(C.pressorOf(id).start); }, [id]);
  const d = C.clamp(dose, p.low, p.high);
  const r = C.pumpRate(p, d, kg);
  const frac = (d - p.low) / Math.max(1e-6, p.high - p.low);
  const arrow = (v: number) => (v >= 4 ? '↑↑' : v >= 2 ? '↑' : v >= 1 ? '↑ slight' : v === 0 ? 'no change' : v <= -2 ? '↓↓' : '↓');
  const RECEP: { k: C.Recep; l: string }[] = [{ k: 'a1', l: 'alpha-1 (vessels)' }, { k: 'b1', l: 'beta-1 (heart)' }, { k: 'b2', l: 'beta-2 (vessels, airway)' }, { k: 'v1', l: 'V1 (vasopressin)' }, { k: 'da', l: 'dopaminergic' }, { k: 'at1', l: 'AT1 (angiotensin)' }, { k: 'pde3', l: 'PDE-3 (inside the cell)' }];
  const next =
    id === 'norepinephrine' && d >= 0.25 ? 'At 0.25 mcg/kg/min or more, add vasopressin 0.03 units/min and start hydrocortisone 200 mg/day once at least 4 h of vasopressor have passed.'
    : id === 'norepinephrine' ? 'Climb to a MAP of 65 (60-65 at age 65 and over), then look for what the pressure is not fixing: lactate, refill, urine.'
    : id === 'vasopressin' ? 'Fixed dose: if the pressure still falls, add epinephrine rather than climbing vasopressin past 0.07 units/min.'
    : id === 'epinephrine' ? 'Expect lactate and heart rate to rise; that lactate is a beta-2 effect, not always worsening shock.'
    : id === 'dobutamine' ? 'Watch the pressure: an inodilator can drop MAP. Pair it with norepinephrine when the heart is the problem and the pressure is marginal.'
    : id === 'phenylephrine' ? 'Reassess cardiac output: pure alpha-1 raises pressure while lowering output, which is the wrong trade in most shock.'
    : id === 'angiotensin2' ? 'Reassess at 3 h: the maintenance maximum drops from 80 to 40 ng/kg/min, and thrombosis risk means VTE prophylaxis.'
    : id === 'milrinone' ? 'Renal clearance: cut the dose to about 0.33 mcg/kg/min at CrCl 30 and 0.23 at CrCl 10.'
    : id === 'dopamine' ? 'Prefer norepinephrine: SOAP II found twice the arrhythmias and more deaths in cardiogenic shock.'
    : 'Check G6PD status and serotonergic drugs before giving it, and treat it as rescue only.';
  return (
    <Frame id="pressor-lab" title="Vasoactive laboratory" sub="Receptors, dose range, pump rate and what each drug does to the numbers" src={['ic-statpearls-pressors', 'ic-ne-label', 'ic-epi-label', 'ic-vaso-label', 'ic-phenyl-label', 'ic-dobut-label', 'ic-milrinone-label', 'ic-giapreza', 'ic-periph']}>
      <Chips label="Drug" active={id} onPick={setId} items={C.PRESSORS.map((x) => ({ v: x.id, l: x.name }))} />
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Slider label={`Dose (${p.unit})`} value={d} min={p.low} max={p.high} step={p.step} onChange={setDose} accent={RED} hint={`Label or usual range ${p.low}-${p.high} ${p.unit}`} />
        <Slider label="Weight" value={kg} min={3} max={160} step={1} unit=" kg" onChange={setKg} accent={BLUE} />
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div>
          <div className="mb-1 text-sm font-medium">Receptor activity</div>
          <div className="space-y-1.5">
            {RECEP.filter((x) => (p.receptors[x.k] ?? 0) > 0).map((x) => (
              <Bar key={x.k} label={x.l} pct={((p.receptors[x.k] ?? 0) / 5) * 100 * (0.45 + 0.55 * frac)} color={x.k === 'a1' ? VIOLET : x.k === 'b1' ? RED : x.k === 'b2' ? GREEN : TEAL} value={'+'.repeat(p.receptors[x.k] ?? 0)} />
            ))}
            {Object.keys(p.receptors).length === 0 && <p className="text-xs text-muted-foreground">No adrenergic receptor: methylene blue works inside the cell, on nitric-oxide signaling.</p>}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Delivered" value={`${n1(r.perMin)} ${p.unit.replace('/kg', '')}`} />
          <Stat label="Pump rate" value={`${n1(r.mlPerHour)} mL/h`} tone={BLUE} />
          <Stat label="Heart rate" value={arrow(p.effect.hr)} />
          <Stat label="SVR" value={arrow(p.effect.svr)} />
          <Stat label="Cardiac output" value={arrow(p.effect.co)} />
          <Stat label="Pulmonary resistance" value={arrow(p.effect.pvr)} />
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{p.concLabel}. {p.weightBased ? 'Weight-based dose.' : 'Fixed dose, not per kilogram.'}</p>
      <div className="mt-3 grid gap-2">
        <Note tone={dose > p.high ? 'stop' : 'info'} title={dose > p.high ? 'Above the stated range' : 'What this drug is for'}>{p.note}</Note>
        <Verdict tone="warn" title="Next step">{next}</Verdict>
        <Note tone="ok" title="Peripheral lines and extravasation">
          SSC 2026 suggests starting vasopressors peripherally rather than delaying for central access: short term, in or proximal to the antecubital fossa. Pooled extravasation is 3.4% across 1382 patients with no reported tissue necrosis, and complications fell to 2.9% where a safety protocol existed. For an alpha-agonist extravasation, infiltrate phentolamine 5-10 mg in 10-15 mL of saline into the area.
        </Note>
      </div>
    </Frame>
  );
}

/* ───────────── fluid responsiveness chooser */
const FR_TESTS: { v: C.FrTest; l: string }[] = [
  { v: 'plr', l: 'Passive leg raise' }, { v: 'ppv', l: 'Pulse pressure variation' }, { v: 'eeo', l: 'End-expiratory occlusion' },
  { v: 'mini', l: 'Mini-fluid challenge' }, { v: 'ivc', l: 'IVC diameter' }, { v: 'cvp', l: 'A single CVP' },
];
function FluidTest(): ReactElement {
  const [test, setTest] = useState<C.FrTest>('plr');
  const [c, setC] = useState<C.FrContext>({ spontaneous: true, arrhythmia: false, vtPerKg: 6, coMonitor: false, abdominalHypertension: false, openChest: false, rvFailure: false });
  const [responder, setResponder] = useState(true);
  const [congested, setCongested] = useState(false);
  const v = C.frValidity(test, c);
  const upd = (k: keyof C.FrContext) => (val: boolean) => setC((p) => ({ ...p, [k]: val }));
  return (
    <Frame id="fluid-test" title="Will this patient answer fluid?" sub="Pick the test, then check it is allowed to answer" src={['ic-esicm2025', 'ic-plr-meta', 'ic-classic', 'ic-clovers', 'ic-andromeda2']}>
      <Segmented value={test} onChange={setTest} label="Test at the bedside" options={FR_TESTS} />
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Item label="Breathing spontaneously" on={c.spontaneous} onChange={upd('spontaneous')} hint="Any trigger effort, pressure support or no ventilator" />
        <Item label="Arrhythmia" on={c.arrhythmia} onChange={upd('arrhythmia')} hint="Atrial fibrillation, frequent ectopy" />
        <Item label="Real-time cardiac output or stroke volume signal" on={c.coMonitor} onChange={upd('coMonitor')} hint="Echo VTI, pulse contour, bioreactance" />
        <Item label="Intra-abdominal hypertension" on={c.abdominalHypertension} onChange={upd('abdominalHypertension')} />
        <Item label="Open chest" on={c.openChest} onChange={upd('openChest')} />
        <Slider label="Tidal volume" value={c.vtPerKg} min={3} max={12} step={0.5} unit=" mL/kg PBW" onChange={(x) => setC((p) => ({ ...p, vtPerKg: x }))} accent={BLUE} />
      </div>
      <div className="mt-3">
        <Verdict tone={v.tone} title={v.usable ? `Valid here. Threshold: ${v.threshold}` : `Not reliable here. Threshold if it were: ${v.threshold}`}>{v.why}</Verdict>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Toggle label="The test came back positive" on={responder} onChange={setResponder} hint="Preload responsive" />
        <Toggle label="Signs of congestion" on={congested} onChange={setCongested} hint="Rising CVP, B lines, high extravascular lung water, VExUS pattern" />
      </div>
      <div className="mt-2">
        <Verdict tone={responder && !congested ? 'ok' : responder ? 'warn' : 'stop'} title={responder && !congested ? 'Responsive, and a bolus is reasonable' : responder ? 'Responsive, but a bolus may still be wrong' : 'Not responsive: stop giving fluid'}>
          {responder && !congested
            ? 'A 200-500 mL challenge over 5-10 minutes, then measure again. Fluid responsiveness is a property of every healthy circulation, so it justifies a bolus only when there is also hypoperfusion to correct.'
            : responder
            ? 'Half of healthy people are fluid responsive. With congestion on top, the bolus buys a small rise in output at the price of lung and gut edema. Weigh the expected benefit against the risk, which is exactly how ESICM 2025 words it, and consider a vasopressor or an inotrope instead.'
            : 'More fluid now raises filling pressure, not flow. Switch to a vasopressor for pressure, an inotrope if the pump is weak, and start thinking about removing fluid once the acute phase has passed, which SSC 2026 suggests actively.'}
        </Verdict>
      </div>
    </Frame>
  );
}


/* ═════════════════════════ TOPIC 2: SEPSIS */

/* ───────────── SOFA-2 calculator */
const SOFA2_PRESETS: { v: string; l: string; s: Partial<C.Sofa2In> }[] = [
  { v: 'well', l: 'Baseline, well', s: { pfRatio: 420, advSupport: false, platelets: 260, bilirubin: 0.6, mapV: 88, neEpi: 0, gcs: 15, creatinine: 0.9, urine: 'normal' } },
  { v: 'early', l: 'Pneumonia, ward', s: { pfRatio: 260, advSupport: true, platelets: 140, bilirubin: 0.9, mapV: 74, neEpi: 0, gcs: 14, creatinine: 1.4, urine: 'normal' } },
  { v: 'shock', l: 'Septic shock, day 1', s: { pfRatio: 150, advSupport: true, platelets: 85, bilirubin: 3.4, mapV: 66, neEpi: 0.35, gcs: 10, creatinine: 2.6, urine: 'low12' } },
  { v: 'mof', l: 'Multi-organ failure', s: { pfRatio: 70, advSupport: true, platelets: 40, bilirubin: 14, mapV: 60, neEpi: 0.6, otherPressor: true, gcs: 5, creatinine: 3.9, urine: 'anuria', rrt: true } },
];
function Sofa2Tool(): ReactElement {
  const [v, setV] = useState<C.Sofa2In>({ pfRatio: 150, advSupport: true, ecmo: false, platelets: 85, bilirubin: 3.4, mapV: 66, neEpi: 0.35, otherPressor: false, dopamine: 0, mcs: false, noVasoAvailable: false, gcs: 10, delirium: false, creatinine: 2.6, urine: 'low12', rrt: false });
  const [baseline, setBaseline] = useState(0);
  const [preset, setPreset] = useState<string | null>('shock');
  const r = C.sofa2(v);
  const delta = r.total - baseline;
  const set = <K extends keyof C.Sofa2In>(k: K) => (val: C.Sofa2In[K]) => { setV((p) => ({ ...p, [k]: val })); setPreset(null); };
  return (
    <Frame id="sofa2" title="SOFA-2" sub="The 2025 rebuild of the organ-failure score: six organs, 0-4 each, and the rise that defines sepsis" src={['ic-sofa2', 'ic-sepsis3']}>
      <Chips label="Presets" active={preset} onPick={(k) => { const f = SOFA2_PRESETS.find((x) => x.v === k); if (f) { setV((p) => ({ ...p, otherPressor: false, rrt: false, dopamine: 0, mcs: false, delirium: false, ecmo: false, ...f.s })); setPreset(k); } }} items={SOFA2_PRESETS.map((x) => ({ v: x.v, l: x.l }))} />
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Slider label="PaO2 / FiO2" value={v.pfRatio ?? 0} min={40} max={500} step={5} unit=" mmHg" onChange={set('pfRatio')} accent={BLUE} hint="Use SpO2/FiO2 only when there is no gas and SpO2 is below 98%" />
        <Slider label="Glasgow Coma Scale" value={v.gcs} min={3} max={15} step={1} onChange={set('gcs')} accent={VIOLET} hint="Sedated: use the last score before sedation" />
        <Slider label="Platelets" value={v.platelets} min={5} max={400} step={5} unit=" x10^3/uL" onChange={set('platelets')} accent={AMBER} />
        <Slider label="Bilirubin" value={v.bilirubin} min={0.2} max={20} step={0.2} unit=" mg/dL" onChange={set('bilirubin')} accent={AMBER} />
        <Slider label="Creatinine" value={v.creatinine} min={0.3} max={6} step={0.1} unit=" mg/dL" onChange={set('creatinine')} accent={TEAL} />
        <Slider label="Norepinephrine + epinephrine" value={v.neEpi} min={0} max={1} step={0.01} unit=" mcg/kg/min" onChange={set('neEpi')} accent={RED} />
        <Slider label="MAP (when no vasopressor runs)" value={v.mapV} min={30} max={110} step={1} unit=" mmHg" onChange={set('mapV')} accent={RED} />
        <Segmented value={v.urine} onChange={set('urine')} label="Urine output" options={[{ v: 'normal', l: 'Normal' }, { v: 'low6', l: '<0.5 x 6-12 h' }, { v: 'low12', l: '<0.5 x >=12 h' }, { v: 'low24', l: '<0.3 x >=24 h' }, { v: 'anuria', l: 'Anuria >=12 h' }]} />
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        <Item label="Advanced respiratory support" on={v.advSupport} onChange={set('advSupport')} hint="High-flow, CPAP, NIV, ventilator or home ventilation. Needed to score 3 or 4" />
        <Item label="ECMO" on={v.ecmo} onChange={set('ecmo')} />
        <Item label="A second vasopressor or inotrope" on={v.otherPressor} onChange={set('otherPressor')} hint="Moves the cardiovascular score one level up" />
        <Item label="Mechanical circulatory support" on={v.mcs} onChange={set('mcs')} hint="Scores 4 by itself" />
        <Item label="Drug treatment for delirium" on={v.delirium} onChange={set('delirium')} hint="Scores 1 even at GCS 15" />
        <Item label="On renal replacement therapy" on={v.rrt} onChange={set('rrt')} />
      </div>
      <div className="mt-3 space-y-1.5" aria-live="polite">
        {C.SOFA2_ORGANS.map((organ) => (
          <div key={organ} className="min-w-0">
            <Bar label={organ} pct={(r.parts[organ] / 4) * 100} color={r.parts[organ] >= 3 ? RED : r.parts[organ] >= 1 ? AMBER : GREEN} value={`${r.parts[organ]} / 4`} />
            <p className="mt-0.5 text-xs text-muted-foreground">{r.why[organ]}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Stat label="SOFA-2 total" value={`${r.total} / 24`} tone={r.total >= 10 ? RED : undefined} />
        <Slider label="Baseline score (chronic organ dysfunction)" value={baseline} min={0} max={12} step={1} onChange={setBaseline} accent={TEAL} />
        <Stat label="Rise from baseline" value={`${delta >= 0 ? '+' : ''}${delta}`} tone={delta >= 2 ? RED : GREEN} />
      </div>
      <div className="mt-3">
        <Verdict tone={delta >= 2 ? 'stop' : 'ok'} title={delta >= 2 ? 'A rise of 2 or more: this is organ dysfunction' : 'Rise under 2 points'}>
          {delta >= 2
            ? 'With a suspected infection, a rise of 2 or more SOFA points is sepsis by Sepsis-3, carrying an in-hospital mortality above 10%. Septic shock on top needs a vasopressor for a MAP of 65 or more AND a lactate above 2 mmol/L after fluid, where mortality exceeds 40%.'
            : 'Infection without this rise is infection, not sepsis. Keep measuring: the score is designed to be repeated, and the trend carries more information than any single value.'}
        </Verdict>
        <p className="mt-2 text-xs text-muted-foreground">SOFA-2 discriminated ICU death slightly better than the original score (AUROC 0.79 versus 0.77) in 3.3 million encounters, with each point raising the odds of death by about 38%. What changed: a respiratory scale that demands advanced support for 3-4 points and allows SpO2/FiO2, dose-banded vasopressors with mechanical support scoring 4, delirium treatment scoring 1, urine output written in mL/kg/h, and platelet and bilirubin bands redrawn.</p>
      </div>
    </Frame>
  );
}

/* ───────────── the sepsis clock */
type ClockId = 'cultures' | 'abx' | 'lactate' | 'fluid' | 'pressor' | 'source' | 'steroid' | 'vaso';
const CLOCK_COST: Record<ClockId, number> = { cultures: 10, abx: 15, lactate: 5, fluid: 45, pressor: 15, source: 75, steroid: 10, vaso: 10 };
function SepsisClock(): ReactElement {
  const [child, setChild] = useState(false);
  const [minute, setMinute] = useState(0);
  const [done, setDone] = useState<C.ClockAction[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const kg = child ? 18 : 78;
  const has = (id: ClockId) => done.find((d) => d.id === id);
  const state = useMemo(() => {
    const at = (id: ClockId) => done.find((d) => d.id === id);
    let mapV = child ? 52 : 58;
    let lactate = 4.2;
    const abx = at('abx');
    const fl = at('fluid');
    const pr = at('pressor');
    const src = at('source');
    const hrs = minute / 60;
    if (fl) mapV += child ? 10 : 8;
    if (pr) mapV += 12;
    if (src) mapV += 6;
    if (abx) mapV += Math.min(8, Math.max(0, (minute - abx.minutes) / 60) * 5);
    const untreated = Math.max(0, (abx ? abx.minutes : minute) - 60) / 60;
    mapV -= untreated * 7;
    lactate += untreated * 1.4 - (abx ? Math.min(2.6, Math.max(0, (minute - abx.minutes) / 60) * 0.9) : 0) - (src ? 0.8 : 0) - (fl ? 0.5 : 0);
    lactate = C.clamp(lactate, 0.8, 16);
    mapV = C.clamp(mapV, 30, 95);
    return { mapV, lactate, hrs };
  }, [done, minute, child]);
  const score = C.clockScore(done);
  const act = (id: ClockId) => {
    if (has(id)) return;
    const it = C.CLOCK_ITEMS.find((x) => x.id === id);
    if (!it) return;
    const at = minute;
    setDone((p) => [...p, { id, label: it.label, minutes: at }]);
    setMinute((m) => m + CLOCK_COST[id]);
    const late = at > it.dueMin;
    setLog((l) => [...l, `${String(Math.floor(at / 60)).padStart(1, '0')}:${String(at % 60).padStart(2, '0')} ${it.label}${late ? ` - late, the target was ${it.dueMin} min` : ' - on time'}`]);
  };
  const reset = () => { setMinute(0); setDone([]); setLog([]); };
  const fluidTarget = C.fluidBolus(kg, child ? 110 : 178, true);
  return (
    <Frame id="sepsis-clock" title="The sepsis clock" sub="Six hours, your order of play, scored against the 2026 bundle" src={['ic-ssc2026', 'ic-ssc2026-summary', 'ic-sscchild2026', 'ic-sep1']}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented value={child ? 'child' : 'adult'} onChange={(x) => { setChild(x === 'child'); reset(); }} label="Patient" options={[{ v: 'adult', l: 'Adult, 78 kg' }, { v: 'child', l: 'Child, 18 kg' }]} />
        <Button variant="outline" onClick={reset}><RotateCcw className="h-4 w-4" /> Restart</Button>
      </div>
      <div className="mt-3 rounded-xl bg-muted/60 p-3 text-sm">
        {child
          ? 'A 4-year-old, 18 kg, arrives from home: fever, a mottled abdomen since this morning, capillary refill 4 s, MAP 52 mmHg, lactate 4.2 mmol/L. A PICU bed is available.'
          : 'A 78 kg man arrives from a nursing home: fever, confusion, flank pain, MAP 58 mmHg, lactate 4.2 mmol/L, creatinine 2.3 mg/dL. The scan queue is 40 minutes long.'}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2" aria-live="polite">
        <Stat label="Clock" value={`${Math.floor(minute / 60)}h ${String(minute % 60).padStart(2, '0')}m`} />
        <Stat label="MAP mmHg" value={n0(state.mapV)} tone={state.mapV < 65 ? RED : GREEN} />
        <Stat label="Lactate mmol/L" value={n1(state.lactate)} tone={state.lactate > 2 ? RED : GREEN} />
      </div>
      <Plot w={360} h={140} x={[0, 360]} y={[0, 100]} xLabel="minutes" yLabel="MAP mmHg / lactate x10" xTicks={[0, 60, 120, 180, 240, 300, 360]} yTicks={[0, 25, 50, 75, 100]} title="The first six hours">
        {(sx, sy) => (
          <>
            <line x1={sx(60)} x2={sx(60)} y1={sy(100)} y2={sy(0)} stroke={RED} strokeDasharray="4 3" strokeOpacity={0.7} />
            <text x={sx(60) + 3} y={sy(96)} fontSize={9} fill={RED}>1 h: antimicrobials</text>
            <line x1={sx(180)} x2={sx(180)} y1={sy(100)} y2={sy(0)} stroke={AMBER} strokeDasharray="4 3" strokeOpacity={0.7} />
            <text x={sx(180) + 3} y={sy(96)} fontSize={9} fill={AMBER}>3 h: 30 mL/kg in</text>
            <line x1={sx(0)} x2={sx(360)} y1={sy(65)} y2={sy(65)} stroke={GREEN} strokeOpacity={0.5} />
            <circle cx={sx(C.clamp(minute, 0, 360))} cy={sy(C.clamp(state.mapV, 0, 100))} r={6} fill={RED} />
            <circle cx={sx(C.clamp(minute, 0, 360))} cy={sy(C.clamp(state.lactate * 10, 0, 100))} r={5} fill={VIOLET} />
            <text x={sx(6)} y={sy(68)} fontSize={9} fill={GREEN}>MAP 65</text>
          </>
        )}
      </Plot>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {C.CLOCK_ITEMS.map((it) => {
          const d = has(it.id as ClockId);
          return (
            <button key={it.id} type="button" disabled={!!d} onClick={() => act(it.id as ClockId)}
              className={cn('rounded-xl border p-2 text-left text-sm transition', d ? (d.minutes <= it.dueMin ? 'border-emerald-500/60 bg-emerald-500/10' : 'border-amber-500/60 bg-amber-500/10') : 'hover:border-primary hover:bg-primary/5')}>
              <span className="font-medium">{it.label}</span>
              <span className="block text-xs text-muted-foreground">
                {d ? `Given at ${Math.floor(d.minutes / 60)}h ${String(d.minutes % 60).padStart(2, '0')}m (target ${it.dueMin} min)` : `${CLOCK_COST[it.id as ClockId]} min to organize. Target ${it.dueMin} min, ${it.strength}`}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setMinute((m) => Math.min(360, m + 30))}>Wait 30 minutes</Button>
        <span className="self-center text-xs text-muted-foreground">Fluid target here: {fluidTarget.mL} mL ({n0(fluidTarget.weight)} kg by {fluidTarget.basis}){child ? ', given as 10-20 mL/kg boluses with a look at the liver and lungs after each' : ''}</span>
      </div>
      {log.length > 0 && (
        <ol className="mt-3 space-y-1 text-xs">{log.map((l, k) => <li key={k} className="text-muted-foreground">{l}</li>)}</ol>
      )}
      <div className="mt-3">
        <Verdict tone={score.pct >= 85 ? 'ok' : score.pct >= 60 ? 'warn' : 'stop'} title={`Bundle score ${score.earned} of ${score.possible} (${score.pct}%)`}>
          {score.rows.filter((r) => r.at === null || !r.onTime).slice(0, 3).map((r) => (
            <span key={r.id} className="mt-1 block"><b>{r.label}{r.at === null ? ' not done' : ' late'} ({r.strength}): </b>{r.why}</span>
          ))}
          {score.pct >= 85 && <span className="mt-1 block">Every timed element landed. Now the part no bundle measures: repeat the examination, re-read the lactate, and ask what is still undrained.</span>}
        </Verdict>
        <p className="mt-2 text-xs text-muted-foreground">
          {child
            ? 'Children 2026: antimicrobials within 1 hour for septic shock (strong); up to 40-60 mL/kg in the first hour in 10-20 mL/kg boluses where intensive care is available, and no bolus at all for sepsis without hypotension where it is not; epinephrine and norepinephrine are equal first choices; hydrocortisone is suggested against once fluids and vasoactives have restored stability.'
            : 'The CMS SEP-1 measure scores the same elements all-or-nothing, and hospital time-series studies have not shown it lowers mortality: treat the clock as a prompt to think, not as the care itself.'}
        </p>
      </div>
    </Frame>
  );
}

/* ───────────── Phoenix score */
function PhoenixTool(): ReactElement {
  const [v, setV] = useState<C.PhoenixIn>({ ageMonths: 30, pf: 180, sf: 0, spo2: 94, support: 'imv', vasoactives: 1, lactate: 6, mapV: 30, platelets: 80, inr: 1.5, dDimer: 1, fibrinogen: 200, gcs: 12, pupilsFixed: false });
  const r = C.phoenix(v);
  const set = <K extends keyof C.PhoenixIn>(k: K) => (val: C.PhoenixIn[K]) => setV((p) => ({ ...p, [k]: val }));
  return (
    <Frame id="phoenix" title="Phoenix sepsis score" sub="Children: four organ systems, 0-13 points, with blood pressure read against the band for age" src={['ic-phoenix', 'ic-sscchild2026']}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Slider label="Age" value={v.ageMonths} min={0} max={215} step={1} unit=" months" onChange={set('ageMonths')} accent={VIOLET} hint={`Band: ${r.band.label}, 1 point at ${r.band.one[0]}-${r.band.one[1]} mmHg, 2 points below ${r.band.two}`} />
        <Slider label="Mean arterial pressure" value={v.mapV} min={10} max={90} step={1} unit=" mmHg" onChange={set('mapV')} accent={RED} />
        <Slider label="PaO2 / FiO2" value={v.pf ?? 0} min={40} max={500} step={5} onChange={set('pf')} accent={BLUE} hint="Set to 40 and use SpO2/FiO2 instead when there is no arterial gas" />
        <Slider label="Lactate" value={v.lactate} min={0.5} max={16} step={0.1} unit=" mmol/L" onChange={set('lactate')} accent={AMBER} />
        <Slider label="Vasoactive drugs running" value={v.vasoactives} min={0} max={4} step={1} onChange={set('vasoactives')} accent={RED} />
        <Slider label="Platelets" value={v.platelets} min={5} max={400} step={5} unit=" x10^3/uL" onChange={set('platelets')} accent={TEAL} />
        <Slider label="INR" value={v.inr} min={0.9} max={4} step={0.1} onChange={set('inr')} accent={TEAL} />
        <Slider label="Glasgow Coma Scale" value={v.gcs} min={3} max={15} step={1} onChange={set('gcs')} accent={VIOLET} />
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        <Segmented value={v.support} onChange={set('support')} label="Respiratory support" options={[{ v: 'none', l: 'None' }, { v: 'any', l: 'Any support' }, { v: 'imv', l: 'Invasive' }]} />
        <Item label="D-dimer above 2 mg/L FEU" on={v.dDimer > 2} onChange={(x) => set('dDimer')(x ? 3 : 1)} />
        <Item label="Pupils fixed bilaterally" on={v.pupilsFixed} onChange={set('pupilsFixed')} />
      </div>
      <Plot w={360} h={170} x={[0, 216]} y={[0, 60]} xLabel="age (months)" yLabel="MAP mmHg" xTicks={[0, 24, 60, 120, 180, 216]} yTicks={[0, 15, 30, 45, 60]} title="Phoenix blood pressure bands">
        {(sx, sy) => (
          <>
            {C.PHOENIX_MAP_BANDS.map((b, k) => {
              const x0 = k === 0 ? 0 : C.PHOENIX_MAP_BANDS[k - 1].maxMonths;
              return (
                <g key={b.label}>
                  <rect x={sx(x0)} y={sy(b.one[1])} width={Math.max(2, sx(b.maxMonths) - sx(x0))} height={Math.max(1, sy(b.one[0]) - sy(b.one[1]))} fill={AMBER} fillOpacity={0.25} />
                  <rect x={sx(x0)} y={sy(b.two)} width={Math.max(2, sx(b.maxMonths) - sx(x0))} height={Math.max(1, sy(0) - sy(b.two))} fill={RED} fillOpacity={0.25} />
                </g>
              );
            })}
            <circle cx={sx(C.clamp(v.ageMonths, 0, 216))} cy={sy(C.clamp(v.mapV, 0, 60))} r={6} fill={VIOLET} />
            <text x={sx(120)} y={sy(56)} fontSize={9} fill={AMBER}>amber = 1 point, red = 2 points</text>
          </>
        )}
      </Plot>
      <div className="mt-3 space-y-1.5" aria-live="polite">
        <Bar label="Respiratory (0-3)" pct={(r.resp / 3) * 100} color={BLUE} value={`${r.resp}`} />
        <p className="text-xs text-muted-foreground">{r.why.resp}</p>
        <Bar label="Cardiovascular (0-6)" pct={(r.cv / 6) * 100} color={RED} value={`${r.cv}`} />
        <p className="text-xs text-muted-foreground">{r.why.cv}</p>
        <Bar label="Coagulation (0-2)" pct={(r.coag / 2) * 100} color={AMBER} value={`${r.coag}`} />
        <p className="text-xs text-muted-foreground">{r.why.coag}</p>
        <Bar label="Neurological (0-2)" pct={(r.neuro / 2) * 100} color={VIOLET} value={`${r.neuro}`} />
        <p className="text-xs text-muted-foreground">{r.why.neuro}</p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Stat label="Phoenix total" value={`${r.total} / 13`} tone={r.total >= 2 ? RED : GREEN} />
        <Stat label="Cardiovascular points" value={`${r.cv}`} tone={r.cv >= 1 ? RED : GREEN} />
      </div>
      <div className="mt-3">
        <Verdict tone={r.shock ? 'stop' : r.sepsis ? 'warn' : 'ok'} title={r.shock ? 'Septic shock' : r.sepsis ? 'Sepsis' : 'Score under 2: not Phoenix sepsis'}>
          {r.shock
            ? 'Suspected infection with 2 or more Phoenix points AND at least 1 cardiovascular point. In-hospital mortality was 10.8% in higher-resource settings and 33.5% in lower-resource ones.'
            : r.sepsis
            ? 'Suspected infection with 2 or more points is sepsis: mortality 7.1% in higher-resource and 28.5% in lower-resource settings. No cardiovascular point, so it is not shock by this definition.'
            : 'Phoenix needs a suspected infection plus 2 or more points. Children with infection below that threshold still deserve review, because the score was built to identify those at the highest risk of death, not to rule illness out.'}
        </Verdict>
        <p className="mt-2 text-xs text-muted-foreground">Phoenix replaced the pediatric SIRS definition in 2024. It uses no temperature and no white cell count, and no respiratory rate: it counts organ dysfunction. The SpO2/FiO2 ratio may be substituted only while SpO2 is 97% or less.</p>
      </div>
    </Frame>
  );
}

/* ───────────── empiric regimen builder */
function SourceAbx(): ReactElement {
  const [v, setV] = useState<C.AbxIn>({ source: 'urine', mrsaRisk: false, pseudomonasRisk: false, fungalRisk: false, severeAllergy: false, child: false, weightKg: 75, shock: true });
  const r = C.empiric(v);
  const set = <K extends keyof C.AbxIn>(k: K) => (val: C.AbxIn[K]) => setV((p) => ({ ...p, [k]: val }));
  return (
    <Frame id="source-abx" title="Empiric cover and source control" sub="Source, host and resistance risk give the regimen; the source decides what must be drained" src={['ic-ssc2026', 'ic-ssc2026-summary', 'ic-idsa-iai', 'ic-idsa-ssti', 'ic-cuti2025', 'ic-vanc2020']}>
      <Segmented value={v.source} onChange={set('source')} label="Likely source" options={[{ v: 'lung', l: 'Lung' }, { v: 'urine', l: 'Urine' }, { v: 'abdomen', l: 'Abdomen' }, { v: 'skin', l: 'Skin' }, { v: 'cns', l: 'CNS' }, { v: 'line', l: 'Line' }, { v: 'unknown', l: 'Unknown' }]} />
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Item label="Septic shock" on={v.shock} onChange={set('shock')} hint="Vasopressor for a MAP of 65 plus lactate above 2 after fluid" />
        <Item label="MRSA risk" on={v.mrsaRisk} onChange={set('mrsaRisk')} hint="Prior isolate, high unit prevalence, injection drug use, a line" />
        <Item label="Pseudomonas or resistant gram-negative risk" on={v.pseudomonasRisk} onChange={set('pseudomonasRisk')} hint="IV antibiotics in 90 days, bronchiectasis, neutropenia, prior isolate" />
        <Item label="Invasive candida risk" on={v.fungalRisk} onChange={set('fungalRisk')} hint="Neutropenia, abdominal leak, long-term line with colonization" />
        <Item label="Anaphylaxis to a penicillin or cephalosporin" on={v.severeAllergy} onChange={set('severeAllergy')} />
        <Item label="Child" on={v.child} onChange={set('child')} />
      </div>
      {v.child && <div className="mt-2"><Slider label="Weight" value={v.weightKg} min={3} max={60} step={1} unit=" kg" onChange={set('weightKg')} accent={BLUE} /></div>}
      <div className="mt-3 space-y-2" aria-live="polite">
        {r.regimen.map((x) => (
          <div key={x.drug} className="rounded-xl border p-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-semibold">{x.drug}</span>
              <span className="tabular-nums text-sm font-medium text-primary">{x.dose}</span>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{x.why}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 grid gap-2">
        <Verdict tone="stop" title="Source control">{r.sourceControl}</Verdict>
        <Note tone="info" title="How the course ends">
          <ul className="list-disc pl-4">{r.stop.map((x) => <li key={x}>{x}</li>)}</ul>
        </Note>
        <Note tone="warn" title="Where 2026 narrowed the net">
          Anaerobic cover only with a risk factor, MRSA and double gram-negative cover only for high resistance risk, and empiric antifungals suggested against. Procalcitonin must not decide whether to start: that is a clinical judgment, and the biomarker helps only with stopping.
        </Note>
      </div>
    </Frame>
  );
}


/* ═════════════════════════ TOPIC 3: THE DAILY ICU BUNDLE */

/* ───────────── showpiece: a simulated ICU day board */
const BUNDLE: { id: string; label: string; hint: string }[] = [
  { id: 'feed', label: 'Feeding', hint: 'Enteral within 24-48 h, the right target' },
  { id: 'sedation', label: 'Analgesia and sedation', hint: 'Pain first, light sedation, a daily awakening trial' },
  { id: 'vte', label: 'VTE prophylaxis', hint: 'LMWH unless contraindicated' },
  { id: 'sup', label: 'Stress ulcer prophylaxis', hint: 'Only with a risk factor; stop when it goes' },
  { id: 'glucose', label: 'Glucose', hint: 'Insulin from 180 mg/dL, target 140-200' },
  { id: 'lines', label: 'Lines and tubes', hint: 'Does each one still earn its place today? Head of bed 30-45 degrees' },
  { id: 'mobility', label: 'Mobility and delirium', hint: 'Out of bed, orientation, sleep' },
  { id: 'abx', label: 'Antimicrobial review', hint: 'Narrow, shorten, or stop' },
];
interface Pt { bed: string; who: string; data: { label: string; value: string; flag?: 'high' | 'low' }[]; needs: Record<string, string>; skip?: Record<string, string> }
const PATIENTS: Pt[] = [
  {
    bed: 'Bed 1', who: '68 years, day 3 of ventilation for pneumococcal septic shock. Norepinephrine 0.08 mcg/kg/min, femoral line placed in the emergency department.',
    data: [{ label: 'RASS', value: '-5, no awakening trial', flag: 'low' }, { label: 'Glucose', value: '248 mg/dL', flag: 'high' }, { label: 'Feeds', value: 'nil by mouth 48 h', flag: 'low' }, { label: 'Head of bed', value: '10 degrees', flag: 'low' }, { label: 'Enoxaparin', value: '40 mg daily, charted' }, { label: 'Pantoprazole', value: '40 mg daily, charted' }],
    needs: {
      feed: 'Two days without feed. Start enteral nutrition now: norepinephrine at 0.08 mcg/kg/min is well below the 0.3 mcg/kg/min at which most units hold feeds, and early enteral feeding lowers stress-related bleeding by itself.',
      sedation: 'RASS -5 with no awakening trial. Deep sedation lengthens ventilation and delirium; PADIS 2025 suggests dexmedetomidine over propofol where light sedation is the priority.',
      glucose: 'Glucose 248 mg/dL. Start insulin at 180 mg/dL or above, targeting 140-200 mg/dL; the 80-139 mg/dL target was rejected in 2024 because of hypoglycemia.',
      lines: 'A femoral line on day 3 placed without full barrier precautions in the emergency department. Review it daily and replace it at a subclavian site if access is still needed.',
    },
    skip: { vte: 'Enoxaparin 40 mg daily is already charted and the renal function allows it, so nothing to change.', sup: 'He is ventilated and in shock, so prophylaxis is indicated and is already running.' },
  },
  {
    bed: 'Bed 2', who: '24 years, day 1 of ventilation for near-fatal asthma. Paralyzed for the first few hours, permissive hypercapnia, no central line.',
    data: [{ label: 'pH', value: '7.21', flag: 'low' }, { label: 'PaCO2', value: '72 mmHg', flag: 'high' }, { label: 'VTE prophylaxis', value: 'none charted', flag: 'low' }, { label: 'Stress ulcer prophylaxis', value: 'none charted', flag: 'low' }, { label: 'Feeds', value: 'not started' }, { label: 'Glucose', value: '150 mg/dL' }],
    needs: {
      vte: 'Nothing charted in a paralyzed, immobile patient: enoxaparin 40 mg daily now. SSC recommends LMWH over unfractionated heparin.',
      sup: 'Invasive ventilation is the classic risk factor. REVISE cut clinically important bleeding from 3.5% to 1.0% with pantoprazole 40 mg.',
      feed: 'Start trophic enteral feeds in the first 24-48 h. Paralysis is not a reason to wait, and the gut is perfused.',
    },
    skip: { glucose: 'Glucose 150 mg/dL sits inside the 140-200 mg/dL target: no insulin needed.', sedation: 'Deep sedation is appropriate while paralyzed; the trap is leaving paralysis on after the pH recovers.' },
  },
  {
    bed: 'Bed 3', who: '81 years, day 4 after bowel resection. Extubated, thoracic epidural running, eating a little.',
    data: [{ label: 'Mobility', value: 'in bed since surgery', flag: 'low' }, { label: 'Pain score', value: '7 of 10 on movement', flag: 'high' }, { label: 'Enoxaparin', value: '40 mg at 22:00, epidural due out at 09:00', flag: 'high' }, { label: 'Pantoprazole', value: 'started on admission' }, { label: 'Glucose', value: '165 mg/dL' }],
    needs: {
      mobility: 'Four days in bed at 81. PADIS 2025 suggests enhanced mobilization over usual care: sit out today, and treat the pain so that it is possible.',
      sedation: 'Pain 7 of 10 on movement with an epidural that is not covering the wound: fix the analgesia before anything else, since pain is what stops her moving.',
      vte: 'The dose timing clashes with epidural removal. Keep the drug, but time it with the anesthesia team: the boxed warning is spinal hematoma.',
      sup: 'No risk factor remains and she is eating. The guideline advises against prophylaxis in fed, low-risk patients, and advises stopping it before leaving the unit.',
    },
    skip: { glucose: '165 mg/dL is inside target.' },
  },
  {
    bed: 'Bed 4', who: '55 years, cirrhosis, bleeding varices banded 6 h ago. Platelets 40, INR 2.1, hemoglobin 6.8 g/dL.',
    data: [{ label: 'Hemoglobin', value: '6.8 g/dL', flag: 'low' }, { label: 'Platelets', value: '40 x10^3/uL', flag: 'low' }, { label: 'INR', value: '2.1', flag: 'high' }, { label: 'Enoxaparin', value: '40 mg daily, charted', flag: 'high' }, { label: 'Feeds', value: 'nil by mouth' }, { label: 'Lactate', value: '3.1 mmol/L', flag: 'high' }],
    needs: {
      vte: 'Anticoagulant prophylaxis is charted during active variceal bleeding: stop it and use intermittent pneumatic compression until bleeding has stopped.',
      sup: 'Chronic liver disease and bleeding: a proton-pump inhibitor is indicated here, and is also part of variceal management.',
      feed: 'Enteral feeding can usually restart 24 h after banding; plan it rather than leaving the order blank.',
    },
    skip: {
      glucose: 'Watch for hypoglycemia instead: a failing liver stores no glycogen.',
      lines: 'Access is needed for transfusion. Hemoglobin 6.8 g/dL is below the 7 g/dL trigger, so transfuse, but keep it restrictive: over-transfusion raises portal pressure and rebleeding.',
    },
  },
  {
    bed: 'Bed 5', who: '7 years, 20 kg, day 2 of ventilation for pediatric ARDS after influenza.',
    data: [{ label: 'Hemoglobin', value: '7.4 g/dL' }, { label: 'Glucose', value: '96 mg/dL' }, { label: 'Feeds', value: 'nil by mouth 36 h', flag: 'low' }, { label: 'Sedation', value: 'infusion running, no score charted', flag: 'low' }, { label: 'VTE prophylaxis', value: 'none charted' }],
    needs: {
      feed: 'Thirty-six hours without feed in a stable ventilated child: start enteral feeding, and use the gut unless it is obstructed or ischemic.',
      sedation: 'A sedative infusion with no score charted. Agree a target today and chart a score every shift.',
    },
    skip: {
      vte: 'Routine drug prophylaxis is not standard for a 7-year-old without a central line or thrombophilia: this is where adult reflexes mislead.',
      glucose: '96 mg/dL is fine, and tight control was harmful in HALF-PINT: more hypoglycemia (5.2% vs 2.0%) and more infection, with no benefit.',
      sup: 'No coagulopathy, no shock, and feeds about to start.',
    },
  },
  {
    bed: 'Bed 6', who: '72 years, day 9, tracheostomy, weaning. Agitated at night, haloperidol started yesterday. Piperacillin-tazobactam since admission for a urinary source, cultures grew a sensitive E. coli.',
    data: [{ label: 'Antibiotic day', value: '9 of piperacillin-tazobactam', flag: 'high' }, { label: 'Culture', value: 'E. coli, sensitive to ceftriaxone' }, { label: 'Pantoprazole', value: 'still charted, extubated and fed', flag: 'high' }, { label: 'CAM-ICU', value: 'positive', flag: 'high' }, { label: 'Mobility', value: 'chair once in 9 days', flag: 'low' }],
    needs: {
      abx: 'Nine days of a broad agent for a sensitive organism. Narrowing once susceptibilities are known is a strong recommendation, and 7 days was noninferior to 14 in the BALANCE trial for bacteremia.',
      sup: 'The risk factor has gone: he is off the ventilator and fed. Stop it before transfer, where it otherwise becomes a lifelong prescription.',
      mobility: 'One chair transfer in nine days. Mobilization is the intervention with the best evidence for delirium and weakness.',
      sedation: 'Delirium management is not a haloperidol prescription: the 2025 update makes no recommendation for antipsychotics. Correct sleep, orientation, hearing aids, glasses and pain first.',
    },
    skip: { glucose: 'Nothing abnormal charted.' },
  },
];
function IcuRounds(): ReactElement {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [checked, setChecked] = useState(false);
  const [tally, setTally] = useState({ found: 0, missed: 0, extra: 0 });
  const pt = PATIENTS[i];
  const needIds = Object.keys(pt.needs);
  const toggle = (id: string) => { if (checked) return; setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; }); };
  const check = () => {
    const found = needIds.filter((x) => picked.has(x)).length;
    setTally((t) => ({ found: t.found + found, missed: t.missed + (needIds.length - found), extra: t.extra + [...picked].filter((x) => !needIds.includes(x)).length }));
    setChecked(true);
  };
  const next = () => { setI((k) => (k + 1) % PATIENTS.length); setPicked(new Set()); setChecked(false); };
  const reset = () => { setI(0); setPicked(new Set()); setChecked(false); setTally({ found: 0, missed: 0, extra: 0 }); };
  return (
    <Frame id="icu-rounds" title="Morning rounds: the day board" sub="Six beds. Mark what needs changing today, then see what the bundle says" src={['ic-fasthug', 'ic-padis2025', 'ic-sup2024', 'ic-revise', 'ic-ssc2026', 'ic-glucose2024', 'ic-halfpint', 'ic-balance', 'ic-clabsi2022', 'ic-shea2022']}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {PATIENTS.map((p, k) => (
            <button key={p.bed} type="button" onClick={() => { setI(k); setPicked(new Set()); setChecked(false); }} aria-pressed={k === i}
              className={cn('rounded-full border px-2.5 py-1 text-xs font-medium transition', k === i ? 'border-primary bg-primary/10' : 'hover:border-primary')}>{p.bed}</button>
          ))}
        </div>
        <Button variant="outline" onClick={reset}><RotateCcw className="h-4 w-4" /> Reset board</Button>
      </div>
      <div className="mt-3 rounded-xl bg-muted/60 p-3 text-sm"><span className="font-semibold">{pt.bed}. </span>{pt.who}</div>
      <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {pt.data.map((d) => (
          <div key={d.label} className={cn('rounded-lg border px-2 py-1 text-xs', d.flag === 'high' && 'border-rose-500/50 bg-rose-500/10', d.flag === 'low' && 'border-amber-500/50 bg-amber-500/10')}>
            <span className="block text-muted-foreground">{d.label}</span><span className="font-semibold tabular-nums">{d.value}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 text-sm font-medium">Which parts of the bundle need action today?</div>
      <div className="mt-1 grid gap-2 sm:grid-cols-2">
        {BUNDLE.map((b) => {
          const need = needIds.includes(b.id);
          const chosen = picked.has(b.id);
          return (
            <button key={b.id} type="button" onClick={() => toggle(b.id)} aria-pressed={chosen} disabled={checked}
              className={cn('rounded-xl border p-2 text-left text-sm transition',
                !checked && (chosen ? 'border-primary bg-primary/10' : 'hover:border-primary hover:bg-primary/5'),
                checked && need && 'border-emerald-500/60 bg-emerald-500/10',
                checked && !need && chosen && 'border-rose-500/60 bg-rose-500/10',
                checked && !need && !chosen && 'opacity-70')}>
              <span className="font-medium">{b.label}{checked && need && !chosen ? ' - missed' : ''}{checked && !need && chosen ? ' - not today' : ''}</span>
              <span className="block text-xs text-muted-foreground">{checked ? (pt.needs[b.id] ?? pt.skip?.[b.id] ?? 'Nothing to change for this patient today.') : b.hint}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {!checked ? <Button onClick={check}>Check this bed</Button> : <Button onClick={next}>Next bed</Button>}
        <span className="text-sm" aria-live="polite">Found {tally.found}, missed {tally.missed}, false alarms {tally.extra}</span>
      </div>
      {checked && (
        <div className="mt-3">
          <Verdict tone={needIds.every((x) => picked.has(x)) ? 'ok' : 'warn'} title={needIds.every((x) => picked.has(x)) ? 'Every omission caught' : `${needIds.filter((x) => !picked.has(x)).length} omission(s) missed here`}>
            A checklist works because omissions, not wrong decisions, are what hurt ICU patients. Run the same eight headings on every patient, every day, and let the data decide which ones need action.
          </Verdict>
        </div>
      )}
    </Frame>
  );
}

/* ───────────── feeding calculator */
function FeedCalc(): ReactElement {
  const [kg, setKg] = useState(80);
  const [cm, setCm] = useState(175);
  const [male, setMale] = useState(true);
  const [day, setDay] = useState(2);
  const [refeed, setRefeed] = useState(false);
  const [propofol, setPropofol] = useState(0);
  const [kcalMl, setKcalMl] = useState(1.5);
  const [proteinL, setProteinL] = useState(63);
  const [ne, setNe] = useState(0.05);
  const f = C.feeding({ kg, cm, male, icuDay: day, refeedRisk: refeed, propofolMlPerHr: propofol, formulaKcalPerMl: kcalMl, proteinPerL: proteinL, neDose: ne });
  const shortfall = f.proteinDelivered < f.proteinLow;
  return (
    <Frame id="feed-calc" title="Feeding the critically ill" sub="Weight basis, calorie and protein target, pump rate, and the calories hidden in the sedation" src={['ic-aspen2022', 'ic-espen2023', 'ic-wisch2023', 'ic-nutrirea3', 'ic-effort', 'ic-obesity-nutr', 'ic-propofol', 'ic-aspen-refeed']}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Slider label="Weight" value={kg} min={30} max={200} step={1} unit=" kg" onChange={setKg} accent={BLUE} />
        <Slider label="Height" value={cm} min={140} max={205} step={1} unit=" cm" onChange={setCm} accent={BLUE} />
        <Slider label="ICU day" value={day} min={1} max={14} step={1} onChange={setDay} accent={TEAL} />
        <Slider label="Norepinephrine" value={ne} min={0} max={1} step={0.05} unit=" mcg/kg/min" onChange={setNe} accent={RED} />
        <Slider label="Propofol" value={propofol} min={0} max={40} step={1} unit=" mL/h" onChange={setPropofol} accent={VIOLET} hint="1 mL = 0.1 g fat = 1.1 kcal" />
        <Slider label="Formula energy" value={kcalMl} min={0.9} max={2} step={0.1} unit=" kcal/mL" onChange={setKcalMl} accent={GREEN} />
        <Slider label="Formula protein" value={proteinL} min={35} max={110} step={1} unit=" g/L" onChange={setProteinL} accent={GREEN} />
        <div className="grid gap-2">
          <Toggle label="Male" on={male} onChange={setMale} hint="Changes predicted body weight only" />
          <Toggle label="Refeeding risk" on={refeed} onChange={setRefeed} hint="Little or no intake for 5 days or more, BMI under 16, alcohol use, low phosphate" />
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-live="polite">
        <Stat label="BMI" value={n1(f.bmi)} />
        <Stat label={`Weight used (${f.basis.split(',')[0]})`} value={`${n0(f.weight)} kg`} />
        <Stat label="Energy target" value={`${f.kcalGoal} kcal/day`} tone={GREEN} />
        <Stat label="Protein target" value={Math.round(f.proteinLow) === Math.round(f.proteinHigh) ? `${n0(f.proteinLow)} g/day` : `${n0(f.proteinLow)}-${n0(f.proteinHigh)} g/day`} />
        <Stat label="Propofol calories" value={`${f.propofolKcal} kcal/day`} tone={f.propofolKcal > 300 ? AMBER : undefined} />
        <Stat label="Left for the feed" value={`${f.fromFeed} kcal`} />
        <Stat label="Pump rate" value={`${n1(f.rate)} mL/h`} tone={BLUE} />
        <Stat label="Protein delivered" value={`${n1(f.proteinDelivered)} g/day`} tone={shortfall ? AMBER : GREEN} />
      </div>
      <div className="mt-3 grid gap-2">
        <Note tone="info" title="Why this target">{f.note}</Note>
        {shortfall && <Note tone="warn" title="Protein falls short at this rate">Adding volume to chase protein overshoots the calories. Use a protein module or a higher-protein formula instead. EFFORT Protein found no benefit from 2.2 g/kg and a signal of harm in acute kidney injury and high organ-failure scores, so chase the lower end here, not the higher.</Note>}
        {refeed && <Note tone="stop" title="Refeeding plan">Give thiamine before the first calories (adults 100-300 mg daily; children 2 mg/kg, maximum 100 mg, for 5-7 days), start at 40-50% of goal, and advance by about a third of goal every 1-2 days. Check phosphate, magnesium and potassium daily for 5 days, or every 12 h if they are already low, and replace before advancing. A fall of 10-20% defines mild refeeding syndrome, 20-30% moderate, and more than 30%, or organ dysfunction, severe.</Note>}
        <Note tone="ok" title="Route and timing">Enteral within 24-48 h beats waiting, and feeding the gut lowers stress-related bleeding. Hold or keep feeds trophic while norepinephrine is 0.3 mcg/kg/min or more, or while shock is unresuscitated. A gastric residual volume above 500 mL counts as intolerance; smaller volumes do not.</Note>
      </div>
    </Frame>
  );
}

/* ───────────── prophylaxis chooser */
function SupVte(): ReactElement {
  const [v, setV] = useState<C.SupVteIn>({ coagulopathy: false, ventilated: true, shock: true, liver: false, enteralFeeds: true, crCl: 60, kg: 80, activeBleed: false, hit: false, epidural: false, neuro: false });
  const r = C.supVte(v);
  const set = <K extends keyof C.SupVteIn>(k: K) => (val: C.SupVteIn[K]) => setV((p) => ({ ...p, [k]: val }));
  return (
    <Frame id="sup-vte" title="Stress ulcer and clot prophylaxis" sub="Who needs each, which drug, what dose, and when to stop" src={['ic-sup2024', 'ic-revise', 'ic-prevent', 'ic-enoxaparin', 'ic-ssc2026']}>
      <div className="grid gap-2 sm:grid-cols-2">
        <Item label="Invasive ventilation" on={v.ventilated} onChange={set('ventilated')} />
        <Item label="Shock or vasopressors" on={v.shock} onChange={set('shock')} />
        <Item label="Coagulopathy" on={v.coagulopathy} onChange={set('coagulopathy')} hint="Platelets under 50, INR above 1.5 or aPTT above twice control" />
        <Item label="Chronic liver disease" on={v.liver} onChange={set('liver')} />
        <Item label="Neurocritical illness" on={v.neuro} onChange={set('neuro')} hint="Traumatic brain or spinal cord injury" />
        <Item label="Receiving enteral nutrition" on={v.enteralFeeds} onChange={set('enteralFeeds')} />
        <Item label="Active major bleeding" on={v.activeBleed} onChange={set('activeBleed')} />
        <Item label="Heparin-induced thrombocytopenia in the last 100 days" on={v.hit} onChange={set('hit')} />
        <Item label="Epidural catheter" on={v.epidural} onChange={set('epidural')} />
        <Slider label="Creatinine clearance" value={v.crCl} min={5} max={140} step={5} unit=" mL/min" onChange={set('crCl')} accent={TEAL} />
        <Slider label="Weight" value={v.kg} min={35} max={180} step={1} unit=" kg" onChange={set('kg')} accent={BLUE} />
      </div>
      <div className="mt-3 grid gap-2" aria-live="polite">
        <Verdict tone={r.sup.give ? 'warn' : 'ok'} title={`Stress ulcer: ${r.sup.drug}`}>{r.sup.why}</Verdict>
        <Verdict tone={r.vte.give ? 'ok' : 'stop'} title={`Clot prophylaxis: ${r.vte.drug}`}>{r.vte.why}</Verdict>
        <Note tone="info" title="Stopping rules that get forgotten">
          Stress ulcer prophylaxis is stopped when the risk factor goes and before leaving the unit, or it follows the patient home for years. Drug prophylaxis for clot is reviewed daily against bleeding risk, and mechanical compression replaces it only while bleeding, because PREVENT showed compression adds nothing on top of the drug (3.9% versus 4.2% proximal deep vein thrombosis).
        </Note>
      </div>
    </Frame>
  );
}

/* ───────────── transfusion thresholds */
function TransfuseTool(): ReactElement {
  const [v, setV] = useState<C.TransfuseIn>({ hb: 7.4, platelets: 45, inr: 1.4, bleeding: false, procedure: 'none', cardiac: false, acuteMi: false, brainInjury: false, child: false, cyanotic: false });
  const r = C.transfuse(v);
  const set = <K extends keyof C.TransfuseIn>(k: K) => (val: C.TransfuseIn[K]) => setV((p) => ({ ...p, [k]: val }));
  return (
    <Frame id="transfuse" title="Transfuse, or wait?" sub="Thresholds by patient and procedure, with the trial behind each one" src={['ic-aabb2023', 'ic-aabb-ami2025', 'ic-aabb-plt2025', 'ic-mint', 'ic-train', 'ic-hemotion', 'ic-tripicu', 'ic-pacer']}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Slider label="Hemoglobin" value={v.hb} min={4} max={12} step={0.1} unit=" g/dL" onChange={set('hb')} accent={RED} />
        <Slider label="Platelets" value={v.platelets} min={2} max={160} step={1} unit=" x10^3/uL" onChange={set('platelets')} accent={AMBER} />
        <Slider label="INR" value={v.inr} min={0.9} max={4} step={0.1} onChange={set('inr')} accent={TEAL} />
        <Segmented value={v.procedure} onChange={set('procedure')} label="Procedure planned" options={[{ v: 'none', l: 'None' }, { v: 'cvc', l: 'Central line' }, { v: 'lp', l: 'Lumbar puncture' }, { v: 'ir-high', l: 'High-risk IR' }, { v: 'surgery', l: 'Major surgery' }]} />
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        <Item label="Active bleeding" on={v.bleeding} onChange={set('bleeding')} />
        <Item label="Cardiovascular disease" on={v.cardiac} onChange={set('cardiac')} />
        <Item label="Acute myocardial infarction" on={v.acuteMi} onChange={set('acuteMi')} />
        <Item label="Acute brain injury" on={v.brainInjury} onChange={set('brainInjury')} hint="Trauma, subarachnoid hemorrhage, stroke" />
        <Item label="Child" on={v.child} onChange={set('child')} />
        <Item label="Cyanotic heart disease" on={v.cyanotic} onChange={set('cyanotic')} />
      </div>
      <Plot w={360} h={150} x={[4, 12]} y={[0, 3]} xLabel="hemoglobin g/dL" yLabel="" xTicks={[4, 6, 7, 8, 9, 10, 12]} yTicks={[]} title="Where this patient sits against the threshold">
        {(sx, sy) => (
          <>
            <rect x={sx(4)} y={sy(2.2)} width={Math.max(1, sx(r.rbc.threshold) - sx(4))} height={Math.max(1, sy(0.8) - sy(2.2))} fill={RED} fillOpacity={0.18} />
            <rect x={sx(r.rbc.threshold)} y={sy(2.2)} width={Math.max(1, sx(12) - sx(r.rbc.threshold))} height={Math.max(1, sy(0.8) - sy(2.2))} fill={GREEN} fillOpacity={0.15} />
            <line x1={sx(r.rbc.threshold)} x2={sx(r.rbc.threshold)} y1={sy(2.5)} y2={sy(0.6)} stroke={AMBER} strokeWidth={2} />
            <text x={sx(r.rbc.threshold)} y={sy(2.7)} textAnchor="middle" fontSize={10} fill={AMBER}>threshold {r.rbc.threshold}</text>
            <circle cx={sx(C.clamp(v.hb, 4, 12))} cy={sy(1.5)} r={7} fill={RED} />
            <text x={sx(C.clamp(v.hb, 4, 12))} y={sy(0.35)} textAnchor="middle" fontSize={10} fill="currentColor" className="text-foreground">{n1(v.hb)}</text>
          </>
        )}
      </Plot>
      <div className="mt-2 grid gap-2" aria-live="polite">
        <Verdict tone={r.rbc.transfuse ? 'stop' : 'ok'} title={r.rbc.transfuse ? `Transfuse: hemoglobin is below ${r.rbc.threshold} g/dL` : `Hold: hemoglobin is at or above ${r.rbc.threshold} g/dL`}>{r.rbc.why} One unit at a time, then measure again.</Verdict>
        <Verdict tone={r.plt.transfuse ? 'stop' : 'ok'} title={r.plt.transfuse ? `Platelets: transfuse below ${r.plt.threshold} x10^3/uL` : `Platelets: hold at this count (threshold ${r.plt.threshold})`}>{r.plt.why}</Verdict>
        <Note tone={r.plasma.transfuse ? 'warn' : 'info'} title="Plasma">{r.plasma.why}</Note>
      </div>
    </Frame>
  );
}

/* ───────────── AKI staging and RRT timing */
function AkiRrt(): ReactElement {
  const [v, setV] = useState<C.AkiIn>({ creatinine: 2.6, baseline: 1.0, urineMlKgHr: 0.35, urineHours: 14, rrt: false, k: 5.2, ph: 7.28, overload: false, uremia: false, toxin: false, bun: 70, oliguriaHours: 30 });
  const r = C.kdigo(v);
  const set = <K extends keyof C.AkiIn>(k: K) => (val: C.AkiIn[K]) => setV((p) => ({ ...p, [k]: val }));
  const hourly = useMemo(() => [...Array(25)].map((_, h) => [h, C.clamp(v.urineMlKgHr * (0.8 + 0.4 * ((h * 37) % 10) / 10), 0, 3)] as [number, number]), [v.urineMlKgHr]);
  return (
    <Frame id="aki-rrt" title="Kidney injury and the dialysis decision" sub="Stage it on creatinine and urine, then decide whether today is the day" src={['ic-kdigo', 'ic-starrt', 'ic-akiki', 'ic-akiki2', 'ic-ssc2026']}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Slider label="Creatinine now" value={v.creatinine} min={0.4} max={8} step={0.1} unit=" mg/dL" onChange={set('creatinine')} accent={TEAL} />
        <Slider label="Baseline creatinine" value={v.baseline} min={0.4} max={3} step={0.1} unit=" mg/dL" onChange={set('baseline')} accent={BLUE} />
        <Slider label="Urine output" value={v.urineMlKgHr} min={0} max={1.5} step={0.05} unit=" mL/kg/h" onChange={set('urineMlKgHr')} accent={AMBER} />
        <Slider label="Hours at that output" value={v.urineHours} min={0} max={36} step={1} unit=" h" onChange={set('urineHours')} accent={AMBER} />
        <Slider label="Potassium" value={v.k} min={3} max={8} step={0.1} unit=" mmol/L" onChange={set('k')} accent={RED} />
        <Slider label="pH" value={v.ph} min={6.8} max={7.5} step={0.01} onChange={set('ph')} accent={VIOLET} />
        <Slider label="Blood urea nitrogen" value={v.bun} min={10} max={160} step={2} unit=" mg/dL" onChange={set('bun')} accent={TEAL} />
        <Slider label="Hours of oliguria so far" value={v.oliguriaHours} min={0} max={120} step={2} unit=" h" onChange={set('oliguriaHours')} accent={AMBER} />
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        <Item label="Refractory fluid overload with hypoxemia" on={v.overload} onChange={set('overload')} />
        <Item label="Uremic encephalopathy, pericarditis or bleeding" on={v.uremia} onChange={set('uremia')} />
        <Item label="Dialyzable poison" on={v.toxin} onChange={set('toxin')} hint="Methanol, ethylene glycol, lithium, salicylate, metformin lactic acidosis" />
      </div>
      <Plot w={360} h={150} x={[0, 24]} y={[0, 2]} xLabel="hours" yLabel="urine mL/kg/h" xTicks={[0, 6, 12, 18, 24]} yTicks={[0, 0.3, 0.5, 1, 1.5, 2]} title="Urine output against the KDIGO lines">
        {(sx, sy) => (
          <>
            <rect x={sx(0)} y={sy(0.5)} width={Math.max(1, sx(24) - sx(0))} height={Math.max(1, sy(0.3) - sy(0.5))} fill={AMBER} fillOpacity={0.15} />
            <rect x={sx(0)} y={sy(0.3)} width={Math.max(1, sx(24) - sx(0))} height={Math.max(1, sy(0) - sy(0.3))} fill={RED} fillOpacity={0.15} />
            <line x1={sx(0)} x2={sx(24)} y1={sy(0.5)} y2={sy(0.5)} stroke={AMBER} strokeDasharray="4 3" />
            <line x1={sx(0)} x2={sx(24)} y1={sy(0.3)} y2={sy(0.3)} stroke={RED} strokeDasharray="4 3" />
            <path d={pathOf(hourly, sx, sy)} fill="none" stroke={BLUE} strokeWidth={2} />
            <text x={sx(0.5)} y={sy(0.5) - 3} fontSize={9} fill={AMBER}>below 0.5: stages 1-2 by duration</text>
            <text x={sx(0.5)} y={sy(0.3) + 11} fontSize={9} fill={RED}>below 0.3 for 24 h: stage 3</text>
          </>
        )}
      </Plot>
      <div className="mt-2 grid grid-cols-3 gap-2" aria-live="polite">
        <Stat label="KDIGO stage" value={`${r.stage}`} tone={r.stage >= 2 ? RED : AMBER} />
        <Stat label="Creatinine ratio" value={`${n1(r.ratio)}x`} />
        <Stat label="By urine output" value={`stage ${r.uoStage}`} />
      </div>
      <div className="mt-2 grid gap-2">
        <Verdict tone={r.verdict.tone} title={r.verdict.call}>{r.verdict.why}</Verdict>
        <Note tone="info" title="What staging is for">
          Stage 1 is a creatinine 1.5-1.9 times baseline, or a rise of 0.3 mg/dL inside 48 h, or urine under 0.5 mL/kg/h for 6-12 h. Stage 2 doubles the creatinine or extends the oliguria past 12 h. Stage 3 trebles it, reaches 4.0 mg/dL, needs dialysis, or in a patient under 18 drops the eGFR below 35 mL/min/1.73 m2. The stage drives the search for a cause and the medication review, not the dialysis decision, which belongs to the complications in the list above.
        </Note>
      </div>
    </Frame>
  );
}

export const TOOLS_ICU: Record<string, () => ReactElement> = {
  'shock-2x2': () => <Shock2x2 />,
  'guyton': () => <GuytonTool />,
  'pressor-lab': () => <PressorLab />,
  'fluid-test': () => <FluidTest />,
  'sofa2': () => <Sofa2Tool />,
  'sepsis-clock': () => <SepsisClock />,
  'phoenix': () => <PhoenixTool />,
  'source-abx': () => <SourceAbx />,
  'icu-rounds': () => <IcuRounds />,
  'feed-calc': () => <FeedCalc />,
  'sup-vte': () => <SupVte />,
  'transfuse': () => <TransfuseTool />,
  'aki-rrt': () => <AkiRrt />,
};
