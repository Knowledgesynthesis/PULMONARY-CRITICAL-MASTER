/* eslint-disable react-refresh/only-export-components */
import { useEffect, useId, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, XCircle } from 'lucide-react';
import { Frame, Stat } from './Frame';
import { Slider, Toggle, Segmented, Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { Plot } from '@/components/ui/Plot';
import { pathOf } from '@/lib/plot';
import { cn } from '@/lib/utils';
import * as P from '@/lib/clinical/peds';

/* ───────────────────────── shared bits */
const BLUE = 'hsl(215 75% 55%)';
const RED = 'hsl(0 70% 52%)';
const GREEN = 'hsl(150 60% 40%)';
const AMBER = 'hsl(38 92% 50%)';
const VIOLET = 'hsl(265 60% 58%)';
const TEAL = 'hsl(175 70% 40%)';

function Chips<K extends string>({ items, onPick, label, active }: { items: { v: K; l: string }[]; onPick: (v: K) => void; label: string; active?: K }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      <span className="text-xs text-muted-foreground">{label}:</span>
      {items.map((p) => (
        <button key={p.v} type="button" onClick={() => onPick(p.v)}
          className={cn('rounded-full border px-2.5 py-1 text-xs font-medium transition hover:border-primary hover:bg-primary/5', active === p.v && 'border-primary bg-primary/10')}>
          {p.l}
        </button>
      ))}
    </div>
  );
}

/** One criterion line that lights up when met. */
function Crit({ ok, tone = 'good', children }: { ok: boolean; tone?: 'good' | 'bad'; children: ReactNode }) {
  const on = tone === 'good' ? 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-200' : 'bg-rose-500/10 text-rose-900 dark:text-rose-200';
  const dot = tone === 'good' ? 'border-emerald-600 bg-emerald-500' : 'border-rose-600 bg-rose-500';
  return (
    <li className={cn('flex items-start gap-2 rounded-lg px-2 py-1 text-xs transition', ok ? on : 'text-muted-foreground')}>
      <span aria-hidden className={cn('mt-0.5 inline-block h-3 w-3 shrink-0 rounded-full border', ok ? dot : 'border-muted-foreground/50')} />
      <span><span className="sr-only">{ok ? 'yes: ' : 'no: '}</span>{children}</span>
    </li>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border p-3 text-sm">
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</div>
      {children}
    </div>
  );
}

const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Phase clock (0 to 1) at a given period: stops on unmount, holds while hidden, starts paused under reduced motion. */
function usePhase(periodS: number) {
  const [playing, setPlaying] = useState(() => !prefersReduced());
  const [ph, setPh] = useState(0.2);
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!playing || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return;
    let raf = 0;
    const step = (now: number) => {
      if (document.hidden) { last.current = null; raf = requestAnimationFrame(step); return; }
      if (last.current !== null) {
        const d = Math.min(0.1, (now - last.current) / 1000) / Math.max(0.3, periodS);
        setPh((x) => (x + d) % 1);
      }
      last.current = now;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); last.current = null; };
  }, [playing, periodS]);
  return { ph: Number.isFinite(ph) ? ph : 0, playing, setPlaying };
}
function PlayButton({ playing, onToggle }: { playing: boolean; onToggle: () => void }) {
  return (
    <Button variant="outline" onClick={onToggle} aria-label={playing ? 'Pause animation' : 'Play animation'}>
      {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {playing ? 'Pause' : 'Play'}
    </Button>
  );
}
const useSvgId = () => useId().replace(/[^a-zA-Z0-9]/g, '');

/* ═════════════════════════ BRONCHIOLITIS */

/* ───────────── Infant figure: breathing rate, retractions, flaring, color and feeding respond to the inputs */
function InfantFigure({ s }: { s: P.BronchIn }) {
  const { ph, playing, setPlaying } = usePhase(60 / Math.max(15, s.rr));
  const insp = s.apnea ? 0 : Math.sin(Math.PI * Math.min(1, ph / 0.45)) * (ph < 0.45 ? 1 : 0);
  const blue = P.clamp((94 - s.spo2) / 12, 0, 1);
  const skin = `hsl(${Math.round(24 + 190 * blue * 0.9)} ${Math.round(62 - 30 * blue)}% ${Math.round(80 - 8 * blue)}%)`;
  const lip = `hsl(${blue > 0.25 ? 225 : 350} ${blue > 0.25 ? 45 : 65}% 60%)`;
  const line = 'hsl(20 35% 32%)';
  const pull = insp * s.retractions;
  const ribs = [0, 1, 2, 3];
  return (
    <div>
      <svg viewBox="0 0 320 300" className="h-auto w-full" role="img" aria-label={`Infant breathing ${s.rr} per minute, SpO2 ${s.spo2} percent, retractions grade ${s.retractions}`}>
        <title>Infant with bronchiolitis: tap the inputs and watch the signs</title>
        {/* body */}
        <ellipse cx={150} cy={284} rx={96} ry={12} fill="currentColor" className="text-muted-foreground" opacity={0.15} />
        <path d="M70 178 Q44 190 40 228 Q38 244 52 244 Q62 244 66 230 L82 200 Z" fill={skin} stroke={line} strokeWidth={1.5} />
        <path d="M230 178 Q256 190 260 228 Q262 244 248 244 Q238 244 234 230 L218 200 Z" fill={skin} stroke={line} strokeWidth={1.5} />
        <path d={`M80 166 Q150 146 220 166 Q${232 + insp * 3} 214 214 262 Q150 290 86 262 Q${68 - insp * 3} 214 80 166 Z`} fill={skin} stroke={line} strokeWidth={1.8} />
        {/* ribs and retractions */}
        {ribs.map((k) => (
          <g key={k} stroke={line} fill="none" strokeLinecap="round">
            <path d={`M96 ${184 + k * 15} Q122 ${176 + k * 15 + pull * 1.3} 142 ${188 + k * 15}`} strokeWidth={1 + (s.retractions > 1 ? pull * 0.6 : 0)} opacity={0.25 + 0.2 * Math.min(3, pull)} />
            <path d={`M204 ${184 + k * 15} Q178 ${176 + k * 15 + pull * 1.3} 158 ${188 + k * 15}`} strokeWidth={1 + (s.retractions > 1 ? pull * 0.6 : 0)} opacity={0.25 + 0.2 * Math.min(3, pull)} />
          </g>
        ))}
        {s.retractions >= 1 && <path d={`M98 246 Q150 ${238 - pull * 7} 202 246`} fill="none" stroke={RED} strokeWidth={2 + pull} strokeLinecap="round" opacity={0.35 + 0.2 * pull} />}
        {s.retractions >= 3 && <ellipse cx={150} cy={160} rx={9} ry={3 + pull} fill={RED} opacity={0.2 + 0.14 * pull} />}
        {/* head */}
        <g transform={s.retractions === 3 ? `translate(0 ${insp * 3})` : undefined}>
          <circle cx={150} cy={90} r={58} fill={skin} stroke={line} strokeWidth={1.8} />
          <path d="M124 36 Q150 20 172 38" fill="none" stroke={line} strokeWidth={2} />
          {s.drowsy
            ? <g stroke={line} strokeWidth={2.4} fill="none" strokeLinecap="round"><path d="M120 86 q9 6 18 0" /><path d="M162 86 q9 6 18 0" /></g>
            : <g fill={line}><circle cx={129} cy={85} r={4.5} /><circle cx={171} cy={85} r={4.5} /></g>}
          <g fill={s.flaring ? RED : line} opacity={s.flaring ? 0.55 + 0.4 * insp : 0.6}>
            <ellipse cx={143} cy={104} rx={s.flaring ? 4 + insp * 3 : 2.4} ry={s.flaring ? 4.5 : 3} />
            <ellipse cx={157} cy={104} rx={s.flaring ? 4 + insp * 3 : 2.4} ry={s.flaring ? 4.5 : 3} />
          </g>
          <path d={s.grunting ? 'M138 124 Q150 116 162 124 Q150 134 138 124 Z' : 'M138 122 Q150 130 162 122'} fill={s.grunting ? lip : 'none'} stroke={lip} strokeWidth={3} strokeLinecap="round" />
          {s.support !== 'air' && <g fill="none" stroke={BLUE} strokeWidth={s.support === 'hfnc' ? 6 : 3} strokeLinecap="round"><path d="M93 104 Q150 122 207 104" opacity={0.75} /></g>}
        </g>
        {/* labels */}
        <g fontSize={11} fontWeight={600} fill="currentColor">
          {s.flaring && <text x={214} y={98}>nasal flaring</text>}
          {s.retractions === 3 && <text x={214} y={150}>suprasternal pull</text>}
          {s.retractions >= 2 && <text x={236} y={174} fontSize={10}>intercostal</text>}
          {s.retractions >= 1 && <text x={214} y={274} fontSize={10}>subcostal</text>}
          {s.grunting && <text x={8} y={132}>grunting</text>}
          {s.apnea && <text x={8} y={60} fill={RED}>APNEA</text>}
          {s.support !== 'air' && <text x={8} y={100} fill={BLUE}>{s.support === 'low' ? 'low flow' : 'high flow'}</text>}
        </g>
        {/* monitor */}
        <g>
          <rect x={4} y={4} width={88} height={42} rx={7} fill="hsl(222 45% 12%)" />
          <text x={12} y={22} fontSize={11} fill="hsl(190 90% 70%)">SpO2 {s.spo2}%</text>
          <text x={12} y={38} fontSize={11} fill="hsl(50 95% 65%)">RR {s.apnea ? 'pauses' : s.rr}</text>
        </g>
        {/* bottle */}
        <g transform="translate(282 20)">
          <rect x={0} y={14} width={24} height={58} rx={6} fill="none" stroke="currentColor" strokeWidth={1.4} className="text-muted-foreground" />
          <rect x={2} y={70 - 0.54 * s.feedPct} width={20} height={0.54 * s.feedPct} rx={4} fill={s.feedPct < 50 ? AMBER : GREEN} opacity={0.75} />
          <path d="M6 14 Q12 0 18 14 Z" fill="hsl(30 60% 70%)" />
          <text x={12} y={86} fontSize={10} textAnchor="middle" fill="currentColor">{s.feedPct}%</text>
        </g>
      </svg>
      <div className="flex justify-center"><PlayButton playing={playing} onToggle={() => setPlaying(!playing)} /></div>
    </div>
  );
}

const B0: P.BronchIn = { ageWk: 20, gestWk: 40, spo2: 95, rr: 52, retractions: 1, flaring: false, grunting: false, apnea: false, drowsy: false, feedPct: 80, comorbid: false, smoke: false, support: 'air' };
type BPreset = 'home' | 'ward' | 'hfnc' | 'picu';
const B_PRE: Record<BPreset, P.BronchIn> = {
  home: B0,
  ward: { ...B0, ageWk: 10, gestWk: 36, spo2: 88, rr: 62, retractions: 2, flaring: true, feedPct: 40 },
  hfnc: { ...B0, ageWk: 16, spo2: 89, rr: 70, retractions: 3, flaring: true, feedPct: 25, support: 'low' },
  picu: { ...B0, ageWk: 5, gestWk: 33, spo2: 86, rr: 38, retractions: 3, flaring: true, grunting: true, apnea: true, drowsy: true, feedPct: 0, support: 'low' },
};
const PLACES: { id: P.BronchPlace; label: string; hue: number; act: string }[] = [
  { id: 'home', label: 'Home', hue: 150, act: 'Feed little and often, clear the nose before feeds, return for pauses in breathing, blue color, under half of feeds, or tiring.' },
  { id: 'ward', label: 'Ward', hue: 215, act: 'Low-flow oxygen if under the threshold, NG or IV hydration if under half of feeds, spot oximetry once off oxygen.' },
  { id: 'hfnc', label: 'High flow', hue: 38, act: 'HFNC 2 L/kg/min, FiO2 to target. Recheck heart rate and respiratory rate at 60 min; no fall in either means call the PICU.' },
  { id: 'picu', label: 'PICU', hue: 0, act: 'Call the PICU now. CPAP is the next step; prepare to intubate for recurrent apnea or exhaustion.' },
];
type OrderV = 'no' | 'maybe' | 'yes';
const B_ORDERS: { t: string; v: OrderV; why: string; src: string[] }[] = [
  { t: 'Chest film', v: 'no', why: 'Does not change care in typical disease and leads to needless antibiotics. Order one for an unexpected deterioration, a focal finding, or suspected pneumothorax, pneumonia or heart disease.', src: ['pd-predict2025', 'pd-aap2014'] },
  { t: 'Viral PCR', v: 'no', why: 'The diagnosis is clinical; the virus does not change treatment. Do not test only to cohort.', src: ['pd-predict2025'] },
  { t: 'Albuterol', v: 'no', why: 'Strong recommendation against, also with a family history of atopy: the airway is narrowed by edema and debris, not muscle spasm.', src: ['pd-aap2014', 'pd-predict2025'] },
  { t: 'Nebulized epinephrine', v: 'no', why: 'Strong recommendation against in the ED and ward. It is a croup drug.', src: ['pd-aap2014', 'pd-predict2025'] },
  { t: 'Steroids', v: 'no', why: 'No benefit in bronchiolitis (strong recommendation). PREDICT leaves room for epinephrine plus steroid only in intensive care.', src: ['pd-aap2014', 'pd-predict2025'] },
  { t: 'Antibiotics', v: 'no', why: 'Only for a proven or strongly suspected bacterial infection. Azithromycin is also not routine.', src: ['pd-aap2014', 'pd-predict2025'] },
  { t: 'Chest physiotherapy', v: 'no', why: 'Recommended against by AAP and PREDICT.', src: ['pd-aap2014', 'pd-predict2025'] },
  { t: 'Hypertonic saline 3%', v: 'maybe', why: 'Not in the ED. In hospital AAP allows it; PREDICT keeps it to trials. The pooled gain is 0.40 day of stay, low certainty.', src: ['pd-aap2014', 'pd-hts2023', 'pd-predict2025'] },
  { t: 'Deep suction', v: 'no', why: 'Not routine. Clear the front of the nose when secretions block breathing or feeding.', src: ['pd-predict2025'] },
  { t: 'Continuous oximetry', v: 'maybe', why: 'Not for a stable infant off oxygen or on low flow without apnea risk: brief dips are normal and prolong the stay.', src: ['pd-predict2025', 'pd-aap2014'] },
  { t: 'NG feeds', v: 'yes', why: 'When oral intake fails. As good as IV for length of stay, and the tube goes in at the first try more often (risk ratio 1.52).', src: ['pd-ng2021', 'pd-predict2025'] },
  { t: 'Oxygen under threshold', v: 'yes', why: 'Treat persistent SpO2 under 90% (AAP and PREDICT), or under 92% if younger than 6 weeks or with an underlying condition (PREDICT).', src: ['pd-predict2025', 'pd-aap2014'] },
];
const ORDER_TONE: Record<OrderV, { tone: Tone; l: string }> = { no: { tone: 'stop', l: 'Do not order routinely' }, maybe: { tone: 'warn', l: 'Selected patients only' }, yes: { tone: 'ok', l: 'Do this' } };

function BronchPath() {
  const [s, setS] = useState<P.BronchIn>(B_PRE.ward);
  const [ord, setOrd] = useState(0);
  const set = <K extends keyof P.BronchIn>(k: K, v: P.BronchIn[K]) => setS((p) => ({ ...p, [k]: v }));
  const r = P.bronch(s);
  const pl = PLACES.find((x) => x.id === r.place)!;
  const o = B_ORDERS[ord];
  return (
    <Frame id="bronchiolitis-path" title="Bronchiolitis bedside: look, decide, and leave the order set alone" sub="Set the signs on the infant. The rules of PREDICT 2025 and AAP 2014 choose the place of care and say why. This is a rule set, not a score." src={['pd-predict2025', 'pd-aap2014']}>
      <Chips label="Patients" onPick={(k) => setS(B_PRE[k])} items={[{ v: 'home', l: 'Smiling, 5 months' }, { v: 'ward', l: 'Poor feeding, 10 weeks' }, { v: 'hfnc', l: 'Tiring on low flow' }, { v: 'picu', l: 'Pauses, 5 weeks, preterm' }]} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="mx-auto w-full max-w-sm min-w-0"><InfantFigure s={s} /></div>
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Slider label="Age" value={s.ageWk} min={1} max={52} unit=" wk" onChange={(v) => set('ageWk', v)} />
            <Slider label="Born at" value={s.gestWk} min={24} max={41} unit=" wk" onChange={(v) => set('gestWk', v)} />
            <Slider label="SpO2" value={s.spo2} min={80} max={100} unit="%" onChange={(v) => set('spo2', v)} />
            <Slider label="Resp. rate" value={s.rr} min={20} max={90} unit="/min" onChange={(v) => set('rr', v)} />
          </div>
          <Slider label="Feeding, share of usual" value={s.feedPct} min={0} max={100} step={5} unit="%" onChange={(v) => set('feedPct', v)} />
          <Segmented label="Retractions" value={String(s.retractions) as '0' | '1' | '2' | '3'} onChange={(v) => set('retractions', Number(v) as 0 | 1 | 2 | 3)} options={[{ v: '0', l: 'None' }, { v: '1', l: 'Mild' }, { v: '2', l: 'Moderate' }, { v: '3', l: 'Severe' }]} />
          <Segmented label="Support now" value={s.support} onChange={(v) => set('support', v)} options={[{ v: 'air', l: 'Room air' }, { v: 'low', l: 'Low flow' }, { v: 'hfnc', l: 'High flow' }]} />
          <div className="grid grid-cols-2 gap-2">
            <Toggle label="Nasal flaring" on={s.flaring} onChange={(v) => set('flaring', v)} />
            <Toggle label="Grunting" on={s.grunting} onChange={(v) => set('grunting', v)} />
            <Toggle label="Apnea" on={s.apnea} onChange={(v) => set('apnea', v)} />
            <Toggle label="Drowsy" on={s.drowsy} onChange={(v) => set('drowsy', v)} />
            <Toggle label="Heart, lung, neuro, immune" on={s.comorbid} onChange={(v) => set('comorbid', v)} />
            <Toggle label="Smoke exposure" on={s.smoke} onChange={(v) => set('smoke', v)} />
          </div>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-1.5" aria-hidden>
        {PLACES.map((x) => (
          <div key={x.id} className={cn('rounded-lg border py-1.5 text-center text-xs font-semibold transition', x.id === r.place ? 'text-white shadow' : 'text-muted-foreground')}
            style={x.id === r.place ? { background: `hsl(${x.hue} 65% 40%)`, borderColor: `hsl(${x.hue} 65% 40%)` } : undefined}>{x.label}</div>
        ))}
      </div>
      <div className="mt-2 grid gap-3 md:grid-cols-2">
        <Verdict tone={r.place === 'home' ? 'ok' : r.place === 'ward' ? 'info' : r.place === 'hfnc' ? 'warn' : 'stop'} title={`Place of care: ${pl.label}`}>
          <ul className="list-disc space-y-0.5 pl-4">{r.why.map((w) => <li key={w}>{w}</li>)}</ul>
          <p className="mt-1.5">{pl.act}</p>
        </Verdict>
        <Panel title="Numbers that drive it">
          <p>Oxygen threshold for this infant: <b>SpO2 under {r.o2Below}%</b>{r.needsO2 ? ' (met).' : ' (not met).'} </p>
          <p className="mt-1">Hydration: {r.hydration}</p>
          <p className="mt-1">Risk factors: {r.risks.length ? r.risks.join('; ') + '.' : 'none entered.'}</p>
          <p className="mt-1 text-xs text-muted-foreground">Discharge after oxygen: hold the threshold in air for 3 to 4 h including sleep, and take at least half of usual feeds.</p>
        </Panel>
      </div>
      <div className="mt-4">
        <div className="mb-1.5 text-sm font-semibold">Order set: tap an order to see whether it helps</div>
        <div className="flex flex-wrap gap-1.5">
          {B_ORDERS.map((x, k) => (
            <button key={x.t} type="button" onClick={() => setOrd(k)} aria-pressed={ord === k}
              className={cn('rounded-lg border px-2.5 py-1 text-xs font-medium transition', ord === k ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>
              <span aria-hidden className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: x.v === 'no' ? RED : x.v === 'maybe' ? AMBER : GREEN }} />{x.t}
            </button>
          ))}
        </div>
        <div className="mt-2"><Verdict tone={ORDER_TONE[o.v].tone} title={`${o.t}: ${ORDER_TONE[o.v].l.toLowerCase()}`}>{o.why} <Cite ids={o.src} /></Verdict></div>
      </div>
    </Frame>
  );
}

/* ───────────── HFNC set-up and 60-minute check */
type HP = 'baby' | 'fail' | 'toddler';
interface HfState { w: number; hr0: number; hr1: number; rr0: number; rr1: number; fio2: number; spo2: number }
const HF_PRE: Record<HP, HfState> = {
  baby: { w: 5.5, hr0: 172, hr1: 148, rr0: 66, rr1: 50, fio2: 0.3, spo2: 94 },
  fail: { w: 4, hr0: 176, hr1: 178, rr0: 70, rr1: 72, fio2: 0.45, spo2: 91 },
  toddler: { w: 13, hr0: 150, hr1: 140, rr0: 48, rr1: 47, fio2: 0.35, spo2: 93 },
};
function HfncPeds() {
  const [s, setS] = useState<HfState>(HF_PRE.baby);
  const set = <K extends keyof HfState>(k: K, v: number) => setS((p) => ({ ...p, [k]: v }));
  const flow = P.hfncFlow(s.w);
  const fit = P.cannulasFor(s.w, flow);
  const res = P.hfncResponse(s.hr0, s.hr1, s.rr0, s.rr1, s.fio2, s.spo2);
  const curve = useMemo(() => Array.from({ length: 100 }, (_, k) => { const w = 2 + k * 0.6; return [w, P.hfncFlow(w)] as [number, number]; }), []);
  return (
    <Frame id="hfnc-peds" title="High flow in children: set it, then test it at 60 minutes" sub="Weight sets the flow, FiO2 is titrated to saturation, and the fall in heart and respiratory rate tells you if it works." src={['pd-paris2018', 'pd-paris2', 'pd-qld-hfnc', 'pd-mayfield2014']}>
      <Chips label="Patients" onPick={(k) => setS(HF_PRE[k])} items={[{ v: 'baby', l: 'Responder, 5.5 kg' }, { v: 'fail', l: 'Non-responder, 4 kg' }, { v: 'toddler', l: 'Toddler, 13 kg' }]} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Slider label="Weight" value={s.w} min={2} max={60} step={0.5} unit=" kg" onChange={(v) => set('w', v)} />
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Start flow" value={`${flow} L/min`} tone={BLUE} />
            <Stat label="Per kg" value={`${P.r1(flow / s.w)} L/kg/min`} />
          </div>
          <Plot x={[0, 62]} y={[0, 60]} xTicks={[0, 12, 16, 30, 50]} yTicks={[0, 10, 20, 30, 40, 50]} xLabel="Weight (kg)" yLabel="Flow (L/min)" title="High-flow starting rate by weight" h={190}>
            {(sx, sy) => (
              <>
                <path d={pathOf(curve, sx, sy)} fill="none" stroke={BLUE} strokeWidth={2.5} />
                <circle cx={sx(s.w)} cy={sy(flow)} r={6} fill={RED} />
                <text x={sx(3)} y={sy(52)} fontSize={10} fill="currentColor">2 L/kg/min to 12 kg,</text>
                <text x={sx(3)} y={sy(46)} fontSize={10} fill="currentColor">then fixed bands</text>
              </>
            )}
          </Plot>
          <Panel title="Cannula">
            {fit.length
              ? <>Sizes that fit weight and flow: <b>{fit.map((c) => `${c.size} (max ${c.max} L/min)`).join(', ')}</b>.</>
              : <>Flow is above the infant sizes at this weight: use a small adult-type cannula (10 to 50 L/min, 12.5 to 30 kg) or an adult size.</>}
            <div className="mt-1 text-xs text-muted-foreground">Prongs fill about half the nares; you must see a gap. Weight is only a guide. Sizes: Optiflow Junior 2.</div>
          </Panel>
        </div>
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Slider label="HR before" value={s.hr0} min={100} max={220} unit="/min" onChange={(v) => set('hr0', v)} />
            <Slider label="HR at 60 min" value={s.hr1} min={100} max={220} unit="/min" onChange={(v) => set('hr1', v)} />
            <Slider label="RR before" value={s.rr0} min={20} max={90} unit="/min" onChange={(v) => set('rr0', v)} />
            <Slider label="RR at 60 min" value={s.rr1} min={20} max={90} unit="/min" onChange={(v) => set('rr1', v)} />
            <Slider label="FiO2 now" value={s.fio2} min={0.21} max={0.8} step={0.01} onChange={(v) => set('fio2', v)} />
            <Slider label="SpO2 now" value={s.spo2} min={82} max={100} unit="%" onChange={(v) => set('spo2', v)} />
          </div>
          <Plot x={[0, 60]} y={[0, 220]} xTicks={[0, 60]} yTicks={[0, 50, 100, 150, 200]} xLabel="Minutes on high flow" yLabel="per min" title="Heart rate and respiratory rate before and at 60 minutes" h={170}>
            {(sx, sy) => (
              <>
                {[{ a: s.hr0, b: s.hr1, c: RED, l: 'HR' }, { a: s.rr0, b: s.rr1, c: TEAL, l: 'RR' }].map((k) => (
                  <g key={k.l}>
                    <line x1={sx(4)} x2={sx(56)} y1={sy(k.a)} y2={sy(k.b)} stroke={k.c} strokeWidth={3} strokeLinecap="round" />
                    <circle cx={sx(4)} cy={sy(k.a)} r={5} fill={k.c} /><circle cx={sx(56)} cy={sy(k.b)} r={5} fill={k.c} />
                    <text x={sx(30)} y={sy((k.a + k.b) / 2) - 8} fontSize={11} fontWeight={700} textAnchor="middle" fill={k.c}>{k.l}</text>
                  </g>
                ))}
              </>
            )}
          </Plot>
          <Verdict tone={res.state === 'responding' ? 'ok' : res.state === 'partial' ? 'warn' : 'stop'} title={res.state === 'responding' ? 'Responding: keep going' : res.state === 'partial' ? 'Mixed response: recheck in 30 to 60 min' : 'Failing: call the PICU, go to CPAP'}>
            HR change {res.dHr > 0 ? '-' : '+'}{Math.abs(res.dHr)}%, RR change {res.dRr > 0 ? '-' : '+'}{Math.abs(res.dRr)}%. {res.flags.length ? `${res.flags.join('. ')}.` : 'Both rates are falling and oxygen need is modest.'}
          </Verdict>
          <p className="text-xs text-muted-foreground">Responders dropped both rates within 60 min; infants who went to the PICU did not (Mayfield 2014). FiO2 above 0.40 for more than 30 min is an escalation trigger (Queensland). Raising flow to 3 L/kg/min did not prevent failure and caused more discomfort (43% vs 16%) <Cite ids={['pd-tram2']} />. A 5% margin is used here to ignore counting noise.</p>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── RSV shield */
type RsvPre = 'newborn' | 'vax' | 'summer' | 'second';
const RSV_PRE: Record<RsvPre, P.RsvIn> = {
  newborn: { ageMo: 0, month: 11, weightKg: 3.3, mat: 'none', highRisk: false, had: false },
  vax: { ageMo: 1, month: 12, weightKg: 4.1, mat: 'over14', highRisk: false, had: false },
  summer: { ageMo: 3, month: 7, weightKg: 6.2, mat: 'none', highRisk: false, had: false },
  second: { ageMo: 13, month: 10, weightKg: 8.4, mat: 'none', highRisk: true, had: false },
};
function RsvShield() {
  const [mode, setMode] = useState<'child' | 'preg'>('child');
  const [s, setS] = useState<P.RsvIn>(RSV_PRE.newborn);
  const [g, setG] = useState(34);
  const [gm, setGm] = useState(10);
  const [prior, setPrior] = useState(false);
  const set = <K extends keyof P.RsvIn>(k: K, v: P.RsvIn[K]) => setS((p) => ({ ...p, [k]: v }));
  const r = P.rsvPlan(s);
  const mv = P.matVaxOk(g, gm, prior);
  const W = 340;
  const birthM = ((s.month - 1 - s.ageMo) % 12 + 12) % 12; // calendar month index at birth
  const x = (mo: number) => 14 + (mo / 24) * (W - 28);
  return (
    <Frame id="rsv-shield" title="RSV shield: who gets what, when, and how much" sub="2026-27 season, most of the continental US. Every infant needs one shield: the maternal vaccine or an antibody, rarely both." src={['pd-cdc-rsv', 'pd-aafp-rsv2026', 'pd-aap-rsv2026', 'pd-beyfortus']}>
      <Segmented label="Patient" value={mode} onChange={setMode} options={[{ v: 'child', l: 'Infant or toddler' }, { v: 'preg', l: 'Pregnant parent' }]} />
      {mode === 'child' ? (
        <>
          <div className="mt-3"><Chips label="Patients" onPick={(k) => setS(RSV_PRE[k])} items={[{ v: 'newborn', l: 'Born in November' }, { v: 'vax', l: 'Vaccinated mother' }, { v: 'summer', l: '3 months, in July' }, { v: 'second', l: '13 months, heart disease' }]} /></div>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <div className="min-w-0 space-y-3">
              <Slider label="Age today" value={s.ageMo} min={0} max={22} unit=" mo" onChange={(v) => set('ageMo', v)} />
              <Slider label="Month today" value={s.month} min={1} max={12} onChange={(v) => set('month', v)} hint={`${P.MONTHS[s.month - 1]}: ${s.month >= 10 || s.month <= 3 ? 'inside' : 'outside'} the October to March window`} />
              <Slider label="Weight" value={s.weightKg} min={1.5} max={14} step={0.1} unit=" kg" onChange={(v) => set('weightKg', v)} />
              <Segmented label="Maternal RSVpreF vaccine this pregnancy" value={s.mat} onChange={(v) => set('mat', v)} options={[{ v: 'none', l: 'No or unknown' }, { v: 'under14', l: 'Under 14 d before birth' }, { v: 'over14', l: '14 d or more' }]} />
              <Toggle label="High risk for severe RSV" hint="Preterm under 32 weeks, significant heart disease, chronic lung disease on treatment, severe immune compromise, severe CF, neuromuscular or airway anomaly, Down syndrome, American Indian or Alaska Native" on={s.highRisk} onChange={(v) => set('highRisk', v)} />
              <Toggle label="Already had an antibody this season" on={s.had} onChange={(v) => set('had', v)} />
            </div>
            <div className="min-w-0 space-y-3">
              <svg viewBox={`0 0 ${W} 120`} className="h-auto w-full" role="img" aria-label="Timeline of the first 24 months with RSV antibody windows">
                <title>Age in months against October to March windows</title>
                {Array.from({ length: 24 }, (_, k) => {
                  const m = ((birthM + k) % 12) + 1;
                  const on = m >= 10 || m <= 3;
                  return <rect key={k} x={x(k)} y={34} width={(W - 28) / 24 + 0.5} height={34} fill={on ? BLUE : 'currentColor'} opacity={on ? 0.35 : 0.08} />;
                })}
                <rect x={x(0)} y={72} width={x(8) - x(0)} height={8} rx={3} fill={GREEN} opacity={0.7} />
                <rect x={x(8)} y={72} width={x(20) - x(8)} height={8} rx={3} fill={AMBER} opacity={0.7} />
                <g fontSize={10} fill="currentColor">
                  <text x={x(4)} y={94} textAnchor="middle">under 8 mo: all</text>
                  <text x={x(14)} y={94} textAnchor="middle">8-19 mo: high risk only</text>
                  <text x={x(22)} y={94} textAnchor="middle">none</text>
                  <text x={x(12)} y={114} textAnchor="middle" className="text-muted-foreground">Age in months (blue = antibody season)</text>
                </g>
                <line x1={x(s.ageMo + 0.5)} x2={x(s.ageMo + 0.5)} y1={24} y2={72} stroke={RED} strokeWidth={2.5} />
                <text x={P.clamp(x(s.ageMo + 0.5), 30, W - 30)} y={18} textAnchor="middle" fontSize={11} fontWeight={700} fill={RED}>today</text>
                {r.give === 'later' && r.ageAtSeason < 24 && <g><path d={`M${x(s.ageMo + 0.5) + 4} 51 L${x(r.ageAtSeason + 0.5) - 5} 51`} stroke={GREEN} strokeWidth={2.5} strokeDasharray="4 3" /><circle cx={x(r.ageAtSeason + 0.5)} cy={51} r={6} fill={GREEN} /></g>}
              </svg>
              <Verdict tone={r.give === 'now' ? 'ok' : r.give === 'later' ? 'info' : 'warn'} title={r.title}>{r.why}</Verdict>
              <div className="grid grid-cols-2 gap-2">
                <Stat label="Nirsevimab" value={r.nirsevimab ? `${r.nirsevimab} mg` : r.give === 'later' ? '50 or 100 mg' : 'none'} tone={r.nirsevimab || r.give === 'later' ? GREEN : undefined} />
                <Stat label="Clesrovimab" value={r.clesrovimab ? `${r.clesrovimab} mg` : 'none'} tone={r.clesrovimab ? GREEN : undefined} />
              </div>
              <p className="text-xs text-muted-foreground">No product is preferred under 8 months. Palivizumab left the market on December 31, 2025. Clesrovimab 210 mg for a second season is approved in the EU; the FDA decision date is March 22, 2027.</p>
            </div>
          </div>
        </>
      ) : (
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <Slider label="Gestation today" value={g} min={24} max={40} unit=" wk" onChange={setG} />
            <Slider label="Month today" value={gm} min={1} max={12} onChange={setGm} hint={P.MONTHS[gm - 1]} />
            <Toggle label="Had RSVpreF in an earlier pregnancy" on={prior} onChange={setPrior} />
          </div>
          <div className="min-w-0 space-y-3">
            <ul className="space-y-1">
              <Crit ok={mv.g}>32 weeks 0 days to 36 weeks 6 days</Crit>
              <Crit ok={mv.s}>Between September 1 and March 1 (2026-27 window)</Crit>
              <Crit ok={!prior}>No dose in an earlier pregnancy</Crit>
            </ul>
            <Verdict tone={mv.ok ? 'ok' : 'info'} title={mv.ok ? 'Offer Abrysvo, one dose now' : 'No maternal dose now: plan the infant antibody'}>
              {mv.ok ? 'Birth 14 or more days later means the baby needs no antibody. A choice of the antibody instead is equally valid.' : prior ? 'The vaccine is not repeated in a later pregnancy. Give the baby nirsevimab or clesrovimab.' : !mv.g ? (g >= 37 ? 'Past 36 weeks 6 days: give the baby an antibody within a week of birth in season.' : 'Too early in pregnancy. Reassess at 32 weeks.') : 'Outside the season window: give the baby an antibody when the season opens.'}
            </Verdict>
            <p className="text-xs text-muted-foreground">Only Abrysvo is approved in pregnancy.</p>
          </div>
        </div>
      )}
    </Frame>
  );
}

/* ───────────── Poiseuille airway */
function AirwayPoiseuille() {
  const [e, setE] = useState(1);
  const [ri, setRi] = useState(2);
  const adult = 4;
  const ed = Math.min(e, ri - 0.2);
  const a = P.resistanceRatio(ri, ed);
  const b = P.resistanceRatio(adult, e);
  const xs = Array.from({ length: 61 }, (_, k) => (k / 60) * 1.5);
  const ci = xs.filter((v) => v < ri - 0.25).map((v) => [v, Math.min(40, P.resistanceRatio(ri, v))] as [number, number]);
  const ca = xs.map((v) => [v, P.resistanceRatio(adult, v)] as [number, number]);
  const ring = (cx: number, r: number, edema: number, label: string) => {
    const k = 17;
    return (
      <g>
        <circle cx={cx} cy={86} r={r * k + 6} fill="hsl(200 30% 75%)" opacity={0.6} />
        <circle cx={cx} cy={86} r={r * k} fill="hsl(350 70% 72%)" />
        <circle cx={cx} cy={86} r={Math.max(1.5, (r - edema) * k)} fill="hsl(222 45% 14%)" />
        <text x={cx} y={176} textAnchor="middle" fontSize={12} fontWeight={700} fill="currentColor">{label}</text>
        <text x={cx} y={191} textAnchor="middle" fontSize={11} fill="currentColor">radius {r} to {P.r1(Math.max(0.2, r - edema))} mm</text>
      </g>
    );
  };
  return (
    <Frame id="airway-poiseuille" title="Why a cold can close a baby's airway" sub="Laminar resistance rises with the fourth power of radius. The same swelling hurts a small tube far more." src={['pd-edema-resist']}>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0">
          <svg viewBox="0 0 320 198" className="h-auto w-full" role="img" aria-label="Cross-sections of an infant and an adult airway with edema">
            <title>Pink ring is mucosal edema; the dark lumen is what is left to breathe through</title>
            {ring(80, ri, ed, 'Infant')}
            {ring(228, adult, e, 'Adult')}
          </svg>
          <Slider label="Mucosal edema" value={e} min={0} max={1.5} step={0.1} unit=" mm" onChange={setE} accent={RED} />
          <div className="mt-2"><Slider label="Infant airway radius" value={ri} min={1.5} max={3} step={0.1} unit=" mm" onChange={setRi} hint="2 mm is the classic subglottic example" /></div>
        </div>
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Infant resistance" value={`x ${a >= 100 ? Math.round(a) : P.r1(a)}`} tone={RED} />
            <Stat label="Adult resistance" value={`x ${P.r1(b)}`} tone={BLUE} />
            <Stat label="Infant area lost" value={`${Math.round(P.areaLoss(ri, ed))}%`} />
            <Stat label="Adult area lost" value={`${Math.round(P.areaLoss(adult, e))}%`} />
          </div>
          <Plot x={[0, 1.5]} y={[0, 40]} xTicks={[0, 0.5, 1, 1.5]} yTicks={[0, 10, 16, 20, 30, 40]} xLabel="Edema (mm)" yLabel="Resistance (x normal)" title="Resistance against edema for infant and adult airways" h={210}>
            {(sx, sy) => (
              <>
                <path d={pathOf(ci, sx, sy)} fill="none" stroke={RED} strokeWidth={2.5} />
                <path d={pathOf(ca, sx, sy)} fill="none" stroke={BLUE} strokeWidth={2.5} />
                <circle cx={sx(e)} cy={sy(Math.min(40, a))} r={5} fill={RED} />
                <circle cx={sx(e)} cy={sy(b)} r={5} fill={BLUE} />
                <text x={sx(0.1)} y={sy(34)} fontSize={11} fill={RED} fontWeight={600}>infant</text>
                <text x={sx(1.2)} y={sy(8)} fontSize={11} fill={BLUE} fontWeight={600}>adult</text>
              </>
            )}
          </Plot>
          <Verdict tone="info" title="What to do with this">With 1 mm of edema a 2 mm radius loses 75% of its area and resistance rises 16-fold; an adult airway rises about 3-fold. This is why nasal suction before feeds, a calm child in croup and nebulized epinephrine matter: small gains in radius give large gains in flow.</Verdict>
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════════════════ CROUP AND THE UPPER AIRWAY */

/* ───────────── Stridor map */
type Level = 'supra' | 'glottic' | 'sub' | 'trachea' | 'retro' | 'tonsil';
const DX: Record<P.DxId, { name: string; level: Level[]; clue: string; first: string; dont: string; src: string[] }> = {
  croup: { name: 'Croup', level: ['sub'], clue: 'Bark, hoarse voice, low fever, 6 months to 3 years', first: 'Dexamethasone 0.6 mg/kg once (max 12 mg). Add nebulized epinephrine for stridor at rest.', dont: 'No film, no viral test, no mist, no antibiotics. Do not make the child cry.', src: ['pd-afp-croup2026', 'pd-cps-croup'] },
  epi: { name: 'Epiglottitis', level: ['supra'], clue: 'Drooling, muffled voice, no cough, leans forward, toxic within hours', first: 'Leave the child upright with the parent. Call anesthesia and ENT; intubate in the operating room. Then ceftriaxone, plus vancomycin where MRSA is common.', dont: 'No tongue blade, no lying flat, no blood draw or film before the airway is safe.', src: ['pd-msd-epi', 'pd-nhs-epi', 'pd-rch-uao'] },
  trach: { name: 'Bacterial tracheitis', level: ['sub', 'trachea'], clue: 'Looks like croup, then high fever, toxic, no response to epinephrine', first: 'Airway team, bronchoscopy to clear pus and membranes, IV vancomycin plus ceftriaxone for at least 10 days.', dont: 'Do not keep repeating epinephrine as if it were croup.', src: ['pd-msd-trach'] },
  rpa: { name: 'Retropharyngeal abscess', level: ['retro'], clue: 'Under 5 years, fever, will not move the neck, drooling, muffled voice', first: 'Secure airway first if distressed, then contrast CT. IV antibiotics; drain if airway compromise, no response, or over 3 cm.', dont: 'Do not trust a film taken in flexion, expiration or crying: the tissue looks wide.', src: ['pd-msd-rpa', 'pd-chop-neck'] },
  pta: { name: 'Peritonsillar abscess', level: ['tonsil'], clue: 'Older child or teen, trismus, one-sided throat pain, uvula pushed away', first: 'Needle aspiration or incision and drainage plus antibiotics that cover anaerobes.', dont: 'Do not call it tonsillitis when the mouth will not open.', src: ['pd-dni2022', 'pd-afp-stridor'] },
  fb: { name: 'Foreign body', level: ['trachea'], clue: 'Sudden choking in a well toddler, no fever', first: 'Choking and silent: back blows and thrusts now. Stable: rigid bronchoscopy, even with a normal film.', dont: 'No blind finger sweep. A normal film does not exclude it.', src: ['pd-fba2024', 'pd-aha-pbls2025'] },
  mal: { name: 'Laryngomalacia', level: ['supra'], clue: 'From the first weeks, worse on the back, feeding or crying, better prone', first: 'Watch growth and feeding; most resolve by 12 to 24 months. Laryngoscopy for apnea, cyanosis or poor growth: supraglottoplasty if severe.', dont: 'Do not treat as recurrent croup.', src: ['pd-laryngomal'] },
  vcp: { name: 'Vocal cord paralysis', level: ['glottic'], clue: 'Weak cry (one side) or good cry with marked distress (both sides)', first: 'Awake flexible laryngoscopy. Both sides paralyzed: secure the airway and image the brainstem.', dont: 'Do not blame the lungs when the cry is weak and feeds go down the wrong way.', src: ['pd-afp-stridor'] },
  sgs: { name: 'Subglottic stenosis or hemangioma', level: ['sub'], clue: 'Biphasic stridor at rest without fever, past intubation or skin hemangiomas', first: 'ENT endoscopy. Ask about past intubation; look for hemangiomas on the skin.', dont: 'Do not accept repeated or very early "croup" (under 6 months) without a look.', src: ['pd-afp-stridor'] },
  ana: { name: 'Anaphylaxis', level: ['supra', 'glottic'], clue: 'Minutes after food, sting or drug; hives, lip or tongue swelling, wheeze', first: 'Epinephrine IM 0.01 mg/kg into the thigh (max 0.3 mg child, 0.5 mg adult); repeat as needed.', dont: 'Do not start with antihistamine or steroid.', src: ['pd-afp-anaph'] },
};
const LEVEL_L: Record<Level, string> = { supra: 'Supraglottic', glottic: 'Glottis (cords)', sub: 'Subglottis', trachea: 'Trachea and bronchi', retro: 'Retropharynx', tonsil: 'Tonsil and pharynx' };
const S_BASE: P.StridorIn = { phase: 'insp', voice: 'hoarse', bark: true, drool: false, fever: 'low', toxic: false, onset: 'days', age: 'toddler', positional: false, urticaria: false };
type SPre = 'croup' | 'epi' | 'fb' | 'mal' | 'trach' | 'rpa';
const S_PRE: Record<SPre, P.StridorIn> = {
  croup: S_BASE,
  epi: { ...S_BASE, voice: 'muffled', bark: false, drool: true, fever: 'high', toxic: true, onset: 'hours', age: 'older' },
  fb: { ...S_BASE, phase: 'biph', voice: 'normal', bark: false, fever: 'no', onset: 'sudden' },
  mal: { ...S_BASE, voice: 'normal', bark: false, fever: 'no', onset: 'weeks', age: 'infant', positional: true },
  trach: { ...S_BASE, phase: 'biph', fever: 'high', toxic: true },
  rpa: { ...S_BASE, voice: 'muffled', bark: false, drool: true, fever: 'high' },
};
function AirwayFigure({ levels, phase }: { levels: Level[]; phase: P.Phase }) {
  const has = (l: Level) => levels.includes(l);
  const glow = (l: Level, cx: number, cy: number, rx: number, ry: number) => has(l) && <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={RED} opacity={0.22} stroke={RED} strokeOpacity={0.8} strokeWidth={1.5} strokeDasharray="4 3" />;
  const air = 'hsl(200 75% 72%)';
  const zone: Record<P.Phase, [number, number, string]> = { insp: [118, 214, 'above the cords'], biph: [214, 262, 'cords or subglottis'], exp: [262, 356, 'lower trachea'] };
  const [z0, z1, zl] = zone[phase];
  return (
    <svg viewBox="0 0 340 370" className="h-auto w-full" role="img" aria-label={`Airway in section. Stridor phase points ${zl}. Marked: ${levels.map((l) => LEVEL_L[l]).join(', ')}`}>
      <title>Child airway in midline section</title>
      <path d="M124 18 C62 20 42 62 46 98 C47 110 35 126 31 133 C29 138 36 141 43 141 L43 151 C39 155 41 161 45 163 C43 172 49 180 62 182 L98 188 C114 192 121 202 123 216 L124 360 L262 360 L262 172 C288 132 288 62 242 34 C206 13 150 13 124 18 Z" fill="hsl(24 55% 72%)" opacity={0.35} stroke="hsl(24 35% 45%)" strokeWidth={1.5} />
      {/* spine */}
      {[0, 1, 2, 3, 4, 5, 6].map((k) => <rect key={k} x={222 + Math.abs(3 - k) * -1.2} y={140 + k * 29} width={26} height={23} rx={5} fill="hsl(45 30% 82%)" stroke="hsl(45 20% 55%)" strokeWidth={1} />)}
      {/* phase zone */}
      <rect x={128} y={z0} width={92} height={z1 - z0} rx={10} fill={AMBER} opacity={0.16} />
      {/* lumen */}
      <g fill="none" stroke={air} strokeLinecap="round" strokeLinejoin="round">
        <path d="M54 122 C90 110 132 110 176 124" strokeWidth={13} />
        <path d="M46 147 C82 141 130 143 176 156" strokeWidth={4} opacity={0.6} />
        <path d="M176 124 C190 136 191 162 188 190" strokeWidth={has('retro') || has('tonsil') ? 9 : 17} />
        <path d="M188 190 L184 218" strokeWidth={has('supra') ? 5 : 13} />
        <path d="M184 218 L183 230" strokeWidth={has('glottic') ? 2.5 : 7} strokeLinecap="butt" />
        <path d="M183 230 L183 258" strokeWidth={has('sub') ? 4 : 13} strokeLinecap="butt" />
        <path d="M183 258 L183 330" strokeWidth={has('trachea') ? 9 : 16} strokeLinecap="butt" />
        <path d="M183 328 L156 356 M183 328 L210 356" strokeWidth={10} />
      </g>
      {/* tongue, epiglottis, cords */}
      <path d="M58 156 C80 146 140 148 164 166 C172 182 160 192 140 188 C110 182 74 178 58 156 Z" fill="hsl(355 55% 65%)" opacity={0.85} />
      <path d={has('supra') ? 'M164 200 C156 178 166 160 182 162 C192 176 186 196 176 204 Z' : 'M168 200 C164 184 172 168 181 168 C182 182 178 194 173 202 Z'} fill={has('supra') ? RED : 'hsl(350 60% 58%)'} />
      <g stroke={has('glottic') ? RED : 'hsl(350 50% 45%)'} strokeWidth={4} strokeLinecap="round"><path d="M172 224 L180 224" /><path d="M187 224 L195 224" /></g>
      {has('sub') && <g fill={RED} opacity={0.75}><ellipse cx={175} cy={244} rx={4.5} ry={13} /><ellipse cx={191} cy={244} rx={4.5} ry={13} /></g>}
      {has('retro') && <ellipse cx={208} cy={168} rx={10} ry={32} fill={RED} opacity={0.7} />}
      {has('tonsil') && <ellipse cx={172} cy={148} rx={11} ry={14} fill={RED} opacity={0.75} />}
      {has('trachea') && <circle cx={184} cy={300} r={6.5} fill={RED} opacity={0.85} />}
      {glow('supra', 178, 190, 30, 32)}
      {glow('glottic', 184, 224, 26, 13)}
      {glow('sub', 183, 245, 26, 19)}
      {glow('trachea', 183, 304, 34, 44)}
      {glow('retro', 205, 168, 22, 42)}
      {glow('tonsil', 172, 148, 24, 24)}
      {/* labels */}
      <g fontSize={11} fill="currentColor" fontWeight={600}>
        {([['supra', 196], ['glottic', 224], ['sub', 248], ['trachea', 300]] as [Level, number][]).map(([l, y]) => (
          <g key={l} opacity={has(l) ? 1 : 0.55}>
            <line x1={132} x2={166} y1={y} y2={y} stroke="currentColor" strokeWidth={0.8} />
            <text x={128} y={y + 4} textAnchor="end" fill={has(l) ? RED : 'currentColor'}>{l === 'supra' ? 'Supraglottic' : l === 'glottic' ? 'Cords' : l === 'sub' ? 'Subglottis' : 'Trachea'}</text>
          </g>
        ))}
      </g>
      <text x={330} y={(z0 + z1) / 2} fontSize={10} textAnchor="end" fill={AMBER} fontWeight={700}>{phase === 'insp' ? 'inspiratory' : phase === 'biph' ? 'biphasic' : 'expiratory'}</text>
    </svg>
  );
}
function StridorTrace({ phase }: { phase: P.Phase }) {
  const pts = useMemo(() => {
    const g = P.rng(11);
    const out: [number, number][] = [];
    for (let k = 0; k <= 420; k++) {
      const t = (k / 420) * 4;
      const fl = Math.sin((2 * Math.PI * t) / 2);
      const noisy = fl > 0.12 ? phase !== 'exp' : fl < -0.12 ? phase !== 'insp' : false;
      out.push([t, fl + (noisy ? (g() - 0.5) * 0.75 * Math.abs(fl) : (g() - 0.5) * 0.04)]);
    }
    return out;
  }, [phase]);
  return (
    <Plot x={[0, 4]} y={[-1.5, 1.5]} xTicks={[0, 1, 2, 3, 4]} xLabel="Time (s)" yLabel="Flow (relative)" title={`Airflow with ${phase} stridor`} h={140}>
      {(sx, sy) => (
        <>
          <line x1={sx(0)} x2={sx(4)} y1={sy(0)} y2={sy(0)} stroke="currentColor" strokeOpacity={0.4} />
          <path d={pathOf(pts, sx, sy)} fill="none" stroke={TEAL} strokeWidth={1.4} />
          <text x={sx(0.5)} y={sy(1.28)} fontSize={10} textAnchor="middle" fill="currentColor">in</text>
          <text x={sx(1.5)} y={sy(-1.38)} fontSize={10} textAnchor="middle" fill="currentColor">out</text>
        </>
      )}
    </Plot>
  );
}
function StridorMap() {
  const [s, setS] = useState<P.StridorIn>(S_BASE);
  const [sel, setSel] = useState<P.DxId | null>(null);
  const set = <K extends keyof P.StridorIn>(k: K, v: P.StridorIn[K]) => { setSel(null); setS((p) => ({ ...p, [k]: v })); };
  const rank = P.stridorRank(s);
  const top = sel ?? rank[0].id;
  const d = DX[top];
  return (
    <Frame id="stridor-map" title="Stridor map: from the sound to the level to the first act" sub="Phase points to the level (shaded band). Voice, drool, fever and tempo pick the disease (red). Bars show how well each pattern fits; they are not probabilities." src={['pd-afp-stridor', 'pd-rch-uao']}>
      <Chips label="Patients" onPick={(k) => { setSel(null); setS(S_PRE[k]); }} items={[{ v: 'croup', l: 'Barking at 2 am' }, { v: 'epi', l: 'Drooling, leaning forward' }, { v: 'fb', l: 'Peanuts, then coughing' }, { v: 'mal', l: 'Squeaky 6-week-old' }, { v: 'trach', l: 'Croup gone wrong' }, { v: 'rpa', l: 'Stiff neck, 3 years' }]} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0">
          <div className="mx-auto max-w-xs"><AirwayFigure levels={d.level} phase={s.phase} /></div>
          <StridorTrace phase={s.phase} />
        </div>
        <div className="min-w-0 space-y-3">
          <Segmented label="Stridor phase" value={s.phase} onChange={(v) => set('phase', v)} options={[{ v: 'insp', l: 'Inspiratory' }, { v: 'biph', l: 'Biphasic' }, { v: 'exp', l: 'Expiratory' }]} />
          <Segmented label="Voice or cry" value={s.voice} onChange={(v) => set('voice', v)} options={[{ v: 'normal', l: 'Normal' }, { v: 'hoarse', l: 'Hoarse' }, { v: 'muffled', l: 'Muffled' }, { v: 'weak', l: 'Weak' }, { v: 'none', l: 'None' }]} />
          <Segmented label="Fever" value={s.fever} onChange={(v) => set('fever', v)} options={[{ v: 'no', l: 'None' }, { v: 'low', l: 'Low' }, { v: 'high', l: 'High' }]} />
          <Segmented label="Tempo" value={s.onset} onChange={(v) => set('onset', v)} options={[{ v: 'sudden', l: 'Seconds' }, { v: 'hours', l: 'Hours' }, { v: 'days', l: 'Days' }, { v: 'weeks', l: 'Weeks' }]} />
          <Segmented label="Age" value={s.age} onChange={(v) => set('age', v)} options={[{ v: 'neonate', l: 'Newborn' }, { v: 'infant', l: 'Infant' }, { v: 'toddler', l: '6 mo-5 y' }, { v: 'older', l: 'Older' }]} />
          <div className="grid grid-cols-2 gap-2">
            <Toggle label="Barking cough" on={s.bark} onChange={(v) => set('bark', v)} />
            <Toggle label="Drooling" on={s.drool} onChange={(v) => set('drool', v)} />
            <Toggle label="Toxic look" on={s.toxic} onChange={(v) => set('toxic', v)} />
            <Toggle label="Worse on the back" on={s.positional} onChange={(v) => set('positional', v)} />
            <Toggle label="Hives or swelling" on={s.urticaria} onChange={(v) => set('urticaria', v)} />
          </div>
          <div className="space-y-1.5" role="group" aria-label="Diagnoses ranked by fit">
            {rank.slice(0, 5).map((x) => (
              <button key={x.id} type="button" onClick={() => setSel(x.id)} aria-pressed={top === x.id} className={cn('relative block w-full overflow-hidden rounded-lg border px-2.5 py-1.5 text-left text-sm transition', top === x.id ? 'border-primary' : 'hover:border-primary/50')}>
                <span aria-hidden className="absolute inset-y-0 left-0 bg-primary/15" style={{ width: `${x.fit}%` }} />
                <span className="relative flex justify-between gap-2"><span className="font-medium">{DX[x.id].name}</span><span className="tabular-nums text-muted-foreground">fit {x.fit}</span></span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3 grid gap-2 md:grid-cols-3">
        <Verdict tone="info" title={d.name}>{d.clue}. Level: {d.level.map((l) => LEVEL_L[l]).join(', ')}. <Cite ids={d.src} /></Verdict>
        <Verdict tone="ok" title="First act">{d.first}</Verdict>
        <Verdict tone="stop" title="Do not">{d.dont}</Verdict>
      </div>
    </Frame>
  );
}

/* ───────────── Westley score, doses and observation clock */
type WPre = 'mild' | 'mod' | 'sev' | 'imp';
const W_PRE: Record<WPre, P.Westley> = {
  mild: { loc: 0, cyan: 0, stridor: 1, air: 0, retr: 1 }, mod: { loc: 0, cyan: 0, stridor: 2, air: 1, retr: 2 },
  sev: { loc: 0, cyan: 4, stridor: 2, air: 1, retr: 3 }, imp: { loc: 5, cyan: 5, stridor: 1, air: 2, retr: 1 },
};
const W_ITEMS: { k: keyof P.Westley; l: string; o: [number, string][] }[] = [
  { k: 'stridor', l: 'Stridor', o: [[0, 'None'], [1, 'When upset'], [2, 'At rest']] },
  { k: 'retr', l: 'Retractions', o: [[0, 'None'], [1, 'Mild'], [2, 'Moderate'], [3, 'Severe']] },
  { k: 'air', l: 'Air entry', o: [[0, 'Normal'], [1, 'Reduced'], [2, 'Very reduced']] },
  { k: 'cyan', l: 'Cyanosis', o: [[0, 'None'], [4, 'When upset'], [5, 'At rest']] },
  { k: 'loc', l: 'Alertness', o: [[0, 'Normal'], [5, 'Disoriented']] },
];
const W_BAND: Record<P.CroupBand, { tone: Tone; l: string; plan: string }> = {
  mild: { tone: 'ok', l: 'Mild (0 to 2)', plan: 'One oral dose of dexamethasone, then home. No epinephrine.' },
  moderate: { tone: 'warn', l: 'Moderate (3 to 7)', plan: 'Dexamethasone now. Nebulized epinephrine if stridor at rest with distress, then watch 2 to 4 h.' },
  severe: { tone: 'stop', l: 'Severe (8 to 11)', plan: 'Nebulized epinephrine at once, dexamethasone by mouth, IM or IV, monitored bed. Repeat epinephrine as needed and admit.' },
  impending: { tone: 'stop', l: 'Impending failure (12 to 17)', plan: 'Call anesthesia and the PICU. Epinephrine and oxygen while preparing to intubate with a smaller tube than for age.' },
};
function WestleyTool() {
  const [w, setW] = useState<P.Westley>(W_PRE.mod);
  const [kg, setKg] = useState(12);
  const [mgkg, setMgkg] = useState<'0.6' | '0.15'>('0.6');
  const [t, setT] = useState(30);
  const total = P.westleyTotal(w);
  const band = P.croupBand(total);
  const b = W_BAND[band];
  const dex = P.dexCroup(kg, Number(mgkg));
  const epi = P.epiNeb(kg);
  const relief = (m: number) => (m <= 10 ? m / 10 : Math.max(0, 1 - (m - 10) / 110));
  const curve = Array.from({ length: 61 }, (_, k) => [k * 4, relief(k * 4)] as [number, number]);
  return (
    <Frame id="westley" title="Westley croup score with doses and the observation clock" sub="Five signs, 0 to 17 points. Chest-wall retractions change most; cyanosis and drowsiness add points late." src={['pd-westley-tab', 'pd-msd-croup', 'pd-afp-croup2026', 'pd-cps-croup']}>
      <Chips label="Patients" onPick={(k) => setW(W_PRE[k])} items={[{ v: 'mild', l: 'Barks, plays' }, { v: 'mod', l: 'Stridor at rest' }, { v: 'sev', l: 'Blue when crying' }, { v: 'imp', l: 'Quiet and drowsy' }]} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-2.5">
          {W_ITEMS.map((it) => (
            <Segmented key={it.k} label={`${it.l}: ${w[it.k]}`} value={String(w[it.k])} onChange={(v) => setW((p) => ({ ...p, [it.k]: Number(v) } as P.Westley))} options={it.o.map(([v, l]) => ({ v: String(v), l: `${l} (${v})` }))} />
          ))}
        </div>
        <div className="min-w-0 space-y-3">
          <svg viewBox="0 0 340 66" className="h-auto w-full" role="img" aria-label={`Westley score ${total} of 17, ${b.l}`}>
            {([[0, 3, 150], [3, 8, 42], [8, 12, 18], [12, 18, 0]] as [number, number, number][]).map(([a, z, h]) => <rect key={a} x={8 + a * 18} y={24} width={(z - a) * 18 - 2} height={16} rx={4} fill={`hsl(${h} 70% 48%)`} opacity={0.75} />)}
            <g fontSize={10} fill="currentColor" textAnchor="middle"><text x={35} y={56}>mild</text><text x={107} y={56}>moderate</text><text x={188} y={56}>severe</text><text x={278} y={56}>impending failure</text></g>
            <path d={`M${17 + total * 18} 22 l-6 -9 h12 Z`} fill="currentColor" />
            <text x={P.clamp(17 + total * 18, 14, 322)} y={10} fontSize={12} fontWeight={700} textAnchor="middle" fill="currentColor">{total}</text>
          </svg>
          <Verdict tone={b.tone} title={`${total} points: ${b.l}`}>{b.plan}</Verdict>
          {band === 'impending' && w.stridor < 2 && <p className="rounded-lg bg-rose-500/10 p-2 text-xs">Stridor that fades while the child gets drowsy means less air is moving, not improvement.</p>}
          <Slider label="Weight" value={kg} min={4} max={40} unit=" kg" onChange={setKg} />
          <Segmented label="Dexamethasone dose" value={mgkg} onChange={setMgkg} options={[{ v: '0.6', l: '0.6 mg/kg (US standard)' }, { v: '0.15', l: '0.15 mg/kg (Australia, mild-moderate)' }]} />
          <div className="grid grid-cols-3 gap-2">
            <Stat label={dex.capped ? 'Dex (max 12)' : 'Dexamethasone'} value={`${dex.mg} mg`} tone={GREEN} />
            <Stat label="Racemic 2.25%" value={`${epi.racemic} mL`} tone={VIOLET} />
            <Stat label="or L-epi 1 mg/mL" value={`${epi.lepi} mL`} tone={VIOLET} />
          </div>
          <p className="text-xs text-muted-foreground">Epinephrine: 0.05 mL/kg racemic (max 0.5 mL, in saline to 3 mL) or 0.5 mL/kg L-epinephrine (max 5 mL). The Canadian statement gives every child the full 0.5 mL or 5 mL. <Cite ids={['pd-chemm-meds', 'pd-uic-epi', 'pd-cps-croup']} /></p>
        </div>
      </div>
      <div className="mt-3">
        <Slider label="Minutes since epinephrine" value={t} min={0} max={240} step={5} unit=" min" onChange={setT} />
        <Plot w={520} h={150} x={[0, 240]} y={[0, 1.15]} xTicks={[0, 60, 120, 180, 240]} xLabel="Minutes after the nebulizer" yLabel="Relief (schematic)" title="Epinephrine effect and observation window">
          {(sx, sy) => (
            <>
              <rect x={sx(120)} width={sx(240) - sx(120)} y={sy(1.1)} height={sy(0) - sy(1.1)} fill={GREEN} opacity={0.12} />
              <text x={sx(180)} y={sy(0.95)} textAnchor="middle" fontSize={11} fill="currentColor">safe to decide: 2 to 4 h</text>
              <path d={pathOf(curve, sx, sy)} fill="none" stroke={VIOLET} strokeWidth={2.5} />
              <line x1={sx(t)} x2={sx(t)} y1={sy(1.1)} y2={sy(0)} stroke={RED} strokeWidth={2} />
              <circle cx={sx(t)} cy={sy(relief(t))} r={5} fill={RED} />
            </>
          )}
        </Plot>
        <p className="text-sm" aria-live="polite">{t < 10 ? 'Working soon: onset is under 10 minutes.' : t < 120 ? 'Too early to send home: the drug is still hiding the swelling, and it wears off by 2 hours.' : 'The epinephrine is gone. If there is no stridor at rest now, dexamethasone is holding and the child can go home.'} <Cite ids={['pd-cmaj-croup', 'pd-cochrane-epi']} /></p>
      </div>
    </Frame>
  );
}

/* ───────────── Choking: order game by age and response */
type ChAge = 'infant' | 'child';
type ChResp = 'cough' | 'awake' | 'limp';
const CH: Record<ChAge, Record<ChResp, { l: string; d: string }[]>> = {
  infant: {
    cough: [
      { l: 'Look for signs of severe blockage', d: 'Weak or absent cough or cry, color change, drowsy, apnea. None here.' },
      { l: 'Let the baby cough', d: 'A strong cough beats any maneuver. Do not hit or sweep.' },
      { l: 'Keep checking, ready to act', d: 'If the cough turns weak or silent, move to back blows.' },
    ],
    awake: [
      { l: 'Confirm it is severe and send for help', d: 'No effective cough or cry: activate the emergency response.' },
      { l: '5 back blows', d: 'Face down on your forearm, head lower than the chest, heel of the hand between the shoulder blades.' },
      { l: '5 chest thrusts with the heel of one hand', d: 'Turn face up. Lower half of the breastbone. Never abdominal thrusts under 1 year.' },
      { l: 'Repeat 5 and 5', d: 'Until the object comes out or the baby goes limp.' },
    ],
    limp: [
      { l: 'Lay flat and call for help', d: 'Firm surface, emergency response activated.' },
      { l: 'Start CPR with compressions', d: 'Heel of one hand or two thumbs with hands around the chest, about 4 cm, 100 to 120 a minute.' },
      { l: 'Look in the mouth before breaths', d: 'Remove the object only if you can see it. No blind finger sweep.' },
      { l: 'Give breaths, continue CPR', d: 'Look again every time you open the airway.' },
    ],
  },
  child: {
    cough: [
      { l: 'Look for signs of severe blockage', d: 'Weak or absent cough, cannot speak, color change, drowsy, apnea. None here.' },
      { l: 'Encourage coughing', d: 'Stay close; do not interfere.' },
      { l: 'Keep checking, ready to act', d: 'If the cough turns weak or silent, move to back blows.' },
    ],
    awake: [
      { l: 'Confirm it is severe and send for help', d: 'Cannot speak or cough: activate the emergency response.' },
      { l: '5 back blows', d: 'Lean the child forward, heel of the hand between the shoulder blades. New first step in 2025.' },
      { l: '5 abdominal thrusts', d: 'Fist above the navel, below the breastbone, quick inward and upward pulls.' },
      { l: 'Repeat 5 and 5', d: 'Until the object comes out or the child becomes unresponsive.' },
    ],
    limp: [
      { l: 'Lay flat and call for help', d: 'Firm surface, emergency response activated.' },
      { l: 'Start CPR with compressions', d: 'About 5 cm deep, at least one third of the chest, 100 to 120 a minute.' },
      { l: 'Look in the mouth before breaths', d: 'Remove the object only if you can see it. No blind finger sweep.' },
      { l: 'Give breaths, continue CPR', d: 'Look again every time you open the airway.' },
    ],
  },
};
function ChokeFigure({ age, resp, step }: { age: ChAge; resp: ChResp; step: number }) {
  const mode = resp === 'awake' ? (step === 1 ? 'back' : step === 2 ? 'thrust' : 'none') : resp === 'limp' && step >= 1 ? 'cpr' : 'none';
  const skin = 'hsl(24 60% 74%)';
  const shirt = age === 'infant' ? 'hsl(200 60% 62%)' : 'hsl(150 45% 52%)';
  const hand = 'hsl(24 45% 58%)';
  const lying = resp === 'limp' || (age === 'infant' && resp === 'awake');
  return (
    <svg viewBox="0 0 300 170" className="h-auto w-full" role="img" aria-label={mode === 'back' ? 'Back blows between the shoulder blades' : mode === 'thrust' ? (age === 'infant' ? 'Chest thrusts with the heel of one hand' : 'Abdominal thrusts above the navel') : mode === 'cpr' ? 'Chest compressions' : 'Child choking'}>
      <title>Hand position for this step</title>
      {lying ? (
        <g transform={resp === 'awake' ? 'rotate(12 150 100)' : undefined}>
          <rect x={92} y={82} width={96} height={42} rx={20} fill={shirt} />
          <circle cx={214} cy={102} r={24} fill={skin} stroke="hsl(20 35% 40%)" />
          <path d="M96 96 L52 88 M96 112 L52 120" stroke={skin} strokeWidth={13} strokeLinecap="round" />
          {mode !== 'back' && <g fill="hsl(20 40% 30%)"><circle cx={222} cy={96} r={2.5} /><circle cx={222} cy={108} r={2.5} /></g>}
          {mode === 'back' && <path d="M160 40 L160 74" stroke={RED} strokeWidth={4} markerEnd="none" />}
          {mode !== 'none' && <g><rect x={146} y={50} width={26} height={34} rx={9} fill={hand} stroke="hsl(20 35% 40%)" /><path d="M159 30 v14 m-7 -7 l7 8 l7 -8" stroke={RED} strokeWidth={3} fill="none" /></g>}
        </g>
      ) : (
        <g>
          <circle cx={150} cy={36} r={22} fill={skin} stroke="hsl(20 35% 40%)" />
          <path d="M126 62 Q150 54 174 62 L170 128 H130 Z" fill={shirt} />
          <path d="M138 128 V164 M162 128 V164" stroke="hsl(222 30% 45%)" strokeWidth={14} strokeLinecap="round" />
          {mode === 'none' && resp === 'awake' && <path d="M130 72 L146 58 M170 72 L154 58" stroke={skin} strokeWidth={10} strokeLinecap="round" />}
          {mode === 'back' && <g><rect x={184} y={66} width={34} height={24} rx={9} fill={hand} stroke="hsl(20 35% 40%)" /><path d="M250 78 H226 m8 -7 l-8 7 l8 7" stroke={RED} strokeWidth={3} fill="none" /></g>}
          {mode === 'thrust' && <g><circle cx={150} cy={104} r={13} fill={hand} stroke="hsl(20 35% 40%)" /><path d="M150 146 V124 m-7 8 l7 -8 l7 8" stroke={RED} strokeWidth={3} fill="none" /></g>}
          {resp === 'cough' && <g stroke={TEAL} strokeWidth={2.5} fill="none"><path d="M176 40 q12 -4 20 -12" /><path d="M176 46 h24" /><path d="M176 52 q12 4 20 12" /></g>}
        </g>
      )}
    </svg>
  );
}
function ChokingTool() {
  const [age, setAge] = useState<ChAge>('infant');
  const [resp, setResp] = useState<ChResp>('awake');
  const [n, setN] = useState(0);
  const [miss, setMiss] = useState<number | null>(null);
  const [err, setErr] = useState(0);
  const steps = CH[age][resp];
  const reset = () => { setN(0); setMiss(null); setErr(0); };
  const order = useMemo(() => { const g = P.rng(age.length * 31 + resp.length * 7); return steps.map((_, k) => ({ k, r: g() })).sort((a, b) => a.r - b.r).map((x) => x.k); }, [steps, age, resp]);
  const done = n >= steps.length;
  return (
    <Frame id="choking" title="Choking drill, AHA/AAP 2025" sub="Pick the child, then tap the steps in order. The picture shows the hand position for the last step." src={['pd-aha-pbls2025', 'pd-aha-fbao2025']}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Segmented label="Age" value={age} onChange={(v) => { setAge(v); reset(); }} options={[{ v: 'infant', l: 'Under 1 year' }, { v: 'child', l: '1 year to puberty' }]} />
        <Segmented label="Condition" value={resp} onChange={(v) => { setResp(v); reset(); }} options={[{ v: 'cough', l: 'Strong cough' }, { v: 'awake', l: 'Silent, awake' }, { v: 'limp', l: 'Unresponsive' }]} />
      </div>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="mx-auto w-full max-w-sm"><ChokeFigure age={age} resp={resp} step={n - 1} /></div>
        <div className="min-w-0">
          <ol className="space-y-1.5">
            {steps.slice(0, n).map((x, k) => (
              <li key={x.l} className="fade-in flex gap-2 rounded-xl bg-emerald-500/10 p-2 text-sm">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">{k + 1}</span>
                <span><b>{x.l}.</b> <span className="text-muted-foreground">{x.d}</span></span>
              </li>
            ))}
          </ol>
          {!done ? (
            <div aria-live="polite">
              <div className="mb-1.5 mt-3 text-sm text-muted-foreground">Tap step {n + 1}:{miss !== null && <span className="ml-2 text-rose-600 dark:text-rose-400">not yet, something comes first</span>}</div>
              <div className="flex flex-wrap gap-2">
                {order.filter((k) => k >= n).map((k) => (
                  <button key={steps[k].l} type="button" onClick={() => { if (k === n) { setN(n + 1); setMiss(null); } else { setMiss(k); setErr(err + 1); } }}
                    className={cn('rounded-xl border px-3 py-1.5 text-left text-sm transition hover:border-primary', miss === k && 'animate-[shake_.3s] border-rose-500 bg-rose-500/10')}>{steps[k].l}</button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-3 flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-1 font-semibold">{err === 0 ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <XCircle className="h-4 w-4 text-amber-500" />} Done, {err} wrong tap{err === 1 ? '' : 's'}</span>
              <Button variant="outline" onClick={reset}><RotateCcw className="h-4 w-4" /> Again</Button>
            </div>
          )}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">What changed in 2025: children and adults start with 5 back blows; infant chest thrusts use the heel of one hand; the two-finger compression technique is gone.</p>
    </Frame>
  );
}

/* ───────────── Neck and chest film reader */
type NF = 'normal' | 'steeple' | 'thumb' | 'retro' | 'fb';
const NF_INFO: Record<NF, { hx: string; name: string; sign: string; next: string; src: string[] }> = {
  normal: { hx: 'Lateral neck, 4 years old, sore throat, looks well.', name: 'Normal lateral neck', sign: 'Thin leaf-shaped epiglottis, open vallecula, prevertebral tissue under 7 mm at C2.', next: 'No imaging diagnosis. Treat the child, not the film.', src: ['pd-fpn-neck'] },
  steeple: { hx: 'Frontal neck, 20 months old, barking cough.', name: 'Croup: steeple sign', sign: 'The subglottic air column tapers like a church steeple over the first centimeter below the cords.', next: 'Films are not needed for croup. Give dexamethasone.', src: ['pd-afp-croup2026'] },
  thumb: { hx: 'Lateral neck, 5 years old, unvaccinated, drooling.', name: 'Epiglottitis: thumbprint sign', sign: 'The epiglottis is swollen and round, like a thumb seen side-on, and the vallecula is gone.', next: 'Do not send a sick child to radiology. Airway first, in the operating room.', src: ['pd-msd-epi'] },
  retro: { hx: 'Lateral neck, 3 years old, fever, refuses to turn the head.', name: 'Retropharyngeal abscess', sign: 'Prevertebral tissue is wider than 7 mm at C2 or 14 mm at C6 (child) on a true lateral in extension and inspiration.', next: 'Contrast CT once the airway is safe, IV antibiotics, ENT.', src: ['pd-fpn-neck', 'pd-msd-rpa'] },
  fb: { hx: 'Inspiration and expiration films, 18 months old, sudden cough while eating nuts.', name: 'Foreign body with air trapping', sign: 'On expiration the blocked lung stays large and dark and the heart swings to the other side.', next: 'Rigid bronchoscopy. An expiratory view raised sensitivity from 33% to 62%; decubitus views added nothing.', src: ['pd-brown2013', 'pd-fba2024'] },
};
function LateralNeck({ thumb = false, c2 = 4, c6 = 9, labels = false, child = true }: { thumb?: boolean; c2?: number; c6?: number; labels?: boolean; child?: boolean }) {
  const mm = 2.6;
  const vx = (k: number) => 206 - Math.sin((k / 6) * Math.PI) * 9;
  const vy = (k: number) => 58 + k * 30;
  const pv = (k: number) => (k <= 2 ? c2 : k === 3 ? c2 * 0.6 + c6 * 0.4 : c6) * mm;
  const front = [0, 1, 2, 3, 4, 5, 6].map((k) => `${vx(k) - pv(k)},${vy(k) + 12}`);
  const back = [6, 5, 4, 3, 2, 1, 0].map((k) => `${vx(k)},${vy(k) + 12}`);
  return (
    <svg viewBox="0 0 300 280" className="h-auto w-full rounded-xl" role="img" aria-label="Schematic lateral neck radiograph">
      <title>Schematic lateral neck film</title>
      <rect width={300} height={280} rx={12} fill="hsl(220 25% 7%)" />
      <path d="M86 20 L232 20 L262 270 L112 270 L104 150 L60 128 Z" fill="hsl(215 10% 30%)" />
      <path d="M48 118 C80 132 120 132 150 108 L156 92 C120 104 86 104 52 100 Z" fill="hsl(210 10% 72%)" />
      {/* airway */}
      <path d="M150 40 C160 70 162 96 156 122 L150 150 C146 164 146 176 146 192 L146 270" fill="none" stroke="hsl(220 30% 4%)" strokeWidth={24} strokeLinecap="butt" />
      <path d={`M${front.join(' L')} L${back.join(' L')} Z`} fill="hsl(212 10% 48%)" />
      {[0, 1, 2, 3, 4, 5, 6].map((k) => <rect key={k} x={vx(k)} y={vy(k)} width={30} height={23} rx={4} fill="hsl(210 12% 80%)" />)}
      {[0, 1, 2, 3, 4, 5, 6].map((k) => <path key={`s${k}`} d={`M${vx(k) + 34} ${vy(k) + 12} l24 9 l-3 5 l-22 -7 Z`} fill="hsl(210 12% 66%)" />)}
      {/* hyoid and epiglottis */}
      <ellipse cx={124} cy={128} rx={9} ry={4} fill="hsl(210 12% 78%)" />
      {thumb
        ? <path d="M140 140 C132 118 140 98 154 98 C166 102 166 122 156 142 Z" fill="hsl(212 12% 66%)" />
        : <path d="M142 142 C144 124 148 110 158 102 C158 116 154 130 147 143 Z" fill="hsl(212 12% 62%)" />}
      {labels && (
        <g fontSize={11} fontWeight={600}>
          <g stroke="hsl(50 95% 60%)" strokeWidth={1.8}><line x1={vx(1) - pv(1)} x2={vx(1)} y1={vy(1) + 12} y2={vy(1) + 12} /><line x1={vx(5) - pv(5)} x2={vx(5)} y1={vy(5) + 12} y2={vy(5) + 12} /></g>
          <g fill="hsl(50 95% 65%)">
            <text x={vx(1) + 6} y={vy(1) + 16} fill="hsl(220 40% 12%)">C2</text><text x={vx(5) + 6} y={vy(5) + 16} fill="hsl(220 40% 12%)">C6</text>
            <text x={8} y={176}>{thumb ? 'swollen' : 'epiglottis'}</text>{thumb && <text x={8} y={190}>epiglottis</text>}
            <text x={8} y={250}>C2 {c2} mm{c2 > 7 ? ' wide' : ''}</text><text x={8} y={265}>C6 {c6} mm{c6 > (child ? 14 : 22) ? ' wide' : ''}</text>
          </g>
          <path d="M64 170 L140 128" stroke="hsl(50 95% 60%)" strokeWidth={1} />
        </g>
      )}
    </svg>
  );
}
function SteepleFilm({ labels }: { labels: boolean }) {
  return (
    <svg viewBox="0 0 300 280" className="h-auto w-full rounded-xl" role="img" aria-label="Schematic frontal neck radiograph with tapered subglottic air column">
      <title>Schematic frontal neck film</title>
      <rect width={300} height={280} rx={12} fill="hsl(220 25% 7%)" />
      <path d="M96 10 L204 10 L210 150 C250 166 276 190 286 270 L14 270 C24 190 50 166 90 150 Z" fill="hsl(215 10% 32%)" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => <rect key={k} x={124} y={16 + k * 32} width={52} height={24} rx={5} fill="hsl(210 12% 62%)" opacity={0.75} />)}
      <path d="M126 20 C130 60 136 88 144 104 L148 112 L152 112 L156 104 C164 88 170 60 174 20 Z" fill="hsl(220 30% 5%)" opacity={0.9} />
      <path d="M148.5 112 L147 122 C145 144 138 166 136 186 L136 270 L164 270 L164 186 C162 166 155 144 153 122 L151.5 112 Z" fill="hsl(220 30% 4%)" />
      <path d="M40 262 C44 214 74 186 112 184 L118 270 H38 Z M260 262 C256 214 226 186 188 184 L182 270 H262 Z" fill="hsl(220 30% 10%)" />
      {labels && <g fontSize={11} fontWeight={600} fill="hsl(50 95% 65%)"><path d="M212 128 L156 138" stroke="hsl(50 95% 60%)" strokeWidth={1.4} /><text x={214} y={126}>steeple:</text><text x={214} y={140}>subglottis</text></g>}
    </svg>
  );
}
function FbFilm({ labels }: { labels: boolean }) {
  const chest = (dx: number, exp: boolean) => {
    const rBase = exp ? 186 : 208; // healthy lung empties
    const shift = exp ? 13 : 2;
    return (
      <g transform={`translate(${dx} 0)`}>
        <rect x={0} y={24} width={146} height={226} rx={10} fill="hsl(215 10% 34%)" />
        {/* image left = child's right lung, blocked: stays big and dark */}
        <path d="M58 52 C32 62 18 120 14 212 Q38 200 64 208 L66 70 Z" fill="hsl(220 30% 6%)" />
        <path d={`M88 52 C114 62 ${exp ? 122 : 128} 120 ${exp ? 126 : 132} ${rBase} Q112 ${rBase - 12} ${92 + shift} ${rBase - 4} L82 70 Z`} fill={exp ? 'hsl(215 14% 22%)' : 'hsl(220 26% 10%)'} />
        <path d={`M${66 + shift} 110 C${64 + shift} 150 ${60 + shift} 190 ${66 + shift} 210 L${104 + shift} ${exp ? 196 : 206} C${112 + shift} 170 ${94 + shift} 128 ${80 + shift} 110 Z`} fill="hsl(210 12% 70%)" />
        <rect x={66 + shift / 2} y={30} width={13} height={180} rx={4} fill="hsl(210 12% 62%)" opacity={0.6} />
        {[0, 1, 2, 3, 4, 5].map((k) => <g key={k} stroke="hsl(210 12% 72%)" strokeWidth={2} fill="none" opacity={0.45}><path d={`M66 ${60 + k * 24} Q36 ${52 + k * 24} 18 ${78 + k * 24}`} /><path d={`M80 ${60 + k * 24} Q110 ${52 + k * 24} 128 ${78 + k * 24}`} /></g>)}
        <text x={73} y={18} textAnchor="middle" fontSize={12} fontWeight={700} fill="hsl(210 20% 85%)">{exp ? 'Expiration' : 'Inspiration'}</text>
      </g>
    );
  };
  return (
    <svg viewBox="0 0 304 280" className="h-auto w-full rounded-xl" role="img" aria-label="Schematic inspiratory and expiratory chest films with one lung trapping air">
      <title>Schematic paired chest films</title>
      <rect width={304} height={280} rx={12} fill="hsl(220 25% 7%)" />
      {chest(4, false)}{chest(154, true)}
      {labels && <g fontSize={11} fontWeight={600} fill="hsl(50 95% 65%)"><text x={160} y={268}>lung stays big, heart shifts</text><path d="M212 256 L190 200" stroke="hsl(50 95% 60%)" strokeWidth={1.4} /></g>}
    </svg>
  );
}
const NF_ORDER: NF[] = ['thumb', 'steeple', 'retro', 'fb', 'normal'];
function NeckFilm() {
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<NF | null>(null);
  const [c2, setC2] = useState(5);
  const [c6, setC6] = useState(12);
  const [who, setWho] = useState<'child' | 'adult'>('child');
  const cur = NF_ORDER[i];
  const info = NF_INFO[cur];
  const wide = P.prevertebralWide(c2, c6, who === 'child');
  const film = (f: NF, labels: boolean) => (f === 'steeple' ? <SteepleFilm labels={labels} /> : f === 'fb' ? <FbFilm labels={labels} /> : <LateralNeck thumb={f === 'thumb'} c2={f === 'retro' ? 15 : 4} c6={f === 'retro' ? 20 : 9} labels={labels} />);
  return (
    <Frame id="neck-film" title="Name that film: five upper airway pictures" sub="Schematic drawings. Read the history, name the film, then see the sign marked." src={['pd-chop-neck', 'pd-fpn-neck', 'pd-fba2024']}>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0">
          <div className="mx-auto max-w-xs">{film(cur, pick !== null)}</div>
          <div className="mt-2 flex items-center justify-between gap-2 text-sm">
            <span className="text-muted-foreground">Film {i + 1} of {NF_ORDER.length}</span>
            <Button variant="outline" onClick={() => { setI((i + 1) % NF_ORDER.length); setPick(null); }}>Next film</Button>
          </div>
        </div>
        <div className="min-w-0 space-y-2">
          <div className="rounded-xl border-2 border-dashed p-3 text-sm font-medium">{info.hx}</div>
          <div className="grid gap-1.5">
            {(['normal', 'steeple', 'thumb', 'retro', 'fb'] as NF[]).map((k) => (
              <button key={k} type="button" disabled={pick !== null} onClick={() => setPick(k)} className={cn('rounded-xl border px-3 py-1.5 text-left text-sm transition', pick === null && 'hover:border-primary hover:bg-primary/5', pick !== null && k === cur && 'border-emerald-500 bg-emerald-500/10', pick === k && k !== cur && 'border-rose-500 bg-rose-500/10')}>{NF_INFO[k].name}</button>
            ))}
          </div>
          {pick && <Verdict tone={pick === cur ? 'ok' : 'warn'} title={pick === cur ? `Right: ${info.name}` : `It is ${info.name}`}>{info.sign} {info.next} <Cite ids={info.src} /></Verdict>}
        </div>
      </div>
      <div className="mt-4 rounded-xl border p-3">
        <div className="mb-2 text-sm font-semibold">Measure the prevertebral tissue yourself</div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="mx-auto w-full max-w-[240px]"><LateralNeck c2={c2} c6={c6} labels child={who === 'child'} /></div>
          <div className="min-w-0 space-y-3">
            <Segmented label="Patient" value={who} onChange={setWho} options={[{ v: 'child', l: 'Child' }, { v: 'adult', l: 'Adult' }]} />
            <Slider label="Width at C2" value={c2} min={2} max={18} unit=" mm" onChange={setC2} hint="Upper limit 7 mm, child and adult" />
            <Slider label="Width at C6" value={c6} min={5} max={28} unit=" mm" onChange={setC6} hint={`Upper limit ${who === 'child' ? 14 : 22} mm`} />
            <Verdict tone={wide.c2 || wide.c6 ? 'stop' : 'ok'} title={wide.c2 || wide.c6 ? `Too wide at ${[wide.c2 && 'C2', wide.c6 && 'C6'].filter(Boolean).join(' and ')}` : 'Within limits'}>Quick rule: about half a vertebral body at C2 and one body at C6. Crying, expiration, rotation or poor extension widens it falsely, so repeat the view before you call it.</Verdict>
          </div>
        </div>
      </div>
    </Frame>
  );
}

/* PEDS-PART-3 */

export const TOOLS_PEDS: Record<string, () => ReactElement> = {
  'bronchiolitis-path': () => <BronchPath />,
  'hfnc-peds': () => <HfncPeds />,
  'rsv-shield': () => <RsvShield />,
  'airway-poiseuille': () => <AirwayPoiseuille />,
  'stridor-map': () => <StridorMap />,
  'westley': () => <WestleyTool />,
  'choking': () => <ChokingTool />,
  'neck-film': () => <NeckFilm />,
};
