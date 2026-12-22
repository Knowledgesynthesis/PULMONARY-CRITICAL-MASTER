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
  const skin = `rgb(${Math.round(240 - 78 * blue)} ${Math.round(200 - 24 * blue)} ${Math.round(172 + 40 * blue)})`;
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
          {s.flaring && <text x={210} y={126}>nasal flaring</text>}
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

/* ═════════════════════════ PEDIATRIC RESPIRATORY FAILURE */

/* ───────────── Vital signs by age, distress versus failure */
const ageText = (mo: number) => (mo < 1 ? 'newborn' : mo < 24 ? `${mo} months` : `${Math.floor(mo / 12)} y${mo % 12 ? ` ${mo % 12} mo` : ''}`);
const BAND_FROM = [0, 1 / 12, 1, 3, 6, 13, 18];
const bandX = (ageY: number) => {
  const k = Math.max(0, Math.min(5, BAND_FROM.findIndex((v, j) => ageY >= v && ageY < BAND_FROM[j + 1])));
  return k + P.clamp((ageY - BAND_FROM[k]) / (BAND_FROM[k + 1] - BAND_FROM[k]), 0.08, 0.92);
};
const BAND_SHORT = ['Newborn', '1-12 mo', '1-2 y', '3-5 y', '6-12 y', '13-17 y'];
function BandStrip({ k, value, ageY, max, unit, title, color }: { k: 'rr' | 'hr' | 'sbp'; value: number; ageY: number; max: number; unit: string; title: string; color: string }) {
  const W = 340; const H = 128; const L = 34; const B = 20; const T = 16;
  const cw = (W - L - 6) / 6;
  const y = (v: number) => H - B - (P.clamp(v, 0, max) / max) * (H - B - T);
  const b = P.vitalBand(ageY)[k];
  const out = value < b[0] || value > b[1];
  const lowBp = (j: number) => P.hypotension([0, 0.5, 1.5, 4, 8, 15][j]);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${title}: ${value} ${unit}, normal for age ${b[0]} to ${b[1]}`}>
      <text x={L} y={11} fontSize={11} fontWeight={600} fill="currentColor">{title}, {unit}</text>
      {[0, 0.5, 1].map((f) => (
        <g key={f} className="text-muted-foreground">
          <line x1={L} x2={W - 6} y1={y(max * f)} y2={y(max * f)} stroke="currentColor" strokeOpacity={0.15} />
          <text x={L - 4} y={y(max * f) + 3} fontSize={10} textAnchor="end" fill="currentColor">{max * f}</text>
        </g>
      ))}
      {P.VITALS.map((v, j) => (
        <g key={v.label}>
          <rect x={L + j * cw + 1.5} width={cw - 3} y={y(v[k][1])} height={y(v[k][0]) - y(v[k][1])} rx={4} fill={color} opacity={v.label === P.vitalBand(ageY).label ? 0.55 : 0.2} />
          {k === 'sbp' && <line x1={L + j * cw + 1.5} x2={L + (j + 1) * cw - 1.5} y1={y(lowBp(j))} y2={y(lowBp(j))} stroke={RED} strokeWidth={1.6} strokeDasharray="3 2" />}
          <text x={L + (j + 0.5) * cw} y={H - 6} fontSize={9} textAnchor="middle" fill="currentColor" className="text-muted-foreground">{BAND_SHORT[j]}</text>
        </g>
      ))}
      <circle cx={L + bandX(ageY) * cw} cy={y(value)} r={6} fill={out ? RED : GREEN} stroke="hsl(var(--background))" strokeWidth={2} />
    </svg>
  );
}
type VState = { mo: number; rr: number; hr: number; sbp: number; effort: 0 | 1 | 2 | 3; mental: P.VitalsIn['mental']; air: P.VitalsIn['airEntry']; spo2: number };
const V_PRE: Record<'well' | 'distress' | 'failure' | 'shock', VState> = {
  well: { mo: 50, rr: 24, hr: 98, sbp: 98, effort: 0, mental: 'alert', air: 'good', spo2: 98 },
  distress: { mo: 30, rr: 58, hr: 158, sbp: 100, effort: 2, mental: 'agitated', air: 'good', spo2: 93 },
  failure: { mo: 30, rr: 18, hr: 172, sbp: 92, effort: 2, mental: 'drowsy', air: 'poor', spo2: 86 },
  shock: { mo: 96, rr: 38, hr: 162, sbp: 80, effort: 1, mental: 'drowsy', air: 'good', spo2: 95 },
};
function PedsVitals() {
  const [s, setS] = useState<VState>(V_PRE.distress);
  const set = <K extends keyof VState>(k: K, v: VState[K]) => setS((p) => ({ ...p, [k]: v }));
  const ageY = s.mo / 12;
  const r = P.respState({ ageY, rr: s.rr, hr: s.hr, sbp: s.sbp, effort: s.effort, mental: s.mental, airEntry: s.air, spo2OnO2: s.spo2 });
  const low = P.hypotension(ageY);
  const hypo = s.sbp < low;
  const pos = r.state === 'normal' ? 40 : r.state === 'distress' ? 150 : 260;
  return (
    <Frame id="peds-vitals" title="Normal for whom? Vital signs by age, and distress versus failure" sub="Shaded bars are awake ranges for each age; the dot is your patient. The red dashes mark hypotension." src={['pd-rc-vitals', 'pd-chemm-pals', 'pd-rc-resp', 'pd-fleming']}>
      <Chips label="Patients" onPick={(k) => setS(V_PRE[k])} items={[{ v: 'well', l: 'Well, 4 y' }, { v: 'distress', l: 'Working hard, 2 y' }, { v: 'failure', l: 'Gone quiet, 2 y' }, { v: 'shock', l: 'Pneumonia and shock, 8 y' }]} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <BandStrip k="rr" value={s.rr} ageY={ageY} max={90} unit="breaths/min" title="Respiratory rate" color={TEAL} />
          <BandStrip k="hr" value={s.hr} ageY={ageY} max={220} unit="beats/min" title="Heart rate" color={VIOLET} />
          <BandStrip k="sbp" value={s.sbp} ageY={ageY} max={150} unit="mmHg" title="Systolic pressure" color={BLUE} />
        </div>
        <div className="min-w-0 space-y-3">
          <Slider label="Age" value={s.mo} min={0} max={215} unit=" mo" onChange={(v) => set('mo', v)} hint={`${ageText(s.mo)}: ${P.vitalBand(ageY).label}`} />
          <div className="grid grid-cols-2 gap-3">
            <Slider label="RR" value={s.rr} min={6} max={90} unit="/min" onChange={(v) => set('rr', v)} />
            <Slider label="HR" value={s.hr} min={40} max={220} unit="/min" onChange={(v) => set('hr', v)} />
            <Slider label="Systolic" value={s.sbp} min={40} max={150} unit=" mmHg" onChange={(v) => set('sbp', v)} />
            <Slider label="SpO2 on oxygen" value={s.spo2} min={70} max={100} unit="%" onChange={(v) => set('spo2', v)} />
          </div>
          <Segmented label="Work of breathing" value={String(s.effort) as '0' | '1' | '2' | '3'} onChange={(v) => set('effort', Number(v) as VState['effort'])} options={[{ v: '0', l: 'None' }, { v: '1', l: 'Mild' }, { v: '2', l: 'Moderate' }, { v: '3', l: 'Severe' }]} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Segmented label="Mental state" value={s.mental} onChange={(v) => set('mental', v)} options={[{ v: 'alert', l: 'Alert' }, { v: 'agitated', l: 'Agitated' }, { v: 'drowsy', l: 'Drowsy' }]} />
            <Segmented label="Air entry" value={s.air} onChange={(v) => set('air', v)} options={[{ v: 'good', l: 'Good' }, { v: 'poor', l: 'Poor' }]} />
          </div>
          <svg viewBox="0 0 320 54" className="h-auto w-full" role="img" aria-label={`State: ${r.state}`}>
            {[{ l: 'Normal', c: GREEN, x: 4 }, { l: 'Distress', c: AMBER, x: 108 }, { l: 'Failure', c: RED, x: 212 }].map((z) => (
              <g key={z.l}><rect x={z.x} y={20} width={104} height={18} rx={6} fill={z.c} opacity={0.35} /><text x={z.x + 52} y={33} fontSize={11} fontWeight={600} textAnchor="middle" fill="currentColor">{z.l}</text></g>
            ))}
            <path d={`M${pos + 16} 16 l-7 -11 h14 Z`} fill="currentColor" style={{ transition: 'all .4s' }} />
            <text x={316} y={51} fontSize={10} textAnchor="end" fill="currentColor" className="text-muted-foreground">next: arrest</text>
          </svg>
          <Verdict tone={r.state === 'normal' ? 'ok' : r.state === 'distress' ? 'warn' : 'stop'} title={r.state === 'normal' ? 'Normal breathing for age' : r.state === 'distress' ? 'Respiratory distress: compensating' : 'Respiratory failure: act now'}>
            {r.why.join('. ')}. {r.state === 'distress' ? 'Position, oxygen, treat the cause, recheck often.' : r.state === 'failure' ? 'Open the airway, support each breath with bag and mask, call the airway team.' : ''}
          </Verdict>
          <Verdict tone={hypo ? 'stop' : 'info'} title={hypo ? `Hypotension: under ${low} mmHg` : `Hypotension starts under ${low} mmHg at this age`}>
            {ageY >= 1 && ageY < 11 ? `70 + 2 x ${Math.floor(ageY)} = ${low}. ` : ''}{hypo ? 'Shock with failed compensation: this is late.' : 'A normal pressure does not exclude shock; look at heart rate and capillary refill.'}
          </Verdict>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── PALICC-2 engine */
type PdState = P.PardsIn & { days: boolean; opacity: boolean; heart: boolean };
const PD_BASE: PdState = { support: 'imv', map: 18, fio2: 0.7, useAbg: true, pao2: 63, spo2: 91, ageY: 5, flow: 28, weightKg: 18, days: true, opacity: true, heart: true };
const PD_PRE: Record<'severe' | 'mask' | 'hfnc' | 'flat', PdState> = {
  severe: PD_BASE,
  mask: { ...PD_BASE, support: 'mask', map: 8, fio2: 0.6, useAbg: false, spo2: 91, ageY: 3, weightKg: 14 },
  hfnc: { ...PD_BASE, support: 'nasal', fio2: 0.5, useAbg: false, spo2: 94, ageY: 3, weightKg: 14, flow: 28 },
  flat: { ...PD_BASE, map: 12, fio2: 0.5, useAbg: false, spo2: 99, ageY: 8, weightKg: 25 },
};
const PD_LADDER: { id: string; l: string; hit: P.PardsCat[]; c: string }[] = [
  { id: 'risk', l: 'At risk', hit: ['risk'], c: 'hsl(200 70% 50%)' },
  { id: 'possible', l: 'Possible', hit: ['possible'], c: AMBER },
  { id: 'mm', l: 'Mild/moderate', hit: ['mildmod', 'niv-mildmod'], c: 'hsl(22 90% 52%)' },
  { id: 'severe', l: 'Severe', hit: ['severe', 'niv-severe'], c: RED },
];
function PardsMap({ s, o }: { s: PdState; o: P.PardsOut }) {
  const abg = s.useAbg;
  const xr: [number, number] = abg ? [30, 200] : [75, 100];
  const xv = P.clamp(abg ? s.pao2 : s.spo2, xr[0], xr[1]);
  const xTicks = abg ? [40, 80, 120, 160, 200] : [75, 80, 85, 90, 97];
  const xLabel = abg ? 'PaO2 (mmHg)' : 'SpO2 (%)';
  if (s.support === 'low') {
    const need = P.riskFlow(s.ageY);
    const v = P.r1(s.fio2 * s.flow);
    return (
      <Plot x={[0, 18]} y={[0, 12]} xTicks={[1, 5, 10, 17]} yTicks={[0, 2, 4, 6, 8, 12]} xLabel="Age (years)" yLabel="FiO2 x flow (L/min)" title="Oxygen flow that marks risk, by age" h={230}>
        {(sx, sy) => (
          <>
            <path d={`M${sx(0)},${sy(2)} H${sx(1)} V${sy(4)} H${sx(6)} V${sy(6)} H${sx(11)} V${sy(8)} H${sx(18)} V${sy(12)} H${sx(0)} Z`} fill={BLUE} opacity={0.2} />
            <text x={sx(3)} y={sy(10)} fontSize={11} fontWeight={600} fill="currentColor">at risk</text>
            <circle cx={sx(P.clamp(s.ageY, 0, 18))} cy={sy(P.clamp(v, 0, 12))} r={7} fill={v >= need ? RED : GREEN} stroke="hsl(var(--background))" strokeWidth={2} />
          </>
        )}
      </Plot>
    );
  }
  const imv = s.support === 'imv';
  const top = imv ? 30 : 1;
  const cuts = imv ? (abg ? [4, 16] : [5, 12]) : abg ? [300, 100] : [250, 150];
  const yAt = (cut: number, x: number) => P.clamp(imv ? (cut * x) / 100 : x / cut, 0, top);
  const xs = Array.from({ length: 41 }, (_, k) => xr[0] + ((xr[1] - xr[0]) * k) / 40);
  const lo = xs.map((x) => [x, yAt(cuts[0], x)] as [number, number]);
  const hi = xs.map((x) => [x, yAt(cuts[1], x)] as [number, number]);
  const yv = P.clamp(imv ? s.map * s.fio2 : s.fio2, 0, top);
  const name = imv ? (abg ? 'OI' : 'OSI') : abg ? 'P/F' : 'S/F';
  return (
    <Plot x={xr} y={[0, top]} xTicks={xTicks} yTicks={imv ? [0, 5, 10, 15, 20, 25, 30] : [0.2, 0.4, 0.6, 0.8, 1]} xLabel={xLabel} yLabel={imv ? 'Mean airway pressure x FiO2' : 'FiO2'} title={`${name} severity map`} h={250}>
      {(sx, sy) => (
        <>
          <path d={`${pathOf(lo, sx, sy)} ${pathOf([...hi].reverse(), sx, sy).replace('M', 'L')} Z`} fill="hsl(22 90% 52%)" opacity={0.22} />
          <path d={`${pathOf(hi, sx, sy)} L${sx(xr[1])},${sy(top)} L${sx(xr[0])},${sy(top)} Z`} fill={RED} opacity={0.2} />
          <path d={pathOf(lo, sx, sy)} fill="none" stroke="hsl(22 90% 52%)" strokeWidth={2} />
          <path d={pathOf(hi, sx, sy)} fill="none" stroke={RED} strokeWidth={2} />
          {!abg && <rect x={sx(97)} y={sy(top)} width={sx(100) - sx(97)} height={sy(0) - sy(top)} fill="currentColor" opacity={0.18} />}
          <text x={sx(xr[0]) + 6} y={sy(top) + 14} fontSize={11} fontWeight={600} fill="currentColor">{name} {imv ? 'at or over' : 'at or under'} {cuts[1]}: severe</text>
          <text x={sx(xr[1]) - 6} y={sy(yAt(cuts[0], xr[1])) + 14} fontSize={11} textAnchor="end" fill="currentColor">{name} {cuts[0]}</text>
          <circle cx={sx(xv)} cy={sy(yv)} r={7} fill={o.cat === 'invalid' ? 'hsl(0 0% 50%)' : BLUE} stroke="hsl(var(--background))" strokeWidth={2} />
        </>
      )}
    </Plot>
  );
}
function PardsTool() {
  const [s, setS] = useState<PdState>(PD_PRE.severe);
  const set = <K extends keyof PdState>(k: K, v: PdState[K]) => setS((p) => ({ ...p, [k]: v }));
  const o = P.pards(s);
  const gate = s.days && s.opacity && s.heart;
  const active = o.cat !== 'none' && o.cat !== 'invalid';
  const full = o.cat === 'severe' || o.cat === 'mildmod' || o.cat === 'niv-severe' || o.cat === 'niv-mildmod' || o.cat === 'possible';
  const severe = o.cat === 'severe' || o.cat === 'niv-severe';
  const label: Record<P.PardsCat, string> = { severe: 'Severe PARDS', mildmod: 'Mild/moderate PARDS', 'niv-severe': 'Severe NIV-PARDS', 'niv-mildmod': 'Mild/moderate NIV-PARDS', possible: 'Possible PARDS', risk: 'At risk for PARDS', none: 'Threshold not met', invalid: 'SpO2 too high to use' };
  return (
    <Frame id="pards" title="PALICC-2 engine: is this pediatric ARDS, and how bad?" sub="Pick the support; the right index follows. The map shows the line you crossed." src={['pd-palicc2', 'pd-ardsnet']}>
      <Chips label="Patients" onPick={(k) => setS(PD_PRE[k])} items={[{ v: 'severe', l: 'Intubated, OI 20' }, { v: 'mask', l: 'Face mask' }, { v: 'hfnc', l: 'High flow' }, { v: 'flat', l: 'SpO2 99% trap' }]} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Segmented label="Support" value={s.support} onChange={(v) => set('support', v)} options={[{ v: 'imv', l: 'Ventilator' }, { v: 'mask', l: 'Face mask' }, { v: 'nasal', l: 'Nasal / HFNC' }, { v: 'low', l: 'Low flow' }]} />
          <div className="grid grid-cols-2 gap-3">
            <Slider label="Age" value={s.ageY} min={0} max={17} unit=" y" onChange={(v) => set('ageY', v)} />
            <Slider label="FiO2" value={s.fio2} min={0.21} max={1} step={0.01} onChange={(v) => set('fio2', v)} />
            {s.support === 'imv' && <Slider label="Mean airway pressure" value={s.map} min={5} max={35} unit=" cm H2O" onChange={(v) => set('map', v)} />}
            {s.support === 'mask' && <Slider label="CPAP or PEEP" value={Math.min(s.map, 15)} min={3} max={15} unit=" cm H2O" onChange={(v) => set('map', v)} />}
            {(s.support === 'nasal' || s.support === 'low') && <Slider label="Flow" value={s.flow} min={1} max={60} unit=" L/min" onChange={(v) => set('flow', v)} />}
            {s.support === 'nasal' && <Slider label="Weight" value={s.weightKg} min={3} max={80} unit=" kg" onChange={(v) => set('weightKg', v)} />}
            {s.support !== 'low' && (s.useAbg
              ? <Slider label="PaO2" value={s.pao2} min={30} max={200} unit=" mmHg" onChange={(v) => set('pao2', v)} />
              : <Slider label="SpO2" value={s.spo2} min={75} max={100} unit="%" onChange={(v) => set('spo2', v)} />)}
          </div>
          {s.support !== 'low' && <Toggle label="Arterial gas available" on={s.useAbg} onChange={(v) => set('useAbg', v)} hint="Off: uses SpO2, valid at 97% or less" />}
          <div className="grid gap-2">
            <Toggle label="Within 7 days of an insult" on={s.days} onChange={(v) => set('days', v)} />
            <Toggle label="New opacity, one or both lungs" on={s.opacity} onChange={(v) => set('opacity', v)} />
            <Toggle label="Not explained by heart failure or fluid" on={s.heart} onChange={(v) => set('heart', v)} />
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <PardsMap s={s} o={o} />
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" aria-hidden>
            {PD_LADDER.map((z) => {
              const on = z.hit.includes(o.cat);
              return <div key={z.id} className={cn('rounded-lg border px-1 py-1.5 text-center text-xs font-semibold transition', on ? 'text-white' : 'text-muted-foreground')} style={on ? { background: z.c, borderColor: z.c } : undefined}>{z.l}</div>;
            })}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Stat label={o.metric} value={o.metric === 'SpO2' ? `${o.value}%` : o.value} tone={severe ? RED : undefined} />
            <Stat label="PEEP floor for this FiO2" value={`${P.lowPeep(s.fio2)} cm H2O`} />
          </div>
          <Verdict tone={!gate && full ? 'info' : severe ? 'stop' : full ? 'warn' : o.cat === 'invalid' ? 'info' : active ? 'warn' : 'ok'} title={!gate && full ? 'Oxygenation fits, but the definition does not' : label[o.cat]}>
            {o.line} {!gate && full ? `Missing: ${[!s.days && 'timing', !s.opacity && 'new opacity', !s.heart && 'heart failure or fluid overload explains it'].filter(Boolean).join(', ')}.` : ''}
          </Verdict>
          <Panel title="Targets">
            <ul className="space-y-0.5">
              <li>Tidal volume 6 to 8 mL/kg; 4 to 6 if pressures stay high</li>
              <li>Plateau 28 or less (32 with a stiff chest wall), driving pressure 15 or less</li>
              <li>{severe ? 'SpO2: under 92% accepted once PEEP is optimized, not under 88%' : 'SpO2 92 to 97%'}; pH 7.20 or more</li>
              <li>{s.support === 'mask' || s.support === 'nasal' ? 'Worse within 6 hours: intubate' : s.support === 'imv' ? 'Grade severity after 4 hours, then follow the trend daily' : 'Recheck when flow or FiO2 rises'}</li>
            </ul>
          </Panel>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── First ventilator settings */
type VtState = { kg: number; ageY: number; lung: P.LungType; vt: number; rate: number; ti: number; peep: number; fio2: number; paco2: number; ph: number };
const VT_PRE: Record<'normal' | 'pards' | 'asthma' | 'stack', VtState> = {
  normal: { kg: 16, ageY: 4, lung: 'normal', vt: 7, rate: 22, ti: 0.8, peep: 5, fio2: 0.3, paco2: 40, ph: 7.39 },
  pards: { kg: 14, ageY: 3, lung: 'pards', vt: 6, rate: 30, ti: 0.7, peep: 10, fio2: 0.6, paco2: 56, ph: 7.27 },
  asthma: { kg: 20, ageY: 6, lung: 'obstructive', vt: 7, rate: 12, ti: 0.9, peep: 5, fio2: 0.5, paco2: 72, ph: 7.22 },
  stack: { kg: 20, ageY: 6, lung: 'obstructive', vt: 10, rate: 36, ti: 0.9, peep: 5, fio2: 0.5, paco2: 80, ph: 7.16 },
};
function PedsVent() {
  const [s, setS] = useState<VtState>(VT_PRE.pards);
  const set = <K extends keyof VtState>(k: K, v: VtState[K]) => setS((p) => ({ ...p, [k]: v }));
  const v: P.VentSet = { vtKg: s.vt, rate: s.rate, ti: s.ti, peep: s.peep };
  const m = P.ventMech(s.lung, v);
  const pts = P.ventVolume(s.lung, v);
  const lim = P.LUNG_LIMITS[s.lung];
  const floor = s.lung === 'pards' ? P.lowPeep(s.fio2) : 3;
  const traps = m.autoPeep >= 2;
  const vMax = Math.max(12, Math.ceil((m.trapped + s.vt) / 4) * 4);
  const ok = [
    { ok: s.vt <= (s.lung === 'pards' ? 8 : 10), t: `Tidal volume ${s.vt} mL/kg (limit ${s.lung === 'pards' ? 8 : 10})` },
    { ok: m.plat <= lim.plat, t: `Plateau ${m.plat} cm H2O (limit ${lim.plat})` },
    { ok: m.dp <= lim.dp, t: `Driving pressure ${m.dp} cm H2O (limit ${lim.dp})` },
    { ok: s.peep >= floor, t: `PEEP ${s.peep} cm H2O (at least ${floor}${s.lung === 'pards' ? ` at FiO2 ${s.fio2.toFixed(2)}` : ''})` },
    { ok: !traps, t: traps ? `Expiration too short: ${m.autoPeep} cm H2O trapped` : `Lung empties before the next breath (${m.emptied}%)` },
  ];
  const newRate = P.rateForCo2(s.rate, s.paco2, s.lung === 'normal' ? 40 : 55);
  const gas = s.ph < 7.2
    ? s.lung === 'obstructive'
      ? { tone: 'stop' as const, t: traps ? 'Slow down, not up' : 'Under 7.20 with full emptying', b: traps ? 'Trapped gas is dead space. A lower rate or a shorter inspiration lets the lung empty and often lowers CO2.' : 'Treat the bronchospasm harder. A small rise in rate is possible only while expiratory flow still reaches zero.' }
      : { tone: 'warn' as const, t: `Raise the rate to about ${newRate}/min`, b: `Same tidal volume. New rate = ${s.rate} x ${s.paco2} / ${s.lung === 'normal' ? 40 : 55} (CO2 falls in proportion to minute ventilation).` }
    : s.lung === 'normal' && (s.paco2 < 35 || s.paco2 > 45)
      ? { tone: 'warn' as const, t: `Set the rate near ${newRate}/min`, b: 'Healthy lungs: aim for PaCO2 35 to 45 mmHg.' }
      : { tone: 'ok' as const, t: s.paco2 > 45 ? 'Accept this CO2' : 'Gas in range', b: s.paco2 > 45 ? 'pH is 7.20 or more. Protecting the lung matters more than a normal PaCO2.' : 'No change needed.' };
  return (
    <Frame id="peds-vent" title="First ventilator settings for a child" sub="Choose the lung, set the breath, and read the pressures and the time to empty. One-compartment model with fixed compliance and time constant per lung type." src={['pd-palicc2', 'pd-pemvecc', 'pd-ett', 'pd-ardsnet']}>
      <Chips label="Start from" onPick={(k) => setS(VT_PRE[k])} items={[{ v: 'normal', l: 'Healthy lungs' }, { v: 'pards', l: 'PARDS' }, { v: 'asthma', l: 'Asthma, set well' }, { v: 'stack', l: 'Asthma, breath stacking' }]} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Segmented label="Lung" value={s.lung} onChange={(x) => set('lung', x)} options={[{ v: 'normal', l: 'Normal' }, { v: 'pards', l: 'PARDS' }, { v: 'obstructive', l: 'Obstructive' }]} />
          <div className="grid grid-cols-2 gap-3">
            <Slider label="Weight" value={s.kg} min={3} max={70} unit=" kg" onChange={(x) => set('kg', x)} />
            <Slider label="Age" value={s.ageY} min={0} max={17} unit=" y" onChange={(x) => set('ageY', x)} />
            <Slider label="Tidal volume" value={s.vt} min={4} max={14} step={0.5} unit=" mL/kg" onChange={(x) => set('vt', x)} />
            <Slider label="Rate" value={s.rate} min={8} max={60} unit="/min" onChange={(x) => set('rate', x)} />
            <Slider label="Inspiratory time" value={s.ti} min={0.3} max={1.5} step={0.1} unit=" s" onChange={(x) => set('ti', x)} />
            <Slider label="PEEP" value={s.peep} min={0} max={18} unit=" cm H2O" onChange={(x) => set('peep', x)} />
            <Slider label="FiO2" value={s.fio2} min={0.21} max={1} step={0.01} onChange={(x) => set('fio2', x)} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Tidal volume" value={`${Math.round(s.vt * s.kg)} mL`} />
            <Stat label="I:E" value={`1:${m.ie}`} />
            <Stat label="Cuffed tube" value={s.ageY >= 1 ? `${P.cuffedTube(Math.min(s.ageY, 12)).toFixed(1)}${s.ageY > 12 ? '+' : ''} mm` : '3.5 mm'} />
          </div>
          <p className="text-xs text-muted-foreground">Tube: 3.5 + age/4 (1 to 12 years); under 1 year start near 3.5 mm, with half a size smaller open. Spontaneous rate at this age is {P.vitalBand(s.ageY).rr.join(' to ')}/min. Weight means predicted or ideal weight.</p>
        </div>
        <div className="min-w-0 space-y-3">
          <Plot x={[0, P.r1(2 * m.cycle)]} y={[0, vMax]} xTicks={[0, P.r1(m.cycle), P.r1(2 * m.cycle)]} yTicks={[0, vMax / 2, vMax]} xLabel="Time (s)" yLabel="mL/kg above rest" title="Lung volume over two breaths" h={190}>
            {(sx, sy) => (
              <>
                {m.trapped > 0.2 && <rect x={sx(0)} y={sy(m.trapped)} width={sx(2 * m.cycle) - sx(0)} height={sy(0) - sy(m.trapped)} fill={RED} opacity={0.18} />}
                <path d={pathOf(pts, sx, sy)} fill="none" stroke={BLUE} strokeWidth={2.4} />
                {m.trapped > 0.2 && <text x={sx(0) + 6} y={m.trapped > vMax / 8 ? sy(m.trapped / 2) + 4 : sy(m.trapped) - 5} fontSize={11} fontWeight={600} fill={RED}>trapped {m.trapped} mL/kg</text>}
              </>
            )}
          </Plot>
          <svg viewBox="0 0 340 62" className="h-auto w-full" role="img" aria-label={`Plateau ${m.plat} cm H2O made of PEEP ${s.peep}, trapped pressure ${m.autoPeep} and driving pressure ${m.dp}`}>
            {(() => {
              const k = 300 / 50; const w = (a: number) => P.clamp(a, 0, 50) * k;
              const p1 = w(s.peep); const p2 = Math.min(300 - p1, w(m.autoPeep)); const p3 = Math.min(300 - p1 - p2, w(m.dp));
              return (
                <g transform="translate(20 0)">
                  <rect x={0} y={20} width={300} height={18} rx={4} fill="currentColor" opacity={0.08} />
                  <rect x={0} y={20} width={p1} height={18} fill={BLUE} opacity={0.75} />
                  <rect x={p1} y={20} width={p2} height={18} fill={RED} opacity={0.75} />
                  <rect x={p1 + p2} y={20} width={p3} height={18} fill={TEAL} opacity={0.75} />
                  <line x1={w(lim.plat)} x2={w(lim.plat)} y1={14} y2={44} stroke={RED} strokeWidth={2} strokeDasharray="4 2" />
                  <text x={w(lim.plat)} y={11} fontSize={10} textAnchor="middle" fill="currentColor">limit {lim.plat}</text>
                  <text x={0} y={57} fontSize={10} fill="currentColor"><tspan fill={BLUE} fontWeight={700}>PEEP {s.peep}</tspan> + <tspan fill={RED} fontWeight={700}>trapped {m.autoPeep}</tspan> + <tspan fill={TEAL} fontWeight={700}>driving {m.dp}</tspan> = plateau {m.plat}</text>
                  <text x={300} y={11} fontSize={10} textAnchor="end" fill="currentColor" className="text-muted-foreground">cm H2O</text>
                </g>
              );
            })()}
          </svg>
          <ul className="space-y-1">{ok.map((c, i) => <Crit key={i} ok={c.ok}>{c.t}</Crit>)}</ul>
          <div className="grid grid-cols-2 gap-3">
            <Slider label="First gas: PaCO2" value={s.paco2} min={25} max={110} unit=" mmHg" onChange={(x) => set('paco2', x)} />
            <Slider label="First gas: pH" value={s.ph} min={6.9} max={7.55} step={0.01} onChange={(x) => set('ph', x)} />
          </div>
          <Verdict tone={ok.every((c) => c.ok) ? gas.tone : 'stop'} title={ok.every((c) => c.ok) ? gas.t : 'Fix the breath first'}>
            {ok.every((c) => c.ok) ? gas.b : `${ok.filter((c) => !c.ok).map((c) => c.t).join('. ')}. ${traps ? 'Lower the rate or shorten inspiration.' : m.dp > lim.dp || m.plat > lim.plat ? 'Lower tidal volume.' : s.peep < floor ? 'Raise PEEP.' : 'Lower tidal volume.'}`}
          </Verdict>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── Support simulator: one child, 30 hours */
const SIM_ORDER: P.SimSupport[] = ['nc', 'hfnc', 'cpap', 'bipap', 'imv'];
const SIM_H = 2;
const SIM_END = 30;
function simAdvice(p: P.SimPoint, hrsOnMask: number): { tone: Tone; t: string; b: string } {
  if (p.support !== 'imv' && p.fatigue > 45) return { tone: 'stop', t: 'He is tiring: the rate fell and nothing got better', b: 'Exhaustion is failure. Intubate now, in control, with oxygen and a plan.' };
  if (p.support !== 'imv' && p.spo2 < 88) return { tone: 'stop', t: `SpO2 ${p.spo2}%: raise FiO2 and step up support`, b: 'More oxygen alone does not open collapsed lung; pressure does.' };
  if ((p.support === 'cpap' || p.support === 'bipap') && p.wob > 55 && hrsOnMask >= 4) return { tone: 'stop', t: 'The mask trial has failed', b: 'Still working hard after 4 to 6 hours on a mask: PALICC-2 says intubate.' };
  if (p.wob > 55 && p.support !== 'imv') return { tone: 'warn', t: 'Working too hard for this support', b: 'He can hold this for a few hours only. Go up one step before he tires.' };
  if (p.sf <= 250 && p.support === 'hfnc') return { tone: 'warn', t: `S/F ${p.sf}: possible PARDS`, b: 'High flow at 1.5 L/kg/min or more with S/F 250 or less. Watch hourly; CPAP is the next step.' };
  if (p.support === 'imv' && p.h > 0) return { tone: 'info', t: 'The ventilator carries the work', b: 'Use 6 to 8 mL/kg, plateau 28 or less, and test readiness to extubate each day.' };
  if (p.wob < 15 && p.support !== 'nc') return { tone: 'ok', t: 'Time to step down', b: 'Little work left: lower FiO2 first, then the support.' };
  if (p.spo2 > 97 && p.fio2 > 0.25) return { tone: 'info', t: 'More oxygen than needed', b: 'Turn FiO2 down until SpO2 is 92 to 97%.' };
  return { tone: 'ok', t: 'Holding', b: 'Effort and saturation are acceptable. Recheck in 2 hours.' };
}
function PedsSupportSim() {
  const [course, setCourse] = useState<P.SimCourse>('moderate');
  const [support, setSupport] = useState<P.SimSupport>('nc');
  const [fio2, setFio2] = useState(0.3);
  const [log, setLog] = useState<P.SimPoint[]>(() => [P.simStep('moderate', 0, 'nc', 0.3, 0)]);
  const last = log[log.length - 1];
  const now = P.simStep(course, last.h, support, fio2, last.fatigue);
  const cur = { ...now, fatigue: last.fatigue };
  const restart = (c: P.SimCourse) => { setCourse(c); setSupport('nc'); setFio2(0.3); setLog([P.simStep(c, 0, 'nc', 0.3, 0)]); };
  const step = () => { if (last.h < SIM_END) setLog((l) => [...l, P.simStep(course, l[l.length - 1].h + SIM_H, support, fio2, l[l.length - 1].fatigue)]); };
  let onMask = 0;
  for (let k = log.length - 1; k >= 0 && (log[k].support === 'cpap' || log[k].support === 'bipap'); k--) onMask += SIM_H;
  const a = simAdvice(cur, onMask);
  const done = last.h >= SIM_END;
  const crashed = log.some((p) => p.support !== 'imv' && p.fatigue > 70);
  const tubed = log.some((p) => p.support === 'imv');
  const blue = log.some((p) => p.support !== 'imv' && p.spo2 < 85);
  const wobC = cur.wob > 55 ? RED : cur.wob > 30 ? AMBER : GREEN;
  const pull = support === 'imv' ? 0 : cur.wob / 100;
  return (
    <Frame id="peds-support-sim" title="Run the night: which support, and when to step up?" sub="A 3-year-old, 14 kg, with pneumonia. Set the support and FiO2, then advance 2 hours at a time. Teaching model, not patient data." src={['pd-palicc2', 'pd-rc-resp', 'pd-liberation']}>
      <Chips label="Course" active={course} onPick={restart} items={[{ v: 'mild', l: 'Mild' }, { v: 'moderate', l: 'Moderate' }, { v: 'severe', l: 'Severe' }]} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <svg viewBox="0 0 320 170" className="h-auto w-full" role="img" aria-label={`Child on ${P.SIM_RELIEF[support].label}, work of breathing ${cur.wob} of 100`}>
            <circle cx={90} cy={46} r={28} fill={cur.spo2 < 88 ? 'hsl(215 35% 68%)' : 'hsl(26 58% 76%)'} stroke="hsl(20 35% 32%)" strokeWidth={1.5} />
            {cur.fatigue > 45 ? <path d="M78 44 h9 M95 44 h9" stroke="hsl(20 35% 32%)" strokeWidth={2.4} strokeLinecap="round" /> : <g fill="hsl(20 35% 32%)"><circle cx={82} cy={43} r={3} /><circle cx={99} cy={43} r={3} /></g>}
            <path d="M46 84 Q90 66 134 84 L142 158 Q90 170 38 158 Z" fill="hsl(26 58% 76%)" stroke="hsl(20 35% 32%)" strokeWidth={1.5} />
            {[0, 1, 2, 3].map((k) => <path key={k} d={`M56 ${98 + k * 13} Q90 ${92 + k * 13 + pull * 9} 124 ${98 + k * 13}`} fill="none" stroke={pull > 0.4 ? RED : 'hsl(20 35% 42%)'} strokeWidth={1.2 + pull * 2.6} opacity={0.35 + pull * 0.6} />)}
            {support === 'nc' && <path d="M62 54 Q90 64 118 54" fill="none" stroke={BLUE} strokeWidth={3} />}
            {support === 'hfnc' && <path d="M62 54 Q90 66 118 54" fill="none" stroke={BLUE} strokeWidth={6} opacity={0.85} />}
            {(support === 'cpap' || support === 'bipap') && <path d="M68 40 Q90 30 112 40 L108 68 Q90 78 72 68 Z" fill={BLUE} opacity={0.4} stroke={BLUE} strokeWidth={2} />}
            {support === 'imv' && <path d="M90 60 C92 74 130 66 156 40" fill="none" stroke={BLUE} strokeWidth={5} strokeLinecap="round" />}
            <g transform="translate(166 8)">
              <rect width={148} height={92} rx={9} fill="hsl(222 45% 12%)" />
              <text x={12} y={26} fontSize={15} fontWeight={700} fill="hsl(190 90% 70%)">SpO2 {cur.spo2}%</text>
              <text x={12} y={47} fontSize={13} fill="hsl(50 95% 65%)">RR {cur.rr}/min</text>
              <text x={12} y={66} fontSize={13} fill="hsl(130 70% 65%)">HR {cur.hr}/min</text>
              <text x={12} y={84} fontSize={11} fill="hsl(0 0% 85%)">S/F {cur.sf}   hour {last.h}</text>
            </g>
            <text x={166} y={122} fontSize={11} fill="currentColor">Work of breathing {cur.wob}</text>
            <rect x={166} y={127} width={148} height={8} rx={4} fill="currentColor" opacity={0.12} /><rect x={166} y={127} width={1.48 * cur.wob} height={8} rx={4} fill={wobC} />
            <text x={166} y={150} fontSize={11} fill="currentColor">Fatigue {cur.fatigue}</text>
            <rect x={166} y={155} width={148} height={8} rx={4} fill="currentColor" opacity={0.12} /><rect x={166} y={155} width={1.48 * cur.fatigue} height={8} rx={4} fill={cur.fatigue > 45 ? RED : AMBER} />
          </svg>
          <Segmented label="Support for the next 2 hours" value={support} onChange={setSupport} options={SIM_ORDER.map((k) => ({ v: k, l: { nc: 'Cannula', hfnc: 'High flow', cpap: 'CPAP', bipap: 'BiPAP', imv: 'Intubate' }[k] }))} />
          <Slider label="FiO2" value={fio2} min={0.21} max={1} step={0.01} onChange={setFio2} hint="Aim for SpO2 92 to 97%" />
          <div className="flex flex-wrap gap-2">
            <Button onClick={step} disabled={done}>Advance 2 hours</Button>
            <Button variant="outline" onClick={() => restart(course)}><RotateCcw className="h-4 w-4" /> Restart</Button>
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <Verdict tone={a.tone} title={a.t}>{a.b}</Verdict>
          <Plot x={[0, SIM_END]} y={[0, 100]} xTicks={[0, 6, 12, 18, 24, 30]} yTicks={[0, 25, 50, 75, 100]} xLabel="Hours" yLabel="RR, SpO2 %, work" title="Respiratory rate, SpO2 and work of breathing over the night" h={230}>
            {(sx, sy) => (
              <>
                <line x1={sx(0)} x2={sx(SIM_END)} y1={sy(55)} y2={sy(55)} stroke={RED} strokeDasharray="4 3" opacity={0.6} />
                <text x={sx(SIM_END) - 2} y={sy(55) - 4} fontSize={9} textAnchor="end" fill={RED}>work he cannot sustain</text>
                {([['spo2', BLUE], ['rr', TEAL], ['wob', AMBER]] as const).map(([k, c]) => (
                  <g key={k}>
                    <path d={pathOf(log.map((p) => [p.h, Math.min(100, p[k])] as [number, number]), sx, sy)} fill="none" stroke={c} strokeWidth={2.4} />
                    {log.map((p) => <circle key={`${k}${p.h}`} cx={sx(p.h)} cy={sy(Math.min(100, p[k]))} r={2.6} fill={c} />)}
                  </g>
                ))}
              </>
            )}
          </Plot>
          <div className="flex flex-wrap gap-3 text-xs"><span style={{ color: BLUE }}>SpO2</span><span style={{ color: TEAL }}>Respiratory rate</span><span style={{ color: AMBER }}>Work of breathing (0 to 100)</span></div>
          <ol className="flex flex-wrap gap-1 text-xs" aria-label="Support used">
            {log.map((p) => <li key={p.h} className="rounded bg-muted px-1.5 py-0.5">{p.h} h: {p.support === 'imv' ? 'tube' : p.support.toUpperCase()}</li>)}
          </ol>
          {done && <Verdict tone={crashed ? 'stop' : blue ? 'warn' : 'ok'} title={crashed ? 'He was allowed to tire' : blue ? 'Too long under 85%' : tubed ? 'Tube placed under control' : 'Through the night without a tube'}>
            {crashed ? 'Fatigue passed 70 before the tube. Replay it and step up when work first crosses the red line.' : blue ? 'He got through, but saturation fell below 85% while support stayed too low. Raise FiO2 early and step up before that.' : course === 'mild' && tubed ? 'The mild course never needed a ventilator. Try cannula or high flow only.' : 'You matched the support to the work. Try the next course.'}
          </Verdict>}
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════════════════ NEWBORN LUNG */

/* ───────────── Generated newborn chest films */
type NbDx = 'normal' | 'ttn' | 'rds' | 'mas' | 'ptx' | 'cdh' | 'pna';
const NB_ORDER: NbDx[] = ['rds', 'cdh', 'ttn', 'ptx', 'normal', 'mas', 'pna'];
interface NbLabel { x: number; y: number; tx: number; ty: number; t: string }
const NB_INFO: Record<NbDx, { name: string; hx: string; film: string; why: string; act: string; src: string[]; labels: NbLabel[] }> = {
  normal: { name: 'Normal film', hx: 'Term, vaginal birth, breathing 44/min in room air. Film taken to check a line.', film: 'Dark, even lungs; sharp heart and diaphragm.', why: 'Air-filled lungs let the beam through, so they look dark.', act: 'Nothing. In a blue infant with clear lungs think of pulmonary hypertension or a heart lesion.', src: ['pd-afp-newborn2015'], labels: [{ x: 84, y: 214, tx: 8, ty: 252, t: 'sharp diaphragm' }, { x: 194, y: 180, tx: 212, ty: 252, t: 'sharp heart edge' }] },
  ttn: { name: 'Transient tachypnea (TTN)', hx: '39 weeks, cesarean before labor. 78 breaths/min at 1 hour, FiO2 0.25.', film: 'Streaks from the hila, fluid in the fissure, slightly large lungs.', why: 'Labor starts the clearing of lung fluid. Without it, fluid sits in the interstitium and lymphatics around the vessels and in the fissure.', act: 'Oxygen or CPAP. Gone in 2 to 3 days; if not, look for pneumonia or heart disease.', src: ['pd-afp-newborn2015', 'pd-msd-ttn'], labels: [{ x: 84, y: 152, tx: 6, ty: 262, t: 'fluid in the fissure' }, { x: 196, y: 128, tx: 214, ty: 262, t: 'perihilar streaks' }] },
  rds: { name: 'Respiratory distress syndrome (RDS)', hx: '29 weeks, grunting since birth, FiO2 0.40 on CPAP.', film: 'Small lungs, fine ground glass, dark air bronchograms crossing the heart.', why: 'Alveoli collapse without surfactant and turn white; the bronchi stay open and stand out as dark branches.', act: 'CPAP 6 to 8 cm H2O; surfactant 200 mg/kg by thin catheter from FiO2 0.30.', src: ['pd-msd-rds', 'pd-rds2025'], labels: [{ x: 104, y: 160, tx: 6, ty: 262, t: 'air bronchogram' }, { x: 214, y: 150, tx: 214, ty: 262, t: 'ground glass' }] },
  mas: { name: 'Meconium aspiration syndrome', hx: '41 weeks, thick meconium, limp at birth, FiO2 0.60.', film: 'Coarse patches next to dark, overfilled areas; low flat diaphragm.', why: 'Plugs that block fully cause collapse (white); plugs that act as valves trap air (dark).', act: 'Support, watch for air leak and pulmonary hypertension; measure SpO2 on hand and foot.', src: ['pd-msd-mas', 'pd-afp-newborn2015'], labels: [{ x: 92, y: 132, tx: 6, ty: 268, t: 'coarse patches' }, { x: 214, y: 230, tx: 214, ty: 268, t: 'flat diaphragm' }] },
  ptx: { name: 'Tension pneumothorax', hx: '36 weeks on CPAP. SpO2 and heart rate drop within a minute; right side quiet.', film: 'Black space without lung markings on the right, small collapsed lung, heart pushed to the left.', why: 'Air enters the pleural space with each breath and cannot leave.', act: 'Transilluminate if there is time. Tension: needle at once, then a drain. Do not wait for this film.', src: ['pd-msd-airleak'], labels: [{ x: 80, y: 120, tx: 6, ty: 268, t: 'no lung markings' }, { x: 122, y: 150, tx: 86, ty: 290, t: 'collapsed lung' }, { x: 216, y: 170, tx: 214, ty: 268, t: 'heart pushed over' }] },
  cdh: { name: 'Congenital diaphragmatic hernia', hx: '38 weeks, no prenatal scan. Blue at birth, sunken belly, heart sounds on the right.', film: 'Bowel loops in the left chest, heart pushed to the right, little gas in the belly.', why: 'Bowel enters through a gap in the diaphragm, 85% on the left, and both lungs grow small.', act: 'Intubate at once, no bag-mask. Gastric tube on suction. Preductal SpO2 80 to 95%.', src: ['pd-msd-cdh', 'pd-cdh-euro'], labels: [{ x: 214, y: 150, tx: 214, ty: 268, t: 'bowel in the chest' }, { x: 110, y: 168, tx: 6, ty: 268, t: 'heart shifted right' }] },
  pna: { name: 'Neonatal pneumonia', hx: '37 weeks, mother febrile, membranes ruptured for over a day. Grunting, pale, slow capillary refill.', film: 'Uneven haze, worse at the right base, small pleural fluid.', why: 'Pus fills some lung units and spares others. Early films can copy RDS or TTN, so the history decides.', act: 'Culture and start IV antibiotics now; support breathing and circulation.', src: ['pd-afp-newborn2015', 'pd-afp-newborn2026'], labels: [{ x: 92, y: 188, tx: 6, ty: 268, t: 'patchy haze' }, { x: 64, y: 208, tx: 70, ty: 290, t: 'pleural fluid' }] },
};
function NewbornFilm({ k, sev, labels }: { k: NbDx; sev: number; labels: boolean }) {
  const id = useSvgId();
  const base = { normal: 214, ttn: 222, rds: 214 - 26 * sev, mas: 220 + 14 * sev, ptx: 214, cdh: 210, pna: 212 }[k];
  const dR = k === 'ptx' ? 222 + 16 * sev : base; const dL = base;
  const shift = k === 'ptx' ? 26 * sev : k === 'cdh' ? -44 : 0;
  const right = `M130 70 Q86 64 66 128 Q56 170 60 ${dR} Q96 ${dR - (k === 'mas' ? 8 : 24)} 134 ${dR - 4} Z`;
  const left = `M170 70 Q214 64 234 128 Q244 170 240 ${dL} Q204 ${dL - (k === 'mas' ? 8 : 24)} 166 ${dL - 4} Z`;
  const gray = { normal: 13, ttn: 17, rds: 16 + 36 * sev, mas: 12, ptx: 14, cdh: 24, pna: 20 }[k];
  const heart = k === 'rds' ? 56 : 64;
  const art = useMemo(() => {
    const r = P.rng(k === 'mas' ? 41 : k === 'pna' ? 23 : 7);
    const dots = Array.from({ length: 320 }, () => [58 + r() * 184, 68 + r() * 150, 0.6 + r() * 0.9] as const);
    const blobs = Array.from({ length: 20 }, () => [64 + r() * 172, 82 + r() * 136, 7 + r() * 11, 6 + r() * 9] as const);
    const loops = Array.from({ length: 15 }, (_, j) => [178 + (j % 3) * 22 + (Math.floor(j / 3) % 2) * 6 + r() * 4, 92 + Math.floor(j / 3) * 26 + r() * 6, 13 + r() * 4, 10 + r() * 4] as const);
    return { dots, blobs, loops };
  }, [k]);
  const bone = 'hsl(0 0% 92%)';
  const tree = 'M150 78 L126 112 L96 142 M126 112 L104 116 M112 126 L104 164 M96 142 L80 172 M150 78 L176 112 L206 142 M176 112 L198 116 M190 126 L198 168 M206 142 L222 172';
  return (
    <svg viewBox="0 0 300 320" className="h-auto w-full rounded-xl" role="img" aria-label={labels ? `Newborn chest film: ${NB_INFO[k].name}. ${NB_INFO[k].film}` : 'Schematic newborn chest film'}>
      <defs>
        <clipPath id={`${id}l`}><path d={right} /><path d={left} /></clipPath>
        <clipPath id={`${id}r`}><path d={right} /></clipPath>
        <clipPath id={`${id}s`}><path d={left} /></clipPath>
        <filter id={`${id}b`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" /></filter>
        <filter id={`${id}c`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2" /></filter>
      </defs>
      <rect width={300} height={320} fill="hsl(220 12% 5%)" />
      <path d="M112 0 V44 Q60 50 44 84 L10 52 L2 78 L40 124 Q46 210 40 320 H260 Q254 210 260 124 L298 78 L290 52 L256 84 Q240 50 188 44 V0 Z" fill="hsl(0 0% 36%)" filter={`url(#${id}c)`} />
      {k !== 'cdh' && <g fill="hsl(0 0% 18%)" opacity={0.85}><ellipse cx={196} cy={248} rx={26} ry={15} /><ellipse cx={120} cy={282} rx={17} ry={11} /><ellipse cx={168} cy={290} rx={19} ry={11} /></g>}
      <path d={right} fill={k === 'ptx' ? `hsl(0 0% ${14 - 9 * sev}%)` : `hsl(0 0% ${gray}%)`} />
      <path d={left} fill={`hsl(0 0% ${k === 'cdh' ? 34 : gray}%)`} />
      <g clipPath={`url(#${id}l)`}>
        {k !== 'ptx' && <path d={tree} stroke="hsl(0 0% 74%)" strokeWidth={1.3} fill="none" opacity={k === 'rds' ? 0 : 0.35} />}
        {k === 'ptx' && <path d="M150 78 L176 112 L206 142 M176 112 L198 116 M190 126 L198 168" stroke="hsl(0 0% 74%)" strokeWidth={1.3} fill="none" opacity={0.4} />}
        {k === 'ttn' && <g stroke="hsl(0 0% 80%)" fill="none" strokeLinecap="round" opacity={0.12 + 0.3 * sev}>
          {Array.from({ length: 8 }, (_, j) => { const a = -1.15 + j * 0.33; return <path key={`r${j}`} d={`M130 142 Q${130 - Math.cos(a) * 30} ${146 + Math.sin(a) * 22} ${130 - Math.cos(a) * (38 + (j % 3) * 9)} ${144 + Math.sin(a) * (40 + (j % 3) * 9)}`} strokeWidth={3} />; })}
          {Array.from({ length: 8 }, (_, j) => { const a = -1.15 + j * 0.33; return <path key={`l${j}`} d={`M172 142 Q${172 + Math.cos(a) * 30} ${146 + Math.sin(a) * 22} ${172 + Math.cos(a) * (38 + ((j + 1) % 3) * 9)} ${144 + Math.sin(a) * (40 + ((j + 1) % 3) * 9)}`} strokeWidth={3} />; })}
        </g>}
        {k === 'rds' && <g fill="hsl(0 0% 88%)" opacity={0.18 + 0.4 * sev}>{art.dots.map((d, j) => <circle key={j} cx={d[0]} cy={d[1]} r={d[2]} />)}</g>}
        {k === 'mas' && <g fill="hsl(0 0% 80%)" filter={`url(#${id}b)`} opacity={0.4 + 0.5 * sev}>{art.blobs.map((d, j) => <ellipse key={j} cx={d[0]} cy={d[1]} rx={d[2]} ry={d[3]} />)}</g>}
        {k === 'pna' && <g filter={`url(#${id}b)`} opacity={0.35 + 0.5 * sev}><ellipse cx={92} cy={184} rx={32} ry={30} fill="hsl(0 0% 84%)" /><ellipse cx={216} cy={130} rx={17} ry={22} fill="hsl(0 0% 70%)" />{art.blobs.slice(0, 7).map((d, j) => <ellipse key={j} cx={d[0]} cy={d[1]} rx={d[2] * 0.7} ry={d[3] * 0.7} fill="hsl(0 0% 74%)" />)}</g>}
      </g>
      {k === 'cdh' && <g clipPath={`url(#${id}s)`}>{art.loops.map((d, j) => <ellipse key={j} cx={d[0]} cy={d[1]} rx={d[2]} ry={d[3]} fill="hsl(0 0% 11%)" stroke="hsl(0 0% 70%)" strokeWidth={1.8} />)}</g>}
      {k === 'ptx' && <path d={`M${134 + shift * 0.3} 104 Q${118 - 22 * (1 - sev)} 124 ${116 - 30 * (1 - sev)} 158 Q120 192 ${136 + shift * 0.3} 196 Z`} fill="hsl(0 0% 50%)" stroke="hsl(0 0% 82%)" strokeWidth={1.4} />}
      {/* fluid */}
      {k === 'ttn' && <path d="M62 156 Q96 146 130 148" stroke="hsl(0 0% 94%)" strokeWidth={1.6 + 2.6 * sev} fill="none" strokeLinecap="round" />}
      {(k === 'pna' || k === 'ttn') && <path d={`M58 ${dR - 20 * sev} Q66 ${dR - 8} 80 ${dR - 12} L62 ${dR + 2} Z`} fill="hsl(0 0% 78%)" clipPath={`url(#${id}r)`} />}
      {/* heart and mediastinum */}
      <g transform={`translate(${shift} 0)`}>
        <path d="M138 78 Q132 128 128 166 Q130 204 160 208 Q198 204 200 178 Q196 138 166 116 L164 78 Z" fill={`hsl(0 0% ${heart}%)`} opacity={k === 'rds' ? 0.95 - 0.35 * sev : 0.95} filter={`url(#${id}c)`} />
        <path d={`M150 0 V78 L${k === 'ptx' ? 138 : 128} 100 M150 78 L172 100`} stroke="hsl(0 0% 12%)" strokeWidth={6} fill="none" opacity={0.8} transform={shift ? `translate(${-shift * 0.5} 0)` : undefined} />
      </g>
      {k === 'rds' && <path d={tree} stroke="hsl(0 0% 8%)" strokeWidth={2.6} fill="none" opacity={0.25 + 0.65 * sev} strokeLinecap="round" />}
      {/* bones */}
      <g stroke={bone} fill="none" opacity={0.3} strokeWidth={4.5} strokeLinecap="round">
        {Array.from({ length: 9 }, (_, j) => <path key={`a${j}`} d={`M146 ${72 + j * 18} Q96 ${54 + j * 18} ${j < 2 ? 74 - j * 8 : 56} ${92 + j * 17}`} />)}
        {Array.from({ length: 9 }, (_, j) => <path key={`b${j}`} d={`M154 ${72 + j * 18} Q204 ${54 + j * 18} ${j < 2 ? 226 + j * 8 : 244} ${92 + j * 17}`} />)}
        <path d="M144 60 Q104 42 62 72" opacity={1} /><path d="M156 60 Q196 42 238 72" />
      </g>
      <g fill={bone} opacity={0.32}>{Array.from({ length: 18 }, (_, j) => <rect key={j} x={142} y={26 + j * 16} width={16} height={11} rx={3} />)}</g>
      {k === 'cdh' && <path d="M150 0 V120 Q152 150 178 158 Q206 164 208 140" stroke="hsl(45 95% 72%)" strokeWidth={2} fill="none" strokeDasharray="6 2" />}
      <text x={12} y={22} fontSize={13} fontWeight={700} fill="hsl(0 0% 85%)">R</text>
      {labels && NB_INFO[k].labels.map((l) => (
        <g key={l.t}>
          <line x1={l.tx > 150 ? 294 - l.t.length * 3 : l.tx + l.t.length * 3} y1={l.ty - 11} x2={l.x} y2={l.y} stroke="hsl(45 95% 65%)" strokeWidth={1.4} />
          <circle cx={l.x} cy={l.y} r={3} fill="hsl(45 95% 65%)" />
          <rect x={l.tx > 150 ? 292 - l.t.length * 6.2 : l.tx - 3} y={l.ty - 12} width={l.t.length * 6.2 + 6} height={16} rx={4} fill="hsl(220 20% 10%)" opacity={0.85} />
          <text x={l.tx > 150 ? 294 : l.tx} y={l.ty} fontSize={10.5} fontWeight={600} textAnchor={l.tx > 150 ? 'end' : 'start'} fill="hsl(45 95% 72%)">{l.t}</text>
        </g>
      ))}
    </svg>
  );
}
function NewbornCxr() {
  const [mode, setMode] = useState<'quiz' | 'learn'>('quiz');
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<NbDx | null>(null);
  const [score, setScore] = useState({ right: 0, seen: 0 });
  const [dx, setDx] = useState<NbDx>('rds');
  const [sev, setSev] = useState(80);
  const [showL, setShowL] = useState(true);
  const cur = mode === 'quiz' ? NB_ORDER[i] : dx;
  const info = NB_INFO[cur];
  const answer = (k: NbDx) => { if (pick) return; setPick(k); setScore((s) => ({ right: s.right + (k === cur ? 1 : 0), seen: s.seen + 1 })); };
  return (
    <Frame id="newborn-cxr" title="Newborn film reader: history plus picture" sub="Seven generated schematic films. Name each one from its history, or switch to Study and turn the severity up and down." src={['pd-afp-newborn2015', 'pd-afp-newborn2026']}>
      <Segmented value={mode} onChange={setMode} options={[{ v: 'quiz', l: 'Name it' }, { v: 'learn', l: 'Study' }]} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0">
          <div className="mx-auto max-w-sm"><NewbornFilm k={cur} sev={mode === 'quiz' ? 0.85 : sev / 100} labels={mode === 'quiz' ? pick !== null : showL} /></div>
          {mode === 'quiz'
            ? <div className="mt-2 flex items-center justify-between gap-2 text-sm"><span className="text-muted-foreground">Film {i + 1} of {NB_ORDER.length} · right {score.right}/{score.seen}</span><Button variant="outline" onClick={() => { setI((i + 1) % NB_ORDER.length); setPick(null); }}>Next film</Button></div>
            : <div className="mt-2 space-y-2"><Slider label="Severity" value={sev} min={0} max={100} step={5} unit="%" onChange={setSev} /><Toggle label="Show the signs" on={showL} onChange={setShowL} /></div>}
        </div>
        <div className="min-w-0 space-y-3">
          {mode === 'learn' && <Chips label="Film" active={dx} onPick={setDx} items={(['normal', 'ttn', 'rds', 'mas', 'pna', 'ptx', 'cdh'] as NbDx[]).map((k) => ({ v: k, l: { normal: 'Normal', ttn: 'TTN', rds: 'RDS', mas: 'Meconium', pna: 'Pneumonia', ptx: 'Pneumothorax', cdh: 'Hernia' }[k] }))} />}
          <div className="rounded-xl border-2 border-dashed p-3 text-sm font-medium">{info.hx}</div>
          {mode === 'quiz' && (
            <div className="grid gap-1.5">
              {(['normal', 'ttn', 'rds', 'mas', 'pna', 'ptx', 'cdh'] as NbDx[]).map((k) => (
                <button key={k} type="button" disabled={pick !== null} onClick={() => answer(k)} className={cn('rounded-xl border px-3 py-1.5 text-left text-sm transition', pick === null && 'hover:border-primary hover:bg-primary/5', pick !== null && k === cur && 'border-emerald-500 bg-emerald-500/10', pick === k && k !== cur && 'border-rose-500 bg-rose-500/10')}>{NB_INFO[k].name}</button>
              ))}
            </div>
          )}
          {(mode === 'learn' || pick) && (
            <Verdict tone={mode === 'learn' ? 'info' : pick === cur ? 'ok' : 'warn'} title={mode === 'learn' ? info.name : pick === cur ? `Right: ${info.name}` : `It is ${info.name}`}>
              <b>Film:</b> {info.film} <b>Why:</b> {info.why} <b>Do:</b> {info.act} <Cite ids={info.src} />
            </Verdict>
          )}
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── RDS plan */
type RdsState = { ga: number; kg: number; cpap: number; fio2: number; ageH: number; tube: boolean; lus: boolean };
const RDS_PRE: Record<'lisa' | 'low' | 'pressure' | 'micro', RdsState> = {
  lisa: { ga: 29, kg: 1.2, cpap: 7, fio2: 0.35, ageH: 2, tube: false, lus: false },
  low: { ga: 31, kg: 1.6, cpap: 6, fio2: 0.23, ageH: 3, tube: false, lus: false },
  pressure: { ga: 30, kg: 1.4, cpap: 5, fio2: 0.34, ageH: 1, tube: false, lus: false },
  micro: { ga: 25, kg: 0.7, cpap: 7, fio2: 0.28, ageH: 1, tube: false, lus: false },
};
function AlveoliFigure({ open }: { open: number }) {
  const cells = Array.from({ length: 18 }, (_, k) => ({ x: 28 + (k % 6) * 53, y: 26 + Math.floor(k / 6) * 40, on: ((k * 7) % 18) / 18 < open }));
  return (
    <svg viewBox="0 0 320 132" className="h-auto w-full" role="img" aria-label={`About ${Math.round(open * 100)} percent of alveoli open (schematic)`}>
      {cells.map((c) => (
        <g key={`${c.x}-${c.y}`} style={{ transition: 'all .5s' }}>
          <circle cx={c.x} cy={c.y} r={c.on ? 17 : 7} fill={c.on ? 'hsl(200 80% 75%)' : 'hsl(345 45% 62%)'} opacity={c.on ? 0.55 : 0.85} stroke={c.on ? BLUE : RED} strokeWidth={1.5} style={{ transition: 'all .5s' }} />
          <path d={`M${c.x - 20} ${c.y + 20} h40`} stroke={c.on ? RED : 'hsl(235 55% 58%)'} strokeWidth={4} strokeLinecap="round" opacity={0.85} />
        </g>
      ))}
    </svg>
  );
}
function RdsPlan() {
  const [s, setS] = useState<RdsState>(RDS_PRE.lisa);
  const [dosed, setDosed] = useState(false);
  const set = <K extends keyof RdsState>(k: K, v: RdsState[K]) => { setS((p) => ({ ...p, [k]: v })); setDosed(false); };
  const r = P.rdsPlan({ gaWk: s.ga, weightKg: s.kg, cpap: s.cpap, fio2: s.fio2, ageH: s.ageH, intubated: s.tube, lusPoor: s.lus });
  const open = P.clamp(0.92 - (s.fio2 - 0.21) * 1.7 + (s.cpap - 6) * 0.05 + (dosed ? 0.45 : 0), 0.12, 1);
  const t = P.neoTube(s.kg);
  return (
    <Frame id="rds-plan" title="RDS planner: CPAP, surfactant and caffeine" sub="European consensus, 2025 update. Move the infant on the map; the shaded corner is where surfactant is due." src={['pd-rds2025', 'pd-curosurf', 'pd-lisa-coch']}>
      <Chips label="Infants" onPick={(k) => { setS(RDS_PRE[k]); setDosed(false); }} items={[{ v: 'lisa', l: '29 wk, FiO2 0.35' }, { v: 'low', l: '31 wk, doing well' }, { v: 'pressure', l: 'Too little pressure' }, { v: 'micro', l: '25 wk, first hour' }]} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Slider label="Gestation" value={s.ga} min={23} max={36} unit=" wk" onChange={(v) => set('ga', v)} />
            <Slider label="Weight" value={s.kg} min={0.4} max={3} step={0.05} unit=" kg" onChange={(v) => set('kg', v)} />
            <Slider label="CPAP" value={s.cpap} min={4} max={9} unit=" cm H2O" onChange={(v) => set('cpap', v)} />
            <Slider label="FiO2 needed" value={s.fio2} min={0.21} max={0.8} step={0.01} onChange={(v) => set('fio2', v)} />
            <Slider label="Age" value={s.ageH} min={0} max={24} unit=" h" onChange={(v) => set('ageH', v)} />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Toggle label="Intubated" on={s.tube} onChange={(v) => set('tube', v)} />
            <Toggle label="Poor aeration on ultrasound" on={s.lus} onChange={(v) => set('lus', v)} />
          </div>
          <Plot x={[3.5, 9.5]} y={[0.2, 0.8]} xTicks={[4, 5, 6, 7, 8, 9]} yTicks={[0.21, 0.3, 0.4, 0.6, 0.8]} xLabel="CPAP or mean pressure (cm H2O)" yLabel="FiO2" title="Surfactant trigger map" h={210}>
            {(sx, sy) => (
              <>
                <rect x={sx(6)} y={sy(0.8)} width={sx(9.5) - sx(6)} height={sy(0.3) - sy(0.8)} fill={RED} opacity={0.18} />
                <rect x={sx(3.5)} y={sy(0.8)} width={sx(6) - sx(3.5)} height={sy(0.3) - sy(0.8)} fill={AMBER} opacity={0.18} />
                <rect x={sx(6)} y={sy(0.3)} width={sx(8) - sx(6)} height={sy(0.2) - sy(0.3)} fill={GREEN} opacity={0.18} />
                <text x={sx(7.7)} y={sy(0.72)} fontSize={11} fontWeight={600} textAnchor="middle" fill="currentColor">surfactant</text>
                <text x={sx(4.75)} y={sy(0.72)} fontSize={11} fontWeight={600} textAnchor="middle" fill="currentColor">raise CPAP first</text>
                <circle cx={sx(s.cpap)} cy={sy(P.clamp(s.fio2, 0.2, 0.8))} r={7} fill={BLUE} stroke="hsl(var(--background))" strokeWidth={2} />
              </>
            )}
          </Plot>
        </div>
        <div className="min-w-0 space-y-3">
          <Verdict tone={r.give ? 'stop' : r.raiseCpap ? 'warn' : 'ok'} title={r.give ? (r.route === 'tube' ? 'Surfactant now, through the tube' : 'Surfactant now, by thin catheter (LISA)') : r.raiseCpap ? 'Raise CPAP to 6 to 8 first' : 'CPAP, no surfactant yet'}>{r.reason}</Verdict>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Poractant, first dose" value={`${r.doseMg} mg`} tone={r.give ? RED : undefined} />
            <Stat label="Volume (80 mg/mL)" value={`${r.volMl} mL`} />
            <Stat label="Repeat, about 12 h apart" value={`${r.repeatMl} mL`} />
            <Stat label="Total limit" value={`${r.maxMl} mL`} />
          </div>
          <div className="rounded-xl border p-3">
            <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">Alveoli, schematic</span><Button variant="outline" onClick={() => setDosed(!dosed)}>{dosed ? 'Before the dose' : 'After the dose'}</Button></div>
            <AlveoliFigure open={open} />
            <p className="text-xs text-muted-foreground">Closed units pass blue blood on: that shunt is why FiO2 climbs. Pressure holds units open; surfactant stops them closing. After the dose, turn FiO2 down within minutes.</p>
          </div>
          <Panel title="Alongside">
            <ul className="space-y-0.5">
              <li>Start FiO2 at birth: <b>{r.startFio2}</b> (Europe); AHA/AAP {P.nrpFio2(s.ga)}</li>
              <li>{r.caffeine ? <>Caffeine citrate: <b>{r.cafLoad} mg</b>, then {r.cafMaint[0]} to {r.cafMaint[1]} mg/day</> : 'Caffeine: for apnea only at 32 weeks or more'}</li>
              <li>{s.ga < 28 ? 'SpO2 90 to 94%, alarms 89 and 95%' : 'Wean oxygen as soon as saturation allows'}</li>
              <li>If a tube is needed: {t.size.toFixed(1)} mm, {t.depth} cm at the lip <Cite ids={['pd-msd-nrp']} /></li>
            </ul>
          </Panel>
          <p className="text-xs text-muted-foreground">The US poractant label covers dosing through an endotracheal tube; the thin-catheter route is guideline practice, with less death or BPD than tube dosing (risk ratio 0.59).</p>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── PPHN shunt lab */
const satColor = (s: number) => {
  const t = P.clamp((s - 55) / 40, 0, 1);
  return `rgb(${Math.round(70 + 145 * t)} ${Math.round(90 - 35 * t)} ${Math.round(205 - 145 * t)})`;
};
function Flow({ d, w, sat, ph, rev }: { d: string; w: number; sat: number; ph: number; rev?: boolean }) {
  if (w <= 0) return null;
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke={satColor(sat)} strokeWidth={w} opacity={0.9} />
      <path d={d} stroke="hsl(0 0% 100%)" strokeWidth={Math.max(1, w * 0.22)} strokeDasharray="3 13" strokeDashoffset={(rev ? 1 : -1) * ph * 32} opacity={0.85} />
    </g>
  );
}
function ShuntFigure({ mode, o, ratio }: { mode: P.PphnMode; o: P.PphnOut; ratio: number }) {
  const { ph, playing, setPlaying } = usePhase(1.6);
  const tga = mode === 'tga';
  const pv = 97; const mv = 58;
  const lungW = P.clamp(11 - (ratio - 0.6) * 5, 3, 11);
  const duct = 1.5 + o.ductRL * 13;
  const pfo = 1.5 + o.pfoRL * 16;
  const ductOpen = mode !== 'closed';
  const ductLR = ductOpen && o.ductRL === 0;
  const left = !tga && mode !== 'arch' && o.pfoRL > 0.03 ? o.pre : pv;
  const box = (x: number, y: number, l: string, s: number) => (
    <g key={l}><rect x={x} y={y} width={52} height={40} rx={9} fill={satColor(s)} stroke="hsl(var(--background))" strokeWidth={2} /><text x={x + 26} y={y + 25} fontSize={13} fontWeight={700} textAnchor="middle" fill="white">{l}</text></g>
  );
  const tag = (x: number, y: number, t: string, a: 'start' | 'middle' | 'end' = 'middle') => <text x={x} y={y} fontSize={11} fontWeight={600} textAnchor={a} fill="currentColor">{t}</text>;
  return (
    <div>
      <svg viewBox="0 0 360 336" className="h-auto w-full" role="img" aria-label={`Shunt diagram: right hand ${o.pre} percent, foot ${o.post} percent`}>
        <ellipse cx={180} cy={34} rx={74} ry={24} fill="hsl(345 60% 75%)" opacity={0.35} stroke="hsl(345 50% 60%)" /><text x={180} y={38} fontSize={12} fontWeight={600} textAnchor="middle" fill="currentColor">Lungs</text>
        {/* body veins to the right atrium, atria to ventricles */}
        <Flow d={tga ? 'M64 300 H74 Q84 300 84 284 Q84 268 98 268' : 'M296 312 Q296 326 270 326 H70 Q50 326 50 304 V286 Q50 268 98 268'} w={8} sat={mv} ph={ph} />
        <Flow d="M124 252 V220" w={9} sat={tga ? o.pre : mv} ph={ph} />
        <Flow d="M236 252 V220" w={mode === 'arch' ? 5 : 9} sat={left} ph={ph} />
        <Flow d="M186 58 Q176 160 182 226 Q186 258 212 262" w={lungW} sat={pv} ph={ph} />
        {tga ? (
          <>
            <Flow d="M124 188 L118 116" w={9} sat={o.pre} ph={ph} />
            <Flow d="M112 108 Q84 84 58 84" w={7} sat={o.pre} ph={ph} />
            <Flow d="M112 112 Q50 116 50 190 V280" w={9} sat={o.pre} ph={ph} />
            {!ductLR && <Flow d="M50 178 V280" w={9} sat={o.post} ph={ph} />}
            <Flow d="M238 188 L246 116" w={9} sat={pv} ph={ph} />
            <Flow d="M246 108 Q240 80 222 56" w={lungW} sat={pv} ph={ph} />
            {ductLR ? <path d="M240 104 Q150 74 52 176" stroke="currentColor" className="text-muted-foreground" strokeWidth={2} strokeDasharray="4 4" fill="none" /> : <Flow d="M240 104 Q150 74 52 176" w={duct} sat={pv} ph={ph} />}
            {tag(84, 158, 'Aorta')}{tag(262, 122, 'Pulmonary', 'start')}{tag(262, 135, 'artery', 'start')}{tag(146, 80, 'duct')}
          </>
        ) : (
          <>
            <Flow d="M124 188 L118 116" w={9} sat={mv} ph={ph} />
            <Flow d="M118 108 Q122 80 138 56" w={lungW} sat={mv} ph={ph} />
            <Flow d="M238 188 L246 116" w={mode === 'arch' ? 5 : 9} sat={left} ph={ph} />
            <Flow d="M250 108 Q274 84 302 84" w={mode === 'arch' ? 5 : 7} sat={left} ph={ph} />
            <Flow d="M250 112 Q310 116 310 190 V280" w={mode === 'arch' ? 2 : 9} sat={left} ph={ph} />
            {ductOpen && !ductLR && <Flow d="M310 178 V280" w={9} sat={o.post} ph={ph} />}
            {ductOpen && (ductLR ? <Flow d="M120 104 Q210 74 308 172" w={3} sat={pv} ph={ph} rev /> : <Flow d="M120 104 Q210 74 308 172" w={duct} sat={mv} ph={ph} />)}
            {mode === 'arch' && <path d="M272 108 l10 16 M284 104 l10 16" stroke={RED} strokeWidth={3} />}
            {tag(98, 122, 'Pulmonary', 'end')}{tag(98, 135, 'artery', 'end')}{tag(278, 160, 'Aorta')}{ductOpen && tag(216, 80, 'duct')}
          </>
        )}
        {o.pfoRL > 0.03 ? <Flow d="M150 276 H210" w={pfo} sat={tga ? pv : mv} ph={ph} rev={tga} /> : <path d="M150 276 H210" stroke="currentColor" strokeWidth={1.5} strokeDasharray="3 4" className="text-muted-foreground" />}
        {box(98, 184, 'RV', tga ? o.pre : mv)}{box(98, 248, 'RA', mv)}
        {box(210, 184, 'LV', left)}{box(210, 248, 'LA', left)}
        <text x={180} y={304} fontSize={10} textAnchor="middle" fill="currentColor" className="text-muted-foreground">foramen ovale</text>
        {/* probes */}
        <g>
          <rect x={tga ? 4 : 296} y={58} width={60} height={42} rx={8} fill={satColor(o.pre)} /><text x={tga ? 34 : 326} y={74} fontSize={10} textAnchor="middle" fill="white">Right hand</text><text x={tga ? 34 : 326} y={92} fontSize={15} fontWeight={700} textAnchor="middle" fill="white">{o.pre}%</text>
          <rect x={tga ? 4 : 296} y={272} width={60} height={42} rx={8} fill={satColor(o.post)} /><text x={tga ? 34 : 326} y={288} fontSize={10} textAnchor="middle" fill="white">Foot</text><text x={tga ? 34 : 326} y={306} fontSize={15} fontWeight={700} textAnchor="middle" fill="white">{o.post}%</text>
        </g>
      </svg>
      <div className="flex justify-center"><PlayButton playing={playing} onToggle={() => setPlaying(!playing)} /></div>
    </div>
  );
}
type PphnTx = 'ino' | 'recruit' | 'ph' | 'svr';
const PPHN_TX: Record<PphnTx, { l: string; f: number; why: string }> = {
  recruit: { l: 'Open the lung', f: 0.84, why: 'Collapsed and overstretched lung both squeeze its vessels' },
  ph: { l: 'Correct acidosis, warm', f: 0.88, why: 'Acidosis, cold and hypoxemia constrict lung vessels' },
  svr: { l: 'Raise a low blood pressure', f: 0.88, why: 'Higher systemic pressure pushes less blood right to left' },
  ino: { l: 'Nitric oxide 20 ppm', f: 0.68, why: 'Dilates only vessels next to ventilated alveoli' },
};
const PPHN_PRE: Record<P.PphnMode, { ratio: number; map: number; fio2: number }> = {
  pphn: { ratio: 1.3, map: 15, fio2: 0.9 }, closed: { ratio: 1.4, map: 14, fio2: 0.8 }, tga: { ratio: 1.4, map: 8, fio2: 0.4 }, arch: { ratio: 1, map: 8, fio2: 0.3 },
};
function PphnLab() {
  const [mode, setMode] = useState<P.PphnMode>('pphn');
  const [s, setS] = useState(PPHN_PRE.pphn);
  const [tx, setTx] = useState<PphnTx[]>([]);
  const eff = P.clamp(tx.reduce((a, k) => a * PPHN_TX[k].f, s.ratio), 0.3, 2);
  const o = P.pphnLab(mode, eff, s.map, s.fio2);
  const before = P.pphnLab(mode, s.ratio, s.map, s.fio2);
  const go = (m: P.PphnMode) => { setMode(m); setS(PPHN_PRE[m]); setTx([]); };
  const lungDx = mode === 'pphn' || mode === 'closed';
  const v: { tone: Tone; t: string; b: string } = mode === 'arch'
    ? tx.includes('ino')
      ? { tone: 'stop', t: 'Dangerous: nitric oxide steals from the body', b: 'Below the narrow arch, blood comes only through the duct from the pulmonary artery. Lower lung resistance sends it to the lungs instead. Contraindicated.' }
      : { tone: 'warn', t: 'Foot lower than hand, but the lungs are not the cause', b: 'Weak leg pulses and a gap with little oxygen need: critical coarctation or arch interruption. Prostaglandin E1 0.05 to 0.1 mcg/kg/min and echo.' }
    : mode === 'tga'
      ? { tone: 'stop', t: o.gap <= -5 ? `Reversed gap: foot ${-o.gap} points above the hand` : 'Both sites equally blue, clear lungs', b: 'The aorta comes off the right ventricle. A high-resistance lung or arch obstruction sends red blood through the duct to the legs. Prostaglandin E1 and cardiology now; oxygen barely helps.' }
      : o.oi > 40
        ? { tone: 'stop', t: `OI ${o.oi}: very severe`, b: 'Optimize everything, nitric oxide 20 ppm, and call the ECMO center (considered from OI 35 to 40).' }
        : o.oi > 15
          ? { tone: 'warn', t: `OI ${o.oi}: ${o.sev}. Nitric oxide range`, b: 'Start at 20 ppm once echo shows a normal heart (guidelines differ: OI from 15 to 25). Judge at 30 minutes.' }
          : { tone: 'ok', t: `OI ${o.oi}: mild`, b: 'Gentle support, SpO2 94 to 97%, PaCO2 35 to 45 mmHg. Wean slowly: rebound is real.' };
  const fall = before.oi > 0 ? Math.round((100 * (before.oi - o.oi)) / before.oi) : 0;
  return (
    <Frame id="pphn-lab" title="PPHN shunt lab: why hand and foot disagree" sub="Set lung resistance against body resistance and watch the duct and foramen ovale. Saturations come from a mixing model, not from patients." src={['pd-msd-pphn', 'pd-pphn2022', 'pd-cps-ino', 'pd-rdc2017']}>
      <Segmented label="Heart and duct" value={mode} onChange={go} options={[{ v: 'pphn', l: 'PPHN, duct open' }, { v: 'closed', l: 'PPHN, duct closed' }, { v: 'tga', l: 'Transposition' }, { v: 'arch', l: 'Arch obstruction' }]} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0"><ShuntFigure mode={mode} o={o} ratio={eff} /></div>
        <div className="min-w-0 space-y-3">
          <Slider label="Lung / body vascular resistance" value={s.ratio} min={0.4} max={2} step={0.05} onChange={(x) => setS({ ...s, ratio: x })} hint={`Above 1, blood goes right to left. With treatment now ${P.r2(eff)}`} />
          <div className="grid grid-cols-2 gap-3">
            <Slider label="Mean airway pressure" value={s.map} min={5} max={25} unit=" cm H2O" onChange={(x) => setS({ ...s, map: x })} />
            <Slider label="FiO2" value={s.fio2} min={0.21} max={1} step={0.01} onChange={(x) => setS({ ...s, fio2: x })} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Hand minus foot" value={`${o.gap > 0 ? '+' : ''}${o.gap}`} tone={Math.abs(o.gap) >= 5 ? RED : GREEN} />
            <Stat label="PaO2, below duct" value={`${o.pao2}`} />
            <Stat label="OI" value={lungDx ? o.oi : '-'} tone={lungDx && o.oi > 15 ? RED : undefined} />
          </div>
          <div className="text-sm font-medium">What lowers lung resistance</div>
          <div className="grid gap-1.5">
            {(['recruit', 'ph', 'svr', 'ino'] as PphnTx[]).map((k) => <Toggle key={k} label={PPHN_TX[k].l} hint={PPHN_TX[k].why} on={tx.includes(k)} onChange={(x) => setTx(x ? [...tx, k] : tx.filter((y) => y !== k))} />)}
          </div>
          <Verdict tone={v.tone} title={v.t}>{v.b}{lungDx && tx.length > 0 ? ` With these steps OI goes from ${before.oi} to ${o.oi} (${fall}% lower); a fall of more than 10% counts as a response.` : ''}{mode === 'closed' ? ' No gap here: with the duct shut the shunt is at the foramen ovale, so hand and foot are equally low.' : ''}</Verdict>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── First ten minutes: SpO2 targets, oxygen and ventilation */
type NbLung = 'normal' | 'wet' | 'rds';
const NB_LUNG: Record<NbLung, { l: string; off: number; ga: number }> = {
  normal: { l: 'Term, normal lungs', off: 0, ga: 39 }, wet: { l: 'Term, wet lungs', off: -9, ga: 38 }, rds: { l: '28 weeks, stiff lungs', off: -18, ga: 28 },
};
/** Teaching model: natural climb, minus the lung penalty, plus oxygen and CPAP. */
const nbSpo2 = (lung: NbLung, m: number, fio2: number, cpap: boolean, vent: boolean) => {
  const natural = m < 2 ? 60 + 3.75 * m : (P.nrpTarget(m)[0] + P.nrpTarget(m)[1]) / 2 + (m >= 5 ? 1 : 0);
  const off = NB_LUNG[lung].off * (cpap ? 0.55 : 1);
  return Math.round(P.clamp(vent ? natural + off + (fio2 - 0.21) * 45 : 58 - m, 30, 100));
};
interface NbPt { m: number; spo2: number; fio2: number; inBand: boolean }
function NrpTargets() {
  const [lung, setLung] = useState<NbLung>('wet');
  const [fio2, setFio2] = useState(0.21);
  const [cpap, setCpap] = useState(false);
  const [log, setLog] = useState<NbPt[]>([{ m: 1, spo2: nbSpo2('wet', 1, 0.21, false, true), fio2: 0.21, inBand: false }]);
  const [hr, setHr] = useState(130);
  const [breath, setBreath] = useState<'yes' | 'no'>('yes');
  const [chest, setChest] = useState(false);
  const [guide, setGuide] = useState<'aha' | 'erc'>('aha');
  const [kg, setKg] = useState(3);
  const last = log[log.length - 1];
  const band = P.nrpTarget(last.m);
  const judged = log.filter((p) => p.m >= 2);
  const hits = judged.filter((p) => p.inBand).length;
  const pick = (l: NbLung) => { setLung(l); setFio2(0.21); setCpap(false); setLog([{ m: 1, spo2: nbSpo2(l, 1, 0.21, false, true), fio2: 0.21, inBand: false }]); };
  const next = () => setLog((L) => {
    const m = L[L.length - 1].m + 1;
    if (m > 10) return L;
    const v = nbSpo2(lung, m, fio2, cpap, true);
    const [a, b] = P.nrpTarget(m);
    return [...L, { m, spo2: v, fio2, inBand: v >= a && v <= b }];
  });
  const act: { tone: Tone; t: string; b: string } = hr < 60 && breath === 'no' && !chest
    ? { tone: 'stop', t: 'Make the chest rise first', b: 'Mask seal, head position, clear the mouth, open the mouth, raise pressure, then an airway device. No compressions until 30 seconds of effective breaths.' }
    : hr < 60
      ? { tone: 'stop', t: 'Compressions 3 to 1, with an airway in place', b: `Heart rate stays under 60 despite effective ventilation. If it still does: epinephrine IV ${P.r2(0.01 * kg)} to ${P.r2(0.03 * kg)} mg, or ${P.r2(0.05 * kg)} to ${P.r2(0.1 * kg)} mg by tube.` }
      : hr < 100 || breath === 'no'
        ? { tone: 'warn', t: 'Positive pressure ventilation now', b: guide === 'aha' ? '30 to 60 breaths/min, 20 to 30 cm H2O, PEEP 5. A rising heart rate is the first sign that it works.' : 'Five inflations of 2 to 3 seconds, then 30/min; 25 cm H2O under 32 weeks, 30 from 32 weeks; PEEP 6.' }
        : { tone: 'ok', t: 'Breathing with a good heart rate', b: 'Keep warm (36.5 to 37.5 C), delay cord clamping at least 60 seconds, follow the saturation band. CPAP if breathing is labored.' };
  return (
    <Frame id="nrp-targets" title="The first ten minutes: ride the saturation band" sub="You hold the blender. Choose oxygen and CPAP, then move one minute at a time and stay inside the shaded band. The response is a teaching model." src={['pd-nrp-alg', 'pd-nrp2025', 'pd-erc-nls']}>
      <Chips label="Newborn" active={lung} onPick={pick} items={(Object.keys(NB_LUNG) as NbLung[]).map((k) => ({ v: k, l: NB_LUNG[k].l }))} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Plot x={[0, 10.5]} y={[30, 100]} xTicks={[1, 2, 3, 4, 5, 10]} yTicks={[40, 50, 60, 70, 80, 90, 100]} xLabel="Minutes after birth" yLabel="SpO2, right hand (%)" title="Pre-ductal saturation target by minute" h={250}>
            {(sx, sy) => {
              const ms = [2, 3, 4, 5, 10];
              const lo = ms.map((m) => [m, P.nrpTarget(m)[0]] as [number, number]);
              const hi = ms.map((m) => [m, P.nrpTarget(m)[1]] as [number, number]);
              return (
                <>
                  <path d={`${pathOf(lo, sx, sy)} ${pathOf([...hi].reverse(), sx, sy).replace('M', 'L')} Z`} fill={GREEN} opacity={0.25} stroke={GREEN} />
                  <path d={pathOf(log.map((p) => [p.m, p.spo2] as [number, number]), sx, sy)} fill="none" stroke={BLUE} strokeWidth={2.4} />
                  {log.map((p) => <circle key={p.m} cx={sx(p.m)} cy={sy(p.spo2)} r={4.5} fill={p.m < 2 ? 'hsl(0 0% 60%)' : p.inBand ? GREEN : RED} />)}
                </>
              );
            }}
          </Plot>
          <Slider label="FiO2 on the blender" value={fio2} min={0.21} max={1} step={0.01} onChange={setFio2} hint={`AHA/AAP start at ${NB_LUNG[lung].ga} weeks: ${P.nrpFio2(NB_LUNG[lung].ga)}`} />
          <Toggle label="CPAP 6 cm H2O" on={cpap} onChange={setCpap} hint="Opens units, so less oxygen is needed" />
          <div className="flex flex-wrap gap-2"><Button onClick={next} disabled={last.m >= 10}>Next minute</Button><Button variant="outline" onClick={() => pick(lung)}><RotateCcw className="h-4 w-4" /> Restart</Button></div>
          <Verdict tone={last.m < 2 ? 'info' : last.inBand ? 'ok' : 'warn'} title={last.m < 2 ? `Minute ${last.m}: SpO2 ${last.spo2}%, no target yet` : `Minute ${last.m}: SpO2 ${last.spo2}%, target ${band[0]} to ${band[1]}%`}>
            {last.m < 2 ? 'Put the probe on the right hand and judge breathing and heart rate.' : last.inBand ? 'In the band.' : last.spo2 < band[0] ? 'Below: more oxygen or more pressure.' : 'Above: turn the oxygen down.'} {last.m >= 10 ? `In the band ${hits} of ${judged.length} minutes. ${hits >= 7 ? 'Good hands.' : 'Try again: CPAP first, then small oxygen steps.'}` : ''}
          </Verdict>
        </div>
        <div className="min-w-0 space-y-3">
          <Segmented label="Guideline" value={guide} onChange={setGuide} options={[{ v: 'aha', l: 'AHA/AAP 2025' }, { v: 'erc', l: 'ERC 2025' }]} />
          <Slider label="Heart rate" value={hr} min={30} max={180} unit="/min" onChange={setHr} />
          <Segmented label="Breathing" value={breath} onChange={setBreath} options={[{ v: 'yes', l: 'Breathing or crying' }, { v: 'no', l: 'Apnea or gasping' }]} />
          <Toggle label="Chest rises with mask breaths" on={chest} onChange={setChest} />
          <Slider label="Weight" value={kg} min={0.5} max={5} step={0.1} unit=" kg" onChange={setKg} />
          <Verdict tone={act.tone} title={act.t}>{act.b}</Verdict>
          <svg viewBox="0 0 320 60" className="h-auto w-full" role="img" aria-label={`Heart rate ${hr}: under 60 compress after ventilation, under 100 ventilate`}>
            {[{ a: 30, b: 60, c: RED, t: 'compress*' }, { a: 60, b: 100, c: AMBER, t: 'ventilate' }, { a: 100, b: 180, c: GREEN, t: 'support' }].map((z) => (
              <g key={z.t}><rect x={10 + (z.a - 30) * 2} y={22} width={(z.b - z.a) * 2} height={16} fill={z.c} opacity={0.45} /><text x={10 + ((z.a + z.b) / 2 - 30) * 2} y={34} fontSize={z.b === 60 ? 9.5 : 11} fontWeight={600} textAnchor="middle" fill="currentColor">{z.t}</text></g>
            ))}
            <path d={`M${10 + (hr - 30) * 2} 20 l-6 -10 h12 Z`} fill="currentColor" />
            {[60, 100].map((v) => <text key={v} x={10 + (v - 30) * 2} y={52} fontSize={10} textAnchor="middle" fill="currentColor">{v}</text>)}
            <text x={310} y={52} fontSize={10} textAnchor="end" fill="currentColor" className="text-muted-foreground">*after effective ventilation</text>
          </svg>
          <p className="text-xs text-muted-foreground">Meconium changes nothing here: no routine suction, even in a limp infant.</p>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── Pulse oximetry screen for critical congenital heart disease */
const CC_COL: Record<P.Cchd, string> = { pass: GREEN, repeat: AMBER, fail: RED };
const oldPass = (h: number, f: number) => (h >= 95 || f >= 95) && Math.abs(h - f) <= 3;
function CchdScreen() {
  const [hand, setHand] = useState(97);
  const [foot, setFoot] = useState(93);
  const [first, setFirst] = useState<{ h: number; f: number } | null>(null);
  const [showOld, setShowOld] = useState(false);
  const attempt: 1 | 2 = first ? 2 : 1;
  const r = P.cchd(hand, foot, attempt);
  const lo = 85; const n = 16; const c = 16;
  const changed = oldPass(hand, foot) && P.cchd(hand, foot, 1).result !== 'pass';
  const load = (h: number, f: number) => { setHand(h); setFoot(f); setFirst(null); };
  return (
    <Frame id="cchd-screen" title="CCHD screen: two sites, one repeat" sub="AAP 2025 algorithm, at 24 hours of age or later. Every square is one pair of readings." src={['pd-cchd2025', 'pd-cchd-ks']}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted-foreground">Readings:</span>
        {[{ l: '98 / 97', h: 98, f: 97 }, { l: '97 / 93', h: 97, f: 93 }, { l: '96 / 88', h: 96, f: 88 }, { l: '94 / 96', h: 94, f: 96 }].map((p) => (
          <button key={p.l} type="button" onClick={() => load(p.h, p.f)} className="rounded-full border px-2.5 py-1 text-xs font-medium transition hover:border-primary hover:bg-primary/5">{p.l}</button>
        ))}
      </div>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0">
          <svg viewBox="0 0 310 306" className="mx-auto h-auto w-full max-w-md" role="img" aria-label={`Result map: right hand ${hand}, foot ${foot}: ${r.result}`}>
            {Array.from({ length: n * n }, (_, k) => {
              const h = lo + (k % n); const f = lo + Math.floor(k / n);
              const res = P.cchd(h, f, attempt).result;
              return <rect key={k} x={42 + (h - lo) * c} y={10 + (100 - f) * c} width={c - 1} height={c - 1} rx={2} fill={CC_COL[res]} opacity={showOld && oldPass(h, f) && res !== 'pass' ? 0.95 : 0.4} stroke={showOld && oldPass(h, f) && res !== 'pass' ? 'currentColor' : 'none'} strokeWidth={1.2} />;
            })}
            <circle cx={42 + (P.clamp(hand, lo, 100) - lo) * c + (c - 1) / 2} cy={10 + (100 - P.clamp(foot, lo, 100)) * c + (c - 1) / 2} r={8} fill={BLUE} stroke="white" strokeWidth={2.5} />
            {[85, 90, 95, 100].map((v) => (
              <g key={v} fontSize={10} fill="currentColor" className="text-muted-foreground">
                <text x={42 + (v - lo) * c + 7} y={280} textAnchor="middle">{v}</text><text x={36} y={10 + (100 - v) * c + 11} textAnchor="end">{v}</text>
              </g>
            ))}
            <text x={170} y={298} fontSize={11} textAnchor="middle" fill="currentColor">Right hand SpO2 (%)</text>
            <text x={12} y={138} fontSize={11} textAnchor="middle" fill="currentColor" transform="rotate(-90 12 138)">Foot SpO2 (%)</text>
          </svg>
          <div className="mt-1 flex flex-wrap justify-center gap-3 text-xs"><span style={{ color: GREEN }}>pass</span><span style={{ color: AMBER }}>repeat once</span><span style={{ color: RED }}>fail</span></div>
        </div>
        <div className="min-w-0 space-y-3">
          <Slider label="Right hand" value={hand} min={80} max={100} unit="%" onChange={setHand} />
          <Slider label="Foot, either side" value={foot} min={80} max={100} unit="%" onChange={setFoot} />
          <div className="text-sm">Screen <b>{attempt}</b> of 2{first ? ` (first: ${first.h}% / ${first.f}%)` : ''}</div>
          <Verdict tone={r.result === 'pass' ? 'ok' : r.result === 'repeat' ? 'warn' : 'stop'} title={r.result === 'pass' ? 'Pass' : r.result === 'repeat' ? 'Repeat in 1 hour' : 'Fail: examine now and get an echo'}>
            {r.why} {r.result === 'pass' ? 'A pass lowers the risk but does not exclude coarctation.' : r.result === 'fail' ? 'Low saturation also comes from lung disease, infection and pulmonary hypertension. If a duct-dependent lesion is likely, start prostaglandin E1.' : ''}
          </Verdict>
          <div className="flex flex-wrap gap-2">
            {r.result === 'repeat' && <Button onClick={() => setFirst({ h: hand, f: foot })}>Go to the repeat screen</Button>}
            {first && <Button variant="outline" onClick={() => setFirst(null)}><RotateCcw className="h-4 w-4" /> New infant</Button>}
          </div>
          <Toggle label="Outline what changed in 2025" on={showOld} onChange={setShowOld} hint="Pairs that passed before: 95% in hand or foot, gap 3 or less" />
          {changed && <Verdict tone="info" title="This pair passed under the old rule">One site at 95% was enough, and two repeats were allowed. Now both sites must reach 95%, with one repeat.</Verdict>}
          <Panel title="Read the gap">
            <ul className="space-y-0.5">
              <li><b>Foot lower:</b> right-to-left duct flow, from pulmonary hypertension or arch obstruction</li>
              <li><b>Hand lower:</b> transposition with an open duct <Cite ids={['pd-rdc2017']} /></li>
              <li><b>Both low:</b> mixing lesion, transposition or lung disease</li>
            </ul>
          </Panel>
        </div>
      </div>
    </Frame>
  );
}

export const TOOLS_PEDS: Record<string, () => ReactElement> = {
  'bronchiolitis-path': () => <BronchPath />,
  'hfnc-peds': () => <HfncPeds />,
  'rsv-shield': () => <RsvShield />,
  'airway-poiseuille': () => <AirwayPoiseuille />,
  'stridor-map': () => <StridorMap />,
  'westley': () => <WestleyTool />,
  'choking': () => <ChokingTool />,
  'neck-film': () => <NeckFilm />,
  'pards': () => <PardsTool />,
  'peds-vitals': () => <PedsVitals />,
  'peds-vent': () => <PedsVent />,
  'peds-support-sim': () => <PedsSupportSim />,
  'newborn-cxr': () => <NewbornCxr />,
  'rds-plan': () => <RdsPlan />,
  'pphn-lab': () => <PphnLab />,
  'nrp-targets': () => <NrpTargets />,
  'cchd-screen': () => <CchdScreen />,
};
