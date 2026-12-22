/* eslint-disable react-refresh/only-export-components */
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { Frame, Stat } from './Frame';
import { Slider, Toggle, Segmented, Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Plot } from '@/components/ui/Plot';
import { pathOf } from '@/lib/plot';
import { cn } from '@/lib/utils';
import * as P from '@/lib/clinical/pleura';

/* ───────────────────────── shared bits */
const BLUE = 'hsl(205 80% 52%)';
const RED = 'hsl(0 72% 52%)';
const GREEN = 'hsl(150 60% 40%)';
const AMBER = 'hsl(38 92% 50%)';
const LUNG = 'hsl(350 55% 70%)';
const PUS = 'hsl(52 55% 60%)';
const BONE = 'hsl(40 35% 78%)';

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
const Bullets = ({ items }: { items: string[] }) => <ul className="list-disc space-y-0.5 pl-4">{items.map((x) => <li key={x}>{x}</li>)}</ul>;
const Panel = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="min-w-0 rounded-xl border p-3"><div className="mb-1.5 text-sm font-semibold">{title}</div>{children}</div>
);

const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Animation clock (s): stops on unmount, pauses while hidden, starts paused under reduced motion. */
function useClock(period: number) {
  const [playing, setPlaying] = useState(() => !prefersReduced());
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!playing || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return;
    let raf = 0;
    let last: number | null = null;
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      if (document.hidden) { last = null; return; }
      if (last === null) { last = now; return; }
      const d = now - last;
      if (d < 45) return;
      last = now;
      setT((x) => (x + Math.min(0.1, d / 1000)) % period);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, period]);
  return { t, playing, setPlaying };
}
function PlayButton({ playing, onToggle }: { playing: boolean; onToggle: () => void }) {
  return (
    <Button variant="outline" onClick={onToggle} aria-label={playing ? 'Pause animation' : 'Play animation'}>
      {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {playing ? 'Pause' : 'Play'}
    </Button>
  );
}

/* ═════════════════════════ TOPIC 1: EFFUSION */

/* ───────────── Light's lab */
type FluidPre = 'chf' | 'para' | 'tb' | 'ca' | 'chyle' | 'ra' | 'blood';
const BASE: P.FluidIn = { sProt: 7, fProt: 2.6, sLdh: 200, fLdh: 90, uln: 220, sAlb: 3.8, fAlb: 1.8, ph: 7.42, glucose: 100, wbc: 400, neut: 20, lymph: 40, ada: 12, tg: 30, chol: 50, hct: 0, sHct: 40, amylaseHigh: false, diuretic: false };
const FLUIDS: Record<FluidPre, { l: string; story: string; f: P.FluidIn }> = {
  chf: { l: 'Heart failure on furosemide', story: 'Man, 78, both sides, three days of IV diuretic.', f: { ...BASE, fProt: 3.8, fLdh: 115, fAlb: 2.2, diuretic: true } },
  para: { l: 'Pneumonia, day 5', story: 'Woman, 56, fever back after two good days.', f: { ...BASE, fProt: 4.8, fLdh: 1450, fAlb: 2.9, ph: 7.08, glucose: 34, wbc: 18500, neut: 92, lymph: 5, ada: 38 } },
  tb: { l: 'Six weeks of sweats', story: 'Nurse, 29, right pleuritic pain, 5 kg lost.', f: { ...BASE, fProt: 5.4, fLdh: 460, fAlb: 3.1, ph: 7.33, glucose: 72, wbc: 2800, neut: 8, lymph: 86, ada: 68 } },
  ca: { l: 'Breast cancer in 2019', story: 'Woman, 67, slowly more breathless.', f: { ...BASE, fProt: 4.6, fLdh: 420, fAlb: 2.8, ph: 7.31, glucose: 66, wbc: 1900, neut: 14, lymph: 68, ada: 17, hct: 2 } },
  chyle: { l: 'After esophagectomy', story: 'Man, 61, drain turned white when feeding began.', f: { ...BASE, fProt: 4, fLdh: 130, fAlb: 2.7, wbc: 2100, neut: 5, lymph: 88, tg: 840, chol: 70 } },
  ra: { l: 'Long-standing rheumatoid', story: 'Man, 63, nodules, small left effusion.', f: { ...BASE, fProt: 5, fLdh: 980, fAlb: 3, ph: 7.12, glucose: 14, wbc: 3200, neut: 45, lymph: 40, ada: 36, chol: 120 } },
  blood: { l: 'Fell off a ladder', story: 'Man, 44, rib fractures, dull base.', f: { ...BASE, fProt: 5, fLdh: 380, fAlb: 3.1, hct: 26, wbc: 3900, neut: 50, lymph: 30 } },
};
function Gauge({ label, v, cut, max, on }: { label: string; v: number; cut: number; max: number; on: boolean }) {
  const w = Math.min(100, Math.max(0, (v / max) * 100));
  return (
    <div>
      <div className="flex justify-between text-xs"><span>{label}</span><span className="font-semibold tabular-nums">{v.toFixed(2)} <span className="font-normal text-muted-foreground">(cut {cut.toFixed(2)})</span></span></div>
      <div className="relative mt-1 h-3 rounded-full bg-muted">
        <div className="h-3 rounded-full transition-all" style={{ width: `${w}%`, background: on ? RED : GREEN }} />
        <div className="absolute -top-1 h-5 w-0.5 bg-foreground" style={{ left: `${(cut / max) * 100}%` }} aria-hidden />
      </div>
    </div>
  );
}
function LightsLab() {
  const [pre, setPre] = useState<FluidPre | null>('chf');
  const [f, setF] = useState<P.FluidIn>(FLUIDS.chf.f);
  const [tab, setTab] = useState<'p' | 'c' | 's'>('p');
  const set = <K extends keyof P.FluidIn>(k: K) => (v: P.FluidIn[K]) => { setPre(null); setF((o) => ({ ...o, [k]: v })); };
  const L = P.lights(f);
  const causes = P.rankCauses(f);
  const n = [L.c1, L.c2, L.c3].filter(Boolean).length;
  return (
    <Frame id="lights-lab" title="Pleural fluid lab" sub="Set the serum and the fluid. Light's fires, the gradients check it, then the causes are ranked with their reasons." src={['pl-bts', 'pl-porcel', 'pl-aafp']}>
      <Chips label="Patients" items={(Object.keys(FLUIDS) as FluidPre[]).map((k) => ({ v: k, l: FLUIDS[k].l }))} active={pre} onPick={(k) => { setPre(k); setF(FLUIDS[k].f); }} />
      {pre && <p className="mt-2 text-sm text-muted-foreground">{FLUIDS[pre].story}</p>}
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Segmented value={tab} onChange={setTab} options={[{ v: 'p', l: 'Protein, LDH' }, { v: 'c', l: 'pH, sugar, cells' }, { v: 's', l: 'Special tests' }]} label="Inputs" />
          {tab === 'p' && <div className="grid gap-3 sm:grid-cols-2">
            <Slider label="Serum protein" unit=" g/dL" min={3} max={9} step={0.1} value={f.sProt} onChange={set('sProt')} />
            <Slider label="Fluid protein" unit=" g/dL" min={0.5} max={7} step={0.1} value={f.fProt} onChange={set('fProt')} accent={BLUE} />
            <Slider label="Serum LDH" unit=" IU/L" min={80} max={800} step={5} value={f.sLdh} onChange={set('sLdh')} />
            <Slider label="Fluid LDH" unit=" IU/L" min={20} max={3000} step={5} value={f.fLdh} onChange={set('fLdh')} accent={BLUE} />
            <Slider label="Serum albumin" unit=" g/dL" min={1} max={5} step={0.1} value={f.sAlb} onChange={set('sAlb')} />
            <Slider label="Fluid albumin" unit=" g/dL" min={0.3} max={4} step={0.1} value={f.fAlb} onChange={set('fAlb')} accent={BLUE} />
            <Slider label="Lab upper limit, serum LDH" unit=" IU/L" min={150} max={350} step={5} value={f.uln} onChange={set('uln')} />
            <Toggle label="On diuretics" on={f.diuretic} onChange={set('diuretic')} />
          </div>}
          {tab === 'c' && <div className="grid gap-3 sm:grid-cols-2">
            <Slider label="Fluid pH" min={6.6} max={7.6} step={0.01} value={f.ph} onChange={set('ph')} accent={BLUE} />
            <Slider label="Fluid glucose" unit=" mg/dL" min={0} max={200} step={2} value={f.glucose} onChange={set('glucose')} accent={BLUE} />
            <Slider label="White cells" unit=" /mm³" min={0} max={50000} step={100} value={f.wbc} onChange={set('wbc')} />
            <Slider label="Neutrophils" unit="%" min={0} max={100} value={f.neut} onChange={(v) => { setPre(null); setF((o) => ({ ...o, neut: v, lymph: Math.min(o.lymph, 100 - v) })); }} />
            <Slider label="Lymphocytes" unit="%" min={0} max={100} value={f.lymph} onChange={(v) => { setPre(null); setF((o) => ({ ...o, lymph: v, neut: Math.min(o.neut, 100 - v) })); }} />
          </div>}
          {tab === 's' && <div className="grid gap-3 sm:grid-cols-2">
            <Slider label="ADA" unit=" U/L" min={0} max={150} value={f.ada} onChange={set('ada')} />
            <Slider label="Triglycerides" unit=" mg/dL" min={5} max={1500} step={5} value={f.tg} onChange={set('tg')} />
            <Slider label="Cholesterol" unit=" mg/dL" min={10} max={600} step={5} value={f.chol} onChange={set('chol')} />
            <Slider label="Fluid hematocrit" unit="%" min={0} max={45} value={f.hct} onChange={set('hct')} accent={RED} />
            <Slider label="Blood hematocrit" unit="%" min={18} max={55} value={f.sHct} onChange={set('sHct')} />
            <Toggle label="Fluid amylase above serum limit" on={f.amylaseHigh} onChange={set('amylaseHigh')} />
          </div>}
        </div>
        <div className="min-w-0 space-y-3">
          <Plot w={360} h={220} x={[0, 1]} y={[0, 3]} xTicks={[0, 0.25, 0.5, 0.75, 1]} yTicks={[0, 0.6, 1, 2, 3]} xLabel="Protein ratio, fluid / serum" yLabel="LDH ratio" title="Light's map: protein ratio against LDH ratio">
            {(sx, sy) => {
              const cx = sx(Math.min(1, L.protR)), cy = sy(Math.min(3, L.ldhR));
              return (
                <g>
                  <path d={`M${sx(0)},${sy(3)} H${sx(1)} V${sy(0)} H${sx(0.5)} V${sy(0.6)} H${sx(0)} Z`} fill={RED} fillOpacity={0.13} />
                  <rect x={sx(0)} y={sy(0.6)} width={sx(0.5) - sx(0)} height={sy(0) - sy(0.6)} fill={GREEN} fillOpacity={0.18} />
                  <text x={sx(0.02)} y={sy(0.24)} fontSize={10} fill="currentColor">transudate</text>
                  <text x={sx(0.98)} y={sy(2.7)} fontSize={10} fill="currentColor" textAnchor="end">exudate</text>
                  <circle cx={cx} cy={cy} r={7} fill={L.exudate ? RED : GREEN} stroke="white" strokeWidth={2} />
                </g>
              );
            }}
          </Plot>
          <Gauge label="Protein ratio" v={L.protR} cut={0.5} max={1} on={L.c1} />
          <Gauge label="LDH ratio" v={L.ldhR} cut={0.6} max={3} on={L.c2} />
          <Gauge label="Fluid LDH / upper limit" v={L.ldhUln} cut={0.67} max={3} on={L.c3} />
          <Verdict tone={!L.exudate ? 'ok' : L.relabel ? 'warn' : 'stop'} title={!L.exudate ? 'Transudate: 0 of 3 criteria' : L.relabel ? `Exudate by Light's (${n} of 3), but the gradient disagrees` : `Exudate: ${n} of 3 criteria (one is enough)`}>
            Albumin gradient {L.albGrad.toFixed(1)} g/dL (above 1.2 favors transudate), protein gradient {L.protGrad.toFixed(1)} g/dL (above 3.1). {L.relabel ? (f.diuretic ? 'On diuretics this fluid is a transudate that lost water.' : 'Use the gradient only when heart failure or cirrhosis fits the patient.') : ''}
          </Verdict>
        </div>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2" aria-live="polite">
        {causes.length === 0 && <Verdict tone="info" title="No pattern fits">Repeat the tap, get a contrast CT and think about pleural biopsy.</Verdict>}
        {causes.map((c, i) => (
          <div key={c.id} className={cn('rounded-xl border p-3 text-sm', i === 0 && 'border-primary bg-primary/5')}>
            <div className="font-semibold">{i + 1}. {c.l}</div>
            <div className="mt-1 text-xs text-muted-foreground"><Bullets items={c.why} /></div>
            <div className="mt-1 text-xs"><b>Next:</b> {c.next}</div>
          </div>
        ))}
      </div>
    </Frame>
  );
}

/* ───────────── fluid gallery */
type Test = 'light' | 'ph' | 'cells' | 'gram' | 'tg' | 'ada' | 'hct' | 'cyto' | 'extra';
const TESTS_L: Record<Test, string> = { light: "Light's", ph: 'pH and glucose', cells: 'Cell count', gram: 'Gram stain, culture', tg: 'Lipids', ada: 'ADA', hct: 'Hematocrit', cyto: 'Cytology', extra: 'Special' };
interface Jar { id: string; look: string; c1: string; c2: string; cloud: boolean; story: string; r: Record<Test, string>; key: Test; dx: string; why: string }
const JARS: Jar[] = [
  { id: 'straw', look: 'Clear, straw', c1: 'hsl(50 75% 75%)', c2: 'hsl(48 70% 62%)', cloud: false, story: 'Both sides, ankle edema, raised neck veins.', key: 'light', dx: 'Heart failure', why: 'A clear bilateral transudate in a patient with a raised venous pressure. Typical bilateral heart failure effusions need no tap; tap when one-sided, painful, febrile or stubborn.', r: { light: 'Transudate, 0 of 3', ph: '7.45, glucose 104 mg/dL', cells: '180, mostly lymphocytes', gram: 'Negative', tg: 'Triglycerides 18 mg/dL', ada: '6 U/L', hct: '0%', cyto: 'Reactive mesothelial cells', extra: 'NT-proBNP raised in serum' } },
  { id: 'pus', look: 'Thick yellow, putrid', c1: 'hsl(52 45% 68%)', c2: 'hsl(45 45% 48%)', cloud: true, story: 'Poor teeth, alcohol use, three weeks of fever.', key: 'gram', dx: 'Anaerobic empyema', why: 'Pus is the diagnosis; the smell names the flora. Do not run pus through a gas analyzer: it needs a drain, not a pH.', r: { light: 'Exudate, 3 of 3', ph: 'Not needed: this is pus', cells: '78,000, degenerate neutrophils', gram: 'Mixed flora', tg: 'Triglycerides 40 mg/dL', ada: '92 U/L (neutrophils raise it)', hct: '1%', cyto: 'Neutrophils only', extra: 'Putrid smell' } },
  { id: 'blood', look: 'Dark red', c1: 'hsl(0 70% 42%)', c2: 'hsl(355 75% 28%)', cloud: true, story: 'Stab wound, left chest, an hour ago.', key: 'hct', dx: 'Hemothorax', why: 'Fluid hematocrit is over half of the blood value. Color lies: a hematocrit of only a few percent already looks like blood.', r: { light: 'Exudate, 3 of 3', ph: '7.36, glucose 98 mg/dL', cells: 'Red cells too many to count', gram: 'Negative', tg: 'Triglycerides 60 mg/dL', ada: '10 U/L', hct: '27%, blood 38% (ratio 0.71)', cyto: 'Blood', extra: 'Clots in the jar' } },
  { id: 'rose', look: 'Blood-tinged', c1: 'hsl(8 65% 68%)', c2: 'hsl(5 60% 52%)', cloud: false, story: 'Smoker, 71, weight loss, whole left side white.', key: 'cyto', dx: 'Malignant effusion', why: 'Cytology names it. One sample finds about 46-60% overall: high in ovarian cancer and adenocarcinoma, poor in mesothelioma, so a negative result means biopsy, not reassurance.', r: { light: 'Exudate, 3 of 3', ph: '7.29, glucose 58 mg/dL', cells: '2,100, 70% lymphocytes', gram: 'Negative', tg: 'Triglycerides 45 mg/dL', ada: '15 U/L', hct: '3%, blood 39%', cyto: 'Adenocarcinoma, TTF-1 positive', extra: 'Send 25-50 mL' } },
  { id: 'milk', look: 'Milky white', c1: 'hsl(40 40% 95%)', c2: 'hsl(40 30% 85%)', cloud: true, story: 'Neck and mediastinal nodes, night sweats.', key: 'tg', dx: 'Chylothorax', why: 'Triglycerides over 110 mg/dL with chylomicrons: a torn or blocked thoracic duct. Here lymphoma. Cholesterol above 200 mg/dL with low triglycerides would be pseudochylothorax.', r: { light: 'Exudate, 1 of 3', ph: '7.43, glucose 110 mg/dL', cells: '3,400, 90% lymphocytes', gram: 'Negative', tg: 'Triglycerides 640, cholesterol 72 mg/dL', ada: '14 U/L', hct: '0%', cyto: 'Lymphocytes, flow cytometry sent', extra: 'Chylomicrons present' } },
  { id: 'anchovy', look: 'Brown, anchovy paste', c1: 'hsl(18 45% 42%)', c2: 'hsl(14 50% 27%)', cloud: true, story: 'Back from a year abroad, right upper belly pain, liver tender.', key: 'extra', dx: 'Ruptured amebic liver abscess', why: 'Anchovy-brown fluid on the right with a tender liver: an amebic abscess has crossed the diaphragm.', r: { light: 'Exudate, 3 of 3', ph: '7.21, glucose 62 mg/dL', cells: '9,000, debris', gram: 'No bacteria', tg: 'Triglycerides 50 mg/dL', ada: '30 U/L', hct: '2%', cyto: 'Necrotic debris', extra: 'Entamoeba serology positive' } },
  { id: 'black', look: 'Black', c1: 'hsl(240 8% 22%)', c2: 'hsl(240 10% 9%)', cloud: true, story: 'Leukemia, neutropenia, cavity near the pleura.', key: 'gram', dx: 'Aspergillus pleural infection', why: 'Black fluid is rare. Fungal spores do it, and so can pigment from melanoma or old blood.', r: { light: 'Exudate, 3 of 3', ph: '7.15, glucose 40 mg/dL', cells: '4,000', gram: 'Septate hyphae; Aspergillus niger grows', tg: 'Triglycerides 30 mg/dL', ada: '28 U/L', hct: '1%', cyto: 'Hyphae, no tumor cells', extra: 'Galactomannan positive' } },
  { id: 'tb', look: 'Cloudy straw', c1: 'hsl(46 70% 66%)', c2: 'hsl(42 60% 52%)', cloud: true, story: 'Age 24, five weeks of fever, sharp right-sided pain.', key: 'ada', dx: 'Tuberculous pleuritis', why: 'Lymphocytes plus ADA above 40 U/L (sensitivity 93%, specificity 90%). Smear is usually negative because the fluid holds few bacilli: biopsy and culture prove it and give the resistance pattern.', r: { light: 'Exudate, 3 of 3', ph: '7.34, glucose 74 mg/dL', cells: '3,000, 88% lymphocytes', gram: 'No growth; acid-fast smear negative', tg: 'Triglycerides 35 mg/dL', ada: '71 U/L', hct: '0%', cyto: 'Lymphocytes, few mesothelial cells', extra: 'HIV test sent' } },
];
function JarSvg({ j, on }: { j: Jar; on: boolean }) {
  return (
    <svg viewBox="0 0 60 80" className="h-auto w-full" aria-hidden>
      <defs><linearGradient id={`pl-jar-${j.id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={j.c1} /><stop offset="1" stopColor={j.c2} /></linearGradient></defs>
      <rect x={16} y={4} width={28} height={9} rx={2} fill={BLUE} />
      <path d="M18,13 h24 v7 q9,4 9,12 v34 q0,8 -8,8 h-26 q-8,0 -8,-8 v-34 q0,-8 9,-12 z" fill="none" stroke="currentColor" strokeOpacity={0.6} strokeWidth={on ? 2.4 : 1.3} />
      <path d="M10.5,34 h39 v32 q0,6.5 -7,6.5 h-25 q-7,0 -7,-6.5 z" fill={`url(#pl-jar-${j.id})`} />
      {j.cloud && [0, 1, 2, 3, 4, 5, 6].map((k) => <circle key={k} cx={14 + 32 * P.hash2(k, 1, 3)} cy={40 + 28 * P.hash2(k, 2, 5)} r={1 + 1.6 * P.hash2(k, 4, 9)} fill={k % 2 ? j.c1 : j.c2} opacity={0.75} />)}
      <path d="M15,38 v24" stroke="white" strokeOpacity={0.4} strokeWidth={2.4} strokeLinecap="round" />
    </svg>
  );
}
function FluidGallery() {
  const [i, setI] = useState(0);
  const [shown, setShown] = useState<Test[]>([]);
  const [pick, setPick] = useState<string | null>(null);
  const j = JARS[i];
  const opts = useMemo(() => {
    const o = [JARS[i], JARS[(i + 2) % 8], JARS[(i + 5) % 8], JARS[(i + 7) % 8]];
    const k = (i * 3 + 1) % 4;
    return [...o.slice(k), ...o.slice(0, k)].map((x) => x.dx);
  }, [i]);
  const go = (k: number) => { setI(k); setShown([]); setPick(null); };
  return (
    <Frame id="pleural-fluid-gallery" title="Name the fluid" sub="Pick a jar, look, order as few tests as you can, then commit to a cause." src={['pl-gp', 'pl-msdeff', 'pl-bts']}>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {JARS.map((x, k) => (
          <button key={x.id} type="button" onClick={() => go(k)} aria-pressed={k === i} aria-label={`Jar ${k + 1}: ${x.look}`}
            className={cn('rounded-xl border p-1.5 text-center text-[10px] leading-tight transition hover:border-primary', k === i && 'border-primary bg-primary/10')}>
            <JarSvg j={x} on={k === i} />{x.look}
          </button>
        ))}
      </div>
      <div className="mt-3 rounded-xl bg-muted/60 p-3 text-sm"><b>{j.look}.</b> {j.story}</div>
      <div className="mt-3 text-sm font-medium">Order tests ({shown.length} so far)</div>
      <div className="mt-1 grid gap-2 sm:grid-cols-3">
        {(Object.keys(TESTS_L) as Test[]).map((k) => {
          const on = shown.includes(k) || !!pick;
          return (
            <button key={k} type="button" disabled={on} onClick={() => setShown((s) => [...s, k])}
              className={cn('rounded-xl border p-2 text-left text-xs transition', on ? 'bg-card' : 'hover:border-primary', pick && k === j.key && 'ring-2 ring-emerald-500')}>
              <span className="font-semibold">{TESTS_L[k]}</span><span className="block text-muted-foreground">{on ? j.r[k] : 'tap to run'}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label="Your diagnosis">
        {opts.map((o) => (
          <button key={o} type="button" disabled={!!pick} onClick={() => setPick(o)}
            className={cn('rounded-xl border p-2.5 text-left text-sm transition', !pick && 'hover:border-primary hover:bg-primary/5', pick && o === j.dx && 'ring-2 ring-emerald-500', pick === o && o !== j.dx && 'ring-2 ring-rose-500')}>{o}</button>
        ))}
      </div>
      {pick && (
        <div className="mt-3 space-y-2">
          <Verdict tone={pick === j.dx ? 'ok' : 'warn'} title={pick === j.dx ? `Right, with ${shown.length} test${shown.length === 1 ? '' : 's'}: ${j.dx}` : `It is ${j.dx}`}>{j.why} The test that settles it: {TESTS_L[j.key]}.</Verdict>
          <Button onClick={() => go((i + 1) % JARS.length)}>Next jar</Button>
        </div>
      )}
    </Frame>
  );
}

/* ───────────── empyema pathway */
const stageOf = (s: number) => (s < 34 ? 0 : s < 72 ? 1 : 2);
const STAGE = [
  { l: 'Exudative (simple parapneumonic)', d: 'Inflamed pleura leaks thin sterile fluid. It moves freely. Antibiotics alone can clear it.' },
  { l: 'Fibrinopurulent (complicated)', d: 'Bacteria and neutrophils cross over. They burn glucose and make acid, cells die and release LDH, and fibrin builds walls inside the fluid.' },
  { l: 'Organizing (peel)', d: 'Fibroblasts turn the fibrin into a stiff rind. The lung is trapped: drainage and enzymes cannot peel it.' },
];
function EmpyemaPicture({ s, pus }: { s: number; pus: boolean }) {
  const st = stageOf(s);
  const fib = Math.max(0, (s - 28) / 44), peel = Math.max(0, (s - 66) / 34);
  const strands = Math.round(Math.min(1, fib) * 11);
  const fluid = pus ? PUS : st === 0 ? 'hsl(50 80% 78%)' : st === 1 ? 'hsl(48 65% 66%)' : 'hsl(42 45% 58%)';
  const h = 150;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <svg viewBox="0 0 240 190" className="h-auto w-full" role="img" aria-label={`Pleural space, ${STAGE[st].l}`}>
        <rect x={0} y={10} width={44} height={h} fill="hsl(18 45% 62%)" fillOpacity={0.55} />
        {[30, 78, 126].map((y) => <ellipse key={y} cx={24} cy={y + 8} rx={12} ry={15} fill={BONE} stroke="currentColor" strokeOpacity={0.35} />)}
        <path d={`M44,10 V${10 + h}`} stroke={RED} strokeWidth={2 + peel * 7} strokeOpacity={0.75} />
        <path d={`M46,28 Q${104 + s * 0.1},84 122,${10 + h} H46 Z`} fill={fluid} />
        <path d={`M46,10 H240 V${10 + h} H122 Q${104 + s * 0.1},84 46,28 Z`} fill={LUNG} fillOpacity={0.55} />
        <path d={`M46,28 Q${104 + s * 0.1},84 122,${10 + h}`} fill="none" stroke={peel > 0 ? 'hsl(35 45% 45%)' : RED} strokeWidth={2 + peel * 9} strokeLinecap="round" />
        {Array.from({ length: strands }, (_, k) => {
          const y = 55 + k * 9.4, w = Math.max(8, (y - 28) * 0.55);
          return <path key={k} d={`M47,${y} q${w * 0.5},${-10 + 18 * P.hash2(k, 1)} ${w},${6 * P.hash2(k, 2) - 3} ${k % 2 ? `m${-w * 0.6},-3 l${w * 0.3},12` : ''}`} fill="none" stroke="hsl(40 60% 30%)" strokeWidth={1.4} />;
        })}
        {st > 0 && Array.from({ length: 14 }, (_, k) => <circle key={k} cx={52 + 46 * P.hash2(k, 7) * (0.4 + k / 22)} cy={80 + 72 * P.hash2(k, 8)} r={1.6} fill="hsl(265 50% 45%)" />)}
        {[150, 180, 208].map((x, k) => <circle key={x} cx={x} cy={60 + k * 26} r={9} fill="none" stroke="currentColor" strokeOpacity={0.25} />)}
        <g fontSize={10} fill="currentColor"><text x={2} y={182}>chest wall</text><text x={62} y={182}>pleural space</text><text x={176} y={182}>lung</text>{peel > 0.1 && <text x={128} y={150}>peel</text>}</g>
      </svg>
      <svg viewBox="0 0 240 190" className="h-auto w-full rounded-xl" role="img" aria-label="What the ultrasound probe shows">
        <rect width={240} height={190} fill="hsl(220 20% 5%)" />
        {Array.from({ length: 60 }, (_, k) => <rect key={k} x={240 * P.hash2(k, 1, 91)} y={34 * P.hash2(k, 2, 92)} width={16} height={1.6} fill="white" opacity={0.15 + 0.3 * P.hash2(k, 3, 93)} />)}
        <path d="M0,38 H240" stroke="white" strokeWidth={2 + peel * 7} opacity={0.85} />
        {st > 0 && Array.from({ length: Math.round(50 * Math.min(1, fib)) }, (_, k) => <circle key={k} cx={240 * P.hash2(k, 4, 94)} cy={44 + 80 * P.hash2(k, 5, 95)} r={0.9} fill="white" opacity={0.45} />)}
        {Array.from({ length: Math.round(strands * 0.8) }, (_, k) => <path key={k} d={`M${14 + k * 26},40 q${16 * P.hash2(k, 6) - 6},44 ${12 * P.hash2(k, 7)},86 ${k % 2 ? 'm-4,-46 h24' : ''}`} fill="none" stroke="white" strokeWidth={1.3} opacity={0.8} />)}
        <path d="M0,130 Q60,118 120,126 T240,120 V190 H0 Z" fill="hsl(220 8% 42%)" />
        <path d="M0,130 Q60,118 120,126 T240,120" fill="none" stroke="white" strokeWidth={2 + peel * 6} opacity={0.85} />
        <g fontSize={10} fill="white"><text x={6} y={14}>Ultrasound</text><text x={6} y={64}>{st === 0 ? 'black, free fluid' : st === 1 ? 'strands and echoes' : 'honeycomb, thick pleura'}</text><text x={150} y={176}>lung, no air</text></g>
      </svg>
    </div>
  );
}
type EmpPre = 'simple' | 'zone' | 'acid' | 'pus' | 'child';
const MIST: { l: string; v: number; x: string }[] = [
  { l: 'Placebo', v: 17.2, x: 'surgery 16%' }, { l: 'tPA alone', v: 17.2, x: 'no better' }, { l: 'DNase alone', v: 14.7, x: 'surgery 39%' }, { l: 'tPA + DNase', v: 29.5, x: 'surgery 4%' },
];
function EmpyemaPath() {
  const init = { who: 'adult' as P.Who, pus: false, organism: false, ph: 7.16, ldh: 1300, glucose: 48, sept: true, size: 'moderate' as P.EmpIn['size'], distress: true, h48: 'na' as P.EmpIn['h48'], bleedRisk: false };
  const [e, setE] = useState<P.EmpIn>(init);
  const [s, setS] = useState(52);
  const [r, setR] = useState<P.RapidIn>({ urea: 9.5, age: 68, purulent: false, hospital: false, alb: 25 });
  const up = (q: Partial<P.EmpIn>) => setE((o) => ({ ...o, ...q }));
  const stage = (v: number) => {
    setS(v);
    const ph = v < 34 ? 7.45 - v * 0.0035 : v < 72 ? 7.33 - (v - 34) * 0.0085 : 7 - (v - 72) * 0.006;
    up({ ph: Number(ph.toFixed(2)), ldh: Math.round((250 + 0.25 * v * v) / 10) * 10, glucose: Math.max(5, Math.round(105 - v)), sept: v >= 42, h48: 'na', organism: false, pus: false });
  };
  const presets: Record<EmpPre, [number, Partial<P.EmpIn>]> = {
    simple: [16, { who: 'adult', pus: false, organism: false, ph: 7.43, ldh: 310, glucose: 92, sept: false, size: 'small', distress: false, h48: 'na' }],
    zone: [40, { who: 'adult', pus: false, organism: false, ph: 7.28, ldh: 1150, glucose: 66, sept: true, size: 'moderate', distress: false, h48: 'na' }],
    acid: [52, init],
    pus: [68, { who: 'adult', pus: true, organism: true, ph: 6.95, ldh: 4000, glucose: 12, sept: true, size: 'large', distress: true, h48: 'poor' }],
    child: [56, { who: 'child', pus: false, organism: false, ph: 7.1, ldh: 1900, glucose: 30, sept: true, size: 'large', distress: true, h48: 'na' }],
  };
  const [pre, setPre] = useState<EmpPre | null>('acid');
  const out = P.empyemaPlan(e);
  const tone: Tone = out.act === 'watch' || out.act === 'finish' ? 'ok' : out.act === 'consider' ? 'warn' : out.act === 'surgery' ? 'stop' : 'info';
  const R = P.rapid({ ...r, purulent: e.pus });
  const st = stageOf(s);
  const chg = (q: Partial<P.EmpIn>) => { setPre(null); up(q); };
  const LADDER: [P.EmpOut['act'][], string][] = [[['watch'], 'Antibiotics'], [['drain', 'consider'], 'Small drain'], [['enzyme'], e.who === 'child' ? 'tPA' : 'tPA + DNase'], [['surgery'], 'VATS']];
  return (
    <Frame id="empyema-path" title="From simple fluid to trapped lung" sub="Drag the stage and watch the fluid, the ultrasound and the chemistry change together. Then decide." src={['pl-bts', 'pl-btsapp', 'pl-pids2026', 'pl-cps', 'pl-pilot', 'pl-mist2']}>
      <Chips label="Patients" active={pre} items={[{ v: 'simple', l: 'Thin fluid' }, { v: 'zone', l: 'Gray zone' }, { v: 'acid', l: 'Acid fluid' }, { v: 'pus', l: 'Pus, failing at 48 h' }, { v: 'child', l: 'Child, age 4' }]} onPick={(k) => { setPre(k); setS(presets[k][0]); up(presets[k][1]); }} />
      <div className="mt-3"><Slider label={`Stage: ${STAGE[st].l}`} value={s} min={0} max={100} unit="%" onChange={(v) => { setPre(null); stage(v); }} hint={STAGE[st].d} accent={AMBER} /></div>
      <div className="mt-3"><EmpyemaPicture s={s} pus={e.pus} /></div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Segmented label="Patient" value={e.who} onChange={(v) => chg({ who: v })} options={[{ v: 'adult', l: 'Adult' }, { v: 'child', l: 'Child' }]} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Toggle label="Frank pus" on={e.pus} onChange={(v) => chg({ pus: v })} />
            {e.who === 'adult' ? <Toggle label="Organism on stain or culture" on={e.organism} onChange={(v) => chg({ organism: v })} /> : <Toggle label="Respiratory distress" on={e.distress} onChange={(v) => chg({ distress: v })} />}
          </div>
          {e.who === 'adult' && <>
            <Slider label="Fluid pH" value={e.ph} min={6.6} max={7.6} step={0.01} onChange={(v) => chg({ ph: v })} hint="Heparinized blood-gas syringe, no air, no local anesthetic in it: lidocaine drops the pH." />
            <div className="grid gap-3 sm:grid-cols-2">
              <Slider label="Fluid LDH" unit=" IU/L" value={e.ldh} min={50} max={5000} step={10} onChange={(v) => chg({ ldh: v })} />
              <Slider label="Glucose" unit=" mg/dL" value={e.glucose} min={0} max={150} onChange={(v) => chg({ glucose: v })} />
              <Toggle label="Septations" on={e.sept} onChange={(v) => chg({ sept: v })} />
              <Toggle label="High bleeding risk" on={e.bleedRisk} onChange={(v) => chg({ bleedRisk: v })} hint="Anticoagulated, recent bleed" />
            </div>
          </>}
          <Segmented label="Size" value={e.size} onChange={(v) => chg({ size: v })} options={[{ v: 'small', l: 'Small' }, { v: 'moderate', l: 'Moderate' }, { v: 'large', l: 'Large' }]} />
          <Segmented label="48 hours after drainage" value={e.h48} onChange={(v) => chg({ h48: v })} options={[{ v: 'na', l: 'Not there yet' }, { v: 'good', l: 'Better' }, { v: 'poor', l: 'Still septic' }]} />
        </div>
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-4 gap-1" aria-hidden>
            {LADDER.map(([a, l]) => <div key={l} className={cn('rounded-lg p-2 text-center text-[11px] font-semibold leading-tight', a.includes(out.act) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>{l}</div>)}
          </div>
          <Verdict tone={tone} title={out.title}>
            <div className="text-xs font-semibold uppercase tracking-wide">Why</div><Bullets items={out.why} />
            <div className="mt-2 text-xs font-semibold uppercase tracking-wide">Next</div><Bullets items={out.next} />
          </Verdict>
          {e.who === 'adult' ? (
            <Panel title={`RAPID ${R.total} of 7: ${R.cat} risk`}>
              <div className="grid gap-2 sm:grid-cols-2">
                <Slider label="Urea" unit=" mmol/L" min={1} max={25} step={0.1} value={r.urea} onChange={(v) => setR({ ...r, urea: v })} hint={`BUN ${Math.round(r.urea * 2.8)} mg/dL`} />
                <Slider label="Age" unit=" y" min={18} max={95} value={r.age} onChange={(v) => setR({ ...r, age: v })} />
                <Slider label="Albumin" unit=" g/L" min={12} max={45} value={r.alb} onChange={(v) => setR({ ...r, alb: v })} />
                <Toggle label="Hospital-acquired" on={r.hospital} onChange={(v) => setR({ ...r, hospital: v })} />
              </div>
              <div className="mt-2 grid grid-cols-5 gap-1 text-center text-[11px]">
                {R.items.map((i) => <div key={i.k} className={cn('rounded-lg p-1', i.pts ? 'bg-rose-500/15' : 'bg-muted')} title={i.l}><b>{i.k}</b> +{i.pts}<div className="text-muted-foreground">{i.v}</div></div>)}
              </div>
              <p className="mt-2 text-xs">Dead at 3 months: <b>{R.m3}%</b>; at 12 months: <b>{R.m12}%</b> (PILOT). Non-purulent fluid scores a point. The score gives prognosis; no trial has used it to pick treatment.</p>
            </Panel>
          ) : <Panel title="Why children differ"><p className="text-sm">Children rarely die of empyema, and tPA alone works as well as VATS first. DNase adds nothing. The RAPID score was built in adults.</p></Panel>}
        </div>
      </div>
      <div className="mt-4 rounded-xl border p-3">
        <div className="text-sm font-semibold">MIST2: how much of the chest film cleared in 7 days</div>
        <div className="mt-2 space-y-1.5">
          {MIST.map((m) => (
            <div key={m.l} className="grid grid-cols-[84px_1fr_92px] items-center gap-2 text-xs">
              <span>{m.l}</span><span className="h-4 rounded bg-muted"><span className="block h-4 rounded" style={{ width: `${m.v * 3}%`, background: m.v > 20 ? GREEN : 'hsl(220 10% 60%)' }} /></span><span className="tabular-nums">{m.v}%, {m.x}</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">tPA cuts fibrin; DNase thins the DNA that makes pus sticky. Either one alone fails.</p>
      </div>
    </Frame>
  );
}

/* ───────────── safe tap */
type SiteId = 'tri' | 'low' | 'pec' | 'lat' | 'apex';
const SITES: Record<SiteId, { x: number; y: number; l: string; tone: Tone; t: string; d: string }> = {
  tri: { x: 176, y: 132, l: 'Middle of the triangle', tone: 'ok', t: 'Right place', d: 'In front of latissimus dorsi, behind pectoralis major, above the nipple line. Thin muscle, no breast, away from the diaphragm.' },
  low: { x: 178, y: 214, l: 'Two hand-widths lower', tone: 'stop', t: 'Below the diaphragm dome', d: 'In expiration the dome reaches far up. Here a blind tube goes into liver or spleen. Only ultrasound can make a low site safe.' },
  pec: { x: 112, y: 128, l: 'Front of the chest', tone: 'warn', t: 'Through pectoralis and breast', d: 'Thick, painful, and a drain here is hard to tunnel and keep.' },
  lat: { x: 246, y: 138, l: 'Behind the triangle', tone: 'warn', t: 'Through latissimus dorsi', d: 'Bulky muscle bleeds and hurts, and the patient lies on the tube.' },
  apex: { x: 178, y: 72, l: 'High in the armpit', tone: 'stop', t: 'Axillary vessels and nerves', d: 'The apex of the triangle lies below the axilla. Higher up are the axillary artery, vein and brachial plexus.' },
};
type Drug = 'none' | 'warf' | 'doac' | 'clop' | 'tica' | 'asa';
const DRUGS: Record<Drug, { l: string; bts: string; hold: boolean }> = {
  none: { l: 'None', bts: 'No coagulation screen needed without a bleeding history.', hold: false },
  warf: { l: 'Warfarin', bts: 'Stop 5 days before. Go ahead when INR is 1.5 or less.', hold: true },
  doac: { l: 'DOAC', bts: 'Stop 24-48 h before. Restart 1 day after a low-risk procedure, 2-3 days after a high-risk one.', hold: true },
  clop: { l: 'Clopidogrel, prasugrel', bts: 'Stop 5 days before.', hold: true },
  tica: { l: 'Ticagrelor', bts: 'Stop 7 days before.', hold: true },
  asa: { l: 'Aspirin, prophylactic heparin', bts: 'Carry on.', hold: false },
};
function SafeTap() {
  const [site, setSite] = useState<SiteId | null>(null);
  const [h, setH] = useState(72);
  const [d, setD] = useState(20);
  const [us, setUs] = useState(28);
  const [fl, setFl] = useState(24);
  const [drug, setDrug] = useState<Drug>('doac');
  const [inr, setInr] = useState(1.3);
  const [plt, setPlt] = useState(140);
  const [urgent, setUrgent] = useState(false);
  const S = site ? SITES[site] : null;
  const zone = h < 14 ? 'rib' : h > 68 ? 'van' : 'ok';
  const place = zone === 'rib' ? 'rib' : d < us ? 'wall' : d <= us + fl ? 'fluid' : 'lung';
  const ny = 150 - h * 0.86, nx = 40 + Math.min(place === 'rib' ? Math.min(d, 14) : d, 80) * 2.6;
  const xP = 40 + us * 2.6, xL = xP + fl * 2.6;
  const btsOk = inr <= 1.5 && !DRUGS[drug].hold;
  const sirOk = inr <= 3 && plt >= 20;
  return (
    <Frame id="safe-tap" title="Where the needle goes" sub="Choose the site, then the height between two ribs, then the depth. Check the blood last on screen, first in life." src={['pl-triangle', 'pl-btsproc', 'pl-sir']}>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold">1. Site for a drain (arm up, looking from the side)</div>
          <svg viewBox="0 0 360 290" className="mt-1 h-auto w-full" role="img" aria-label="Side of the chest with the triangle of safety">
            <path d="M92,284 C78,220 74,150 96,96 C108,66 136,52 160,44 L172,4 H226 L222,48 C262,66 282,110 284,160 C286,214 276,250 270,284 Z" fill="hsl(24 45% 72%)" fillOpacity={0.45} stroke="currentColor" strokeOpacity={0.4} />
            {[0, 1, 2, 3, 4, 5].map((k) => <path key={k} d={`M96,${106 + k * 28} Q190,${70 + k * 30} 270,${114 + k * 28}`} fill="none" stroke={BONE} strokeWidth={9} strokeOpacity={0.65} />)}
            <path d="M94,100 C120,72 150,62 168,62 C164,98 150,132 136,164 C116,170 98,160 88,150 Z" fill={RED} fillOpacity={0.28} />
            <path d="M206,62 C240,72 270,100 282,150 L276,284 H242 C236,220 222,150 206,62 Z" fill={RED} fillOpacity={0.28} />
            <path d="M176,82 L139,164 L225,164 L206,82 Z" fill={GREEN} fillOpacity={0.3} stroke={GREEN} strokeWidth={2} strokeDasharray="5 3" />
            <path d="M92,164 H282" stroke="currentColor" strokeOpacity={0.5} strokeDasharray="3 3" />
            <path d="M92,250 Q184,150 274,250" fill="none" stroke="hsl(20 60% 40%)" strokeWidth={3} />
            <circle cx={92} cy={164} r={4} fill="hsl(350 40% 50%)" />
            <g fontSize={10} fill="currentColor"><text x={4} y={160}>nipple line</text><text x={92} y={106} fontSize={9}>pectoralis</text><text x={232} y={104} fontSize={9}>latissimus</text><text x={196} y={262}>diaphragm dome</text></g>
            {(Object.keys(SITES) as SiteId[]).map((k) => (
              <g key={k} onClick={() => setSite(k)} style={{ cursor: 'pointer' }}>
                <circle cx={SITES[k].x} cy={SITES[k].y} r={12} fill={site === k ? (SITES[k].tone === 'ok' ? GREEN : RED) : 'white'} stroke="black" strokeOpacity={0.6} strokeWidth={1.5} />
                <text x={SITES[k].x} y={SITES[k].y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill={site === k ? 'white' : 'black'}>{(Object.keys(SITES) as SiteId[]).indexOf(k) + 1}</text>
              </g>
            ))}
          </svg>
          <Chips label="Site" active={site} items={(Object.keys(SITES) as SiteId[]).map((k, i) => ({ v: k, l: `${i + 1}. ${SITES[k].l}` }))} onPick={setSite} />
          <div className="mt-2">{S ? <Verdict tone={S.tone} title={S.t}>{S.d}</Verdict> : <Verdict tone="info" title="Tap a number">The triangle: lateral edge of pectoralis major, lateral edge of latissimus dorsi, a line at nipple level (about the 5th space).</Verdict>}</div>
        </div>
        <div className="min-w-0 space-y-2">
          <div className="text-sm font-semibold">2. Height and depth (cut through two ribs)</div>
          <svg viewBox="0 0 360 200" className="h-auto w-full" role="img" aria-label="Two ribs, the neurovascular bundle and the needle">
            <rect x={40} y={8} width={xP - 40} height={172} fill="hsl(24 45% 68%)" fillOpacity={0.45} />
            <rect x={xP} y={8} width={xL - xP} height={172} fill="hsl(48 75% 68%)" fillOpacity={0.6} />
            <rect x={xL} y={8} width={Math.max(0, 352 - xL)} height={172} fill={LUNG} fillOpacity={0.55} />
            <rect x={xP - 42} y={16} width={28} height={38} rx={12} fill={BONE} stroke="currentColor" strokeOpacity={0.5} />
            <rect x={xP - 42} y={138} width={28} height={38} rx={12} fill={BONE} stroke="currentColor" strokeOpacity={0.5} />
            <circle cx={xP - 26} cy={62} r={4.5} fill={BLUE} /><circle cx={xP - 26} cy={72} r={4.5} fill={RED} /><circle cx={xP - 26} cy={82} r={4} fill={AMBER} />
            <line x1={4} x2={nx} y1={ny} y2={ny} stroke="currentColor" strokeWidth={3.5} /><circle cx={nx} cy={ny} r={3} fill={place === 'fluid' && zone === 'ok' ? GREEN : RED} />
            <g fontSize={10} fill="currentColor"><text x={44} y={194}>chest wall</text><text x={xP + 3} y={194}>fluid</text><text x={Math.min(320, xL + 4)} y={194}>lung</text><text x={xP - 12} y={74}>V A N</text></g>
          </svg>
          <Slider label="Needle height in the space" value={h} min={0} max={100} unit="%" onChange={setH} hint="0 = on the lower rib, 100 = under the upper rib" />
          <Slider label="Needle depth" value={d} min={0} max={80} unit=" mm" onChange={setD} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Slider label="Ultrasound: skin to pleura" value={us} min={12} max={55} unit=" mm" onChange={setUs} />
            <Slider label="Ultrasound: fluid depth" value={fl} min={4} max={50} unit=" mm" onChange={setFl} />
          </div>
          <Verdict tone={zone === 'van' ? 'stop' : place === 'lung' ? 'stop' : place === 'fluid' ? (fl < 10 ? 'warn' : 'ok') : 'info'}
            title={zone === 'van' ? 'Too high: vein, artery and nerve run under the upper rib' : zone === 'rib' ? 'On the rib: walk up and slide over its top edge' : place === 'wall' ? `Still in the chest wall: ${us - d} mm to go` : place === 'fluid' ? (fl < 10 ? 'In fluid, but the pocket is under 1 cm' : 'In the fluid, just above the lower rib') : 'Too deep: this is lung'}>
            {zone === 'van' ? 'Aim just above the lower rib. A torn intercostal artery bleeds into the chest unseen.' : place === 'lung' ? `Fluid ended at ${us + fl} mm. Watch the depth marks you set by ultrasound.` : 'Mark skin-to-fluid depth on the scan before you pick up the needle, in the position the patient will hold.'}
          </Verdict>
        </div>
      </div>
      <div className="mt-4 rounded-xl border p-3">
        <div className="mb-2 text-sm font-semibold">3. Blood check</div>
        <Chips label="Drug" active={drug} items={(Object.keys(DRUGS) as Drug[]).map((k) => ({ v: k, l: DRUGS[k].l }))} onPick={setDrug} />
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <Slider label="INR" value={inr} min={0.9} max={5} step={0.1} onChange={setInr} />
          <Slider label="Platelets" value={plt} min={5} max={300} step={5} unit=" x10⁹/L" onChange={setPlt} />
          <Toggle label="Cannot wait" on={urgent} onChange={setUrgent} hint="Sepsis, distress, tension" />
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <Verdict tone={urgent ? 'warn' : btsOk ? 'ok' : 'stop'} title={urgent ? 'BTS: the holds are for elective work' : btsOk ? 'BTS 2023: go ahead' : 'BTS 2023: wait, if this is elective'}>{urgent ? 'Go now with ultrasound, the smallest device that works and your best operator. Correct what you can on the way.' : `${DRUGS[drug].bts}${inr > 1.5 ? ` INR ${inr.toFixed(1)} is above 1.5.` : ''}`}</Verdict>
          <Verdict tone={sirOk ? 'ok' : 'stop'} title={sirOk ? 'SIR 2019: within limits for a low-risk procedure' : 'SIR 2019: correct first'}>Thoracentesis is low risk: INR down to 2.0-3.0 or less, platelets 20 x10⁹/L or more, antiplatelet drugs carry on. The two societies differ; know which one your unit follows.</Verdict>
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════════════════ TOPIC 2: PNEUMOTHORAX */

/* ───────────── lung ultrasound lab */
const BW = 170, BH = 150, MW = 220;
function paint(cv: HTMLCanvasElement | null, w: number, h: number, f: (x: number, y: number) => number) {
  const ctx = cv?.getContext?.('2d');
  if (!ctx) return;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const g = Math.round(255 * Math.min(1, Math.max(0, f(x, y)))), i = 4 * (y * w + x);
    img.data[i] = g; img.data[i + 1] = g; img.data[i + 2] = Math.min(255, g + 6); img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
interface Tag { x: number; y: number; l: string }
const LUSD: Record<P.Lus, { l: string; look: string; means: string; trap: string; tags: Tag[]; m: string }> = {
  normal: { l: 'Normal', look: 'The pleural line shimmers with each breath. Horizontal A lines repeat below it at equal depth steps.', means: 'The two pleural layers touch and move here: no pneumothorax at this spot.', trap: 'It clears only the spot under the probe. Scan the highest point of the chest.', tags: [{ x: 50, y: 24, l: 'pleural line' }, { x: 50, y: 48, l: 'A line' }, { x: 13, y: 60, l: 'rib shadow' }], m: 'Seashore: still waves above, sand below.' },
  ptx: { l: 'Pneumothorax', look: 'The pleural line is bright and still. A lines are clean. No B lines, no shimmer.', means: 'Air separates the layers. Look for the lung point sideways to prove it.', trap: 'Absent sliding alone is not proof: apnea, mainstem tube, pleurodesis, bullae and severe ARDS do it too.', tags: [{ x: 50, y: 24, l: 'still line' }, { x: 50, y: 48, l: 'A line' }], m: 'Barcode (stratosphere): flat lines all the way down.' },
  point: { l: 'Lung point', look: 'Half of the picture slides and half does not, and the border moves with each breath.', means: 'The edge of the pneumothorax: 100% specific.', trap: 'A total collapse has no lung point. Do not hunt for it in a crashing patient.', tags: [{ x: 32, y: 24, l: 'air: still' }, { x: 70, y: 24, l: 'lung: slides' }], m: 'Sand and barcode take turns within one breath.' },
  blines: { l: 'B lines', look: 'Bright rays start at the pleural line, reach the bottom, move with the lung and wipe out A lines.', means: 'Three or more in one rib space: wet or thickened interstitium. Diffuse on both sides with sliding: cardiogenic edema.', trap: 'A single B line at a spot already excludes pneumothorax there.', tags: [{ x: 50, y: 70, l: 'B lines' }], m: 'Vertical bright bands.' },
  consol: { l: 'Consolidation', look: 'Lung looks like liver, with a ragged deep edge and bright air bronchograms.', means: 'Airless lung that reaches the pleura. Bronchograms that move with breathing favor pneumonia over collapse.', trap: 'The spleen and liver look alike: find the diaphragm first.', tags: [{ x: 50, y: 40, l: 'tissue-like lung' }, { x: 50, y: 64, l: 'ragged edge' }], m: 'Solid gray band under the pleura.' },
  effusion: { l: 'Effusion', look: 'A black space between chest wall and lung. The lung line rises and falls.', means: 'Quad sign: pleura above, lung line below, rib shadows at the sides. Free fluid lets the lung line swing.', trap: 'Black does not mean transudate. Echoes or septa mean exudate, but clear black fluid can be anything.', tags: [{ x: 50, y: 36, l: 'fluid' }, { x: 50, y: 53, l: 'lung line' }], m: 'Sinusoid: the lung line swings toward the probe in inspiration.' },
  pulse: { l: 'Lung pulse', look: 'No sliding, but the pleural line twitches with each heartbeat.', means: 'The layers touch, so it is not a pneumothorax. That lung is not being ventilated.', trap: 'After intubation, no sliding with a pulse on the left: think right mainstem tube, not chest drain.', tags: [{ x: 50, y: 24, l: 'twitches at heart rate' }], m: 'Barcode with a thin stripe of sand at each beat.' },
};
function Scan({ kind, tags, clock }: { kind: P.Lus; tags: boolean; clock: { t: number } }) {
  const b = useRef<HTMLCanvasElement | null>(null);
  const m = useRef<HTMLCanvasElement | null>(null);
  const t = clock.t % 8;
  useEffect(() => { paint(b.current, BW, BH, (x, y) => P.lusB(kind, x / BW, y / BH, t, BW, BH)); }, [kind, t]);
  useEffect(() => { paint(m.current, MW, BH, (x, y) => P.lusM(kind, (x / MW) * 8, y / BH, BH)); }, [kind]);
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <figure className="min-w-0">
        <div className="relative overflow-hidden rounded-xl bg-black">
          <canvas ref={b} width={BW} height={BH} className="block h-auto w-full" role="img" aria-label={`B-mode picture: ${LUSD[kind].look}`} />
          <div className="absolute inset-y-0 left-1/2 w-px bg-amber-400/50" aria-hidden />
          {tags && LUSD[kind].tags.map((g) => <span key={g.l} className="absolute -translate-x-1/2 -translate-y-full rounded bg-amber-400/90 px-1 text-[10px] font-semibold text-black" style={{ left: `${g.x}%`, top: `${g.y}%` }}>{g.l}</span>)}
        </div>
        <figcaption className="mt-1 text-xs text-muted-foreground">B-mode. The dotted line is where M-mode looks.</figcaption>
      </figure>
      <figure className="min-w-0">
        <div className="relative overflow-hidden rounded-xl bg-black">
          <canvas ref={m} width={MW} height={BH} className="block h-auto w-full" role="img" aria-label={`M-mode picture: ${LUSD[kind].m}`} />
          <div className="absolute inset-y-0 w-0.5 bg-amber-400" style={{ left: `${(t / 8) * 100}%` }} aria-hidden />
        </div>
        <figcaption className="mt-1 text-xs text-muted-foreground">M-mode, 8 s across. {tags && LUSD[kind].m}</figcaption>
      </figure>
    </div>
  );
}
type Pt = 'rf' | 'lf' | 'side' | 'plaps' | 'vein';
const PTS: { v: Pt; l: string; x: number; y: number }[] = [{ v: 'rf', l: 'Right front', x: 40, y: 48 }, { v: 'lf', l: 'Left front', x: 80, y: 48 }, { v: 'side', l: 'Side, right', x: 22, y: 68 }, { v: 'plaps', l: 'Low back, right', x: 26, y: 92 }, { v: 'vein', l: 'Leg veins', x: 48, y: 150 }];
interface Mys { story: string; s: Record<Exclude<Pt, 'vein'>, P.Lus>; dvt: boolean; dx: string; blue: P.BlueIn; tip?: string }
const DXS = ['Cardiogenic edema', 'Pneumothorax', 'Pulmonary embolism', 'Pneumonia', 'COPD or asthma', 'Mainstem tube'];
const MYS: Mys[] = [
  { story: 'Woman, 74, sat up all night, SpO2 84%, wheeze everywhere.', s: { rf: 'blines', lf: 'blines', side: 'blines', plaps: 'effusion' }, dvt: false, dx: 'Cardiogenic edema', blue: { sliding: 'both', lines: 'B', consol: false, point: false, dvt: false, plaps: true } },
  { story: 'Man, 68, emphysema, sudden right-sided pain while coughing.', s: { rf: 'ptx', lf: 'normal', side: 'point', plaps: 'normal' }, dvt: false, dx: 'Pneumothorax', blue: { sliding: 'absent', lines: 'A', consol: false, point: true, dvt: false, plaps: false } },
  { story: 'Man, 51, two weeks after knee surgery, SpO2 87%, clear chest film.', s: { rf: 'normal', lf: 'normal', side: 'normal', plaps: 'normal' }, dvt: true, dx: 'Pulmonary embolism', blue: { sliding: 'both', lines: 'A', consol: false, point: false, dvt: true, plaps: false } },
  { story: 'Woman, 39, fever, right pleuritic pain, 3 days of cough.', s: { rf: 'normal', lf: 'normal', side: 'normal', plaps: 'consol' }, dvt: false, dx: 'Pneumonia', blue: { sliding: 'both', lines: 'A', consol: false, point: false, dvt: false, plaps: true } },
  { story: 'Man, 66, 50 pack-years, pursed lips, silent chest.', s: { rf: 'normal', lf: 'normal', side: 'normal', plaps: 'normal' }, dvt: false, dx: 'COPD or asthma', blue: { sliding: 'both', lines: 'A', consol: false, point: false, dvt: false, plaps: false } },
  { story: 'Man, 45, high fever, SpO2 82%, right-sided crackles.', s: { rf: 'blines', lf: 'normal', side: 'blines', plaps: 'consol' }, dvt: false, dx: 'Pneumonia', blue: { sliding: 'both', lines: 'AB', consol: false, point: false, dvt: false, plaps: true } },
  { story: 'Woman, 30, intubated five minutes ago, SpO2 falling, tube at 26 cm.', s: { rf: 'normal', lf: 'pulse', side: 'normal', plaps: 'normal' }, dvt: false, dx: 'Mainstem tube', blue: { sliding: 'absent', lines: 'A', consol: false, point: false, dvt: false, plaps: false }, tip: 'BLUE was built in spontaneously breathing patients and has no box for this. The lung pulse on the left says the layers touch: pull the tube back.' },
];
function LusLab() {
  const [mode, setMode] = useState<'learn' | 'blue'>('learn');
  const [kind, setKind] = useState<P.Lus>('normal');
  const [tags, setTags] = useState(true);
  const [i, setI] = useState(0);
  const [pt, setPt] = useState<Pt>('rf');
  const [seen, setSeen] = useState<Pt[]>(['rf']);
  const [pick, setPick] = useState<string | null>(null);
  const clock = useClock(8);
  const c = MYS[i];
  const go = (k: number) => { setI(k); setPt('rf'); setSeen(['rf']); setPick(null); };
  const see = (p: Pt) => { setPt(p); setSeen((s) => (s.includes(p) ? s : [...s, p])); };
  const res = P.blue(c.blue);
  const D = LUSD[kind];
  return (
    <Frame id="lus-lab" title="Lung ultrasound lab" sub="Live B-mode with its M-mode. Learn seven pictures, then scan seven breathless patients with the BLUE protocol." src={['pl-blue', 'pl-lus', 'pl-cochrane']}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <Segmented value={mode} onChange={setMode} options={[{ v: 'learn', l: 'Learn the signs' }, { v: 'blue', l: 'Scan a patient' }]} />
        <PlayButton playing={clock.playing} onToggle={() => clock.setPlaying(!clock.playing)} />
      </div>
      {mode === 'learn' ? (
        <div className="mt-3 space-y-3">
          <Chips label="Picture" active={kind} items={(Object.keys(LUSD) as P.Lus[]).map((k) => ({ v: k, l: LUSD[k].l }))} onPick={setKind} />
          <Scan kind={kind} tags={tags} clock={clock} />
          <Toggle label="Labels" on={tags} onChange={setTags} hint="Switch off to test yourself" />
          <div className="grid gap-2 sm:grid-cols-3" aria-live="polite">
            <Verdict tone="info" title="What you see">{D.look}</Verdict><Verdict tone="ok" title="What it means">{D.means}</Verdict><Verdict tone="warn" title="Trap">{D.trap}</Verdict>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <Chips label="Patient" active={String(i)} items={MYS.map((_, k) => ({ v: String(k), l: String(k + 1) }))} onPick={(k) => go(Number(k))} />
          <div className="rounded-xl bg-muted/60 p-3 text-sm">{c.story}</div>
          <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
            <svg viewBox="0 0 120 170" className="mx-auto h-auto w-32 sm:w-full" role="img" aria-label="Probe positions">
              <path d="M44,8 h32 v14 q22,2 30,14 v70 h-92 v-70 q8,-12 30,-14 z M20,106 h80 l-6,58 h-28 l-6,-34 l-6,34 h-28 z" fill="hsl(24 40% 70%)" fillOpacity={0.4} stroke="currentColor" strokeOpacity={0.4} />
              {PTS.map((p) => <g key={p.v} onClick={() => see(p.v)} style={{ cursor: 'pointer' }}><circle cx={p.x} cy={p.y} r={9} fill={pt === p.v ? AMBER : seen.includes(p.v) ? GREEN : 'white'} stroke="black" strokeOpacity={0.6} /></g>)}
            </svg>
            <div className="min-w-0 space-y-2">
              <Chips label="Probe" active={pt} items={PTS} onPick={see} />
              {pt === 'vein' ? <Verdict tone={c.dvt ? 'stop' : 'ok'} title={c.dvt ? 'Common femoral vein does not compress' : 'Femoral and popliteal veins compress fully'}>{c.dvt ? 'Gray clot fills the lumen under firm pressure.' : 'The walls meet: no clot at these points.'}</Verdict> : <Scan kind={c.s[pt]} tags={!!pick} clock={clock} />}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="Diagnosis">
            {DXS.map((d) => <button key={d} type="button" disabled={!!pick} onClick={() => setPick(d)} className={cn('rounded-xl border p-2 text-left text-sm transition', !pick && 'hover:border-primary', pick && d === c.dx && 'ring-2 ring-emerald-500', pick === d && d !== c.dx && 'ring-2 ring-rose-500')}>{d}</button>)}
          </div>
          {pick && <>
            <Verdict tone={pick === c.dx ? 'ok' : 'warn'} title={`${pick === c.dx ? 'Right' : 'Not this time'}: ${c.dx}`}>
              {c.tip ?? <>{res.profile}: {res.why} {res.se !== null && <b>Sensitivity {res.se}%, specificity {res.sp}% in the 2008 study.</b>}</>} {seen.length < 4 && ' You decided after few probe points: the low back and the veins split pneumonia, embolism and airway disease.'}
            </Verdict>
            <Button onClick={() => go((i + 1) % MYS.length)}>Next patient</Button>
          </>}
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">Pictures are computed, not recorded. In trauma, ultrasound finds 91% of pneumothoraces and a supine film 47%; both are about 99-100% specific.</p>
    </Frame>
  );
}

/* ───────────── BTS pathway */
type PPre = 'psp' | 'big' | 'copd' | 'cough';
const PP0: P.PtxIn = { symptomatic: true, tension: false, hypoxia: false, bilateral: false, lungDisease: false, ageSmoke: false, hemo: false, sizeCm: 3, ctSafe: false, pref: 'quick', ambulatory: true };
const PPS: Record<PPre, { l: string; p: P.PtxIn }> = {
  psp: { l: 'Tall man, 22, mild ache', p: { ...PP0, symptomatic: false, sizeCm: 3.4 } },
  big: { l: 'Student, 19, breathless', p: { ...PP0, sizeCm: 4, pref: 'home' } },
  copd: { l: 'COPD, 71, SpO2 85%', p: { ...PP0, lungDisease: true, ageSmoke: true, hypoxia: true, sizeCm: 2.4 } },
  cough: { l: 'Fibrosis, 60, 1.2 cm rim', p: { ...PP0, lungDisease: true, sizeCm: 1.2 } },
};
function CxrPtx({ cm, tension }: { cm: number; tension: boolean }) {
  const k = Math.min(6, Math.max(0, cm)) * 11;
  const sh = tension ? 16 : 0;
  return (
    <svg viewBox="0 0 320 230" className="h-auto w-full rounded-xl" role="img" aria-label={`Chest film schematic, right pneumothorax with a ${cm.toFixed(1)} cm rim at the hilum`}>
      <rect width={320} height={230} fill="hsl(220 12% 10%)" />
      <path d="M150,28 C96,20 44,70 34,196 Q88,176 146,190 Z" fill="hsl(220 10% 5%)" stroke="hsl(0 0% 70%)" strokeOpacity={0.5} />
      <path d="M170,28 C224,20 276,70 286,196 Q236,178 178,190 Z" fill="hsl(220 8% 24%)" stroke="hsl(0 0% 70%)" strokeOpacity={0.5} />
      {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M240,${60 + i * 26} Q210,${84 + i * 18} 186,${110 + i * 4} M262,${100 + i * 18} Q220,${108 + i * 12} 186,${116 + i * 4}`} fill="none" stroke="white" strokeOpacity={0.14} />)}
      <path d={`M${148},${30 + k * 0.7} C${104 + k * 0.55},${24 + k * 0.7} ${46 + k},${74 + k * 0.4} ${36 + k},${194 - k * 0.12} Q${92 + k * 0.4},${178 - k * 0.1} 146,188 Z`} fill="hsl(220 8% 26%)" stroke="white" strokeWidth={k > 1 ? 1.8 : 0.6} strokeOpacity={0.9} />
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M${64 + k * 0.9},${92 + i * 24} Q${104 + k * 0.4},${98 + i * 14} 142,${112 + i * 4}`} fill="none" stroke="white" strokeOpacity={0.14} />)}
      {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M150,${34 + i * 25} Q92,${18 + i * 25} ${50 - i * 3},${66 + i * 25} M170,${34 + i * 25} Q228,${18 + i * 25} ${270 + i * 3},${66 + i * 25}`} fill="none" stroke="hsl(0 0% 85%)" strokeOpacity={0.22} strokeWidth={5} />)}
      <path d={`M${150 + sh},14 h20 v90 q${54 + sh},40 28,86 h-54 q-16,-40 6,-86 z`} fill="hsl(0 0% 78%)" fillOpacity={0.85} />
      {k > 3 && <g stroke={AMBER} strokeWidth={2} fill={AMBER} fontSize={11}><line x1={43} x2={43 + k * 0.98} y1={122} y2={122} /><text x={6} y={116} stroke="none">{cm.toFixed(1)} cm</text></g>}
      <g fontSize={10} fill="white" fillOpacity={0.7}><text x={8} y={16}>R</text><text x={70} y={222}>{tension ? 'mediastinum pushed left' : 'air outside the white edge, no markings'}</text></g>
    </svg>
  );
}
function PtxPath() {
  const [p, setP] = useState<P.PtxIn>(PPS.psp.p);
  const [pre, setPre] = useState<PPre | null>('psp');
  const set = (q: Partial<P.PtxIn>) => { setPre(null); setP((o) => ({ ...o, ...q })); };
  const o = P.ptxPlan(p);
  const HR: [keyof P.PtxIn, string][] = [['tension', 'Hemodynamic compromise'], ['hypoxia', 'Significant hypoxia'], ['bilateral', 'Both sides'], ['lungDisease', 'Underlying lung disease'], ['ageSmoke', '50 or older, heavy smoking history'], ['hemo', 'Hemopneumothorax']];
  return (
    <Frame id="ptx-path" title="Spontaneous pneumothorax: what to do now" sub="BTS 2023 asks about symptoms, then danger, then what the patient wants. Size only tells you whether a needle is safe." src={['pl-btsapp', 'pl-ers2024', 'pl-breathe', 'pl-brown', 'pl-rampp']}>
      <Chips label="Patients" active={pre} items={(Object.keys(PPS) as PPre[]).map((k) => ({ v: k, l: PPS[k].l }))} onPick={(k) => { setPre(k); setP(PPS[k].p); }} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <CxrPtx cm={p.sizeCm} tension={p.tension} />
          <Slider label="Rim at the hilum" value={p.sizeCm} min={0.5} max={6} step={0.1} unit=" cm" onChange={(v) => set({ sizeCm: v })} hint="2 cm is the BTS line for a safe needle, and about half of the lung volume. ACCP measured apex to cupola: over 3 cm was large." />
          <Toggle label="More than minimal symptoms" on={p.symptomatic} onChange={(v) => set({ symptomatic: v })} />
          <div>
            <div className="mb-1 text-sm font-medium">High-risk characteristics</div>
            <div className="grid gap-2 sm:grid-cols-2">{HR.map(([k, l]) => <Toggle key={k} label={l} on={p[k] as boolean} onChange={(v) => set({ [k]: v } as Partial<P.PtxIn>)} />)}</div>
          </div>
          <Toggle label="CT shows a window that can be reached safely" on={p.ctSafe} onChange={(v) => set({ ctSafe: v })} />
          <Segmented label="What matters most to the patient" value={p.pref} onChange={(v) => set({ pref: v })} options={[{ v: 'avoid', l: 'No procedure' }, { v: 'home', l: 'Relief, sleep at home' }, { v: 'quick', l: 'Relief, tube out fast' }]} />
          <Toggle label="Ambulatory service available" on={p.ambulatory} onChange={(v) => set({ ambulatory: v })} />
        </div>
        <div className="min-w-0 space-y-3">
          <ol className="space-y-1 text-sm">{o.path.map((x, i) => <li key={x} className="flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">{i + 1}</span>{x}</li>)}</ol>
          <Verdict tone={o.tone} title={o.title}><Bullets items={o.next} /></Verdict>
          <Panel title="European view"><p className="text-sm">{o.ers}</p></Panel>
          <Panel title="Before they leave">
            <Bullets items={['Return at once if breathless.', 'No flight until 7 days after a film shows full resolution (CF guideline: 2 weeks).', 'No scuba diving for life, unless bilateral surgical pleurectomy with normal CT and lung function.', 'Stop smoking: tobacco and cannabis.', 'Surgical opinion after a second episode on the same side or a first on the other side. Pilots, divers and tension: consider it after the first.']} />
          </Panel>
          <Panel title="What the trials showed">
            <table className="w-full text-left text-xs"><tbody>
              <tr className="border-b"><th className="py-1 pr-2 font-semibold">2020 conservative trial</th><td>Lung up at 8 weeks 94% vs 99% with a drain. 15% needed a procedure after all. Recurrence within a year 9% vs 17%.</td></tr>
              <tr><th className="py-1 pr-2 font-semibold">RAMPP</th><td>Ambulatory device: 0 vs 4 days in hospital, adverse events 55% vs 39%.</td></tr>
            </tbody></table>
          </Panel>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── tension */
function TensionSim() {
  const [ipp, setIpp] = useState(12);
  const [vent, setVent] = useState(false);
  const [site, setSite] = useState<'aal' | 'mcl'>('aal');
  const [len, setLen] = useState<'5' | '7' | '8'>('5');
  const [wall, setWall] = useState(40);
  const [msg, setMsg] = useState<{ tone: Tone; t: string; b: string } | null>(null);
  const v = P.tension(ipp, vent);
  const margin = P.needleMargin(Number(len), wall / 10);
  const curve = useMemo(() => Array.from({ length: 61 }, (_, i) => [i / 2, P.tension(i / 2, vent).vr * 100] as [number, number]), [vent]);
  const mapc = useMemo(() => Array.from({ length: 61 }, (_, i) => [i / 2, P.tension(i / 2, vent).map] as [number, number]), [vent]);
  const sh = v.shift * 34;
  const stageT = ['Closed pleura: normal', 'Air trapped, circulation holds', 'Venous return is failing: act now', 'Arrest is next'][v.stage];
  const decompress = () => {
    if (ipp < 2) { setMsg({ tone: 'info', t: 'Nothing to decompress', b: 'There is no positive pressure. A needle here can only make a pneumothorax.' }); return; }
    if (margin <= 0) { setMsg({ tone: 'stop', t: 'No hiss: the needle stopped in the chest wall', b: `${len} cm of needle in ${(wall / 10).toFixed(1)} cm of wall. On CT, a 5 cm needle is too short for 43% of trauma patients at the second space and 17% at the axillary site. Go straight to a finger thoracostomy.` }); return; }
    setIpp(0);
    setMsg({ tone: 'ok', t: 'Hiss of air: pressure is back to zero', b: 'You turned a tension into a simple pneumothorax. The cannula kinks and clots, so place the chest drain now.' });
  };
  return (
    <Frame id="tension-sim" title="Tension pneumothorax, breath by breath" sub="Raise the pressure in the chest and watch the circulation go before the oxygen does in a ventilated patient." src={['pl-msdtens', 'pl-inaba', 'pl-needle', 'pl-kidneedle']}>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <svg viewBox="0 0 320 220" className="h-auto w-full" role="img" aria-label={`Mediastinum shifted by ${Math.round(v.shift * 100)}% of its range`}>
            <path d="M160,16 C70,10 24,90 24,196 Q90,176 160,190 Q230,176 296,196 C296,90 250,10 160,16 Z" fill="hsl(205 60% 60%)" fillOpacity={0.1 + v.shift * 0.35} stroke="currentColor" strokeOpacity={0.5} />
            <path d={`M${150 + sh * 0.5},${60 + sh * 0.6} C${110 + sh},${54 + sh} ${60 + v.shift * 66},${100 + sh * 0.5} ${52 + v.shift * 74},${184 - sh} Q${110 + sh * 0.5},${174 - sh * 0.4} ${150 + sh * 0.5},${180 - sh * 0.6} Z`} fill={LUNG} fillOpacity={0.8} />
            <path d={`M${176 + sh},50 C${230 + sh * 0.6},40 282,110 286,188 Q236,176 ${182 + sh},184 Z`} fill={LUNG} fillOpacity={0.8} />
            <path d={`M160,2 Q${160 + sh * 0.6},30 ${163 + sh},58`} fill="none" stroke="hsl(205 40% 45%)" strokeWidth={8} strokeOpacity={0.8} />
            <path d={`M${164 + sh},84 c30,-8 52,30 36,66 c-10,24 -34,34 -46,22 c-16,-18 -22,-76 10,-88 z`} fill={RED} fillOpacity={0.85} />
            <path d={`M${152 + sh},36 V196`} stroke="hsl(220 70% 45%)" strokeWidth={Math.max(1.5, 9 * v.vr)} />
            <path d="M24,196 Q90,176 160,190" fill="none" stroke="currentColor" strokeWidth={2} transform={`translate(0 ${v.shift * 12})`} />
            <g fontSize={10} fill="currentColor"><text x={34} y={62}>trapped air</text><text x={Math.min(262, 186 + sh)} y={126} fill="white">heart</text><text x={4} y={214}>vena cava width = venous return</text></g>
          </svg>
          <Slider label="Pressure in the right pleural space" value={ipp} min={-5} max={30} unit=" cm H2O" onChange={(x) => { setIpp(x); setMsg(null); }} accent={RED} />
          <Toggle label="On a ventilator" on={vent} onChange={(x) => { setVent(x); setMsg(null); }} hint="Every breath pumps air in; no respiratory effort to compensate" />
        </div>
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-neutral-950 p-2 text-center">
            {[['HR', Math.round(v.hr), 'hsl(140 80% 60%)'], ['MAP', Math.round(v.map), 'hsl(0 85% 68%)'], ['SpO2', Math.round(v.spo2), 'hsl(195 90% 65%)'], ['CVP', Math.round(v.cvp), 'hsl(260 80% 78%)'], vent ? ['Peak P', Math.round(v.pip), 'hsl(45 90% 62%)'] : ['RR', Math.round(v.rr), 'hsl(45 90% 62%)'], ['Return', `${Math.round(v.vr * 100)}%`, 'hsl(0 0% 85%)']].map(([l, x, c]) => (
              <div key={l as string}><div className="text-[10px] text-neutral-400">{l}</div><div className="text-xl font-bold tabular-nums" style={{ color: c as string }}>{x}</div></div>
            ))}
          </div>
          <Plot w={360} h={190} x={[0, 30]} y={[0, 100]} xTicks={[0, 10, 20, 30]} yTicks={[0, 25, 50, 75, 100]} xLabel="Pleural pressure (cm H2O)" yLabel="% or mmHg" title="Venous return and mean pressure against pleural pressure">
            {(sx, sy) => <g><path d={pathOf(curve, sx, sy)} fill="none" stroke="hsl(220 70% 55%)" strokeWidth={2.2} /><path d={pathOf(mapc, sx, sy)} fill="none" stroke={RED} strokeWidth={2.2} /><line x1={sx(Math.max(0, ipp))} x2={sx(Math.max(0, ipp))} y1={sy(0)} y2={sy(100)} stroke="currentColor" strokeDasharray="4 3" /><text x={sx(29)} y={sy(92)} fontSize={10} textAnchor="end" fill="hsl(220 70% 55%)">venous return %</text><text x={sx(29)} y={sy(82)} fontSize={10} textAnchor="end" fill={RED}>MAP mmHg</text></g>}
          </Plot>
          <Verdict tone={v.stage === 0 ? 'ok' : v.stage === 1 ? 'warn' : 'stop'} title={stageT}>{v.stage === 0 ? 'Pleural pressure is at or below zero.' : vent ? 'Ventilated: pressure and blood pressure change within minutes, peak pressure climbs, and pulseless arrest can be the first sign.' : 'Awake: air hunger and tachycardia come first, hypotension and tracheal shift late. Do not wait for them, or for a film.'}</Verdict>
          <Panel title="Decompress">
            <div className="space-y-2">
              <Segmented label="Site" value={site} onChange={(x) => { setSite(x); setMsg(null); setWall(x === 'aal' ? 40 : 53); }} options={[{ v: 'aal', l: '4th-5th space, axilla' }, { v: 'mcl', l: '2nd space, mid-clavicle' }]} />
              <Segmented label="Needle" value={len} onChange={(x) => { setLen(x); setMsg(null); }} options={[{ v: '5', l: '5 cm' }, { v: '7', l: '7 cm' }, { v: '8', l: '8 cm' }]} />
              <Slider label="Chest wall thickness" value={wall} min={15} max={95} unit=" mm" onChange={(x) => { setWall(x); setMsg(null); }} />
              <Button onClick={decompress}>Insert the needle</Button>
              <p className="text-xs text-muted-foreground">{site === 'aal' ? 'ATLS site for adults. The wall is about 1.3 cm thinner here. On the left, a long needle this low can reach the heart; a 2025 meta-analysis prefers the second space on that side.' : 'European Trauma Course site for adults. The wall is thicker here.'} Child: 4th space, anterior axillary line, with 22G 2.5 cm in infants, 20G 3.2 cm at 5 years, 18G 4.5 cm at 10 years (CT study).</p>
            </div>
          </Panel>
          {msg && <Verdict tone={msg.tone} title={msg.t}>{msg.b}</Verdict>}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Curves show direction and order of events. They are a teaching model, not measured patient values.</p>
    </Frame>
  );
}

/* ───────────── chest drain */
type DT = 'swing' | 'clamp' | 'line' | 'film';
interface Fl { sign: string; dx: string; act: string; r: Record<DT, string> }
const FAULTS: Record<P.Fault, Fl> = {
  none: { sign: 'Day 1 after a pneumothorax drain. Comfortable.', dx: 'Working normally', act: 'Leave it. The swing proves that the tube sits in the pleural space and is open.', r: { swing: 'Swings with each breath', clamp: 'No bubbles to test', line: 'Straight, connected, below the chest', film: 'Lung nearly up' } },
  leak: { sign: 'Bubbles in the water seal. Comfortable.', dx: 'Air leak from the lung', act: 'Do not clamp: trapped air becomes a tension. Grade it daily. Beyond a few days, call thoracic surgery.', r: { swing: 'Swings', clamp: 'Bubbles STOP when clamped at the skin', line: 'All joints tight', film: 'Lung mostly up' } },
  circuit: { sign: 'Nonstop bubbling, in and out, with a fully expanded lung.', dx: 'Leak in the tubing', act: 'Move a brief clamp down the tube in steps until bubbling stops: the hole is just upstream. Tape or replace that part; if bubbles never stop, change the unit.', r: { swing: 'Hidden by the bubbles', clamp: 'Bubbles CONTINUE with a clamp at the skin', line: 'A loose joint near the unit', film: 'Lung fully up' } },
  blocked: { sign: 'More breathless in the last hour. Crackling skin over the neck.', dx: 'Blocked or kinked tube', act: 'Straighten kinks, flush if your unit does so, scan. If it stays blocked, replace it through a new site. Surgical emphysema means that air is taking another way out.', r: { swing: 'No swing', clamp: 'No bubbles', line: 'Clot in the tube, patient lying on a loop', film: 'Pneumothorax bigger' } },
  expanded: { sign: 'Day 4. Well. Nothing moves in the water seal.', dx: 'Lung re-expanded, tube finished', act: 'No swing and no bubbles with the lung up: take it out. No routine clamp trial. Firm dressing, film if symptoms.', r: { swing: 'No swing', clamp: 'No bubbles', line: 'Clear, straight', film: 'Lung fully up' } },
  off: { sign: 'Tube and unit have come apart. The patient is coughing.', dx: 'Disconnected tube', act: 'Put the end of the tube under 2 cm of sterile water, or clamp for the seconds it takes to fit a new clean set. If the tube came out of the chest: cover, tape on three sides, call for help.', r: { swing: 'Nothing to see', clamp: 'Clamping for seconds is fine here', line: 'Open to room air', film: 'Do not wait for one' } },
  high: { sign: 'Porter hung the unit on the drip stand.', dx: 'Unit above the chest', act: 'Put it below the chest at once. Fluid and air can siphon back into the pleura. If it must pass over the patient, keep the time to seconds.', r: { swing: 'Swings', clamp: 'No bubbles', line: 'Unit is higher than the patient', film: 'Not needed first' } },
  suction: { sign: 'On wall suction. No swing seen. Comfortable, lung up on film.', dx: 'Suction hides the swing', act: 'Take it off suction for a moment and look again. Suction is not routine; keep it at 20 cm H2O or less and stop if it hurts.', r: { swing: 'None on suction, back when suction is off', clamp: 'No bubbles', line: 'Connected to wall suction', film: 'Lung up' } },
};
const FORDER: P.Fault[] = ['none', 'circuit', 'blocked', 'leak', 'expanded', 'off', 'suction', 'high'];
const DTL: Record<DT, string> = { swing: 'Watch the water seal', clamp: 'Clamp at the skin, 2-3 s', line: 'Follow the tube by eye', film: 'Film or ultrasound' };
function ChestDrain() {
  const [k, setK] = useState(3);
  const [grade, setGrade] = useState<'1' | '2' | '3' | '4'>('2');
  const [vent, setVent] = useState(false);
  const [done, setDone] = useState<DT[]>([]);
  const [pick, setPick] = useState<P.Fault | null>(null);
  const clock = useClock(12);
  const f = FORDER[k], F = FAULTS[f];
  const on = f === 'suction';
  const d = P.drainAt({ fault: f, grade: Number(grade) as 1 | 2 | 3 | 4, suctionOn: on, vent }, clock.t);
  const go = (n: number) => { setK(n); setDone([]); setPick(null); };
  const y0 = f === 'high' ? 0 : 24;
  const sealY = 196 - d.seal * 9;
  return (
    <Frame id="chest-drain" title="Read the chest drain" sub="Three chambers: collect, seal, suction. Watch, test, then name the problem." src={['pl-drainfix', 'pl-aci', 'pl-leakgrade', 'pl-btsproc']}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Chips label="Patient" active={String(k)} items={FORDER.map((_, i) => ({ v: String(i), l: String(i + 1) }))} onPick={(x) => go(Number(x))} />
        <PlayButton playing={clock.playing} onToggle={() => clock.setPlaying(!clock.playing)} />
      </div>
      <div className="mt-2 rounded-xl bg-muted/60 p-3 text-sm">{F.sign}</div>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <svg viewBox="0 0 360 250" className="h-auto w-full" role="img" aria-label={`Drain unit. ${d.bubble ? 'Bubbling' : 'No bubbles'}. ${d.insp ? 'Inspiration' : 'Expiration'}.`}>
          <path d={`M4,${f === 'high' ? 170 : 30} q34,-24 66,0 v58 h-66 z`} fill="hsl(24 40% 70%)" fillOpacity={0.5} stroke="currentColor" strokeOpacity={0.4} />
          <ellipse cx={38} cy={(f === 'high' ? 170 : 30) + 26} rx={d.insp ? 21 : 18} ry={d.insp ? 24 : 21} fill={LUNG} fillOpacity={0.8} />
          <path d={f === 'high' ? 'M60,196 C96,210 80,40 104,30' : f === 'off' ? 'M60,56 C76,74 70,110 84,124' : 'M60,56 C92,70 84,40 104,48'} fill="none" stroke={f === 'blocked' ? 'hsl(0 60% 35%)' : 'hsl(205 40% 60%)'} strokeWidth={6} strokeLinecap="round" />
          {f === 'off' && <path d="M96,40 L104,48" stroke="hsl(205 40% 60%)" strokeWidth={6} strokeLinecap="round" />}
          <g transform={`translate(0 ${y0 - 24})`}>
            <rect x={104} y={30} width={250} height={196} rx={10} fill="none" stroke="currentColor" strokeOpacity={0.6} strokeWidth={2} />
            <path d="M206,30 V226 M282,30 V226" stroke="currentColor" strokeOpacity={0.6} strokeWidth={2} />
            <rect x={107} y={170} width={96} height={53} fill="hsl(0 60% 42%)" fillOpacity={0.75} />
            {[80, 110, 140, 170, 200].map((y) => <path key={y} d={`M190,${y} h14`} stroke="currentColor" strokeOpacity={0.5} />)}
            <rect x={209} y={sealY} width={34} height={223 - sealY} fill={BLUE} fillOpacity={0.55} />
            <rect x={245} y={Math.min(218, 196 - 18 + (d.seal - 2) * 9)} width={34} height={Math.max(5, 223 - Math.min(218, 178 + (d.seal - 2) * 9))} fill={BLUE} fillOpacity={0.35} />
            <path d="M244,60 V210" stroke="currentColor" strokeOpacity={0.6} strokeWidth={2} />
            <path d="M208,178 h72" stroke={AMBER} strokeWidth={1.5} strokeDasharray="4 3" />
            {d.bubble && Array.from({ length: 9 }, (_, i) => { const u = (clock.t * 0.9 + i / 9) % 1; return <circle key={i} cx={251 + 22 * P.hash2(i, 5)} cy={216 - u * 34} r={1.8 + 2.4 * P.hash2(i, 6)} fill="white" stroke={BLUE} />; })}
            <rect x={285} y={on ? 70 : 223} width={66} height={on ? 153 : 0} fill={BLUE} fillOpacity={0.3} />
            {on && Array.from({ length: 5 }, (_, i) => { const u = (clock.t * 0.6 + i / 5) % 1; return <circle key={i} cx={300 + 36 * P.hash2(i, 9)} cy={214 - u * 130} r={2.4} fill="white" fillOpacity={0.8} stroke={BLUE} />; })}
          </g>
          <g fontSize={10} fill="currentColor" textAnchor="middle"><text x={155} y={y0 + 22}>collect</text><text x={244} y={y0 + 22}>water seal</text><text x={318} y={y0 + 22}>suction</text><text x={318} y={y0 + 36}>{on ? '-20 cm H2O' : 'off'}</text><text x={262} y={y0 + 150} fontSize={9}>2 cm</text><text x={38} y={f === 'high' ? 244 : 104}>{d.insp ? 'breath in' : 'breath out'}</text></g>
        </svg>
        <div className="min-w-0 space-y-3">
          <div className="text-sm font-medium">Tests</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(DTL) as DT[]).map((t) => { const s = done.includes(t) || !!pick; return <button key={t} type="button" disabled={s} onClick={() => setDone((x) => [...x, t])} className={cn('rounded-xl border p-2 text-left text-xs', !s && 'hover:border-primary')}><b>{DTL[t]}</b><span className="block text-muted-foreground">{s ? F.r[t] : 'tap'}</span></button>; })}
          </div>
          <div className="text-sm font-medium">What is it?</div>
          <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Problem">
            {(Object.keys(FAULTS) as P.Fault[]).map((x) => <button key={x} type="button" disabled={!!pick} onClick={() => setPick(x)} className={cn('rounded-lg border px-2 py-1.5 text-left text-xs', !pick && 'hover:border-primary', pick && x === f && 'ring-2 ring-emerald-500', pick === x && x !== f && 'ring-2 ring-rose-500')}>{FAULTS[x].dx}</button>)}
          </div>
          {pick && <><Verdict tone={pick === f ? 'ok' : 'warn'} title={`${pick === f ? 'Right' : 'It is'}: ${F.dx}`}>{F.act}</Verdict><Button onClick={() => go((k + 1) % FORDER.length)}>Next patient</Button></>}
          {f === 'leak' && <Segmented label="Air leak grade (Cerfolio)" value={grade} onChange={setGrade} options={[{ v: '1', l: '1 cough' }, { v: '2', l: '2 breath out' }, { v: '3', l: '3 breath in' }, { v: '4', l: '4 nonstop' }]} />}
          <Toggle label="Positive-pressure ventilation" on={vent} onChange={setVent} hint="The swing reverses: the column falls when the ventilator pushes a breath in" />
        </div>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <Stat label="Swing, no bubbles" value={<span className="text-sm">Open tube, no leak</span>} />
        <Stat label="No swing, no bubbles" value={<span className="text-sm">Lung up, or tube blocked: film decides</span>} />
        <Stat label="Take it out when" value={<span className="text-sm">Lung up, leak under 20 mL/min</span>} />
      </div>
    </Frame>
  );
}

/* ═════════════════════════ TOPIC 3: HEMOPTYSIS */

/* ───────────── airway picture shared by two tools */
type Lobe = 'RUL' | 'RLL' | 'LUL' | 'LLL';
const LOBE: Record<Lobe, { x: number; y: number; l: string }> = { RUL: { x: -78, y: -14, l: 'Right upper' }, RLL: { x: -66, y: 74, l: 'Right lower' }, LUL: { x: 80, y: -10, l: 'Left upper' }, LLL: { x: 74, y: 76, l: 'Left lower' } };
function Airway({ lobe, pos, tube, blk, good, t }: { lobe: Lobe; pos: P.Pos; tube: P.Tube; blk: P.Blocker; good: number; t: number }) {
  const R = lobe[0] === 'R';
  const src = LOBE[lobe];
  const rot = pos === 'right' ? -90 : pos === 'left' ? 90 : 0;
  const flood = 1 - good;
  const other = R ? { x: 72, y: 34 } : { x: -72, y: 34 };
  const drops = Array.from({ length: 12 }, (_, i) => {
    const u = (t / 6 + i / 12) % 1;
    const crosses = P.hash2(i, 3) < flood;
    if (u < 0.5) { const a = u * 2; return { x: src.x * (1 - a), y: src.y + (-8 - src.y) * a }; }
    const b = (u - 0.5) * 2;
    return crosses ? { x: other.x * b, y: -8 + (other.y + 8) * b } : { x: (R ? -46 : 46) * b, y: -8 + 70 * b };
  });
  const lung = (side: 'R' | 'L') => {
    const bleed = (side === 'R') === R;
    const d = side === 'R' ? 'M-22,-62 C-70,-70 -112,-10 -112,96 Q-70,82 -26,96 C-14,50 -14,-20 -22,-62 Z' : 'M22,-62 C70,-70 112,-10 112,96 Q70,82 30,96 C36,70 14,40 18,10 C14,-10 14,-40 22,-62 Z';
    return <g key={side}><path d={d} fill={LUNG} fillOpacity={0.45} stroke="currentColor" strokeOpacity={0.4} /><path d={d} fill={RED} fillOpacity={bleed ? 0.55 : 0.6 * flood} /></g>;
  };
  const down = pos === 'right' ? 'right side down' : pos === 'left' ? 'left side down' : pos === 'supine' ? 'flat on the back' : 'sitting up';
  return (
    <svg viewBox="0 0 300 290" className="h-auto w-full" role="img" aria-label={`Bleeding from the ${LOBE[lobe].l.toLowerCase()} lobe, ${down}. Healthy lung ${Math.round(good * 100)}% protected in this model.`}>
      <g transform={`translate(150 140) rotate(${rot}) scale(${rot ? 1.05 : 1.12})`}>
        {lung('R')}{lung('L')}
        <g fill="none" stroke="hsl(205 35% 78%)" strokeLinecap="round">
          <path d="M0,-104 V-12" strokeWidth={17} />
          <path d="M0,-12 L-32,16 M-32,16 L-46,58 M-14,0 L-56,-14" strokeWidth={11} />
          <path d="M0,-12 L42,14 M42,14 L64,-8 M42,14 L56,60" strokeWidth={10} />
        </g>
        {tube !== 'none' && <g>
          <path d={tube === 'trachea' ? 'M0,-116 V-38' : tube === 'rmain' ? 'M0,-116 V-22 L-24,8' : 'M0,-116 V-22 L30,6'} fill="none" stroke="hsl(45 90% 50%)" strokeWidth={6} strokeLinecap="round" />
          <circle cx={tube === 'trachea' ? 0 : tube === 'rmain' ? -20 : 24} cy={tube === 'trachea' ? -46 : tube === 'rmain' ? 4 : 2} r={8} fill="hsl(45 90% 60%)" fillOpacity={0.75} stroke="hsl(45 90% 35%)" />
        </g>}
        {blk !== 'none' && <g><path d={blk === 'R' ? 'M4,-116 V-20 L-24,8' : 'M4,-116 V-20 L28,6'} fill="none" stroke="hsl(265 60% 55%)" strokeWidth={2.4} /><circle cx={blk === 'R' ? -25 : 31} cy={8} r={9} fill="hsl(265 60% 60%)" stroke="white" /></g>}
        {blk !== lobe[0] && drops.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={3.4} fill="hsl(0 85% 42%)" />)}
        <circle cx={src.x} cy={src.y} r={9} fill="hsl(0 85% 42%)" stroke="white" strokeWidth={1.5} />
      </g>
      <g fontSize={11} fill="currentColor"><text x={6} y={14}>{pos === 'right' ? 'Left lung on top' : pos === 'left' ? 'Right lung on top' : "Patient's right"}</text>{(pos === 'supine' || pos === 'upright') && <text x={294} y={14} textAnchor="end">left</text>}<text x={150} y={284} textAnchor="middle">{down}</text></g>
    </svg>
  );
}

/* ───────────── pathway */
type HPre = 'bronch' | 'streak' | 'crash' | 'cancer';
const HPS: Record<HPre, { l: string; h: P.HemoIn; ac: boolean; pa: boolean }> = {
  bronch: { l: 'Bronchiectasis, 60 mL this hour', h: { ml24: 180, mlh: 60, spo2: 93, sbp: 128, airwayOk: true, side: 'R' }, ac: false, pa: false },
  streak: { l: 'Streaks for 3 days', h: { ml24: 3, mlh: 0, spo2: 98, sbp: 134, airwayOk: true, side: '?' }, ac: false, pa: false },
  crash: { l: 'Drowning in blood', h: { ml24: 500, mlh: 250, spo2: 79, sbp: 86, airwayOk: false, side: 'L' }, ac: true, pa: false },
  cancer: { l: 'Cavitating cancer', h: { ml24: 140, mlh: 40, spo2: 92, sbp: 118, airwayOk: true, side: 'L' }, ac: false, pa: true },
};
function HemoPath() {
  const [pre, setPre] = useState<HPre | null>('bronch');
  const [h, setH] = useState<P.HemoIn>(HPS.bronch.h);
  const [ac, setAc] = useState(false);
  const [pa, setPa] = useState(false);
  const clock = useClock(6);
  const set = (q: Partial<P.HemoIn>) => { setPre(null); setH((o) => ({ ...o, ...q })); };
  const sev = P.hemoSeverity(h);
  const crash = !h.airwayOk || h.spo2 < 88;
  const unstable = crash || h.sbp < 90;
  const S = h.side === '?' ? null : h.side;
  const pos: P.Pos = sev.level === 'life' && S ? (S === 'R' ? 'right' : 'left') : 'upright';
  const tube: P.Tube = crash ? 'trachea' : 'none';
  const blk: P.Blocker = crash && S ? S : 'none';
  const good = S ? P.protect(S, pos, tube, blk).good : 0.5;
  const steps: { t: string; d: string; hot?: boolean }[] = sev.level === 'life' ? [
    { t: S ? `Turn the patient ${S === 'R' ? 'right' : 'left'} side down` : 'Find the side fast', d: S ? 'Bleeding lung at the bottom. High-flow oxygen, two large lines, suction ready.' : 'Old films, one-sided crackles, or what the patient feels. A chest film shows the side in only 35-82%.', hot: true },
    crash ? { t: 'Secure the airway now', d: 'Most senior operator. Single-lumen tube, 8.0 mm or larger (8.5 preferred), so that a therapeutic bronchoscope fits.', hot: true } : { t: 'Keep the patient awake and coughing', d: 'Coughing clears blood better than any suction. Prepare the tube, do not rush to use it.' },
    crash ? { t: 'Isolate the good lung', d: `Blocker into the ${S === 'L' ? 'left' : S === 'R' ? 'right' : 'bleeding'} main bronchus through the scope, or push the tube into the healthy side. Double-lumen tubes are narrow and hard to place in blood.`, hot: true } : { t: 'Call early', d: 'Critical care, interventional radiology, bronchoscopy, thoracic surgery: one call.' },
    { t: 'Fix the clotting', d: `${ac ? 'Reverse the anticoagulant now. ' : ''}Platelets, INR, fibrinogen, group and cross-match. Tranexamic acid can be added; its trials left unstable patients out.`, hot: ac },
    unstable ? { t: 'Bronchoscopy at the bedside, then angiography', d: 'Too unstable for the scanner: scope to see the side, cold saline and balloon to hold it, then straight to embolization.' } : { t: 'CT angiography, neck base to renal arteries', d: 'Finds the site in 63-100% and the cause far more often than the scope (2.5-8%). It also maps the bronchial arteries (over 2 mm is enlarged) for the radiologist.' },
    pa ? { t: 'Look for a pulmonary artery source', d: 'Cavitating cancer, Rasmussen aneurysm, catheter injury: bronchial embolization misses it. Pulmonary angiography with coil or stent, or surgery.', hot: true } : { t: 'Bronchial artery embolization', d: 'Stops bleeding in 82-100% within a day. Bleeding returns in up to half over time unless the cause is treated. Spinal cord injury is now well under 1%.' },
    { t: 'Surgery, if embolization fails or cannot reach it', d: 'Resection in an emergency kills 35-40%; done electively 0-18%. Stop the bleeding first, operate later.' },
  ] : sev.level === 'mod' ? [
    { t: 'Is it from the lungs?', d: 'Bright, frothy, alkaline, with cough: lungs. Dark, acid, with food or melena: stomach. Look in the nose and mouth.' },
    { t: 'Admit or see the same day', d: 'Any bleed can be the herald of a larger one. Ask about cavities, aneurysm, anticoagulants.', hot: true },
    { t: 'Chest film, then CT with contrast', d: 'A normal film does not end the work-up.' },
    { t: 'Nebulized tranexamic acid 500 mg three times a day', d: '96% stopped by day 5 vs 50% on saline (47 patients). At 30 minutes, 73% vs 51% on the IV form (110 patients). Watch for wheeze.' },
    { t: 'Treat the cause', d: `Antibiotics for infection, anti-vasculitis care, tumor treatment. ${ac ? 'Review the anticoagulant today.' : ''}` },
  ] : [
    { t: 'Rule out the look-alikes', d: 'Nosebleed, gums, stomach; red sputum without red cells can be Serratia.' },
    { t: 'Chest film', d: 'If it shows pneumonia or bronchitis fits, treat and look again.' },
    { t: 'CT with contrast if the film is normal and risk is not', d: 'Lung cancer sat behind a normal film in 9.6%. Smoking, older age, weight loss, bleeding that returns: scan.', hot: true },
    { t: 'Bronchoscopy if CT is negative and risk stays high', d: 'Best within 48 h of bleeding. 20-50% stay unexplained.' },
  ];
  return (
    <Frame id="hemoptysis-path" title="Coughing blood: first hour planner" sub="Asphyxia kills, not blood loss. Set the patient; the steps reorder themselves." src={['pl-breathe25', 'pl-cirse', 'pl-lifehem', 'pl-aafphem', 'pl-wand', 'pl-gopinath']}>
      <Chips label="Patients" active={pre} items={(Object.keys(HPS) as HPre[]).map((k) => ({ v: k, l: HPS[k].l }))} onPick={(k) => { setPre(k); setH(HPS[k].h); setAc(HPS[k].ac); setPa(HPS[k].pa); }} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Slider label="Blood in the last hour" value={h.mlh} min={0} max={400} step={5} unit=" mL" onChange={(v) => set({ mlh: v, ml24: Math.max(h.ml24, v) })} accent={RED} />
            <Slider label="Blood in 24 h" value={h.ml24} min={0} max={1000} step={1} unit=" mL" onChange={(v) => set({ ml24: v, mlh: Math.min(h.mlh, v) })} accent={RED} />
            <Slider label="SpO2" value={h.spo2} min={60} max={100} unit="%" onChange={(v) => set({ spo2: v })} accent={BLUE} />
            <Slider label="Systolic pressure" value={h.sbp} min={50} max={200} unit=" mmHg" onChange={(v) => set({ sbp: v })} />
            <Toggle label="Clears the blood, speaks" on={h.airwayOk} onChange={(v) => set({ airwayOk: v })} />
            <Toggle label="On an anticoagulant" on={ac} onChange={(v) => { setPre(null); setAc(v); }} />
            <Toggle label="Pulmonary artery source likely" on={pa} onChange={(v) => { setPre(null); setPa(v); }} hint="Cavity, necrotic tumor, catheter" />
          </div>
          <Segmented label="Bleeding side" value={h.side} onChange={(v) => set({ side: v })} options={[{ v: 'R', l: 'Right' }, { v: 'L', l: 'Left' }, { v: '?', l: 'Unknown' }]} />
          <Verdict tone={sev.level === 'life' ? 'stop' : sev.level === 'mod' ? 'warn' : 'ok'} title={sev.level === 'life' ? 'Life-threatening' : sev.level === 'mod' ? 'Mild to moderate: urgent, not crashing' : 'Scant'}><Bullets items={sev.why} /></Verdict>
          {S && <div className="mx-auto max-w-xs"><Airway lobe={S === 'R' ? 'RLL' : 'LLL'} pos={pos} tube={tube} blk={blk} good={good} t={clock.t} /><div className="flex justify-center"><PlayButton playing={clock.playing} onToggle={() => clock.setPlaying(!clock.playing)} /></div></div>}
        </div>
        <ol className="min-w-0 space-y-2" aria-live="polite">
          {steps.map((s, i) => (
            <li key={s.t} className={cn('flex gap-3 rounded-xl border p-3', s.hot && 'border-rose-500/60 bg-rose-500/10')}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span>
              <span className="min-w-0"><span className="block font-semibold">{s.t}</span><span className="text-sm text-muted-foreground">{s.d}</span></span>
            </li>
          ))}
        </ol>
      </div>
    </Frame>
  );
}

/* ───────────── which side is safe */
function BleedSide() {
  const [lobe, setLobe] = useState<Lobe>('RUL');
  const [pos, setPos] = useState<P.Pos>('supine');
  const [tube, setTube] = useState<P.Tube>('none');
  const [blk, setBlk] = useState<P.Blocker>('none');
  const clock = useClock(6);
  const side = lobe[0] as 'R' | 'L';
  const o = P.protect(side, pos, tube, blk);
  const best = (w: 'pos' | 'tube' | 'blk') => {
    setPos(side === 'R' ? 'right' : 'left');
    setTube(w === 'pos' ? 'none' : w === 'tube' ? (side === 'R' ? 'lmain' : 'rmain') : 'trachea');
    setBlk(w === 'blk' ? side : 'none');
  };
  return (
    <Frame id="bleed-side" title="Save the good lung" sub="Pick the bleeding lobe, then move the patient, the tube and the balloon. Watch where the blood goes." src={['pl-lifehem', 'pl-hemoreview', 'pl-ebbo']}>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="mx-auto w-full max-w-sm min-w-0">
          <Airway lobe={lobe} pos={pos} tube={tube} blk={blk} good={o.good} t={clock.t} />
          <div className="mt-2 flex items-center gap-3"><PlayButton playing={clock.playing} onToggle={() => clock.setPlaying(!clock.playing)} />
            <div className="min-w-0 flex-1"><div className="flex justify-between text-xs"><span>Healthy lung kept dry (model)</span><b>{Math.round(o.good * 100)}%</b></div><div className="mt-1 h-3 rounded-full bg-muted"><div className="h-3 rounded-full transition-all" style={{ width: `${o.good * 100}%`, background: o.good > 0.7 ? GREEN : o.good > 0.4 ? AMBER : RED }} /></div></div>
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <Segmented label="Bleeding lobe" value={lobe} onChange={setLobe} options={(Object.keys(LOBE) as Lobe[]).map((k) => ({ v: k, l: LOBE[k].l }))} />
          <Segmented label="Position" value={pos} onChange={setPos} options={[{ v: 'supine', l: 'Flat' }, { v: 'upright', l: 'Upright' }, { v: 'right', l: 'Right down' }, { v: 'left', l: 'Left down' }]} />
          <Segmented label="Tube" value={tube} onChange={(v) => { setTube(v); if (v === 'none') setBlk('none'); }} options={[{ v: 'none', l: 'None' }, { v: 'trachea', l: 'Trachea' }, { v: 'rmain', l: 'Right main' }, { v: 'lmain', l: 'Left main' }]} />
          <Segmented label="Balloon blocker" value={blk} onChange={(v) => { setBlk(v); if (v !== 'none') setTube('trachea'); }} options={[{ v: 'none', l: 'None' }, { v: 'R', l: 'Right main' }, { v: 'L', l: 'Left main' }]} />
          <Verdict tone={o.ok ? 'ok' : 'stop'} title={o.ok ? 'The healthy lung is protected' : 'The healthy lung is at risk'}>{o.note}</Verdict>
          {o.rul && <Verdict tone="warn" title="Check the right upper lobe">A right mainstem cuff can cover its opening. Watch the saturation and listen at the apex.</Verdict>}
          <Panel title="Show me the best move">
            <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => best('pos')}>Hands only</Button><Button variant="outline" onClick={() => best('tube')}>One tube</Button><Button variant="outline" onClick={() => best('blk')}>Tube and balloon</Button></div>
            <p className="mt-2 text-xs text-muted-foreground">Bleeding side down is the opposite of pneumonia, where the good lung goes down for better matching. In hemoptysis a dry lung beats a well-perfused one.</p>
          </Panel>
          <Button variant="outline" onClick={() => { setPos('supine'); setTube('none'); setBlk('none'); }}><RotateCcw className="h-4 w-4" /> Reset</Button>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── alveolar hemorrhage */
type DPre = 'anca' | 'gbm' | 'airway' | 'sle' | 'hsct' | 'ms';
const D0: P.DahIn = { hbDrop: 2.4, infil: true, aliq: [0.3, 0.48, 0.64, 0.8], sidero: 35, urine: true, anca: true, gbm: false, ana: false, coag: false, hsct: false, mitral: false, hypox: false };
const DPS: Record<DPre, { l: string; s: string; d: P.DahIn }> = {
  anca: { l: 'Sinusitis and red urine', s: 'Man, 62, months of nasal crusts, creatinine 3.1 mg/dL.', d: D0 },
  gbm: { l: 'Smoker, 24, kidneys failing', s: 'Man, breathless for a week, creatinine doubled in three days.', d: { ...D0, anca: false, gbm: true, hypox: true } },
  airway: { l: 'Fresh blood after a biopsy', s: 'Woman, 55, transbronchial biopsy an hour ago.', d: { ...D0, hbDrop: 0.2, infil: false, aliq: [0.8, 0.5, 0.25, 0.1], sidero: 2, urine: false, anca: false } },
  sle: { l: 'Lupus, 16, new opacities', s: 'Girl, fever and falling hemoglobin, no hemoptysis at all.', d: { ...D0, hbDrop: 3.2, anca: false, ana: true, hypox: true, urine: true } },
  hsct: { l: 'Day 20 after transplant', s: 'Man, 41, allogeneic graft, platelets 18.', d: { ...D0, hbDrop: 1.4, urine: false, anca: false, hsct: true, sidero: 12, hypox: true } },
  ms: { l: 'Loud S1, atrial fibrillation', s: 'Woman, 38, childhood rheumatic fever.', d: { ...D0, hbDrop: 1, urine: false, anca: false, mitral: true, aliq: [0.3, 0.36, 0.42, 0.46], sidero: 45 } },
};
function AlveolusPic({ pattern, on }: { pattern: string; on: boolean }) {
  const cap = pattern.startsWith('Capillaritis'), dad = pattern.startsWith('Diffuse');
  return (
    <svg viewBox="0 0 300 170" className="h-auto w-full" role="img" aria-label={`Alveolus: ${on ? pattern : 'air filled'}`}>
      <rect x={0} y={62} width={300} height={34} fill="hsl(0 55% 60%)" fillOpacity={0.35} />
      <path d="M30,62 C30,-10 270,-10 270,62 Z" fill={on ? 'hsl(0 60% 55%)' : 'hsl(205 70% 88%)'} fillOpacity={on ? 0.28 : 0.4} stroke="currentColor" strokeOpacity={0.6} strokeWidth={3} />
      <path d={cap ? 'M30,62 H90 M104,62 H150 M168,62 H214 M226,62 H270' : 'M30,62 H270'} stroke="currentColor" strokeWidth={3} strokeOpacity={0.7} />
      {dad && <path d="M44,58 C60,20 110,8 150,10 C200,8 244,24 258,58" fill="none" stroke="hsl(330 60% 60%)" strokeWidth={7} strokeOpacity={0.8} />}
      {Array.from({ length: 12 }, (_, i) => <ellipse key={i} cx={14 + i * 25} cy={80} rx={7} ry={5} fill="hsl(0 75% 45%)" />)}
      {on && Array.from({ length: 22 }, (_, i) => { const u = 0.15 + 0.7 * P.hash2(i, 1), v = P.hash2(i, 2); return <ellipse key={i} cx={30 + 240 * u} cy={58 - 38 * v * Math.sin(Math.PI * u)} rx={5} ry={3.6} fill="hsl(0 75% 45%)" />; })}
      {on && cap && [70, 98, 158, 220, 250].map((x) => <g key={x}><circle cx={x} cy={64} r={8} fill="hsl(265 45% 70%)" stroke="hsl(265 50% 35%)" /><circle cx={x - 3} cy={63} r={2.4} fill="hsl(265 60% 30%)" /><circle cx={x + 3} cy={65} r={2.4} fill="hsl(265 60% 30%)" /></g>)}
      <g fontSize={10} fill="currentColor"><text x={6} y={14}>{on ? 'blood in the airspace' : 'air in the airspace'}</text><text x={6} y={112}>capillary</text><text x={6} y={134}>{!on ? 'Lavage clears: the alveoli are not the source.' : cap ? 'Capillaritis: neutrophils (purple) eat holes in the wall.' : dad ? 'Diffuse alveolar damage: hyaline membranes (pink).' : pattern === 'Unknown' ? 'Wall not seen: serology and biopsy decide.' : 'Bland: red cells leak through an intact wall.'}</text></g>
    </svg>
  );
}
function DahDetective() {
  const [pre, setPre] = useState<DPre | null>('anca');
  const [d, setD] = useState<P.DahIn>(D0);
  const [open, setOpen] = useState(false);
  const set = (q: Partial<P.DahIn>) => { setPre(null); setD((o) => ({ ...o, ...q })); };
  const o = P.dah(d);
  const Y: [keyof P.DahIn, string][] = [['infil', 'New diffuse opacities'], ['hypox', 'Hypoxemia'], ['urine', 'Red cell casts, rising creatinine'], ['anca', 'ANCA positive'], ['gbm', 'Anti-GBM positive'], ['ana', 'ANA, low complement'], ['coag', 'Anticoagulated or INR high'], ['hsct', 'Recent stem cell transplant'], ['mitral', 'Mitral stenosis']];
  return (
    <Frame id="dah-detective" title="Is it alveolar hemorrhage, and why?" sub="Four lavage tubes from the same segment tell you where the blood comes from. The rest of the patient tells you why." src={['pl-dahicu', 'pl-dahrev', 'pl-kdigo24', 'pl-kdigo21']}>
      <Chips label="Patients" active={pre} items={(Object.keys(DPS) as DPre[]).map((k) => ({ v: k, l: DPS[k].l }))} onPick={(k) => { setPre(k); setD(DPS[k].d); setOpen(false); }} />
      {pre && <p className="mt-2 text-sm text-muted-foreground">{DPS[pre].s}</p>}
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <div>
            <div className="text-sm font-medium">Lavage aliquots, in the order they came back</div>
            <svg viewBox="0 0 300 130" className="h-auto w-full" role="img" aria-label="Four lavage tubes">
              {d.aliq.map((a, i) => <g key={i} transform={`translate(${24 + i * 70} 6)`}><path d="M2,0 V84 q0,16 18,16 t18,-16 V0" fill="none" stroke="currentColor" strokeOpacity={0.6} strokeWidth={2} /><path d="M4,26 V84 q0,14 16,14 t16,-14 V26 Z" fill={`hsl(${8 - 6 * a} ${40 + 40 * a}% ${90 - 54 * a}%)`} /><text x={20} y={118} fontSize={11} textAnchor="middle" fill="currentColor">{i + 1}</text></g>)}
            </svg>
            <Chips label="Set the tubes" items={[{ v: 'up', l: 'Redder each time' }, { v: 'same', l: 'Stays red' }, { v: 'down', l: 'Clears' }, { v: 'none', l: 'Clear' }]} onPick={(k) => set({ aliq: k === 'up' ? [0.3, 0.48, 0.64, 0.8] : k === 'same' ? [0.6, 0.62, 0.6, 0.63] : k === 'down' ? [0.8, 0.5, 0.25, 0.1] : [0.03, 0.03, 0.02, 0.02] })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Slider label="Hemoglobin fall" value={d.hbDrop} min={0} max={6} step={0.1} unit=" g/dL" onChange={(v) => set({ hbDrop: v })} />
            <Slider label="Siderophages" value={d.sidero} min={0} max={100} unit="%" onChange={(v) => set({ sidero: v })} hint="Need a couple of days to appear" />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">{Y.map(([k, l]) => <Toggle key={k} label={l} on={d[k] as boolean} onChange={(v) => set({ [k]: v } as Partial<P.DahIn>)} />)}</div>
        </div>
        <div className="min-w-0 space-y-3">
          <AlveolusPic pattern={o.pattern} on={o.isDah !== 'no'} />
          <Verdict tone={o.isDah === 'yes' ? 'stop' : o.isDah === 'likely' ? 'warn' : 'ok'} title={o.isDah === 'yes' ? 'Diffuse alveolar hemorrhage' : o.isDah === 'likely' ? 'Suspicious: complete the picture' : 'Not alveolar hemorrhage'}><Bullets items={o.why.length ? o.why : ['No supporting finding.']} /></Verdict>
          {o.isDah !== 'no' && <>
            <Panel title="Commit first: what is the cause and the first treatment?"><Button variant="outline" onClick={() => setOpen((x) => !x)} aria-expanded={open}>{open ? 'Hide the answer' : 'Show the answer'}</Button></Panel>
            {open && <Verdict tone="info" title={o.cause}><p>{o.causeWhy}</p><p className="mt-1"><b>First:</b> {o.first}</p><p className="mt-1"><b>Pattern:</b> {o.pattern}</p></Verdict>}
          </>}
          <p className="text-xs text-muted-foreground">A third of patients never cough up blood. Falling hemoglobin plus new opacities is enough to scope.</p>
        </div>
      </div>
    </Frame>
  );
}

export const TOOLS_PLEURA: Record<string, () => ReactElement> = {
  'lights-lab': () => <LightsLab />,
  'pleural-fluid-gallery': () => <FluidGallery />,
  'empyema-path': () => <EmpyemaPath />,
  'safe-tap': () => <SafeTap />,
  'lus-lab': () => <LusLab />,
  'ptx-path': () => <PtxPath />,
  'tension-sim': () => <TensionSim />,
  'chest-drain': () => <ChestDrain />,
  'hemoptysis-path': () => <HemoPath />,
  'bleed-side': () => <BleedSide />,
  'dah-detective': () => <DahDetective />,
};
