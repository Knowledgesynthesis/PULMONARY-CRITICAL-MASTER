/* eslint-disable react-refresh/only-export-components */
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Check, Pause, Play, RotateCcw, X } from 'lucide-react';
import { Frame, Stat } from './Frame';
import { Slider, Toggle, Segmented, Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Plot } from '@/components/ui/Plot';
import { pathOf } from '@/lib/plot';
import { cn } from '@/lib/utils';
import * as O from '@/lib/clinical/obstr';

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

const NOTE_CLS: Record<Tone, string> = {
  ok: 'border-emerald-500/50 bg-emerald-500/10', warn: 'border-amber-500/50 bg-amber-500/10', stop: 'border-rose-500/50 bg-rose-500/10', info: 'border-sky-500/50 bg-sky-500/10',
};
function Note({ tone, title, children }: { tone: Tone; title: string; children?: ReactNode }) {
  return (
    <div className={cn('min-w-0 rounded-xl border p-2 text-sm', NOTE_CLS[tone])}>
      <div className="font-semibold">{title}</div>
      {children && <div className="mt-0.5 text-xs opacity-90">{children}</div>}
    </div>
  );
}

const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Animation clock (s): stops on unmount, pauses while hidden, starts paused under reduced motion. About 30 updates a second. */
function useClock(period: number, speed = 1) {
  const [playing, setPlaying] = useState(() => !prefersReduced());
  const [t, setT] = useState(0);
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!playing || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return;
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
  }, [playing, period, speed]);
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

const TONES: Tone[] = ['ok', 'info', 'warn', 'stop'];
const CLS_COLOR = [GREEN, AMBER, 'hsl(18 85% 52%)', RED];

/* ═════════════════════════ TOPIC 1: ASTHMA ATTACK */

/* ───────────── attack grader */
type PreId = 'mild' | 'mod' | 'sev' | 'life' | 'calm';
const P0: O.Pram = { supra: 0, scal: 0, air: 0, wheeze: 1 };
const PRE: Record<PreId, { l: string; a: Omit<O.Attack, 'age'> }> = {
  mild: { l: 'Mild', a: { speech: 0, lies: true, mind: 0, cyanosis: false, accessory: false, silent: false, rr: 20, hr: 96, spo2: 96, pef: 76, pram: P0 } },
  mod: { l: 'Moderate', a: { speech: 1, lies: false, mind: 0, cyanosis: false, accessory: true, silent: false, rr: 26, hr: 112, spo2: 93, pef: 58, pram: { supra: 0, scal: 2, air: 1, wheeze: 2 } } },
  sev: { l: 'Severe', a: { speech: 2, lies: false, mind: 0, cyanosis: false, accessory: true, silent: false, rr: 36, hr: 128, spo2: 90, pef: 34, pram: { supra: 2, scal: 2, air: 2, wheeze: 2 } } },
  life: { l: 'Life-threatening', a: { speech: 2, lies: false, mind: 1, cyanosis: true, accessory: true, silent: true, rr: 32, hr: 138, spo2: 86, pef: 20, pram: { supra: 2, scal: 2, air: 3, wheeze: 3 } } },
  calm: { l: 'Quiet and "settling"', a: { speech: 1, lies: false, mind: 1, cyanosis: false, accessory: false, silent: true, rr: 18, hr: 122, spo2: 91, pef: 24, pram: { supra: 0, scal: 0, air: 3, wheeze: 3 } } },
};
const NEXT: { title: string; body: string }[] = [
  { title: 'Treat, recheck, send home with a better plan', body: 'Albuterol 4 puffs by spacer, one at a time (or budesonide-formoterol 160/4.5, 2 puffs, from 6 years). No oxygen at SpO2 92% or more. Fix the preventer before discharge.' },
  { title: 'Treat for an hour, then measure again', body: 'Albuterol 4-6 puffs or 2.5 mg nebulized, up to 3 times 20-30 min apart; add ipratropium; oral steroid now. Oxygen only below 92%, to 92-95%.' },
  { title: 'Transfer or resuscitation bay now', body: 'Albuterol 6-10 puffs or 5 mg nebulized every 20-30 min with ipratropium; systemic steroid; oxygen to 92-95%. IV magnesium if the first round fails.' },
  { title: 'Call intensive care while you treat', body: 'Everything in the severe column at once, IV magnesium, and an airway-skilled team at the bedside. Drowsiness, cyanosis or a silent chest does not wait for the second nebulizer.' },
];
const SPEECH = [['I started wheezing after', 'football practice today.'], ['started... after football...', ''], ['can\'t...', '']];

function PatientFigure({ a, t, cls }: { a: O.Attack; t: number; cls: O.Cls }) {
  const period = 60 / Math.max(6, a.rr);
  const ph = (t % period) / period;
  // short inspiration, long expiration when obstructed
  const insp = a.pef < 70 ? 0.3 : 0.42;
  const breath = ph < insp ? Math.sin((ph / insp) * (Math.PI / 2)) : Math.cos(((ph - insp) / (1 - insp)) * (Math.PI / 2));
  const amp = a.silent ? 1.2 : 4.5;
  const x = breath * amp;
  const pull = a.accessory ? breath : 0;
  const lean = a.lies ? 0 : a.speech === 2 ? 9 : 4;
  const skin = a.cyanosis ? 'hsl(225 30% 68%)' : 'hsl(25 45% 74%)';
  const lips = a.cyanosis || a.spo2 < 88 ? 'hsl(245 45% 50%)' : 'hsl(355 55% 58%)';
  const says = a.mind ? ['...', ''] : SPEECH[a.speech];
  const out = ph >= insp;
  return (
    <svg viewBox="0 0 360 250" className="h-auto w-full" role="img" aria-label={`Patient: ${a.mind ? 'drowsy' : 'alert'}, ${a.silent ? 'silent chest' : 'wheezing'}, breathing ${a.rr} times a minute`}>
      <g className="text-muted-foreground">
        <rect x={150} y={8} width={202} height={a.mind || a.speech === 2 ? 28 : 42} rx={9} fill="none" stroke="currentColor" strokeOpacity={0.5} />
        <path d="M150,28 l-12,10 l12,-2" fill="none" stroke="currentColor" strokeOpacity={0.5} />
        <text x={160} y={26} fontSize={13} fill="hsl(var(--foreground))">{says[0]}</text>
        {says[1] && <text x={160} y={42} fontSize={13} fill="hsl(var(--foreground))">{says[1]}</text>}
      </g>
      <g transform={`rotate(${lean} 100 240)`}>
        {/* torso */}
        <path d={`M${52 - x},240 C${46 - x},180 ${44 - x},140 ${64 - x * 0.5},${122 - pull * 4} Q84,${112 - pull * 4} 88,104 L112,104 Q116,${112 - pull * 4} ${136 + x * 0.5},${122 - pull * 4} C${156 + x},140 ${154 + x},180 ${148 + x},240 Z`} fill={skin} stroke="currentColor" strokeOpacity={0.35} />
        {/* neck muscles */}
        <rect x={88} y={84} width={24} height={26} fill={skin} />
        {[-1, 1].map((k) => <path key={k} d={`M${100 + k * 11},82 Q${100 + k * (9 + pull * 2)},96 ${100 + k * 4},110`} fill="none" stroke={a.accessory ? RED : 'hsl(20 30% 55%)'} strokeOpacity={a.accessory ? 0.35 + 0.65 * breath : 0.4} strokeWidth={a.accessory ? 3.5 : 1.5} strokeLinecap="round" />)}
        <circle cx={100} cy={112 + pull * 2.5} r={3 + pull * 2} fill={a.accessory ? 'hsl(15 50% 45%)' : 'hsl(20 30% 62%)'} opacity={a.accessory ? 0.3 + 0.6 * breath : 0.4} />
        {/* lungs */}
        {[-1, 1].map((k) => (
          <path key={k} d={`M${100 + k * 8},130 C${100 + k * 14},120 ${100 + k * (38 + x)},126 ${100 + k * (42 + x)},${168} C${100 + k * (44 + x)},${196 + x * 1.5} ${100 + k * 30},${206 + x * 1.5} ${100 + k * 8},${198 + x} Z`}
            fill={a.silent ? 'hsl(220 10% 55%)' : BLUE} fillOpacity={a.silent ? 0.25 : 0.18 + 0.22 * breath} stroke={a.silent ? 'hsl(220 10% 50%)' : BLUE} strokeOpacity={0.6} />
        ))}
        {a.accessory && [0, 1, 2].map((k) => <g key={k} stroke={RED} strokeOpacity={0.15 + 0.6 * breath} strokeWidth={2} fill="none"><path d={`M58,${148 + k * 15} q12,5 24,3`} /><path d={`M142,${148 + k * 15} q-12,5 -24,3`} /></g>)}
        {/* wheeze in the lungs */}
        {!a.silent && a.pram.wheeze > 0 && [-1, 1].map((k) => <path key={k} d={`M${100 + k * 14 - 8},164 q4,-6 8,0 t8,0`} fill="none" stroke={VIOLET} strokeWidth={2} opacity={out ? 0.9 : 0.15} />)}
        {/* head */}
        <ellipse cx={100} cy={62} rx={23} ry={28} fill={skin} stroke="currentColor" strokeOpacity={0.35} transform={a.mind ? 'rotate(14 100 86)' : undefined} />
        <g transform={a.mind ? 'rotate(14 100 86)' : undefined}>
          <path d="M77,56 Q78,32 100,32 Q122,32 123,56 Q112,42 100,43 Q88,42 77,56" fill="hsl(25 30% 28%)" />
          {a.mind ? <g stroke="hsl(25 30% 25%)" strokeWidth={2}><line x1={87} x2={95} y1={62} y2={62} /><line x1={105} x2={113} y1={62} y2={62} /></g> : <g fill="hsl(25 30% 20%)"><circle cx={91} cy={61} r={2.5} /><circle cx={109} cy={61} r={2.5} /></g>}
          {(a.age !== 'adult' && a.accessory) && <g fill="hsl(15 50% 45%)"><circle cx={96} cy={70} r={1.2 + breath} /><circle cx={104} cy={70} r={1.2 + breath} /></g>}
          <ellipse cx={100} cy={77} rx={7} ry={a.speech ? 2.5 + 2 * breath : 2} fill={lips} />
        </g>
        {!a.silent && a.pram.wheeze > 0 && out && [0, 1, 2].slice(0, a.pram.wheeze).map((k) => <path key={k} d={`M${128 + k * 9},${74 - k} q3,-5 6,0 t6,0`} fill="none" stroke={VIOLET} strokeWidth={1.8} opacity={1 - ph} />)}
      </g>
      {/* monitor */}
      <g transform="translate(196,60)" fontSize={11}>
        <rect width={156} height={150} rx={10} fill="hsl(220 25% 12%)" stroke={CLS_COLOR[cls]} strokeWidth={2.5} />
        {([['SpO2', `${a.spo2}%`, a.spo2 < 92 ? RED : a.spo2 < 94 ? AMBER : 'hsl(190 80% 60%)'], ['Rate', `${a.rr}/min`, a.rr > 30 ? RED : 'hsl(55 80% 65%)'], ['Heart', `${a.hr}/min`, 'hsl(130 60% 60%)']] as [string, string, string][]).map(([k, v, c], i) => (
          <g key={k} transform={`translate(12,${26 + i * 29})`}><text fill="hsl(220 10% 70%)">{k}</text><text x={132} textAnchor="end" fontSize={20} fontWeight={700} fill={c}>{v}</text></g>
        ))}
        {a.age === 'small' ? <text x={12} y={118} fill="hsl(220 10% 70%)">Too young for a peak flow</text> : (
          <g transform="translate(12,106)">
            <text fill="hsl(220 10% 70%)">Peak flow {a.pef}% of best</text>
            <rect y={9} width={132} height={11} rx={4} fill="hsl(220 15% 28%)" />
            <rect y={9} width={1.32 * a.pef} height={11} rx={4} fill={a.pef < 50 ? RED : a.pef <= 70 ? AMBER : GREEN} />
            {[50, 70].map((v) => <g key={v}><line x1={1.32 * v} x2={1.32 * v} y1={6} y2={23} stroke="white" /><text x={1.32 * v} y={34} fontSize={9} textAnchor="middle" fill="hsl(220 10% 70%)">{v}</text></g>)}
          </g>
        )}
      </g>
      <text x={274} y={232} textAnchor="middle" fontSize={12} fontWeight={600} fill={CLS_COLOR[cls]}>{a.silent ? 'Silent chest, little flow' : a.pram.wheeze ? 'Wheeze on breathing out' : 'No wheeze'}</text>
    </svg>
  );
}

function AttackGrader() {
  const [a, setA] = useState<O.Attack>({ age: 'adult', ...PRE.mod.a });
  const [pre, setPre] = useState<PreId | null>('mod');
  const set = (p: Partial<O.Attack>) => { setA((s) => ({ ...s, ...p })); setPre(null); };
  const clock = useClock(3600);
  const g = useMemo(() => O.gradeAttack(a), [a]);
  const bts = useMemo(() => O.btsAdult(a), [a]);
  const kid = a.age !== 'adult';
  const pr = O.pramTotal(a.pram, a.spo2);
  const setPram = (p: Partial<O.Pram>) => set({ pram: { ...a.pram, ...p } });
  return (
    <Frame id="attack-grader" title="Grade the attack" sub="Change what you see, hear and measure. The worst single finding sets the class." src={['ob-gina2026', 'ob-cps2021', 'ob-bts2024']}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Chips label="Patients" active={pre} items={(Object.keys(PRE) as PreId[]).map((k) => ({ v: k, l: PRE[k].l }))} onPick={(k) => { setPre(k); setA((s) => ({ age: s.age, ...PRE[k].a })); }} />
        <PlayButton playing={clock.playing} onToggle={() => clock.setPlaying(!clock.playing)} />
      </div>
      <Segmented value={a.age} label="Age" onChange={(v) => set({ age: v })} options={[{ v: 'adult', l: '12 y and adults' }, { v: 'child', l: '6-11 y' }, { v: 'small', l: '2-5 y' }]} />
      <div className="mt-3 grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <PatientFigure a={a} t={clock.t} cls={g.cls} />
          <div className="mt-2 grid grid-cols-4 gap-1" aria-hidden>
            {O.CLS_NAME.map((c, i) => <div key={c} className={cn('rounded-lg px-1 py-1.5 text-center text-[11px] font-semibold leading-tight transition', i === g.cls ? 'text-white' : 'opacity-60')} style={{ background: i === g.cls ? CLS_COLOR[i] : 'hsl(var(--muted))' }}>{c}</div>)}
          </div>
        </div>
        <div className="min-w-0 space-y-2">
          <Segmented value={String(a.speech) as '0' | '1' | '2'} label="Speech" onChange={(v) => set({ speech: Number(v) as 0 | 1 | 2 })} options={[{ v: '0', l: 'Sentences' }, { v: '1', l: 'Phrases' }, { v: '2', l: 'Unable' }]} />
          <div className="grid grid-cols-2 gap-2">
            <Item label="Can lie down" on={a.lies} onChange={(v) => set({ lies: v })} />
            <Item label="Accessory muscles" on={a.accessory} onChange={(v) => set({ accessory: v })} />
            <Item label="Silent chest" on={a.silent} onChange={(v) => set({ silent: v })} />
            <Item label="Drowsy or confused" on={!!a.mind} onChange={(v) => set({ mind: v ? 1 : 0 })} />
            <Item label="Cyanotic" on={a.cyanosis} onChange={(v) => set({ cyanosis: v })} />
          </div>
          <Slider label="SpO2 on air" value={a.spo2} min={78} max={100} unit="%" onChange={(v) => set({ spo2: v })} />
          <Slider label="Respiratory rate" value={a.rr} min={8} max={60} unit="/min" onChange={(v) => set({ rr: v })} />
          <Slider label="Heart rate" value={a.hr} min={50} max={200} unit="/min" onChange={(v) => set({ hr: v })} hint="GINA 2026 has no heart-rate criterion; BTS counts 110 or more in adults." />
          {a.age !== 'small' && <Slider label="Peak flow, % of best or predicted" value={a.pef} min={10} max={100} unit="%" onChange={(v) => set({ pef: v })} />}
        </div>
      </div>
      {kid && (
        <div className="mt-3 rounded-xl border p-3">
          <div className="mb-2 flex items-baseline justify-between gap-2"><span className="font-semibold">PRAM (0-12)</span><span className="text-xl font-bold tabular-nums" style={{ color: CLS_COLOR[O.pramBand(pr)] }}>{pr}</span></div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Item label="Suprasternal indrawing" tag={a.pram.supra ? '2' : '0'} on={a.pram.supra === 2} onChange={(v) => setPram({ supra: v ? 2 : 0 })} />
            <Item label="Scalene contraction" tag={a.pram.scal ? '2' : '0'} on={a.pram.scal === 2} onChange={(v) => setPram({ scal: v ? 2 : 0 })} />
            <Segmented label="Air entry" value={String(a.pram.air) as '0' | '1' | '2' | '3'} onChange={(v) => setPram({ air: Number(v) as 0 | 1 | 2 | 3 })} options={[{ v: '0', l: 'Normal 0' }, { v: '1', l: 'Low at bases 1' }, { v: '2', l: 'Low all over 2' }, { v: '3', l: 'Minimal 3' }]} />
            <Segmented label="Wheeze" value={String(a.pram.wheeze) as '0' | '1' | '2' | '3'} onChange={(v) => setPram({ wheeze: Number(v) as 0 | 1 | 2 | 3 })} options={[{ v: '0', l: 'None 0' }, { v: '1', l: 'Out only 1' }, { v: '2', l: 'In and out 2' }, { v: '3', l: 'Audible or silent 3' }]} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">SpO2 {a.spo2}% on air adds {O.pramO2(a.spo2)} (95% or more 0, 92-94% 1, under 92% 2). 0-3 mild, 4-7 moderate, 8-12 severe; GINA marks 11-12 as life-threatening. Validated from 2 to 17 years.</p>
        </div>
      )}
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Verdict tone={TONES[g.cls]} title={`${O.CLS_NAME[g.cls]} attack`}>
          {g.hits.length === 0 ? 'Nothing crosses a moderate threshold.' : (
            <ul className="space-y-0.5">{g.hits.map((h) => <li key={h.text} className={cn(h.cls === g.cls ? 'font-semibold' : 'opacity-75')}>{h.cls === g.cls ? 'Set by: ' : 'Also: '}{h.text} ({O.CLS_NAME[h.cls].toLowerCase()})</li>)}</ul>
          )}
          {pre === 'calm' && <p className="mt-1">A slower rate, less effort and no wheeze look like recovery. PEF 24% and a drowsy face say exhaustion.</p>}
        </Verdict>
        <Note tone={TONES[g.cls]} title={NEXT[g.cls].title}>
          {NEXT[g.cls].body}
          {a.age === 'small' && <p className="mt-1">At 5 years and under GINA has its own chart: use the clinical score and SpO2 (keep it at 92% or more), not peak flow.</p>}
          {!kid && <p className="mt-1">BTS level for the same adult: <b>{['moderate or milder', 'acute severe', 'life-threatening'][bts.lvl]}</b>{bts.why.length > 0 && ` (${bts.why.join(', ')})`}.</p>}
        </Note>
      </div>
    </Frame>
  );
}

/* ───────────── the first three hours */
interface ClockCase { l: string; who: string; kg: number; adult: boolean; pef: number; resp: number }
const CLOCK: Record<'a' | 'b' | 'c' | 'd', ClockCase> = {
  a: { l: 'Adult, PEF 45%', who: '32-year-old, 70 kg. Cannot finish a sentence, SpO2 91% on air.', kg: 70, adult: true, pef: 45, resp: 0.85 },
  b: { l: 'Child, 18 kg', who: '6-year-old, 18 kg. PRAM 9, SpO2 91% on air.', kg: 18, adult: false, pef: 42, resp: 0.7 },
  c: { l: 'Adult, PEF 30%', who: '45-year-old, 82 kg, intubated for asthma two years ago. SpO2 89% on air.', kg: 82, adult: true, pef: 30, resp: 0.1 },
  d: { l: 'Teenager, PEF 62%', who: '14-year-old, 50 kg. Talks in phrases, SpO2 94% on air.', kg: 50, adult: true, pef: 62, resp: 1 },
};
const RX: { k: O.Rx; l: string }[] = [{ k: 'o2', l: 'Oxygen to 92-95%' }, { k: 'saba', l: 'Albuterol' }, { k: 'ipra', l: 'Ipratropium' }, { k: 'steroid', l: 'Systemic steroid' }, { k: 'mg', l: 'IV magnesium' }, { k: 'abx', l: 'Antibiotic' }, { k: 'sedate', l: 'Sedative for anxiety' }];
const rxDose = (k: O.Rx, c: ClockCase, sev: boolean): string => {
  switch (k) {
    case 'o2': return 'Titrate; not needed at 92% or more';
    case 'saba': return c.adult ? (sev ? '6-10 puffs by spacer or 5 mg nebulized' : '4-6 puffs by spacer or 2.5 mg nebulized') : `${c.kg < 20 ? 5 : 10} puffs by spacer or ${n1(O.salbNeb(c.kg))} mg nebulized (0.15 mg/kg, 2.5-5 mg)`;
    case 'ipra': return `${O.ipraDose(c.kg)} mg nebulized, or 4 puffs of 20 mcg; first hour only, up to 3 doses`;
    case 'steroid': return c.adult ? 'Prednisolone 40-50 mg by mouth' : `Prednisolone ${O.predDose(c.kg, false, 1)}-${O.predDose(c.kg, false, 2)} mg (1-2 mg/kg, max 40), or dexamethasone ${n1(O.dexDose(c.kg))} mg (0.6 mg/kg, max 16)`;
    case 'mg': return c.adult ? '2 g over 20 min (BTS 1.2-2 g)' : `${O.mgDose(c.kg, false)} mg (50 mg/kg, max 2 g) over 20 min`;
    case 'abx': return 'Only for a proven or likely bacterial infection';
    default: return 'Any sedative';
  }
};
type Disp = 'home' | 'ward' | 'icu';

function AttackClock() {
  const [cid, setCid] = useState<keyof typeof CLOCK>('a');
  const [slot, setSlot] = useState(0);
  const [plan, setPlan] = useState<Partial<Record<O.Rx, boolean>>[]>([{}, {}, {}, {}, {}]);
  const [disp, setDisp] = useState<Disp | null>(null);
  const c = CLOCK[cid];
  const course = useMemo(() => O.attackCourse(c.pef, c.resp, plan), [c, plan]);
  const best = useMemo(() => O.attackCourse(c.pef, c.resp, [{ o2: true, saba: true, ipra: true, steroid: true }, { saba: true, ipra: true }, { saba: true, ipra: true }, { saba: true, mg: c.pef < 50 }, { saba: true }]), [c]);
  const done = slot >= O.SLOTS.length;
  const nowT = done ? 180 : O.SLOTS[slot];
  const now = course.find((p) => p.t === nowT) ?? course[0];
  const reset = (k = cid) => { setCid(k); setSlot(0); setPlan([{}, {}, {}, {}, {}]); setDisp(null); };
  const given = (k: O.Rx, upTo = slot) => plan.slice(0, upTo).some((p) => p[k]);
  const cur = plan[slot] ?? {};
  const flip = (k: O.Rx) => setPlan((p) => p.map((s, i) => (i === slot ? { ...s, [k]: !s[k] } : s)));
  const right: Disp = O.canGoHome(now.pef, now.air, 1) ? 'home' : now.pef < 40 ? 'icu' : 'ward';
  const review: { ok: boolean; text: string }[] = done ? [
    { ok: !!plan[0].saba, text: plan[0].saba ? 'Albuterol at time zero.' : 'No albuterol at time zero: the spasm went untreated for the first minutes.' },
    { ok: [0, 1, 2].every((i) => plan[i].saba), text: [0, 1, 2].every((i) => plan[i].saba) ? 'Three doses in the first hour, when the response is steepest.' : 'The first hour needs albuterol every 20 min: up to 3 doses, 20-30 min apart.' },
    { ok: !!plan[0].steroid || !!plan[1].steroid, text: plan[0].steroid || plan[1].steroid ? 'Steroid early. It treats the swelling and needs hours, which is why it goes in first.' : given('steroid', 5) ? 'The steroid went in late, so its effect arrives late.' : 'No steroid: spasm improved, swelling did not. This is how patients relapse tonight.' },
    { ok: given('ipra', 5), text: given('ipra', 5) ? 'Ipratropium added in the first hour: 28% fewer admissions in adults, 27% in children (Cochrane).' : 'Ipratropium was missed. In moderate and severe attacks it prevents admissions.' },
    { ok: c.pef >= 50 || given('mg', 5), text: given('mg', 5) ? (c.pef < 50 ? 'Magnesium used in a severe attack with an incomplete response.' : 'Magnesium was not needed here: reserve it for severe attacks or a poor first hour.') : c.pef < 50 ? 'PEF started under 50%: IV magnesium belongs in this attack if the first hour falls short.' : 'No magnesium needed.' },
    { ok: !given('sedate', 5), text: given('sedate', 5) ? 'Stop: a sedative in an asthma attack removes the drive that keeps the patient alive. Agitation here is hypoxemia or fatigue.' : 'No sedative.' },
    { ok: !given('abx', 5), text: given('abx', 5) ? 'The antibiotic did nothing: GINA advises against routine use.' : 'No reflex antibiotic.' },
  ] : [];
  return (
    <Frame id="attack-clock" title="The first three hours" sub="Choose the drugs at 0, 20, 40, 60 and 120 minutes. Peak flow answers with a teaching model of spasm (minutes) and swelling (hours)." src={['ob-gina2026', 'ob-bts2024', 'ob-cps2021', 'ob-rch', 'ob-ipra-adult', 'ob-ipra-child']}>
      <Chips label="Patients" active={cid} items={(Object.keys(CLOCK) as (keyof typeof CLOCK)[]).map((k) => ({ v: k, l: CLOCK[k].l }))} onPick={(k) => reset(k)} />
      <p className="mt-2 text-sm">{c.who}</p>
      <div className="mt-3 grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <Plot w={360} h={230} x={[0, 180]} y={[0, 100]} xTicks={[0, 20, 40, 60, 120, 180]} yTicks={[0, 25, 50, 70, 100]} xLabel="Minutes since arrival" yLabel="Peak flow, %" title="Peak flow over the first three hours">
            {(sx, sy) => (
              <g>
                <rect x={sx(0)} width={sx(180) - sx(0)} y={sy(100)} height={sy(70) - sy(100)} fill={GREEN} fillOpacity={0.12} />
                <rect x={sx(0)} width={sx(180) - sx(0)} y={sy(70)} height={sy(50) - sy(70)} fill={AMBER} fillOpacity={0.12} />
                <rect x={sx(0)} width={sx(180) - sx(0)} y={sy(50)} height={sy(0) - sy(50)} fill={RED} fillOpacity={0.1} />
                {done && <path d={pathOf(best.map((p) => [p.t, p.pef]), sx, sy)} fill="none" stroke={GREEN} strokeWidth={1.5} strokeDasharray="5 4" />}
                <path d={pathOf(course.filter((p) => p.t <= nowT).map((p) => [p.t, p.pef]), sx, sy)} fill="none" stroke={BLUE} strokeWidth={3} strokeLinecap="round" />
                <circle cx={sx(now.t)} cy={sy(now.pef)} r={5} fill={BLUE} />
                {done && <text x={sx(178)} y={sy(12)} textAnchor="end" fontSize={10} fill={GREEN}>dashed: full treatment on time</text>}
                {O.SLOTS.map((s, i) => plan[i].saba && i < slot ? <path key={s} d={`M${sx(s)},${sy(0)} l-4,-7 h8 z`} fill={BLUE} /> : null)}
              </g>
            )}
          </Plot>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Stat label="Time" value={`${nowT} min`} />
            <Stat label="Peak flow" value={`${n0(now.pef)}%`} tone={now.pef < 50 ? RED : now.pef <= 70 ? AMBER : GREEN} />
            <Stat label={given('o2') || cur.o2 ? 'SpO2 (air)' : 'SpO2 on air'} value={given('o2') ? `${n0(now.spo2)}% (${n0(now.air)}%)` : `${n0(now.air)}%`} tone={now.air < 92 ? RED : undefined} />
          </div>
        </div>
        <div className="min-w-0">
          {!done ? (
            <>
              <div className="mb-2 text-sm font-semibold">At {O.SLOTS[slot]} minutes, give:</div>
              <div className="grid gap-1.5">
                {RX.map((r) => <Item key={r.k} label={r.l} hint={rxDose(r.k, c, c.pef < 50)} on={!!cur[r.k]} onChange={() => flip(r.k)} />)}
              </div>
              <div className="mt-3 flex gap-2">
                <Button onClick={() => setSlot(slot + 1)}>{slot === O.SLOTS.length - 1 ? 'Run to 3 hours' : `Run to ${O.SLOTS[slot + 1]} min`}</Button>
                {slot > 0 && <Button variant="outline" onClick={() => reset()}><RotateCcw className="h-4 w-4" /> Restart</Button>}
              </div>
            </>
          ) : (
            <>
              <Segmented value={disp ?? ('' as Disp)} label="One hour after the last albuterol: where now?" onChange={setDisp} options={[{ v: 'home', l: 'Home' }, { v: 'ward', l: 'Admit' }, { v: 'icu', l: 'ICU review' }]} />
              {disp && (
                <div className="mt-2">
                  <Verdict tone={disp === right ? 'ok' : 'stop'} title={disp === right ? 'Right place' : `Better: ${right === 'home' ? 'home' : right === 'ward' ? 'admit' : 'ICU review'}`}>
                    PEF {n0(now.pef)}% (needs over 70%), SpO2 {n0(now.air)}% on air (needs 92% or more), 1 h since albuterol (needs 1-2 h).{' '}
                    {right === 'home' ? 'All met. Go home on ICS-containing treatment, finish the steroid course, review in 2-7 days (children 2-5).' : right === 'ward' ? 'Discharge criteria are not met: keep treating, repeat magnesium decisions with a senior, recheck hourly.' : 'Peak flow is still under 40% after full treatment: gas, intensive care review, and watch for drowsiness.'}
                    {cid === 'c' && ' A past intubation for asthma lowers the threshold to admit.'}
                  </Verdict>
                </div>
              )}
              <ul className="mt-3 space-y-1.5 text-sm">
                {review.map((r) => <li key={r.text} className="flex gap-2"><span className="mt-0.5 shrink-0">{r.ok ? <Check className="h-4 w-4 text-emerald-500" /> : <X className="h-4 w-4 text-rose-500" />}</span><span>{r.text}</span></li>)}
              </ul>
              <Button className="mt-3" variant="outline" onClick={() => reset()}><RotateCcw className="h-4 w-4" /> Try again</Button>
            </>
          )}
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── the gas that turns */
const HOURS = Array.from({ length: 49 }, (_, i) => i / 8);
const gasRead = (g: O.GasPt, course: O.Course): { tone: Tone; title: string; body: string } => {
  if (g.paco2 > 45) return { tone: 'stop', title: 'Hypercapnia: the muscles are losing', body: 'BTS calls a raised PaCO2 near-fatal asthma. Give everything, call ICU, and prepare for invasive ventilation. Acidosis alone does not decide it: falling alertness and exhaustion do.' };
  if (course === 'recovering' && g.t > 2.4) return { tone: 'ok', title: 'PaCO2 returns to normal because the drive has settled', body: `Rate ${g.rr} and falling, PEF ${g.pef}% and rising. The same number in a patient at rate 30 with PEF 33% means the opposite.` };
  if (g.paco2 >= 35) return { tone: 'stop', title: 'A "normal" PaCO2 that should be low', body: `Rate ${g.rr}, PEF ${g.pef}%. This patient breathes hard enough for a PaCO2 near 28. Reaching ${g.paco2} means fatigue: BTS lists a normal PaCO2 (35-45 mmHg) as a life-threatening feature.` };
  if (g.fatigue > 0) return { tone: 'warn', title: 'The climb has started', body: 'Still below 35 mmHg, but rising while peak flow falls. The trend is the alarm: repeat the gas and escalate now.' };
  return { tone: 'info', title: 'Expected: hyperventilation, low PaCO2, alkalosis', body: 'Hypoxemia, airway receptors and distress drive ventilation up. Open lung units blow off CO2; oxygen cannot be stored the same way, so PaO2 drops from V/Q mismatch.' };
};
const GQ: { g: string; ans: 'fine' | 'worry'; why: string }[] = [
  { g: 'Rate 34, PEF 30%, PaCO2 41 mmHg, pH 7.39', ans: 'worry', why: 'At rate 34 the PaCO2 should be about 30 mmHg. Normal here is a tiring patient.' },
  { g: 'Rate 26, PEF 55%, PaCO2 30 mmHg, pH 7.49', ans: 'fine', why: 'The expected gas of a moderate attack: hyperventilation with respiratory alkalosis. Keep treating.' },
  { g: 'Rate 16, PEF 82%, PaCO2 39 mmHg, pH 7.41, two hours after treatment', ans: 'fine', why: 'Rate down and peak flow up: PaCO2 rose because the drive to breathe went away.' },
  { g: 'Rate 18 after 34, PEF not possible, drowsy, PaCO2 58 mmHg, pH 7.24', ans: 'worry', why: 'The falling rate is exhaustion. Hypercapnia with drowsiness: airway team now.' },
];

function GasTrap() {
  const [course, setCourse] = useState<O.Course>('tiring');
  const [t, setT] = useState(2);
  const [qi, setQi] = useState(0);
  const [ans, setAns] = useState<'fine' | 'worry' | null>(null);
  const pts = useMemo(() => HOURS.map((h) => O.asthmaGas(course, h)), [course]);
  const other = useMemo(() => HOURS.map((h) => O.asthmaGas(course === 'tiring' ? 'recovering' : 'tiring', h)), [course]);
  const g = O.asthmaGas(course, t);
  const r = gasRead(g, course);
  const q = GQ[qi];
  return (
    <Frame id="gas-trap" title="The blood gas that lies" sub="PaCO2 falls, comes back to normal, then climbs. Tap the curve or move the time to read each point." src={['ob-bts2024', 'ob-acidbase2019', 'ob-gina2026']}>
      <Segmented value={course} onChange={setCourse} label="Course" options={[{ v: 'tiring', l: 'Untreated and tiring' }, { v: 'recovering', l: 'Treated at 2 h' }]} />
      <div className="mt-3 grid min-w-0 gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="min-w-0">
          <Plot w={400} h={250} x={[0, 6]} y={[20, 70]} xTicks={[0, 1, 2, 3, 4, 5, 6]} yTicks={[20, 30, 35, 45, 60, 70]} xLabel="Hours into the attack" yLabel="PaCO2, mmHg" title="PaCO2 through an asthma attack">
            {(sx, sy) => (
              <g>
                <rect x={sx(0)} width={sx(6) - sx(0)} y={sy(45)} height={sy(35) - sy(45)} fill="currentColor" className="text-muted-foreground" fillOpacity={0.14} />
                <text x={sx(0.08)} y={sy(36)} fontSize={10} fill="currentColor" className="text-muted-foreground">normal 35-45</text>
                <path d={pathOf(other.map((p) => [p.t, p.paco2]), sx, sy)} fill="none" stroke="currentColor" className="text-muted-foreground" strokeDasharray="4 4" strokeOpacity={0.6} />
                <path d={pathOf(pts.map((p) => [p.t, p.paco2]), sx, sy)} fill="none" stroke={course === 'tiring' ? RED : GREEN} strokeWidth={3} strokeLinecap="round" />
                {pts.filter((_, i) => i % 4 === 0).map((p) => (
                  <circle key={p.t} cx={sx(p.t)} cy={sy(p.paco2)} r={9} fill="transparent" stroke={course === 'tiring' ? RED : GREEN} strokeOpacity={0.35} className="cursor-pointer" role="button" tabIndex={0} aria-label={`Read the gas at ${p.t} hours`}
                    onClick={() => setT(p.t)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setT(p.t); } }} />
                ))}
                <line x1={sx(t)} x2={sx(t)} y1={sy(20)} y2={sy(70)} stroke="currentColor" strokeOpacity={0.4} />
                <circle cx={sx(t)} cy={sy(g.paco2)} r={6} fill={course === 'tiring' ? RED : GREEN} />
              </g>
            )}
          </Plot>
          <Slider label="Hours into the attack" value={t} min={0} max={6} step={0.25} unit=" h" onChange={setT} />
        </div>
        <div className="min-w-0 space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <Stat label="pH" value={g.ph.toFixed(2)} tone={g.ph < 7.35 ? RED : undefined} />
            <Stat label="PaCO2" value={n0(g.paco2)} tone={g.paco2 >= 35 && course === 'tiring' ? RED : BLUE} />
            <Stat label="PaO2, air" value={n0(g.pao2)} tone={g.pao2 < 60 ? RED : undefined} />
            <Stat label="Rate" value={`${g.rr}/min`} />
            <Stat label="Peak flow" value={`${g.pef}%`} tone={g.pef < 50 ? RED : g.pef <= 70 ? AMBER : GREEN} />
            <Stat label="Muscle reserve" value={`${n0(100 * (1 - g.fatigue))}%`} tone={g.fatigue > 0.3 ? RED : undefined} />
          </div>
          <Verdict tone={r.tone} title={r.title}>{r.body}</Verdict>
        </div>
      </div>
      <div className="mt-4 rounded-xl border p-3">
        <div className="text-xs text-muted-foreground">Quick read {qi + 1} of {GQ.length}</div>
        <div className="mt-1 font-medium">{q.g}</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {(['fine', 'worry'] as const).map((k) => <Button key={k} variant="outline" disabled={!!ans} onClick={() => setAns(k)}>{k === 'fine' ? 'Expected gas' : 'Call for help'}</Button>)}
        </div>
        {ans && (
          <div className="fade-in mt-2 text-sm" aria-live="polite"><b>{ans === q.ans ? 'Right. ' : 'No. '}</b>{q.why}
            <Button className="ml-2" variant="soft" onClick={() => { setQi((qi + 1) % GQ.length); setAns(null); }}>Next</Button>
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">The curve is a teaching model; the bands are BTS (normal PaCO2 4.6-6.0 kPa, 35-45 mmHg). GINA advises against routine gases: take one when SpO2 is under 92%, the patient tires or treatment fails.</p>
    </Frame>
  );
}

/* ───────────── ventilating the asthmatic */
type AvId = 'arrival' | 'slow' | 'tooslow' | 'worse';
const AV: Record<AvId, { l: string; s: O.VentIn }> = {
  arrival: { l: 'As first set (rate 22)', s: { kg: 65, vtKg: 9, rr: 22, flow: 40, peep: 5, rex: 120 } },
  slow: { l: 'Slow, small, fast flow', s: { kg: 65, vtKg: 7, rr: 12, flow: 80, peep: 0, rex: 120 } },
  tooslow: { l: 'Rate 6', s: { kg: 65, vtKg: 6, rr: 6, flow: 80, peep: 0, rex: 120 } },
  worse: { l: 'Tighter airways', s: { kg: 65, vtKg: 7, rr: 12, flow: 80, peep: 0, rex: 190 } },
};
type FixA = 'off' | 'needle' | 'norepi';

function AsthmaVent() {
  const [s, setS] = useState<O.VentIn>(AV.arrival.s);
  const [pre, setPre] = useState<AvId | null>('arrival');
  const [drill, setDrill] = useState<'air' | 'ptx' | null>(null);
  const [fix, setFix] = useState<FixA | null>(null);
  const [sec, setSec] = useState(0);
  const set = (p: Partial<O.VentIn>) => { setS((x) => ({ ...x, ...p })); setPre(null); };
  const o = useMemo(() => O.asthmaVent(s), [s]);
  const tr = useMemo(() => O.stackTrace(s, 40), [s]);
  const lim = 20 * s.kg;
  const yMax = Math.max(1800, Math.ceil((Math.max(lim, o.vei) * 1.12) / 500) * 500);
  const lungs = Math.min(1.75, 1 + (0.55 * o.trapped) / 1500);
  const puff = Math.min(1.95, lungs + (0.55 * o.vt) / 1500);
  const checks = [
    { ok: o.pplat <= 30, l: 'Plateau 30 or less', v: `${n0(o.pplat)} cm H2O` },
    { ok: o.veiKg <= 20, l: 'End-inspiratory volume 20 mL/kg or less', v: `${n1(o.veiKg)} mL/kg` },
    { ok: o.te >= 4, l: 'Expiratory time 4 s or more', v: `${n1(o.te)} s` },
    { ok: o.ph >= 7.2, l: 'pH about 7.20 or more', v: o.ph.toFixed(2) },
  ];
  const good = checks.every((c) => c.ok);
  const advice = o.veiKg > 20 || o.pplat > 30 ? { tone: 'stop' as Tone, title: 'Dangerous hyperinflation', body: 'Slow the rate first: it buys the most expiratory time. Then take tidal volume down. Faster flow helps a little.' }
    : o.te < 4 ? { tone: 'warn' as Tone, title: 'Not enough time to empty', body: 'Expiration should last 4-5 s. Lower the rate.' }
      : o.ph < 7.2 ? { tone: 'warn' as Tone, title: 'Safe volumes, low pH', body: `PaCO2 ${n0(o.paco2)} mmHg. Hypercapnia is the price of safety; no pH floor is proven, but trouble is likelier under 7.20. Raise the rate by 1-2 while VEI stays under 20 mL/kg, treat the bronchospasm, and call an ECMO center early if you cannot.` }
        : { tone: 'ok' as Tone, title: 'Safe setting', body: `PaCO2 ${n0(o.paco2)} mmHg is accepted. Time, bronchodilators and steroids do the rest. As resistance falls, the plateau and auto-PEEP come down with it.` };
  const vNow = o.vei * Math.exp(-sec / Math.max(1, o.tau));
  const sbpDrill = drill === 'air' ? Math.min(118, 62 + 56 * (1 - Math.exp(-sec / Math.max(4, o.tau * 1.4)))) : Math.max(52, 62 - 0.12 * sec);
  const startDrill = (k: 'air' | 'ptx') => { setDrill(k); setFix(null); setSec(0); };
  return (
    <Frame id="asthma-vent" title="Ventilate the asthmatic" sub="The lung fills faster than it can empty. Find settings that let it empty, and accept the CO2." src={['ob-oddo2006', 'ob-williams1992', 'ob-tuxen1987', 'ob-gayen2024', 'ob-bts2016']}>
      <Chips label="Settings" active={pre} items={(Object.keys(AV) as AvId[]).map((k) => ({ v: k, l: AV[k].l }))} onPick={(k) => { setPre(k); setS(AV[k].s); }} />
      <div className="mt-3 grid min-w-0 gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="min-w-0">
          <Plot w={420} h={230} x={[0, 40]} y={[0, yMax]} xTicks={[0, 10, 20, 30, 40]} yTicks={[0, yMax / 2, yMax]} xLabel="Seconds after connecting the ventilator" yLabel="Volume above FRC, mL" title="Breath stacking">
            {(sx, sy) => (
              <g>
                <rect x={sx(0)} width={sx(40) - sx(0)} y={sy(yMax)} height={sy(lim) - sy(yMax)} fill={RED} fillOpacity={0.12} />
                <line x1={sx(0)} x2={sx(40)} y1={sy(lim)} y2={sy(lim)} stroke={RED} strokeDasharray="5 3" />
                <text x={sx(39.5)} y={sy(lim) - 4} fontSize={10} textAnchor="end" fill={RED}>20 mL/kg ({n0(lim)} mL)</text>
                <path d={pathOf(tr, sx, sy)} fill="none" stroke={BLUE} strokeWidth={2} strokeLinejoin="round" />
                <line x1={sx(0)} x2={sx(40)} y1={sy(o.trapped)} y2={sy(o.trapped)} stroke={VIOLET} strokeDasharray="2 3" />
                <text x={sx(0.5)} y={sy(o.trapped) - 4} fontSize={10} fill={VIOLET}>trapped {n0(o.trapped)} mL</text>
              </g>
            )}
          </Plot>
          <div className="mt-2 grid gap-x-4 gap-y-2 sm:grid-cols-2">
            <Slider label="Rate" value={s.rr} min={4} max={30} unit="/min" onChange={(v) => set({ rr: v })} />
            <Slider label="Tidal volume" value={s.vtKg} min={4} max={12} step={0.5} unit=" mL/kg PBW" onChange={(v) => set({ vtKg: v })} />
            <Slider label="Inspiratory flow" value={s.flow} min={30} max={120} step={5} unit=" L/min" onChange={(v) => set({ flow: v })} />
            <Slider label="Set PEEP" value={s.peep} min={0} max={15} unit=" cm H2O" onChange={(v) => set({ peep: v })} />
            <Slider label="Expiratory resistance" value={s.rex} min={20} max={220} step={10} onChange={(v) => set({ rex: v })} hint="cm H2O per L/s" />
            <Slider label="Predicted body weight" value={s.kg} min={20} max={90} unit=" kg" onChange={(v) => set({ kg: v })} />
          </div>
        </div>
        <div className="min-w-0">
          <svg viewBox="0 -14 240 184" className="mx-auto h-auto w-full max-w-xs" role="img" aria-label={`Lungs with ${n0(o.trapped)} mL trapped`}>
            {[{ k: puff, c: BLUE, op: 0.16, l: 'end of inspiration' }, { k: lungs, c: VIOLET, op: 0.35, l: 'end of expiration' }, { k: 1, c: GREEN, op: 0.45, l: 'normal FRC' }].map((z) => (
              <g key={z.l} transform={`translate(120 78) scale(${z.k * 0.72})`}>
                {[-1, 1].map((d) => <path key={d} d={`M${d * 6},-44 C${d * 12},-56 ${d * 38},-52 ${d * 48},-10 C${d * 54},20 ${d * 52},48 ${d * 44},52 C${d * 30},46 ${d * 14},44 ${d * 6},36 Z`} fill={z.c} fillOpacity={z.op} stroke={z.c} strokeOpacity={0.8} />)}
              </g>
            ))}
            <path d={`M10,${128 + (lungs - 1) * 14} Q120,${112 + (lungs - 1) * 44} 230,${128 + (lungs - 1) * 14}`} fill="none" stroke="currentColor" strokeWidth={3} className="text-muted-foreground" />
            <text x={120} y={164} textAnchor="middle" fontSize={11} fill="currentColor" className="text-muted-foreground">{lungs > 1.35 ? 'Diaphragm flat, heart squeezed' : 'Diaphragm still domed'}</text>
            <text x={4} y={-4} fontSize={10} fill={GREEN}>FRC</text><text x={30} y={-4} fontSize={10} fill={VIOLET}>+ trapped</text><text x={80} y={-4} fontSize={10} fill={BLUE}>+ tidal</text>
          </svg>
          <div className="mt-1 grid grid-cols-3 gap-2">
            <Stat label="Auto-PEEP" value={n0(o.autoPeep)} tone={o.autoPeep > 10 ? RED : undefined} />
            <Stat label="Peak" value={n0(o.ppeak)} />
            <Stat label="Plateau" value={n0(o.pplat)} tone={o.pplat > 30 ? RED : GREEN} />
            <Stat label="PaCO2" value={n0(o.paco2)} />
            <Stat label="I:E" value={`1:${n1(o.ie)}`} />
            <Stat label="Systolic" value={n0(o.sbp)} tone={o.sbp < 90 ? RED : undefined} />
          </div>
          <ul className="mt-2 space-y-1 text-sm">
            {checks.map((c) => <li key={c.l} className="flex items-center justify-between gap-2"><span className="flex items-center gap-1.5">{c.ok ? <Check className="h-4 w-4 text-emerald-500" /> : <X className="h-4 w-4 text-rose-500" />}{c.l}</span><span className="tabular-nums font-semibold">{c.v}</span></li>)}
          </ul>
          <div className="mt-2"><Verdict tone={good ? 'ok' : advice.tone} title={advice.title}>{advice.body}{s.peep > 0 && ' Set PEEP adds nothing while the patient is passive; sources use 0 to 5.'}</Verdict></div>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">High peak pressure with a safe plateau is airway resistance, not lung stretch: do not cut flow to fix it. In Tuxen's patients peak pressure followed flow, while hyperinflation followed tidal volume and expiratory time. PaCO2 is modeled: dead space grows as the lung overfills, so a faster rate buys less than you expect.</p>

      <div className="mt-4 rounded-xl border p-3">
        <div className="font-semibold">Drill: blood pressure 62/40 minutes after connecting the ventilator</div>
        <div className="mt-2"><Chips label="Patient" active={drill} items={[{ v: 'air', l: 'Patient 1' }, { v: 'ptx', l: 'Patient 2' }]} onPick={startDrill} /></div>
        {drill && (
          <div className="mt-3 grid min-w-0 gap-3 lg:grid-cols-2">
            <div className="min-w-0">
              <Slider label="Disconnected from the ventilator, seconds" value={sec} min={0} max={60} step={5} unit=" s" onChange={setSec} hint="Slide to 60 s and watch SpO2 and the blood pressure." />
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Stat label="Systolic, mmHg" value={n0(sbpDrill)} tone={sbpDrill < 90 ? RED : GREEN} />
                <Stat label={drill === 'air' ? 'Gas still above FRC' : 'Breath sounds'} value={drill === 'air' ? `${n0(vNow)} mL` : 'none on the left'} />
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-sm font-medium">What next?</div>
              <div className="mt-1 flex flex-wrap gap-2">
                {([['off', 'Reconnect at a lower rate and volume, give fluid'], ['needle', 'Decompress the chest'], ['norepi', 'Vasopressor, same settings']] as [FixA, string][]).map(([k, l]) => <Button key={k} variant="outline" onClick={() => setFix(k)} className={cn(fix === k && 'border-primary')}>{l}</Button>)}
              </div>
              {fix && (
                <div className="mt-2">
                  <Verdict tone={(drill === 'air' ? 'off' : 'needle') === fix ? 'ok' : 'stop'} title={(drill === 'air' ? 'off' : 'needle') === fix ? 'Right' : 'That misses the cause'}>
                    {drill === 'air' ? 'Pressure climbs as trapped gas leaves: hyperinflation was blocking venous return. Reconnect slower and smaller, and give fluid. A pressor at the same settings refills the trap.' : 'The pressure does not recover off the ventilator and one side is silent: tension pneumothorax. Decompress now, without waiting for a film, then place a drain.'}
                  </Verdict>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Frame>
  );
}

/* ═════════════════════════ TOPIC 2: COPD EXACERBATION */

/* ───────────── Rome severity and the look-alikes */
type RomePre = 'home' | 'ward' | 'nivp' | 'trap';
const RP: Record<RomePre, { l: string; r: O.RomeIn }> = {
  home: { l: 'Clinic, more cough', r: { vas: 4, rr: 20, hr: 88, sao2: 93, base: 95, crp: 14, abg: false, ph: 7.41, paco2: 42, pao2: 68 } },
  ward: { l: 'ED, breathless', r: { vas: 7, rr: 26, hr: 104, sao2: 89, base: 93, crp: 38, abg: true, ph: 7.38, paco2: 48, pao2: 56 } },
  nivp: { l: 'Drowsy, flushed', r: { vas: 6, rr: 28, hr: 108, sao2: 87, base: 91, crp: 22, abg: true, ph: 7.27, paco2: 72, pao2: 52 } },
  trap: { l: 'Looks mild, bad gas', r: { vas: 4, rr: 18, hr: 92, sao2: 92, base: 93, crp: 6, abg: true, ph: 7.31, paco2: 64, pao2: 61 } },
};
const LOOK: { k: string; l: string; dx: string; next: string; hue: number }[] = [
  { k: 'fever', l: 'Fever, focal crackles, new consolidation', dx: 'Pneumonia', next: 'Chest film or lung ultrasound, CRP, cultures if severe. Treat as pneumonia, not as an exacerbation alone.', hue: 25 },
  { k: 'leg', l: 'Pleuritic pain, hemoptysis, leg swelling, or no infection and no purulence', dx: 'Pulmonary embolism', next: 'Clinical probability, then D-dimer or CT angiography. PE was found in 5.9% of patients admitted with a presumed exacerbation, 11.7% had venous thromboembolism when PE was suspected and 4.3% when it was not.', hue: 340 },
  { k: 'edema', l: 'Orthopnea, raised neck veins, bilateral fine crackles', dx: 'Heart failure', next: 'BNP or NT-proBNP, ECG, lung ultrasound for B-lines, echo.', hue: 215 },
  { k: 'side', l: 'Sudden onset, one side silent and hyperresonant', dx: 'Pneumothorax', next: 'Ultrasound or film before any positive pressure: NIV can make it a tension pneumothorax.', hue: 265 },
  { k: 'heart', l: 'Irregular pulse, chest tightness or ECG change', dx: 'Arrhythmia or coronary ischemia', next: '12-lead ECG and troponin; short-acting bronchodilators and hypoxemia both provoke it.', hue: 0 },
];

function Gauge({ label, v, min, max, thr, low, unit, on }: { label: string; v: number; min: number; max: number; thr: number; low?: boolean; unit: string; on: boolean }) {
  const y = (x: number) => 104 - ((Math.min(max, Math.max(min, x)) - min) / (max - min)) * 88;
  return (
    <svg viewBox="0 0 68 140" className="h-auto w-full" role="img" aria-label={`${label} ${v}${unit}, threshold ${thr}, ${on ? 'crossed' : 'not crossed'}`}>
      <rect x={24} y={16} width={20} height={88} rx={6} fill="hsl(var(--muted))" />
      <rect x={24} y={low ? y(thr) : 16} width={20} height={low ? 104 - y(thr) : y(thr) - 16} rx={6} fill={RED} fillOpacity={0.22} />
      <line x1={18} x2={50} y1={y(thr)} y2={y(thr)} stroke={RED} strokeWidth={1.5} strokeDasharray="3 2" />
      <circle cx={34} cy={y(v)} r={7} fill={on ? RED : GREEN} stroke="hsl(var(--background))" strokeWidth={2} />
      <text x={34} y={10} textAnchor="middle" fontSize={10} fontWeight={600} fill="currentColor">{label}</text>
      <text x={34} y={120} textAnchor="middle" fontSize={12} fontWeight={700} fill={on ? RED : 'currentColor'}>{v}{unit}</text>
      <text x={34} y={134} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted-foreground">{low ? `under ${thr}` : `${thr} or more`}</text>
    </svg>
  );
}

function RomeSeverity() {
  const [r, setR] = useState<O.RomeIn>(RP.ward.r);
  const [pre, setPre] = useState<RomePre | null>('ward');
  const [look, setLook] = useState<Record<string, boolean>>({});
  const set = (p: Partial<O.RomeIn>) => { setR((s) => ({ ...s, ...p })); setPre(null); };
  const f = O.romeFlags(r);
  const o = O.rome(r);
  const hits = LOOK.filter((l) => look[l.k]);
  const tone: Tone = o.cls === 'severe' ? 'stop' : o.cls === 'moderate' ? 'warn' : 'ok';
  return (
    <Frame id="rome-severity" title="How bad is this exacerbation, and is it one?" sub="Rome proposal: five bedside measurements, then the blood gas." src={['ob-rome', 'ob-zeng2024', 'ob-pep2021', 'ob-gold2026']}>
      <Chips label="Patients" active={pre} items={(Object.keys(RP) as RomePre[]).map((k) => ({ v: k, l: RP[k].l }))} onPick={(k) => { setPre(k); setR(RP[k].r); }} />
      <div className="mt-3 grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <div className="grid grid-cols-5 gap-1">
            <Gauge label="Dyspnea" v={r.vas} min={0} max={10} thr={5} unit="/10" on={f.vas} />
            <Gauge label="Rate" v={r.rr} min={8} max={44} thr={24} unit="" on={f.rr} />
            <Gauge label="Heart" v={r.hr} min={50} max={150} thr={95} unit="" on={f.hr} />
            <Gauge label="SaO2" v={r.sao2} min={75} max={100} thr={92} low unit="%" on={f.sao2} />
            <Gauge label="CRP" v={r.crp} min={0} max={60} thr={10} unit="" on={f.crp} />
          </div>
          <div className="mt-2 flex gap-1" aria-hidden>{[1, 2, 3, 4, 5].map((k) => <div key={k} className="h-2 flex-1 rounded-full" style={{ background: k <= o.count ? (o.count >= 3 ? AMBER : GREEN) : 'hsl(var(--muted))' }} />)}</div>
          <div className="mt-3"><Verdict tone={tone} title={`${o.cls[0].toUpperCase()}${o.cls.slice(1)} exacerbation`}>
            {o.why}
            <p className="mt-1">{o.cls === 'severe' ? 'Next: NIV if the acidosis persists after bronchodilators, steroid and controlled oxygen; high-dependency bed.' : o.cls === 'moderate' ? `Next: bronchodilators, prednisone 40 mg for 5 days, antibiotic if sputum is purulent, oxygen to 88-92%.${r.abg ? '' : ' A gas is needed: only a gas can show the severe class.'}` : `Next: more short-acting bronchodilator, check technique, review in days.${r.sao2 < 92 && !r.abg ? ' SaO2 is under 92%: take a gas.' : ''}`}</p>
          </Verdict></div>
        </div>
        <div className="min-w-0 space-y-2">
          <Slider label="Dyspnea, 0-10 scale" value={r.vas} min={0} max={10} onChange={(v) => set({ vas: v })} />
          <Slider label="Respiratory rate" value={r.rr} min={8} max={44} unit="/min" onChange={(v) => set({ rr: v })} />
          <Slider label="Heart rate" value={r.hr} min={50} max={150} unit="/min" onChange={(v) => set({ hr: v })} />
          <Slider label="Resting SaO2 on usual oxygen" value={r.sao2} min={75} max={100} unit="%" onChange={(v) => set({ sao2: v })} />
          <Slider label="Usual SaO2 when well" value={r.base} min={80} max={100} unit="%" onChange={(v) => set({ base: v })} hint="A fall of more than 3 points also counts" />
          <Slider label="CRP" value={r.crp} min={0} max={200} unit=" mg/L" onChange={(v) => set({ crp: v })} />
          <Toggle label="Arterial gas taken" on={r.abg} onChange={(v) => set({ abg: v })} />
          {r.abg && <div className="fade-in space-y-2 rounded-xl bg-muted/50 p-2">
            <Slider label="pH" value={r.ph} min={7} max={7.5} step={0.01} onChange={(v) => set({ ph: v })} />
            <Slider label="PaCO2" value={r.paco2} min={30} max={120} unit=" mmHg" onChange={(v) => set({ paco2: v })} />
            <Slider label="PaO2" value={r.pao2} min={35} max={100} unit=" mmHg" onChange={(v) => set({ pao2: v })} />
          </div>}
        </div>
      </div>
      <div className="mt-4 rounded-xl border p-3">
        <div className="font-semibold">Look-alike check</div>
        <p className="text-xs text-muted-foreground">An exacerbation is a diagnosis made after these are considered. Tap what you find.</p>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2">{LOOK.map((l) => <Item key={l.k} label={l.l} on={!!look[l.k]} onChange={(v) => setLook((s) => ({ ...s, [l.k]: v }))} />)}</div>
        <div className="mt-2 space-y-1.5" aria-live="polite">
          {hits.length === 0 ? <p className="text-sm text-muted-foreground">No red flag chosen: worsening dyspnea, cough or sputum over 14 days or less fits an exacerbation.</p> : hits.map((h) => (
            <div key={h.k} className="fade-in rounded-xl border-l-4 bg-muted/50 p-2 text-sm" style={{ borderColor: `hsl(${h.hue} 70% 50%)` }}><b>{h.dx}.</b> {h.next}</div>
          ))}
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── oxygen and carbon dioxide in COPD */
type O2Pre = 'aubier' | 'robinson';
const OP: Record<O2Pre, { l: string; p: O.O2Patient; note: string }> = {
  aubier: { l: 'Acute failure (Aubier 1980)', p: { co2: 63, pao2: 37, hco3: 30, rise: 23, top: 218 }, note: 'Measured on 15 L/min: PaO2 37 to 218, PaCO2 63 to 86 mmHg, dead space 77 to 82%.' },
  robinson: { l: 'Severe, stable (Robinson 2000)', p: { co2: 52, pao2: 57, hco3: 30, rise: 3, top: 398 }, note: 'Measured on 100% oxygen for 20 min: PaO2 57 to 398, PaCO2 52 to 55 mmHg, not significant for the group.' },
};
const FIO2 = [21, 24, 28, 35, 40, 60, 100];

/** Two lung units on one pulmonary artery: the left bronchus is narrowed, the right is open. */
function TwoUnits({ rel, t, drive }: { rel: number; t: number; drive: number }) {
  const badFlow = 0.14 + 0.34 * rel;
  const goodFlow = 1 - badFlow;
  const br = 0.5 + 0.5 * Math.sin(t * 1.9 * drive);
  const dot = (k: number, n: number) => (((t * 0.16 + k / n) % 1) + 1) % 1;
  const nBad = Math.round(3 + 9 * rel), nGood = Math.round(13 - 7 * rel);
  const wBad = 5 + 15 * rel;
  return (
    <svg viewBox="0 0 380 250" className="h-auto w-full" role="img" aria-label={`Blood flow to the poorly ventilated unit ${Math.round(badFlow * 100)} percent`}>
      {/* airways */}
      <path d="M190,6 V30 M190,30 L96,58 M190,30 L284,58" stroke="currentColor" strokeOpacity={0.5} strokeWidth={9} fill="none" strokeLinecap="round" />
      <path d="M150,41 L112,53" stroke="hsl(70 50% 50%)" strokeWidth={6} strokeLinecap="round" />
      <text x={112} y={34} fontSize={10} fill="currentColor" className="text-muted-foreground" textAnchor="end">mucus, narrow airway</text>
      {/* alveoli */}
      <circle cx={96} cy={98} r={36 + br} fill={RED} fillOpacity={0.12 + 0.14 * rel} stroke={RED} strokeOpacity={0.7} />
      <circle cx={284} cy={98} r={33 + 7 * br} fill={GREEN} fillOpacity={0.16} stroke={GREEN} strokeOpacity={0.8} />
      <text x={96} y={92} textAnchor="middle" fontSize={11} fontWeight={600} fill="currentColor">Poorly aired</text>
      <text x={96} y={108} textAnchor="middle" fontSize={10} fill="currentColor">CO2 stays in blood</text>
      <text x={284} y={92} textAnchor="middle" fontSize={11} fontWeight={600} fill="currentColor">Well aired</text>
      <text x={284} y={108} textAnchor="middle" fontSize={10} fill="currentColor">{rel > 0.5 ? 'air without blood' : 'clears CO2'}</text>
      {/* vessels */}
      <path d="M190,222 Q112,206 96,140" fill="none" stroke={BLUE} strokeOpacity={0.45} strokeWidth={wBad} strokeLinecap="round" />
      <path d="M190,222 Q268,206 284,140" fill="none" stroke={BLUE} strokeOpacity={0.45} strokeWidth={27 - 11 * rel} strokeLinecap="round" />
      {Array.from({ length: nBad }, (_, k) => { const u = dot(k, nBad); const x = 190 * (1 - u) ** 2 + 2 * 112 * u * (1 - u) + 96 * u * u; const y = 222 * (1 - u) ** 2 + 2 * 206 * u * (1 - u) + 140 * u * u; return <circle key={k} cx={x} cy={y} r={3} fill={VIOLET} />; })}
      {Array.from({ length: nGood }, (_, k) => { const u = dot(k, nGood); const x = 190 * (1 - u) ** 2 + 2 * 268 * u * (1 - u) + 284 * u * u; const y = 222 * (1 - u) ** 2 + 2 * 206 * u * (1 - u) + 140 * u * u; return <circle key={k} cx={x} cy={y} r={3} fill={VIOLET} opacity={1 - u * 0.75} />; })}
      <text x={48} y={176} textAnchor="middle" fontSize={11} fontWeight={700} fill={rel > 0.4 ? RED : 'currentColor'}>{Math.round(badFlow * 100)}% of flow</text>
      <text x={334} y={176} textAnchor="middle" fontSize={11} fontWeight={700} fill="currentColor">{Math.round(goodFlow * 100)}% of flow</text>
      <text x={48} y={190} textAnchor="middle" fontSize={9.5} fill="currentColor" className="text-muted-foreground">{rel > 0.4 ? 'vessel relaxed' : 'vessel clamped'}</text>
      <text x={190} y={246} textAnchor="middle" fontSize={10} fill="currentColor" className="text-muted-foreground">pulmonary artery, violet dots carry CO2</text>
    </svg>
  );
}

function People({ n, dead, color, label }: { n: number; dead: number; color: string; label: string }) {
  return (
    <div className="min-w-0">
      <div className="text-sm font-semibold">{label}</div>
      <svg viewBox="0 0 200 104" className="mt-1 h-auto w-full" role="img" aria-label={`${dead} of ${n} died`}>
        {Array.from({ length: n }, (_, k) => { const cx = 6 + (k % 20) * 9.8, cy = 6 + Math.floor(k / 20) * 20; const d = k < dead; return <g key={k} fill={d ? color : 'currentColor'} opacity={d ? 1 : 0.25}><circle cx={cx} cy={cy} r={2.6} /><rect x={cx - 2.6} y={cy + 3.4} width={5.2} height={8} rx={2} /></g>; })}
      </svg>
    </div>
  );
}

function OxygenCo2() {
  const [pre, setPre] = useState<O2Pre>('aubier');
  const [fi, setFi] = useState(28);
  const [min, setMin] = useState(20);
  const clock = useClock(600);
  const p = OP[pre].p;
  const dose = (fi - 21) / 79;
  const o = useMemo(() => O.o2Rise(p, dose, min), [p, dose, min]);
  const rel = O.clamp((Math.min(o.pao2, 160) - p.pao2) / (160 - p.pao2), 0, 1) ** 0.7 * (1 - Math.exp(-min / 5));
  const rise = o.paco2 - p.co2;
  const curve = useMemo(() => Array.from({ length: 31 }, (_, m) => O.o2Rise(p, dose, m)), [p, dose]);
  const parts = [{ l: 'Blood sent to units that clear no CO2 (V/Q)', v: o.vq, c: RED }, { l: 'CO2 pushed off hemoglobin (Haldane)', v: o.hald, c: VIOLET }, { l: 'Less ventilation (drive)', v: o.drive, c: AMBER }];
  const band = o.spo2 < 88 ? 'low' : o.spo2 <= 92.5 ? 'in' : 'high';
  const bar = 23.5;
  return (
    <Frame id="o2-hypercapnia" title="Why too much oxygen raises CO2" sub="Turn up the oxygen on a patient with COPD and see which mechanism does the harm." src={['ob-aubier1980', 'ob-abdo2012', 'ob-austin2010', 'ob-bts2016']}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Chips label="Patient" active={pre} items={(Object.keys(OP) as O2Pre[]).map((k) => ({ v: k, l: OP[k].l }))} onPick={setPre} />
        <PlayButton playing={clock.playing} onToggle={() => clock.setPlaying(!clock.playing)} />
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <TwoUnits rel={rel} t={clock.t} drive={o.ve / 100} />
          <Slider label="Inspired oxygen" value={fi} min={21} max={100} unit="%" onChange={setFi} />
          <div className="mt-1 flex flex-wrap gap-1">{FIO2.map((f) => <button key={f} type="button" onClick={() => setFi(f)} className={cn('rounded-full border px-2 py-0.5 text-xs hover:bg-muted', fi === f && 'border-primary bg-primary/10')}>{f}%</button>)}</div>
          <div className="mt-2"><Slider label="Minutes on this oxygen" value={min} min={0} max={30} unit=" min" onChange={setMin} /></div>
        </div>
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-4 gap-2">
            <Stat label="SpO2" value={`${n0(o.spo2)}%`} tone={band === 'in' ? GREEN : band === 'low' ? RED : AMBER} />
            <Stat label="PaO2" value={n0(o.pao2)} />
            <Stat label="PaCO2" value={n0(o.paco2)} tone={rise > 10 ? RED : undefined} />
            <Stat label="pH" value={o.ph.toFixed(2)} tone={o.ph < 7.25 ? RED : undefined} />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-sm"><span className="font-semibold">PaCO2 rise: {n1(rise)} mmHg</span><span className="text-xs text-muted-foreground">from {p.co2}</span></div>
            <div className="flex h-6 w-full overflow-hidden rounded-lg bg-muted" role="img" aria-label="Share of the rise by mechanism">{parts.map((q) => <div key={q.l} style={{ width: `${(100 * q.v) / bar}%`, background: q.c }} />)}</div>
            <ul className="mt-2 space-y-1 text-sm">{parts.map((q) => <li key={q.l} className="flex items-center justify-between gap-2"><span className="flex items-center gap-2"><span className="h-3 w-3 shrink-0 rounded" style={{ background: q.c }} />{q.l}</span><span className="tabular-nums font-semibold">+{n1(q.v)}</span></li>)}</ul>
          </div>
          <Plot w={360} h={150} x={[0, 30]} y={[70, 105]} xTicks={[0, 5, 10, 15, 20, 30]} yTicks={[70, 80, 90, 100]} xLabel="Minutes" yLabel="Ventilation, %" title="Minute ventilation on oxygen" pad={{ l: 44, r: 10, t: 8, b: 32 }}>
            {(sx, sy) => <g><path d={pathOf(curve.map((c, m) => [m, c.ve]), sx, sy)} fill="none" stroke={AMBER} strokeWidth={2.5} /><circle cx={sx(min)} cy={sy(o.ve)} r={5} fill={AMBER} /></g>}
          </Plot>
          <Verdict tone={band === 'in' ? 'ok' : band === 'low' ? 'warn' : 'stop'} title={band === 'in' ? 'In the 88-92% band' : band === 'low' ? 'Still too hypoxemic' : 'Past the band: CO2 climbs with no benefit'}>
            {band === 'in' ? 'Hemoglobin is nearly full and most of the clamp on the bad units still holds. Recheck the gas in 30-60 min.' : band === 'low' ? 'Hypoxemia kills faster than hypercapnia. Go up one Venturi step at a time until SpO2 is 88-92%.' : 'The last few percent of saturation add almost no oxygen content, but release the vessels that kept blood away from unventilated units. Step down; do not stop oxygen suddenly.'}
          </Verdict>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{OP[pre].note} In Aubier's acute patients ventilation fell 18% at first and was back to 93% by 15 min, and explained 4.9 of the 23 mmHg. The path between the measured points, and the split in the stable patient, are modeled.</p>
      <div className="mt-4 rounded-xl border p-3">
        <div className="font-semibold">Does it matter? Deaths per 100 people with confirmed COPD, before and in hospital (Austin 2010)</div>
        <div className="mt-2 grid gap-4 sm:grid-cols-2"><People n={100} dead={9} color={RED} label="8-10 L/min by non-rebreather: 9 (11 of 117)" /><People n={100} dead={2} color={GREEN} label="Nasal prongs to 88-92%: 2 (2 of 97)" /></div>
        <p className="mt-2 text-sm">Relative risk 0.22 (95% CI 0.05 to 0.91); one death for every 14 given high-flow oxygen. Nebulizers ran on air in the titrated arm. Limits: few deaths, and many patients got the wrong arm's oxygen.</p>
      </div>
    </Frame>
  );
}

/* ───────────── NIV: start, continue, adjust, intubate */
type NPre = 'std' | 'drowsy' | 'comp' | 'meta' | 'ptx';
const NP: Record<NPre, { l: string; s: Partial<O.NivIn> }> = {
  std: { l: 'pH 7.28 after treatment', s: { ph: 7.28, paco2: 68, rr: 28, gcs: 15, treated: true, ptx: false } },
  drowsy: { l: 'pH 7.19, drowsy', s: { ph: 7.19, paco2: 96, rr: 26, gcs: 12, treated: true, ptx: false } },
  comp: { l: 'pH 7.38, PaCO2 58', s: { ph: 7.38, paco2: 58, rr: 24, gcs: 15, treated: true, ptx: false } },
  meta: { l: 'pH 7.24, PaCO2 32', s: { ph: 7.24, paco2: 32, rr: 34, gcs: 15, treated: true, ptx: false } },
  ptx: { l: 'Pneumothorax on film', s: { ph: 7.27, paco2: 70, rr: 32, gcs: 15, treated: true, ptx: true } },
};
const ACT: Record<O.NivAct, { t: string; tone: Tone; next: string }> = {
  none: { t: 'No acute NIV', tone: 'ok', next: 'Treat the exacerbation, hold SpO2 at 88-92% and repeat the gas if anything changes. Recheck PaCO2 2-4 weeks after recovery for home NIV.' },
  medical: { t: 'Medical treatment first, gas again within the hour', tone: 'info', next: 'Prepare the mask and the bed now so that NIV starts without delay.' },
  niv: { t: 'Start NIV', tone: 'warn', next: 'IPAP 15, EPAP 3-5 cm H2O; raise IPAP to 20-30 within 10-30 min as tolerated; SpO2 88-92%; gas at 1 h.' },
  nivicu: { t: 'Start NIV where intubation is immediate', tone: 'warn', next: 'High-dependency or intensive care. Agree the escalation plan before the mask goes on, and repeat the gas at 1 h.' },
  continue: { t: 'Working: continue NIV', tone: 'ok', next: 'Maximize hours in the first day; short breaks for drugs, food and physiotherapy.' },
  adjust: { t: 'Not enough: adjust and recheck', tone: 'warn', next: 'Mask leak, IPAP, rate, trigger, SpO2 target, secretions. Set a time for the next gas and stick to it.' },
  intubate: { t: 'Invasive ventilation', tone: 'stop', next: 'Call the airway team, unless an agreed ceiling of care says NIV only. Then ventilate as an obstructed lung: rate 10-15, I:E 1:3 or longer, pH 7.20-7.25 is acceptable.' },
  drain: { t: 'Drain the chest first', tone: 'stop', next: 'Chest drain, then NIV if acidosis persists.' },
  other: { t: 'NIV is the wrong tool', tone: 'info', next: 'Lactate, ketones, creatinine and anion gap. A normal PaCO2 with a high rate in COPD also means tiring soon: repeat the gas.' },
};

function NivDecision() {
  const [s, setS] = useState<O.NivIn>({ ph: 7.28, paco2: 68, rr: 28, gcs: 15, treated: true, arrest: false, ptx: false, face: false, onNiv: false, ph1: 7.28, rr1: 28, leak: false });
  const [pre, setPre] = useState<NPre | null>('std');
  const [ipap, setIpap] = useState(15);
  const [epap, setEpap] = useState(4);
  const [weak, setWeak] = useState(false);
  const [hr, setHr] = useState<'1' | '4'>('1');
  const set = (p: Partial<O.NivIn>) => { setS((x) => ({ ...x, ...p })); setPre(null); };
  const trend = useMemo(() => O.nivTrend(s.ph, s.paco2, ipap, epap, s.leak, weak), [s.ph, s.paco2, ipap, epap, s.leak, weak]);
  const at = trend.find((x) => x.h === Number(hr)) ?? trend[2];
  const rr1 = O.clamp(Math.round(s.rr - (at.ph - s.ph) * 110), 12, 48);
  const before = O.nivDecision({ ...s, onNiv: false });
  const canNiv = before.act === 'niv' || before.act === 'nivicu' || before.act === 'medical';
  const on = s.onNiv && canNiv;
  const d = on ? O.nivDecision({ ...s, onNiv: true, ph1: at.ph, rr1 }) : before;
  const A = ACT[d.act];
  const zones = [{ a: 7.35, b: 7.5, c: GREEN, l: 'no acidosis: no NIV' }, { a: 7.25, b: 7.35, c: AMBER, l: 'NIV' }, { a: 7.15, b: 7.25, c: 'hsl(18 85% 52%)', l: 'NIV, intubation at hand' }, { a: 7, b: 7.15, c: RED, l: 'intubate if it persists on NIV' }];
  return (
    <Frame id="niv-decision" title="NIV in COPD: start, adjust or intubate" sub="Set the gas and the patient, then run NIV and act on the one-hour gas." src={['ob-bts2016', 'ob-bts2016b', 'ob-ats2026', 'ob-ersats2017', 'ob-cochraneniv']}>
      <Chips label="Patients" active={pre} items={(Object.keys(NP) as NPre[]).map((k) => ({ v: k, l: NP[k].l }))} onPick={(k) => { setPre(k); setS((x) => ({ ...x, ...NP[k].s, arrest: false, face: false, onNiv: false, leak: false })); setWeak(false); }} />
      <div className="mt-3 grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <Plot w={380} h={250} x={[25, 120]} y={[7, 7.5]} xTicks={[25, 45, 60, 80, 100, 120]} yTicks={[7, 7.15, 7.25, 7.35, 7.5]} xLabel="PaCO2, mmHg" yLabel="pH" title="pH and PaCO2 with NIV zones">
            {(sx, sy) => (
              <g>
                {zones.map((z) => <g key={z.l}><rect x={sx(45)} width={sx(120) - sx(45)} y={sy(z.b)} height={sy(z.a) - sy(z.b)} fill={z.c} fillOpacity={0.14} /><text x={sx(119)} y={sy(z.a) - 5} textAnchor="end" fontSize={10} fill="currentColor">{z.l}</text></g>)}
                <text x={sx(26)} y={sy(7.03)} fontSize={9.5} fill="currentColor" className="text-muted-foreground">metabolic</text>
                {on && <path d={pathOf(trend.map((p) => [Math.min(120, Math.max(25, p.paco2)), Math.min(7.5, Math.max(7, p.ph))]), sx, sy)} fill="none" stroke={BLUE} strokeWidth={2.5} />}
                <circle cx={sx(s.paco2)} cy={sy(s.ph)} r={6} fill={on ? 'none' : BLUE} stroke={BLUE} strokeWidth={2} />
                {on && <circle cx={sx(Math.min(120, Math.max(25, at.paco2)))} cy={sy(Math.min(7.5, Math.max(7, at.ph)))} r={6} fill={BLUE} />}
              </g>
            )}
          </Plot>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <Slider label="pH" value={s.ph} min={7} max={7.5} step={0.01} onChange={(v) => set({ ph: v })} />
            <Slider label="PaCO2" value={s.paco2} min={25} max={120} unit=" mmHg" onChange={(v) => set({ paco2: v })} />
            <Slider label="Respiratory rate" value={s.rr} min={8} max={48} unit="/min" onChange={(v) => set({ rr: v })} />
            <Slider label="GCS" value={s.gcs} min={3} max={15} onChange={(v) => set({ gcs: v })} />
          </div>
        </div>
        <div className="min-w-0 space-y-2">
          <Item label="Bronchodilator, steroid and controlled oxygen already given" on={s.treated} onChange={(v) => set({ treated: v })} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Item label="Arrest or gasping" on={s.arrest} onChange={(v) => set({ arrest: v })} />
            <Item label="Undrained pneumothorax" on={s.ptx} onChange={(v) => set({ ptx: v })} />
            <Item label="Mask impossible (burns, fixed obstruction)" on={s.face} onChange={(v) => set({ face: v })} />
          </div>
          <Toggle label="Run NIV" on={on} onChange={(v) => set({ onNiv: v })} hint={canNiv ? 'Then read the next gas' : 'Not indicated with these inputs'} />
          {on && (
            <div className="fade-in space-y-2 rounded-xl bg-muted/50 p-2">
              <Slider label="IPAP" value={ipap} min={8} max={30} unit=" cm H2O" onChange={setIpap} />
              <Slider label="EPAP" value={epap} min={3} max={8} unit=" cm H2O" onChange={setEpap} hint={`Pressure support ${ipap - epap} cm H2O: this is what moves CO2`} />
              <div className="grid grid-cols-2 gap-2"><Item label="Large mask leak" on={s.leak} onChange={(v) => set({ leak: v })} /><Item label="Exhausted, secretions" on={weak} onChange={setWeak} /></div>
              <Segmented value={hr} label="Gas at" onChange={setHr} options={[{ v: '1', l: '1 hour' }, { v: '4', l: '4 hours' }]} />
              <div className="grid grid-cols-3 gap-2"><Stat label="pH" value={at.ph.toFixed(2)} tone={at.ph < s.ph ? RED : GREEN} /><Stat label="PaCO2" value={n0(at.paco2)} /><Stat label="Rate" value={rr1} /></div>
            </div>
          )}
          <Verdict tone={A.tone} title={A.t}>{d.why.map((w) => <p key={w}>{w}</p>)}<p className="mt-1"><b>Next:</b> {A.next}</p></Verdict>
        </div>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <Note tone="ok" title="What NIV buys">Against usual care in COPD: death RR 0.54 (treat 12 to save one), intubation RR 0.36 (treat 5 to avoid one).</Note>
        <Note tone="info" title="High-flow instead?">ATS 2026: NIV first. High-flow only as an alternative when acidemia is mild (such as pH over 7.25) and NIV is ready.</Note>
        <Note tone="warn" title="Not a contraindication">Severe acidosis, drowsiness from CO2 and age. BTS/ICS: adverse features alone should not withhold a trial.</Note>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">The response to IPAP is a teaching model; the thresholds are BTS/ICS 2016.</p>
    </Frame>
  );
}

/* ───────────── write the orders */
type OPat = 'pus' | 'dry' | 'vent';
const OPATS: Record<OPat, { l: string; who: string; pus: boolean; vol: boolean; vent: boolean; eos: number }> = {
  pus: { l: 'Green sputum', who: '71-year-old, ward. More dyspnea, more sputum, now green. SpO2 86% on air, pH 7.39, PaCO2 47 mmHg, eosinophils 340/uL.', pus: true, vol: true, vent: false, eos: 340 },
  dry: { l: 'Dry, wheezy', who: '66-year-old, ward. More dyspnea and wheeze, scant white sputum, CRP 6. SpO2 89% on air, pH 7.41, PaCO2 41 mmHg, eosinophils 60/uL.', pus: false, vol: false, vent: false, eos: 60 },
  vent: { l: 'On NIV', who: '74-year-old, high-dependency unit, on NIV for pH 7.26. White sputum, more of it. Eosinophils 150/uL.', pus: false, vol: true, vent: true, eos: 150 },
};
type Grp = 'bd' | 'ster' | 'abx' | 'o2' | 'vte' | 'abg';
interface Opt { k: string; l: string; g: (p: (typeof OPATS)[OPat]) => { ok: 'yes' | 'part' | 'no'; why: string } }
const ORD: { k: Grp; l: string; opts: Opt[] }[] = [
  { k: 'bd', l: 'Bronchodilator', opts: [
    { k: 'both', l: 'Albuterol + ipratropium, nebulizer driven by air', g: () => ({ ok: 'yes', why: 'Short-acting beta-agonist with or without ipratropium (0.25-0.5 mg every 4-6 h) comes first. Drive the nebulizer with air, as in the Austin trial, and leave nasal oxygen on.' }) },
    { k: 'o2neb', l: 'Albuterol nebulized with 8 L/min oxygen', g: () => ({ ok: 'no', why: 'Right drug, wrong gas: each nebulizer becomes 10 minutes of uncontrolled oxygen.' }) },
    { k: 'theo', l: 'IV aminophylline', g: () => ({ ok: 'no', why: 'GOLD 2026 recommends against methylxanthines: side effects without clear benefit.' }) },
  ] },
  { k: 'ster', l: 'Steroid', opts: [
    { k: 'p5', l: 'Prednisone 40 mg by mouth for 5 days', g: (p) => ({ ok: 'yes', why: p.eos < 100 ? 'Guideline dose. Expect less benefit at 60 eosinophils/uL; trials of eosinophil-guided steroid (CORTICO-COP, STARR2) support giving less.' : 'Five days matched fourteen in REDUCE: next exacerbation in 37.2 vs 38.4%, with less than half the steroid.' }) },
    { k: 'p14', l: 'Prednisone 40 mg for 14 days', g: () => ({ ok: 'no', why: 'Same outcome as 5 days in REDUCE, with 793 instead of 379 mg of prednisone.' }) },
    { k: 'none', l: 'No steroid', g: (p) => (p.eos < 100 ? { ok: 'part', why: 'Defensible in primary care when eosinophils are under 2% (STARR2: failure 19 vs 32%). In a hospital patient, guidelines still give 5 days.' } : { ok: 'no', why: 'Steroids speed recovery and cut treatment failure, most of all when eosinophils are raised.' }) },
  ] },
  { k: 'abx', l: 'Antibiotic', opts: [
    { k: 'a5', l: 'Amoxicillin-clavulanate, doxycycline or azithromycin, 5 days', g: (p) => (O.wantsAntibiotic(true, p.vol, p.pus, p.vent) ? { ok: 'yes', why: p.vent ? 'Needing ventilation is an indication by itself.' : 'Purulence plus more volume or dyspnea: treat. Choose by local resistance and earlier cultures.' } : { ok: 'no', why: 'No purulence and no ventilation: the antibiotic adds harm. In the Anthonisen trial benefit sat with purulence, volume and dyspnea together.' }) },
    { k: 'a14', l: 'Same drugs, 14 days', g: () => ({ ok: 'no', why: 'GOLD 2026 says 5 days in total.' }) },
    { k: 'anone', l: 'No antibiotic', g: (p) => (O.wantsAntibiotic(true, p.vol, p.pus, p.vent) ? { ok: 'no', why: p.vent ? 'A ventilated exacerbation should get an antibiotic.' : 'Purulent sputum with more volume is the group that benefits.' } : { ok: 'yes', why: 'No purulence, CRP 6: treat the airway, not a presumed infection.' }) },
  ] },
  { k: 'o2', l: 'Oxygen', opts: [
    { k: 'v', l: 'Venturi 24-28% or nasal prongs to SpO2 88-92%', g: () => ({ ok: 'yes', why: 'The target that lowered mortality from 9 to 2% in confirmed COPD.' }) },
    { k: 'h', l: 'Oxygen to SpO2 94-98%', g: () => ({ ok: 'no', why: 'That target is for people without a risk of hypercapnia. Here it worsens V/Q matching and acidosis.' }) },
    { k: 'zero', l: 'No oxygen, to protect the drive', g: () => ({ ok: 'no', why: 'Untreated hypoxemia is the faster killer, and loss of drive is the smallest part of the CO2 rise.' }) },
  ] },
  { k: 'abg', l: 'Blood gas', opts: [
    { k: 'g1', l: 'Now, then 30-60 min after any oxygen change', g: () => ({ ok: 'yes', why: 'SpO2 cannot show a rising PaCO2.' }) },
    { k: 'g2', l: 'Only if the patient gets drowsy', g: () => ({ ok: 'no', why: 'Drowsiness is late. The gas decides NIV before that.' }) },
  ] },
  { k: 'vte', l: 'Clot prevention', opts: [
    { k: 'y', l: 'Prophylaxis for the admitted patient, if bleeding risk allows', g: () => ({ ok: 'yes', why: 'GOLD lists thromboprophylaxis among inpatient measures. Keep PE on the differential: 5.9% in the PEP study.' }) },
    { k: 'n', l: 'Not needed', g: () => ({ ok: 'no', why: 'Immobile, inflamed and hypoxemic: this is a clot-prone admission.' }) },
  ] },
];
const DC: { k: string; l: string; why: string }[] = [
  { k: 'laba', l: 'Long-acting bronchodilators started before discharge', why: 'GOLD: as soon as possible. Add an inhaled steroid if eosinophils are raised.' },
  { k: 'tech', l: 'Inhaler technique watched, not asked about', why: 'A drug that lands on the tongue treats nothing.' },
  { k: 'stop', l: 'Stop dates on the steroid and antibiotic', why: 'Both end at day 5.' },
  { k: 'smoke', l: 'Smoking cessation drug and support', why: 'Varenicline or combined nicotine replacement plus behavioral support.' },
  { k: 'rehab', l: 'Pulmonary rehabilitation booked within 3 weeks', why: 'After an exacerbation it more than halves the odds of readmission (Cochrane OR 0.44).' },
  { k: 'fu1', l: 'Visit at 1-4 weeks', why: 'Recovery, technique, comorbidity, and whether treatment should step up.' },
  { k: 'fu2', l: 'Visit at 12-16 weeks', why: 'Spirometry, SpO2 and a gas: long-term oxygen started in hospital is judged here.' },
  { k: 'niv', l: 'If hypercapnic: repeat PaCO2 2-4 weeks after the acidosis resolves', why: 'Above 53 mmHg, home NIV lengthened time to readmission or death from 1.4 to 4.3 months (HOT-HMV).' },
];

function AecopdOrders() {
  const [pid, setPid] = useState<OPat>('pus');
  const [pick, setPick] = useState<Partial<Record<Grp, string>>>({});
  const [show, setShow] = useState(false);
  const [dc, setDc] = useState<Record<string, boolean>>({});
  const p = OPATS[pid];
  const n = Object.keys(pick).length;
  const graded = ORD.map((g) => { const o = g.opts.find((x) => x.k === pick[g.k]); return { g, o, r: o ? o.g(p) : null }; });
  const score = graded.filter((x) => x.r?.ok === 'yes').length;
  const nd = DC.filter((x) => dc[x.k]).length;
  return (
    <Frame id="aecopd-orders" title="Write the admission orders" sub="One choice per line, then sign. The same drug can be right for one patient and wrong for the next." src={['ob-gold2026', 'ob-reduce', 'ob-anthonisen', 'ob-ng114', 'ob-starr2', 'ob-austin2010', 'ob-bmjbp', 'ob-hothmv']}>
      <Chips label="Patients" active={pid} items={(Object.keys(OPATS) as OPat[]).map((k) => ({ v: k, l: OPATS[k].l }))} onPick={(k) => { setPid(k); setPick({}); setShow(false); }} />
      <p className="mt-2 rounded-xl bg-muted/60 p-3 text-sm">{p.who}</p>
      <div className="mt-3 space-y-3">
        {graded.map(({ g, o, r }) => (
          <div key={g.k}>
            <div className="mb-1 text-sm font-semibold">{g.l}</div>
            <div className="grid gap-1.5 sm:grid-cols-3">
              {g.opts.map((x) => (
                <button key={x.k} type="button" aria-pressed={pick[g.k] === x.k} onClick={() => { setPick((s) => ({ ...s, [g.k]: x.k })); }}
                  className={cn('rounded-xl border px-3 py-2 text-left text-sm transition hover:border-primary', pick[g.k] === x.k && 'border-primary bg-primary/10 font-medium')}>{x.l}</button>
              ))}
            </div>
            {show && r && o && (
              <div className={cn('fade-in mt-1.5 flex gap-2 rounded-xl border p-2 text-sm', NOTE_CLS[r.ok === 'yes' ? 'ok' : r.ok === 'part' ? 'warn' : 'stop'])}>
                {r.ok === 'no' ? <X className="mt-0.5 h-4 w-4 shrink-0" /> : <Check className="mt-0.5 h-4 w-4 shrink-0" />}<span>{r.why}</span>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button disabled={n < ORD.length} onClick={() => setShow(true)}>{n < ORD.length ? `${ORD.length - n} lines left` : 'Sign the orders'}</Button>
        {show && <span className="text-sm font-semibold" aria-live="polite">{score} of {ORD.length} right for this patient</span>}
        {n > 0 && <Button variant="outline" onClick={() => { setPick({}); setShow(false); }}><RotateCcw className="h-4 w-4" /> Clear</Button>}
      </div>
      <div className="mt-4 rounded-xl border p-3">
        <div className="flex items-baseline justify-between gap-2"><span className="font-semibold">Before the patient leaves</span><span className="text-sm tabular-nums text-muted-foreground">{nd} of {DC.length}</span></div>
        <div className="mt-1 h-2 rounded-full bg-muted"><div className="h-2 rounded-full transition-all" style={{ width: `${(100 * nd) / DC.length}%`, background: TEAL }} /></div>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2">{DC.map((x) => <Item key={x.k} label={x.l} hint={dc[x.k] ? x.why : undefined} on={!!dc[x.k]} onChange={(v) => setDc((s) => ({ ...s, [x.k]: v }))} />)}</div>
      </div>
    </Frame>
  );
}

export const TOOLS_OBSTR: Record<string, () => ReactElement> = {
  'attack-grader': () => <AttackGrader />,
  'attack-clock': () => <AttackClock />,
  'gas-trap': () => <GasTrap />,
  'asthma-vent': () => <AsthmaVent />,
  'rome-severity': () => <RomeSeverity />,
  'o2-hypercapnia': () => <OxygenCo2 />,
  'niv-decision': () => <NivDecision />,
  'aecopd-orders': () => <AecopdOrders />,
};
