/* eslint-disable react-refresh/only-export-components */
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Check, Pause, Play } from 'lucide-react';
import { Frame, Stat } from './Frame';
import { Order, Tree, type TreeNode } from './Kit';
import { Slider, Segmented, Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Plot } from '@/components/ui/Plot';
import { pathOf } from '@/lib/plot';
import { cn } from '@/lib/utils';
import * as P from '@/lib/clinical/pe';

/* ───────────────────────── shared bits */
const BLUE = 'hsl(215 75% 55%)';
const RED = 'hsl(0 70% 52%)';
const GREEN = 'hsl(150 60% 40%)';
const AMBER = 'hsl(38 92% 50%)';
const VIOLET = 'hsl(265 60% 58%)';
const TONE: Record<Tone, string> = { ok: GREEN, warn: AMBER, stop: RED, info: BLUE };
const n0 = (v: number) => String(Math.round(Number.isFinite(v) ? v : 0));
const n1 = (v: number) => (Number.isFinite(v) ? v : 0).toFixed(1);
const pct = (p: number) => { const v = p * 100; return v < 1 ? v.toFixed(2) : v < 10 || v > 99 ? v.toFixed(1) : v.toFixed(0); };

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
  const cls: Record<Tone, string> = { ok: 'border-emerald-500/50 bg-emerald-500/10', warn: 'border-amber-500/50 bg-amber-500/10', stop: 'border-rose-500/50 bg-rose-500/10', info: 'border-sky-500/50 bg-sky-500/10' };
  return (
    <div className={cn('min-w-0 rounded-xl border p-2 text-sm', cls[tone])}>
      <div className="font-semibold">{title}</div>
      {children && <div className="mt-0.5 text-xs opacity-90">{children}</div>}
    </div>
  );
}
/** Points that fired, as a compact ledger. */
function Ledger({ title, rows, total }: { title: string; rows: P.ScoreRow[]; total: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border p-3 text-sm">
      <div className="mb-1 flex items-baseline justify-between gap-2"><span className="font-semibold">{title}</span><span className="text-base font-bold tabular-nums">{total}</span></div>
      <ul className="space-y-0.5 text-xs">
        {rows.map((r) => (
          <li key={r.label} className={cn('flex justify-between gap-2', r.on ? 'font-medium' : 'text-muted-foreground/70')}>
            <span className="min-w-0">{r.label}</span><span className="tabular-nums">{r.on ? `+${r.pts}` : `(${r.pts})`}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Animation clock (s): stops on unmount, pauses while hidden, starts paused under reduced motion. */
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
  return { t: Number.isFinite(t) ? Math.min(Math.max(0, t), Math.max(0, period - 1e-6)) : 0, playing, setPlaying };
}
function PlayButton({ playing, onToggle }: { playing: boolean; onToggle: () => void }) {
  return (
    <Button variant="outline" onClick={onToggle} aria-label={playing ? 'Pause animation' : 'Play animation'}>
      {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {playing ? 'Pause' : 'Play'}
    </Button>
  );
}

/* ═════════════════════════ TOPIC 1: DIAGNOSIS */

/* ───────────── one patient, every rule */
const DX0: P.DxPatient = { age: 34, hr: 88, spo2: 98, gestalt: 10, dvtSigns: false, legPain: false, peLikely: false, surgery: false, prior: false, hemoptysis: false, cancer: false, estrogen: false, pregnant: false, unstable: false, noContrast: false, ddimer: null };
const DX_PRE: Record<string, { l: string; p: P.DxPatient; story: string }> = {
  young: { l: 'Pleuritic pain, 34 y', p: DX0, story: 'Sharp chest pain for a day, normal vital signs, no risk factors. Gestalt 10%.' },
  old: { l: 'Dyspnea, 76 y', p: { ...DX0, age: 76, hr: 92, spo2: 95, gestalt: 20, ddimer: 690 }, story: 'Two days of dyspnea, known heart failure explains it as well. D-dimer 690.' },
  split: { l: 'Where rules split', p: { ...DX0, age: 41, hr: 104, spo2: 97, gestalt: 18, estrogen: true, ddimer: 820 }, story: 'On a combined pill, HR 104, another diagnosis is more likely. D-dimer 820.' },
  flight: { l: 'After a long flight', p: { ...DX0, age: 47, hr: 96, spo2: 97, gestalt: 12, ddimer: 420 }, story: 'Chest pain after 11 hours in the air. The flight scores nothing: the Wells item is bed immobilisation or surgery.' },
  postop: { l: 'Post-op, swollen leg', p: { ...DX0, age: 66, hr: 118, spo2: 90, gestalt: 60, dvtSigns: true, legPain: true, peLikely: true, surgery: true, ddimer: null }, story: 'Day 9 after hip fracture repair, new hypoxemia and a tender swollen calf.' },
  preg: { l: 'Pregnant, 24 weeks', p: { ...DX0, age: 29, hr: 106, spo2: 97, gestalt: 20, pregnant: true, ddimer: 760 }, story: '24 weeks, dyspnea for three days, no leg signs, no hemoptysis. D-dimer 760.' },
};
const V_UI: Record<P.DxVerdict, { l: string; tone: Tone }> = { out: { l: 'PE excluded', tone: 'ok' }, image: { l: 'Image', tone: 'stop' }, dimer: { l: 'Needs D-dimer', tone: 'warn' }, na: { l: 'Not allowed', tone: 'info' } };

function FlowMap({ p, strat }: { p: P.DxPatient; strat: P.Strategy }) {
  const percOut = !p.pregnant && P.strategies(p)[0].verdict === 'out';
  const direct = strat.verdict === 'image' && strat.cut === null;
  const lit: Record<string, boolean> = {
    stable: true,
    echo: p.unstable,
    perc: !p.unstable && !p.pregnant && p.gestalt < 15,
    score: !p.unstable && !percOut,
    dd: !p.unstable && !percOut && !direct,
    img: !p.unstable && !percOut && strat.verdict === 'image',
    out: !p.unstable && (percOut || strat.verdict === 'out'),
  };
  const box = (k: string, x: number, y: number, w: number, a: string, b: string, hue: number) => (
    <g key={k} opacity={lit[k] ? 1 : 0.35}>
      <rect x={x} y={y} width={w} height={38} rx={9} fill={`hsl(${hue} 70% 50% / ${lit[k] ? 0.22 : 0.06})`} stroke={`hsl(${hue} 65% 50%)`} strokeWidth={lit[k] ? 2 : 1} />
      <text x={x + w / 2} y={y + 16} textAnchor="middle" fontSize={11} fontWeight={700} fill="currentColor">{a}</text>
      <text x={x + w / 2} y={y + 29} textAnchor="middle" fontSize={9.5} fill="currentColor" opacity={0.8}>{b}</text>
    </g>
  );
  const line = (k: string, d: string, on: boolean) => <path key={k} d={d} fill="none" stroke={on ? 'hsl(var(--primary))' : 'currentColor'} strokeOpacity={on ? 1 : 0.2} strokeWidth={on ? 3 : 1.2} markerEnd={on ? 'url(#pe-arrow)' : undefined} />;
  const tag = p.ddimer === null ? 'not sent' : `${p.ddimer} vs cut-off ${strat.cut ?? '-'}`;
  return (
    <svg viewBox="0 0 360 292" className="h-auto w-full" role="img" aria-label="Diagnostic pathway with the current route highlighted">
      <defs><marker id="pe-arrow" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="hsl(var(--primary))" /></marker></defs>
      {line('a', 'M115,42 L115,62', !p.unstable)}
      {line('b', 'M170,23 L226,23', p.unstable)}
      {line('c', 'M170,82 L298,82 L298,222', percOut)}
      {line('d', 'M115,102 L115,122', !p.unstable && !percOut)}
      {line('e', 'M115,162 L115,182', lit.dd)}
      {line('f', 'M60,162 L22,162 L22,241 L40,241', lit.img && direct)}
      {line('g', 'M115,222 L115,234', lit.img && !direct)}
      {line('h', 'M170,202 L298,202 L298,222', !p.unstable && !percOut && strat.verdict === 'out')}
      {box('stable', 60, 4, 110, 'Stable?', p.unstable ? 'no: shock' : 'yes', 215)}
      {box('echo', 230, 4, 122, 'Bedside echo + UFH', 'RV strain: reperfuse', 0)}
      {box('perc', 60, 64, 110, 'PERC', p.pregnant ? 'not in pregnancy' : p.gestalt < 15 ? `${P.percFails(p)} of 8 fail` : 'gestalt 15% or more', 265)}
      {box('score', 60, 124, 110, p.pregnant ? 'YEARS' : 'Pretest score', p.pregnant ? `${P.yearsItems(p)} items` : `Wells ${P.wells(p)}`, 215)}
      {box('dd', 60, 184, 110, 'D-dimer', tag, 38)}
      {box('img', 42, 238, 146, p.noContrast || p.pregnant ? 'V/Q first' : 'CTPA', p.noContrast ? 'contrast not possible' : p.pregnant ? 'or low-dose CTPA' : 'V/Q if contrast is a problem', 0)}
      {box('out', 236, 226, 116, 'PE excluded', 'look for the real cause', 150)}
    </svg>
  );
}

function PeWorkup() {
  const [pre, setPre] = useState<string | null>('young');
  const [p, setP] = useState<P.DxPatient>(DX0);
  const [pick, setPick] = useState('wells-age');
  const set = <K extends keyof P.DxPatient>(k: K, v: P.DxPatient[K]) => { setPre(null); setP((x) => ({ ...x, [k]: v })); };
  const all = P.strategies(p);
  const cur = all.find((s) => s.id === pick) ?? all[Math.min(1, all.length - 1)] ?? all[0];
  const w = P.wells(p);
  const g = P.geneva(p);
  const outs = all.filter((s) => s.verdict === 'out').length;
  const imgs = all.filter((s) => s.verdict === 'image').length;
  return (
    <Frame id="pe-workup" title="One patient, every rule" sub="Fill the sheet once. PERC, Wells, Geneva, YEARS and PEGeD all read it, and the route lights up." src={['pe-wells2000', 'pe-perc', 'pe-geneva', 'pe-years', 'pe-adjust', 'pe-peged', 'pe-artemis']}>
      <Chips label="Patients" items={Object.entries(DX_PRE).map(([v, x]) => ({ v, l: x.l }))} active={pre} onPick={(v) => { setPre(v); setP(DX_PRE[v].p); }} />
      {pre && <p className="mt-2 text-sm text-muted-foreground">{DX_PRE[pre].story}</p>}
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <div className="grid grid-cols-2 gap-3">
            <Slider label="Age" value={p.age} min={18} max={95} unit=" y" onChange={(v) => set('age', v)} />
            <Slider label="Heart rate" value={p.hr} min={50} max={150} unit="/min" onChange={(v) => set('hr', v)} />
            <Slider label="SpO2, room air" value={p.spo2} min={80} max={100} unit="%" onChange={(v) => set('spo2', v)} />
            <Slider label="Gestalt" value={p.gestalt} min={1} max={90} unit="%" onChange={(v) => set('gestalt', v)} hint="your estimate before any rule" />
          </div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            <Item label="Swollen, tender leg" hint="signs of DVT" on={p.dvtSigns} onChange={(v) => set('dvtSigns', v)} />
            <Item label="One-sided leg pain" on={p.legPain} onChange={(v) => set('legPain', v)} />
            <Item label="PE is the most likely diagnosis" on={p.peLikely} onChange={(v) => set('peLikely', v)} />
            <Item label="Surgery, fracture or bed rest" hint="last 4 weeks" on={p.surgery} onChange={(v) => set('surgery', v)} />
            <Item label="Previous DVT or PE" on={p.prior} onChange={(v) => set('prior', v)} />
            <Item label="Hemoptysis" on={p.hemoptysis} onChange={(v) => set('hemoptysis', v)} />
            <Item label="Active cancer" on={p.cancer} onChange={(v) => set('cancer', v)} />
            <Item label="Estrogen" on={p.estrogen} onChange={(v) => set('estrogen', v)} />
            <Item label="Pregnant" on={p.pregnant} onChange={(v) => set('pregnant', v)} />
            <Item label="Contrast not possible" hint="severe allergy or renal failure" on={p.noContrast} onChange={(v) => set('noContrast', v)} />
            <Item label="Hypotension or shock" on={p.unstable} onChange={(v) => set('unstable', v)} />
            <Item label="D-dimer sent" on={p.ddimer !== null} onChange={(v) => set('ddimer', v ? 600 : null)} />
          </div>
          {p.ddimer !== null && <Slider label="D-dimer" value={p.ddimer} min={100} max={3000} step={10} unit=" ng/mL FEU" onChange={(v) => set('ddimer', v)} hint={`Age-adjusted cut-off here: ${P.ageAdj(p.age)}. In DDU assays the same clot reads about half; do not convert.`} />}
        </div>
        <div className="min-w-0 space-y-3">
          <div className="rounded-xl border p-2"><FlowMap p={p} strat={cur} /></div>
          {p.unstable ? (
            <Verdict tone="stop" title="Skip the scores: shock with suspected PE">Start weight-based UFH, do a bedside echo now. CTPA if immediately available. If CT is not feasible and the echo shows unequivocal RV pressure overload, that is enough to reperfuse.</Verdict>
          ) : (
            <>
              <div className="overflow-hidden rounded-xl border text-sm" aria-live="polite">
                {all.map((s) => (
                  <button key={s.id} type="button" onClick={() => setPick(s.id)} aria-pressed={cur.id === s.id} className={cn('flex w-full items-start justify-between gap-2 border-b p-2 text-left last:border-b-0 hover:bg-muted/60', cur.id === s.id && 'bg-muted')}>
                    <span className="min-w-0"><span className="font-semibold">{s.label}</span><span className="block text-xs text-muted-foreground">{s.why}</span></span>
                    <span className="shrink-0 rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: TONE[V_UI[s.verdict].tone] }}>{V_UI[s.verdict].l}</span>
                  </button>
                ))}
              </div>
              {p.pregnant ? (
                <Note tone="info" title="Only one rule is validated in pregnancy">{p.dvtSigns ? 'Leg signs: compression ultrasound first. A clot there means treat, no chest imaging.' : 'PERC, Wells and age-adjusted cut-offs were not built for pregnancy. Pregnancy-adapted YEARS spared CTPA in 65% of women seen in the first trimester and 32% in the third.'}</Note>
              ) : outs > 0 && imgs > 0 ? (
                <Note tone="warn" title={`Rules disagree: ${outs} stop, ${imgs} image`}>All were validated as whole pathways. Choose one before the D-dimer comes back and stay with it; picking the rule that gives the answer you want raises the miss rate.</Note>
              ) : <Note tone="ok" title={outs === all.length ? 'Every rule agrees: stop here' : imgs > 0 ? 'No rule excludes PE' : 'Next step: D-dimer'}>{imgs > 0 ? 'Go to imaging. With high probability start anticoagulation while you wait, unless bleeding risk is high.' : 'Tap a rule to see its route on the map.'}</Note>}
            </>
          )}
        </div>
      </div>
      {!p.pregnant && !p.unstable && (
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <Ledger title="Wells" rows={P.wellsRows(p)} total={`${w}: ${w <= 4 ? 'unlikely' : 'likely'}`} />
          <Ledger title="Revised Geneva" rows={P.genevaRows(p)} total={`${g}: ${P.genevaBand(g)}`} />
          <div className="min-w-0 rounded-xl border p-3 text-sm">
            <div className="mb-1 flex items-baseline justify-between"><span className="font-semibold">PERC</span><span className="font-bold">{8 - P.percFails(p)} / 8 met</span></div>
            <ul className="space-y-0.5 text-xs">{P.percRows(p).map((r) => <li key={r.label} className={cn('flex justify-between gap-2', !r.ok && 'font-semibold text-rose-600 dark:text-rose-400')}><span>{r.label}</span><span>{r.ok ? 'met' : 'fails'}</span></li>)}</ul>
          </div>
        </div>
      )}
    </Frame>
  );
}

/* ───────────── Fagan nomogram */
const FAG_P = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 0.7, 0.8, 0.9, 0.95, 0.98, 0.99, 0.995, 0.999];
const FAG_LR = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
function PeBayes() {
  const [pre, setPre] = useState(20);
  const [test, setTest] = useState('dd');
  const [res, setRes] = useState('neg');
  const T = P.PE_TESTS.find((t) => t.id === test) ?? P.PE_TESTS[0];
  const R = T.results.find((r) => r.id === res) ?? T.results[0];
  const p0 = pre / 100;
  const post = P.postProb(p0, R.lr);
  const L = (x: number) => Math.log(P.odds(P.clamp(x, 0.0008, 0.9992)));
  const S = 17;
  const cy = 160;
  const yl = (x: number) => cy + S * L(x);
  const yr = (x: number) => cy - S * L(x);
  const ym = (lr: number) => cy - (S / 2) * Math.log(lr);
  const col = post < 0.02 ? GREEN : post > 0.85 ? RED : AMBER;
  const curve = (lr: number) => Array.from({ length: 50 }, (_, i) => { const x = 0.01 + (i / 49) * 0.98; return [x * 100, P.postProb(x, lr) * 100] as [number, number]; });
  const sick = Math.round(p0 * 100);
  const msg = post < 0.02 ? { tone: 'ok' as Tone, t: 'Below 2%: the workup can stop' } : post > 0.85 ? { tone: 'stop' as Tone, t: 'High enough to treat' } : { tone: 'warn' as Tone, t: 'Neither excluded nor confirmed: another test' };
  return (
    <Frame id="pe-bayes" title="The same result, a different answer" sub="Move the pretest probability and watch the line pivot through the likelihood ratio." src={['pe-ash2018', 'pe-pioped2', 'pe-wells2001']}>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0 rounded-xl border p-2">
          <svg viewBox="0 0 360 330" className="h-auto w-full" role="img" aria-label={`Fagan nomogram: pretest ${pre} percent, likelihood ratio ${R.lr.toFixed(2)}, post-test ${pct(post)} percent`}>
            <g fontSize={9} fill="currentColor">
              <text x={70} y={16} textAnchor="middle" fontWeight={700}>Pretest %</text><text x={180} y={16} textAnchor="middle" fontWeight={700}>Likelihood ratio</text><text x={290} y={16} textAnchor="middle" fontWeight={700}>Post-test %</text>
              {[70, 180, 290].map((x) => <line key={x} x1={x} x2={x} y1={x === 180 ? ym(120) : 38} y2={x === 180 ? ym(0.008) : 282} stroke="currentColor" strokeOpacity={0.5} />)}
              {FAG_P.map((v) => <g key={`l${v}`}><line x1={66} x2={74} y1={yl(v)} y2={yl(v)} stroke="currentColor" strokeOpacity={0.6} /><text x={62} y={yl(v) + 3} textAnchor="end">{Number((v * 100).toFixed(1))}</text><line x1={286} x2={294} y1={yr(v)} y2={yr(v)} stroke="currentColor" strokeOpacity={0.6} /><text x={298} y={yr(v) + 3}>{Number((v * 100).toFixed(1))}</text></g>)}
              {FAG_LR.map((v) => <g key={`m${v}`}><line x1={176} x2={184} y1={ym(v)} y2={ym(v)} stroke="currentColor" strokeOpacity={0.6} /><text x={v >= 1 ? 188 : 172} y={ym(v) + 3} textAnchor={v >= 1 ? 'start' : 'end'} fontSize={8} opacity={0.8}>{v}</text></g>)}
              <rect x={284} y={yr(0.02)} width={12} height={yr(0.0009) - yr(0.02)} fill={GREEN} opacity={0.25} />
            </g>
            <line x1={70} y1={yl(p0)} x2={290} y2={yr(post)} stroke={col} strokeWidth={3} strokeLinecap="round" />
            {[[70, yl(p0)], [180, ym(R.lr)], [290, yr(post)]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={5} fill={col} stroke="hsl(var(--background))" strokeWidth={1.5} />)}
            <text x={180} y={318} textAnchor="middle" fontSize={12} fontWeight={700} fill={col}>{pre}% x LR {R.lr < 1 ? R.lr.toFixed(3) : R.lr.toFixed(1)} = {pct(post)}%</text>
          </svg>
        </div>
        <div className="min-w-0 space-y-3">
          <Slider label="Pretest probability" value={pre} min={1} max={95} unit="%" onChange={setPre} />
          <Chips label="Set by score" items={[{ v: '1', l: 'Wells low, 1.3%' }, { v: '16', l: 'Wells moderate, 16%' }, { v: '38', l: 'Wells high, 38%' }]} active={String(pre)} onPick={(v) => setPre(Number(v))} />
          <Segmented label="Test" value={test} options={P.PE_TESTS.map((t) => ({ v: t.id, l: t.label }))} onChange={(v) => { setTest(v); setRes('neg'); }} />
          <Segmented label="Result" value={R.id} options={T.results.map((r) => ({ v: r.id, l: r.label }))} onChange={setRes} />
          <div className="grid grid-cols-3 gap-2"><Stat label="Before" value={`${pre}%`} /><Stat label="LR" value={R.lr < 1 ? R.lr.toFixed(3) : R.lr.toFixed(1)} /><Stat label="After" value={`${pct(post)}%`} tone={col} /></div>
          <Verdict tone={msg.tone} title={msg.t}>
            {R.how}. {test === 'ct' || test === 'ct2' ? (R.id === 'neg' && pre >= 40 ? 'A negative CTPA against high suspicion leaves real risk: add leg ultrasound or V/Q.' : R.id === 'pos' && pre <= 5 ? 'A positive CTPA at very low suspicion is often a single small defect: have it read again before months of anticoagulation.' : 'CT moves the odds a long way in both directions.') : test === 'dd' ? (R.id === 'pos' ? 'A positive D-dimer barely moves the needle: it never diagnoses PE.' : pre >= 40 ? 'At high probability a negative D-dimer still leaves too much risk: do not send it.' : 'This is why D-dimer belongs in low and intermediate probability only.') : test === 'vq' && R.id === 'mid' ? 'Nondiagnostic is not negative: go to CTPA or serial leg ultrasound.' : 'Read the result only against the probability you wrote down first.'}
          </Verdict>
        </div>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Plot x={[0, 100]} y={[0, 100]} xTicks={[0, 20, 40, 60, 80, 100]} yTicks={[0, 20, 40, 60, 80, 100]} xLabel="Pretest probability (%)" yLabel="Post-test (%)" title="Post-test against pretest probability for each result">
          {(sx, sy) => (<>
            <line x1={sx(0)} y1={sy(0)} x2={sx(100)} y2={sy(100)} stroke="currentColor" strokeOpacity={0.35} strokeDasharray="4 4" />
            {T.results.map((r, k) => <path key={r.id} d={pathOf(curve(r.lr), sx, sy)} fill="none" stroke={r.id === 'pos' ? RED : r.id === 'mid' ? AMBER : GREEN} strokeWidth={r.id === R.id ? 3 : 1.5} strokeOpacity={r.id === R.id ? 1 : 0.5} strokeDasharray={k === 1 && T.results.length === 3 ? '6 3' : undefined} />)}
            <line x1={sx(pre)} x2={sx(pre)} y1={sy(0)} y2={sy(post * 100)} stroke={col} strokeDasharray="3 3" /><circle cx={sx(pre)} cy={sy(post * 100)} r={5} fill={col} />
          </>)}
        </Plot>
        <div className="min-w-0">
          <div className="mb-1 text-sm font-medium">100 patients like this one before the test: {sick} have PE</div>
          <div className="grid grid-cols-[repeat(20,minmax(0,1fr))] gap-0.5" aria-hidden>
            {Array.from({ length: 100 }, (_, k) => <span key={k} className="aspect-square rounded-full" style={{ background: k < sick ? RED : 'hsl(var(--muted-foreground) / .25)' }} />)}
          </div>
          <div className="mb-1 mt-3 text-sm font-medium">100 patients with this result: {post < 0.005 ? 'fewer than 1 has' : `about ${Math.max(1, Math.round(post * 100))} have`} PE</div>
          <div className="grid grid-cols-[repeat(20,minmax(0,1fr))] gap-0.5" aria-hidden>
            {Array.from({ length: 100 }, (_, k) => <span key={k} className="aspect-square rounded-full" style={{ background: k < Math.round(post * 100) ? RED : 'hsl(var(--muted-foreground) / .25)' }} />)}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">ASH 2018 accepts a pathway that misses 2% or fewer (green band on the right axis). Likelihood ratios are calculated from its pooled sensitivity and specificity.</p>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── RV strain: ECG + echo + clot */
const LEADS: P.EcgLead[] = ['I', 'III', 'V1', 'V2', 'V3', 'V4'];
function EcgPanel({ ecg }: { ecg: P.EcgIn }) {
  const secs = 1.8;
  const W = 176;
  const H = 74;
  return (
    <svg viewBox="0 0 360 236" className="h-auto w-full" role="img" aria-label="Generated ECG leads I, III, V1 to V4">
      <defs><pattern id="pe-ecg" width="7.2" height="7.2" patternUnits="userSpaceOnUse"><path d="M7.2,0 H0 V7.2" fill="none" stroke="hsl(350 70% 60%)" strokeOpacity={0.25} strokeWidth={0.6} /></pattern></defs>
      <rect width={360} height={236} fill="url(#pe-ecg)" />
      {LEADS.map((l, k) => {
        const x0 = (k % 2) * 180 + 2;
        const y0 = Math.floor(k / 2) * 78 + 2;
        const d = P.ecgTrace(l, secs, ecg).map(([t, v], i) => `${i ? 'L' : 'M'}${(x0 + (t / secs) * W).toFixed(1)},${(y0 + H * 0.56 - v * 26).toFixed(1)}`).join('');
        const mark = (ecg.s1q3t3 && (l === 'I' || l === 'III')) || (ecg.tinv && l.startsWith('V')) || (ecg.rbbb && (l === 'V1' || l === 'V2'));
        const what = l === 'I' && ecg.s1q3t3 ? 'deep S' : l === 'III' && ecg.s1q3t3 ? 'Q and inverted T' : ecg.rbbb && l === 'V1' ? "RSR'" : ecg.tinv && l.startsWith('V') ? 'T inverted' : '';
        return (
          <g key={l}>
            {mark && <rect x={x0} y={y0} width={W} height={H} rx={6} fill="hsl(38 92% 50% / .12)" />}
            <path d={d} fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" />
            <text x={x0 + 4} y={y0 + 12} fontSize={11} fontWeight={700} fill="currentColor">{l}</text>
            {what && <text x={x0 + W - 4} y={y0 + 12} fontSize={9.5} textAnchor="end" fill="hsl(28 90% 45%)" fontWeight={700}>{what}</text>}
          </g>
        );
      })}
    </svg>
  );
}
function EchoView({ out, phase, mcc }: { out: P.RvOut; phase: number; mcc: boolean }) {
  const s = (1 - Math.cos(2 * Math.PI * phase)) / 2; // 0 diastole, 1 systole
  const lvW = 62 - (out.ratio - 0.68) * 26;
  const rvW = lvW * out.ratio;
  const bow = P.clamp((out.ratio - 0.95) * 34, 0, 24);
  const cx = 186;
  const base = 172;
  const apexY = 34;
  const midRv = rvW * (1 - s * (mcc ? 0.05 : 0.3));
  const apRv = rvW * 0.52 * (1 - s * (mcc ? 0.55 : 0.4));
  const baseRv = rvW * (1 - s * 0.12);
  const drop = (out.tapse / 24) * 15 * s;
  const lvS = lvW * (1 - s * 0.32);
  const sep = (y: number, b: number) => `${cx + b},${y}`;
  const rv = `M${cx},${apexY + 18} C${cx - apRv},${apexY + 22} ${cx - midRv - 4},${100} ${cx - baseRv},${base - drop} L${cx - 2},${base - 4} C${sep(130, bow)} ${sep(80, bow)} ${cx},${apexY + 18} Z`;
  const lv = `M${cx + 2},${apexY} C${cx + lvS * 0.75},${apexY + 4} ${cx + lvS + 6},${100} ${cx + lvS},${base - 5 * s} L${cx + 2},${base - 4} C${sep(130, bow + 5)} ${sep(80, bow + 5)} ${cx + 2},${apexY} Z`;
  return (
    <svg viewBox="0 0 360 262" className="h-auto w-full" role="img" aria-label={`Four-chamber echo schematic, RV to LV ratio ${out.ratio.toFixed(2)}${mcc ? ', McConnell sign' : ''}`}>
      <path d="M186,10 L54,246 Q186,268 318,246 Z" fill="hsl(220 30% 50% / .10)" stroke="currentColor" strokeOpacity={0.2} />
      <path d={rv} fill="hsl(215 70% 50% / .55)" stroke={BLUE} strokeWidth={4} />
      <path d={lv} fill="hsl(0 70% 50% / .45)" stroke={RED} strokeWidth={6} />
      <ellipse cx={cx - 34 - out.rap} cy={210} rx={28 + out.rap * 0.9} ry={27} fill="hsl(215 70% 50% / .35)" stroke={BLUE} strokeWidth={3} />
      <ellipse cx={cx + 34} cy={209} rx={26} ry={24} fill="hsl(0 70% 50% / .3)" stroke={RED} strokeWidth={3} />
      <g fontSize={11} fontWeight={700} fill="currentColor" textAnchor="middle">
        <text x={cx - rvW * 0.5} y={150}>RV</text><text x={cx + lvW * 0.55} y={150}>LV</text><text x={cx - 38} y={214}>RA</text><text x={cx + 34} y={214}>LA</text>
      </g>
      <g stroke={AMBER} strokeWidth={2.5}><line x1={cx - baseRv - 14} x2={cx - baseRv - 14} y1={base} y2={base - (out.tapse / 24) * 15} /></g>
      <text x={cx - baseRv - 20} y={base - 2} fontSize={10} textAnchor="end" fill="currentColor">TAPSE {n0(out.tapse)} mm</text>
      {mcc && <><text x={6} y={96} fontSize={10} fontWeight={700} fill="hsl(28 90% 45%)">free wall still</text><text x={96} y={34} fontSize={10} fontWeight={700} fill="hsl(28 90% 45%)" textAnchor="middle">apex moves</text></>}
      {bow > 3 && <text x={cx + lvW + 14} y={92} fontSize={10} fontWeight={700} fill="hsl(28 90% 45%)">septum bows left</text>}
    </svg>
  );
}
function RvStrain() {
  const [clot, setClot] = useState(68);
  const [auto, setAuto] = useState(true);
  const [man, setMan] = useState({ s1q3t3: true, tinv: true, rbbb: false });
  const out = useMemo(() => P.rvModel({ clot: clot / 100 }), [clot]);
  const hr = Math.round(P.clamp(78 + out.strain * 34, 60, 150));
  const { t, playing, setPlaying } = useClock(60 / hr);
  const ecg: P.EcgIn = auto ? { hr, s1q3t3: out.strain > 0.55, tinv: out.strain > 0.8, rbbb: out.strain > 1.15 } : { hr, ...man };
  const mcc = out.strain > 0.75;
  const prev: [string, number, string][] = [['Tachycardia', 38, 'most common, least specific'], ['T inversion V1-V4', 29, 'RV strain'], ['S1Q3T3', 24, 'absent in three of four patients'], ['Incomplete RBBB', 12, 'RV stretch'], ['Complete RBBB', 10, 'worse outcome']];
  return (
    <Frame id="rv-strain" title="What clot does to the ECG and the echo" sub="Slide the obstruction. The right ventricle copes, then dilates, then fails." src={['pe-ecgmeta', 'pe-esc2019', 'pe-arrigo', 'pe-ccjm']}>
      <Slider label="Pulmonary bed obstructed" value={clot} min={0} max={82} unit="%" onChange={setClot} hint="Pressure climbs once more than half the bed is blocked. A healthy RV cannot generate a mean PA pressure much above 40 mmHg." />
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label="Mean PA, mmHg" value={n0(out.mpap)} tone={out.mpap > 30 ? RED : undefined} />
        <Stat label="Output, L/min" value={n1(out.co)} tone={out.co < 4 ? RED : undefined} />
        <Stat label="RV:LV" value={out.ratio.toFixed(2)} tone={out.ratio > 1 ? RED : undefined} />
        <Stat label="TAPSE, mm" value={n0(out.tapse)} tone={out.tapse < 16 ? RED : undefined} />
        <Stat label="MAP, mmHg" value={n0(out.map)} tone={out.map < 65 ? RED : undefined} />
      </div>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0 rounded-xl border p-2">
          <div className="mb-1 text-sm font-semibold">ECG, {hr}/min</div>
          <EcgPanel ecg={ecg} />
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
            <Item label="Follow the clot" on={auto} onChange={setAuto} />
            {(['s1q3t3', 'tinv', 'rbbb'] as const).map((k) => <Item key={k} label={k === 's1q3t3' ? 'S1Q3T3' : k === 'tinv' ? 'T inversion V1-V4' : 'RBBB pattern'} on={ecg[k]} onChange={(v) => { setMan({ s1q3t3: ecg.s1q3t3, tinv: ecg.tinv, rbbb: ecg.rbbb, [k]: v }); setAuto(false); }} />)}
          </div>
        </div>
        <div className="min-w-0 rounded-xl border p-2">
          <div className="mb-1 flex items-center justify-between gap-2 text-sm font-semibold"><span>Echo, apical four-chamber</span><PlayButton playing={playing} onToggle={() => setPlaying(!playing)} /></div>
          <EchoView out={out} phase={t / (60 / hr)} mcc={mcc} />
          <ul className="space-y-1 text-xs">
            <li><b>RV:LV above 1.0:</b> {out.ratio > 1 ? 'present' : 'absent'}. On CT, 1.0 or more marks a worse prognosis.</li>
            <li><b>McConnell:</b> {mcc ? 'present, free wall akinetic with a moving apex' : 'absent'}.</li>
            <li><b>60/60:</b> {out.mpap > 25 && out.co > 2.5 ? 'expected: ejection acceleration under 60 ms with a TR gradient under 60 mmHg, because an untrained RV cannot build more' : 'absent'}.</li>
            <li><b>TAPSE under 16 mm:</b> {out.tapse < 16 ? 'present' : 'absent'}.</li>
          </ul>
        </div>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <Verdict tone={out.co < 4 ? 'stop' : out.strain > 0.5 ? 'warn' : 'ok'} title={out.co < 4 ? 'The RV has reached its limit: output falls' : out.strain > 0.5 ? 'RV strain with a normal blood pressure' : 'The bed has reserve'}>
          {out.co < 4 ? 'PA pressure stops rising while flow drops. A falling PA pressure here is failure, not recovery.' : out.strain > 0.5 ? 'The pressure looks safe while the RV is dilated. This is the patient whose troponin, lactate and echo decide the category.' : 'Obstruction under about half is hidden by recruitment of spare vessels. A normal ECG and echo do not exclude PE.'}
        </Verdict>
        <div className="min-w-0">
          <div className="mb-1 text-sm font-medium">How often each ECG sign is present in PE</div>
          {prev.map(([l, v, w]) => <div key={l} className="mb-1 text-xs"><div className="flex justify-between gap-2"><span>{l} <span className="text-muted-foreground">({w})</span></span><b>{v}%</b></div><div className="h-1.5 rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${v}%`, background: AMBER }} /></div></div>)}
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════════════════ TOPIC 3: PULMONARY HYPERTENSION */

/* ───────────── right heart catheter */
const RHC_PRE: Record<string, { l: string; v: P.RhcIn; story: string }> = {
  pah: { l: 'Idiopathic PAH', v: { ra: 11, pas: 82, pad: 34, paw: 9, co: 3.6, bsa: 1.7, hr: 84 }, story: 'A 38-year-old with a year of breathlessness and clear lungs on CT.' },
  left: { l: 'HFpEF, passive', v: { ra: 9, pas: 42, pad: 22, paw: 22, co: 5.2, bsa: 2.0, hr: 72 }, story: 'Obesity, AF and a big left atrium.' },
  comb: { l: 'HFpEF, combined', v: { ra: 14, pas: 72, pad: 34, paw: 23, co: 4.0, bsa: 1.9, hr: 78 }, story: 'Ten years of heart failure. The vessels have remodelled too.' },
  flow: { l: 'High flow', v: { ra: 6, pas: 38, pad: 16, paw: 12, co: 9.5, bsa: 1.9, hr: 92 }, story: 'Cirrhosis with warm hands and a bounding pulse.' },
  normal: { l: 'Normal', v: { ra: 4, pas: 23, pad: 9, paw: 8, co: 5.4, bsa: 1.8, hr: 68 }, story: 'Referred for a high echo estimate. The catheter says otherwise.' },
};
const CH: { k: P.Chamber; l: string; look: string }[] = [
  { k: 'RA', l: 'RA', look: 'Low, with a and v waves.' },
  { k: 'RV', l: 'RV', look: 'Systole jumps, diastole drops near zero and slopes up.' },
  { k: 'PA', l: 'PA', look: 'Same systolic, higher diastolic, a dicrotic notch.' },
  { k: 'PAW', l: 'Wedge', look: 'Damped a and v waves from the left atrium.' },
];
function RhcReader() {
  const [pre, setPre] = useState<string | null>('pah');
  const [v, setV] = useState<P.RhcIn>(RHC_PRE.pah.v);
  const { t, playing, setPlaying } = useClock(12);
  const set = (k: keyof P.RhcIn, x: number) => { setPre(null); setV((o) => ({ ...o, [k]: x })); };
  const o = P.rhc(v);
  const seg = 3;
  const top = Math.max(40, Math.ceil((Math.max(v.pas, v.pad + 2) + 8) / 20) * 20);
  const trace = useMemo(() => {
    const pts: [number, number][] = [];
    for (let x = 0; x <= 12 + 1e-9; x += 0.02) pts.push([x, P.rhcAt(CH[Math.min(3, Math.floor(x / seg))].k, x, v)]);
    return pts;
  }, [v]);
  const at = Math.min(3, Math.floor(t / seg));
  const tip: [number, number][] = [[92, 92], [112, 142], [176, 44], [262, 74]];
  const path = ['M84,8 L88,60 L92,92', 'M84,8 L88,60 L92,92 L112,142', 'M84,8 L88,60 L92,92 C104,170 146,150 150,96 C152,64 160,46 176,44', 'M84,8 L88,60 L92,92 C104,170 146,150 150,96 C152,64 160,46 176,44 C214,36 246,50 262,74'][at];
  return (
    <Frame id="rhc-reader" title="Read the right heart catheter" sub="Float the catheter from the right atrium to the wedge, then turn five numbers into a diagnosis." src={['pe-wsphdef', 'pe-wsphlhd', 'pe-peds2024']}>
      <Chips label="Patients" items={Object.entries(RHC_PRE).map(([k, x]) => ({ v: k, l: x.l }))} active={pre} onPick={(k) => { setPre(k); setV(RHC_PRE[k].v); }} />
      {pre && <p className="mt-2 text-sm text-muted-foreground">{RHC_PRE[pre].story}</p>}
      <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <div className="min-w-0 rounded-xl border p-2">
          <svg viewBox="0 0 330 200" className="h-auto w-full" role="img" aria-label={`Right heart schematic with the catheter tip in the ${CH[at].l}`}>
            <rect x={74} y={4} width={22} height={60} rx={8} fill="hsl(215 70% 50% / .25)" />
            <ellipse cx={90} cy={92} rx={34} ry={30} fill={`hsl(215 70% 50% / ${at === 0 ? 0.6 : 0.25})`} stroke={BLUE} />
            <path d="M84,122 C80,178 130,196 162,172 C176,150 168,110 158,88 L140,88 C140,116 128,120 84,122 Z" fill={`hsl(215 70% 50% / ${at === 1 ? 0.6 : 0.25})`} stroke={BLUE} />
            <path d="M140,88 C140,52 156,32 190,30 C236,26 270,44 300,84 L286,94 C262,62 234,50 196,52 C172,54 160,64 158,88 Z" fill={`hsl(215 70% 50% / ${at >= 2 ? 0.6 : 0.25})`} stroke={BLUE} />
            <ellipse cx={278} cy={148} rx={34} ry={26} fill={`hsl(0 70% 50% / ${at === 3 ? 0.5 : 0.2})`} stroke={RED} />
            <path d="M296,90 C312,108 304,120 292,126" fill="none" stroke={VIOLET} strokeWidth={6} strokeOpacity={at === 3 ? 0.9 : 0.3} />
            <g fontSize={11} fontWeight={700} fill="currentColor" textAnchor="middle"><text x={62} y={110}>RA</text><text x={128} y={184}>RV</text><text x={222} y={26}>PA</text><text x={278} y={152}>LA</text><text x={52} y={20}>SVC</text></g>
            <path d={path} fill="none" stroke={AMBER} strokeWidth={3.5} strokeLinecap="round" />
            <circle cx={tip[at][0]} cy={tip[at][1]} r={at === 3 ? 9 : 6} fill={AMBER} stroke="hsl(var(--background))" strokeWidth={1.5} />
          </svg>
          <p className="text-sm" aria-live="off"><b>{CH[at].l}:</b> {CH[at].look}</p>
          <div className="mt-2"><PlayButton playing={playing} onToggle={() => setPlaying(!playing)} /></div>
        </div>
        <div className="min-w-0 overflow-x-auto rounded-xl border p-2">
          <div className="min-w-[320px]">
            <Plot w={420} h={250} x={[0, 12]} y={[0, top]} xTicks={[0, 3, 6, 9, 12]} yTicks={Array.from({ length: top / 20 + 1 }, (_, k) => k * 20)} xLabel="Time (s)" yLabel="Pressure (mmHg)" title="Pressure trace as the catheter advances">
              {(sx, sy) => (<>
                {CH.map((c, k) => <g key={c.k}><rect x={sx(k * seg)} y={sy(top)} width={sx(seg) - sx(0)} height={sy(0) - sy(top)} fill={k % 2 ? 'transparent' : 'hsl(var(--muted-foreground) / .07)'} /><text x={sx(k * seg + 1.5)} y={sy(top) + 12} textAnchor="middle" fontSize={11} fontWeight={700} fill="currentColor">{c.l}</text></g>)}
                <path d={pathOf(trace, sx, sy)} fill="none" stroke={BLUE} strokeWidth={1.5} strokeOpacity={0.45} />
                <path d={pathOf(trace.filter(([x]) => x <= t), sx, sy)} fill="none" stroke={BLUE} strokeWidth={2.2} />
                <line x1={sx(6)} x2={sx(9)} y1={sy(o.mpap)} y2={sy(o.mpap)} stroke={RED} strokeDasharray="4 3" /><text x={sx(8.95)} y={sy(o.mpap) - 4} fontSize={9} textAnchor="end" fill={RED}>mean {n0(o.mpap)}</text>
                <line x1={sx(t)} x2={sx(t)} y1={sy(0)} y2={sy(top)} stroke={AMBER} strokeWidth={1.5} />
              </>)}
            </Plot>
          </div>
        </div>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="grid min-w-0 grid-cols-2 gap-3">
          <Slider label="RA mean" value={v.ra} min={0} max={25} unit=" mmHg" onChange={(x) => set('ra', x)} />
          <Slider label="PAWP" value={v.paw} min={2} max={35} unit=" mmHg" onChange={(x) => set('paw', x)} />
          <Slider label="PA systolic" value={v.pas} min={12} max={120} unit=" mmHg" onChange={(x) => set('pas', x)} />
          <Slider label="PA diastolic" value={v.pad} min={3} max={60} unit=" mmHg" onChange={(x) => set('pad', x)} />
          <Slider label="Cardiac output" value={v.co} min={1.5} max={12} step={0.1} unit=" L/min" onChange={(x) => set('co', x)} />
          <Slider label="Body surface" value={v.bsa} min={0.4} max={2.6} step={0.1} unit=" m²" onChange={(x) => set('bsa', x)} />
        </div>
        <div className="min-w-0 space-y-3">
          <Verdict tone={o.tone} title={o.cls}>{o.why}{v.bsa < 1.5 && o.mpap > 20 ? ` Child-sized body surface: use the indexed value, ${n1(o.pvri)} WU·m² (pre-capillary PH above 3).` : ''}</Verdict>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="mPAP" value={n0(o.mpap)} /><Stat label="PVR, WU" value={n1(o.pvr)} tone={o.pvr > 2 ? RED : undefined} /><Stat label="TPG" value={n0(o.tpg)} />
            <Stat label="DPG" value={n0(o.dpg)} /><Stat label="Index" value={n1(o.ci)} tone={o.ci < 2 ? RED : undefined} /><Stat label="PAPi" value={n1(o.papi)} />
          </div>
          <p className="text-xs text-muted-foreground">PVR = (mPAP {n0(o.mpap)} - PAWP {v.paw}) / CO {n1(v.co)}. mPAP = (systolic + 2 x diastolic) / 3. PAPi = pulse pressure / RA mean.</p>
        </div>
      </div>
      <div className="mt-4 max-w-xl">
        <Plot w={400} h={230} x={[0, 36]} y={[0, 16]} xTicks={[0, 5, 10, 15, 20, 25, 30, 35]} yTicks={[0, 2, 5, 10, 15]} xLabel="PAWP (mmHg)" yLabel="PVR (WU)" title="Hemodynamic map">
          {(sx, sy) => (<>
            <rect x={sx(0)} y={sy(16)} width={sx(15) - sx(0)} height={sy(2) - sy(16)} fill="hsl(0 70% 50% / .10)" /><rect x={sx(15)} y={sy(16)} width={sx(36) - sx(15)} height={sy(2) - sy(16)} fill="hsl(265 60% 55% / .12)" /><rect x={sx(15)} y={sy(2)} width={sx(36) - sx(15)} height={sy(0) - sy(2)} fill="hsl(38 90% 50% / .2)" />
            <text x={sx(7.5)} y={sy(14.4)} textAnchor="middle" fontSize={11} fill="currentColor">pre-capillary</text><text x={sx(25.5)} y={sy(14.4)} textAnchor="middle" fontSize={11} fill="currentColor">combined</text><text x={sx(25.5)} y={sy(0.6)} textAnchor="middle" fontSize={10} fill="currentColor">isolated post-capillary</text>
            <circle cx={sx(P.clamp(v.paw, 0, 36))} cy={sy(P.clamp(o.pvr, 0, 16))} r={7} fill={TONE[o.tone]} stroke="hsl(var(--background))" strokeWidth={2} />
          </>)}
        </Plot>
        <p className="text-xs text-muted-foreground">The map applies once mPAP is above 20. A wedge of 13 to 15 with left-heart risk factors earns a fluid challenge: 500 mL fast, and a wedge above 18 points to left heart disease.</p>
      </div>
    </Frame>
  );
}

/* ───────────── which group */
const G = (n: string, label: string, body: ReactNode, tone: Tone = 'info') => ({ label, result: { tone, title: n, body } });
const PH_NODES: Record<string, TreeNode> = {
  echo: { q: 'Echo: peak tricuspid regurgitation velocity?', help: 'Over 3.4 m/s: high probability. 2.9 to 3.4: intermediate. 2.8 or less: low, unless other signs are present.', options: [
    { label: 'Over 3.4, or 2.9-3.4 with other signs', next: 'left' },
    { label: '2.8 or less but RV enlarged or septum flat', next: 'left' },
    G('Low probability of PH', '2.8 or less, no other signs', 'Look for another cause of the symptoms. Repeat the echo if risk factors (systemic sclerosis, family history, previous PE) persist.', 'ok')] },
  left: { q: 'Left heart: big left atrium, low EF, valve disease, AF, obesity with hypertension?', options: [
    G('Group 2: left heart disease', 'Yes, clearly', 'The commonest cause. Treat the heart. PAH drugs are not recommended here and several trials showed harm. Send to a PH center if RV dysfunction or a pre-capillary component is severe.', 'warn'),
    { label: 'No, or does not explain it', next: 'lung' }] },
  lung: { q: 'Lungs: spirometry, DLCO, CT, blood gas, sleep study?', options: [
    { label: 'Emphysema or COPD', result: { tone: 'warn', title: 'Group 3: COPD', body: 'Treat the lung, correct hypoxemia, treat sleep-disordered breathing. Inhaled treprostinil was harmful in COPD (PERFECT stopped early). PVR over 5 WU is severe: refer.' } },
    { label: 'Interstitial lung disease', result: { tone: 'warn', title: 'Group 3: interstitial lung disease', body: 'Confirm by catheter. Inhaled treprostinil has a US label for PH-ILD (INCREASE: +31 m walk, fewer worsenings). Riociguat is contraindicated in idiopathic interstitial pneumonia and ambrisentan in IPF.' } },
    { label: 'Hypoventilation or severe sleep apnea', result: { tone: 'info', title: 'Group 3: hypoxia without lung disease', body: 'Ventilatory support or CPAP and correction of hypoxemia first, then repeat the echo.' } },
    { label: 'Normal or minor changes', next: 'vq' }] },
  vq: { q: 'V/Q scan: unmatched perfusion defects?', help: 'Do it in everyone without a clear group 2 or 3 cause. A negative scan excludes significant thromboembolic disease; CTPA alone can miss it.', options: [
    G('Group 4: chronic thromboembolic', 'Yes, mismatched defects', 'Anticoagulate for life (VKA if antiphospholipid syndrome). Send CT and catheter data to a CTEPH team: endarterectomy first if operable, balloon angioplasty or riociguat if not. This is the group with a potential cure.', 'stop'),
    { label: 'No', next: 'rhc' }] },
  rhc: { q: 'Right heart catheter: mPAP over 20, PAWP 15 or less, PVR over 2 WU?', options: [
    { label: 'Yes, pre-capillary', next: 'cause' },
    G('Post-capillary: back to group 2', 'PAWP over 15', 'The left heart was missed on echo. Repeat the reading at end-expiration.', 'warn'),
    G('Unclassified: high flow', 'PVR 2 WU or less, PAWP 15 or less', 'Look for anemia, liver disease, a shunt or thyrotoxicosis. PH drugs are not indicated.')] },
  cause: { q: 'Pre-capillary, lungs and V/Q clear. What else is on the list?', options: [
    G('Group 1: associated PAH', 'Systemic sclerosis, HIV, portal hypertension, CHD, schistosomiasis', 'Do serology, liver ultrasound and a bubble or shunt study in every new case. No vasoreactivity testing for CCBs in these patients.', 'stop'),
    G('Group 1: drug-associated PAH', 'Methamphetamine, dasatinib, fenfluramine', 'Stop the drug. Mitomycin-C and carfilzomib are now on the definite list. Vasoreactivity testing applies here.', 'stop'),
    G('Group 1: idiopathic or heritable', 'Nothing found, or a family history', 'Offer genetic testing. Do a vasoreactivity test with inhaled nitric oxide: about 12% respond, and only responders get a high-dose calcium channel blocker.', 'stop'),
    G('Group 5: multifactorial', 'Sarcoidosis, sickle cell, dialysis, metabolic disease', 'Several mechanisms at once. Treat the underlying disease and discuss at a PH center.')] },
};
function PhGroup() {
  return <Tree id="ph-group" title="Which group is it?" sub="Echo, left heart, lungs, V/Q, catheter. In that order, because common causes come first." src={['pe-wsphdef', 'pe-group3', 'pe-ctepd']} start="echo" nodes={PH_NODES} />;
}

/* ───────────── PAH risk */
type RiskV = { fc: P.Fc; walk: number; nt: number; rap: number; ci: number; svo2: number };
const RISK_PRE: Record<string, { l: string; v: RiskV; when: 'dx' | 'fu' }> = {
  newI: { l: 'New diagnosis, FC III', v: { fc: 3, walk: 345, nt: 820, rap: 9, ci: 2.3, svo2: 63 }, when: 'dx' },
  newH: { l: 'New diagnosis, FC IV', v: { fc: 4, walk: 120, nt: 3400, rap: 17, ci: 1.7, svo2: 54 }, when: 'dx' },
  fuIL: { l: 'On two drugs, better', v: { fc: 2, walk: 405, nt: 460, rap: 6, ci: 2.7, svo2: 67 }, when: 'fu' },
  fuIH: { l: 'On two drugs, stuck', v: { fc: 3, walk: 290, nt: 980, rap: 11, ci: 2.1, svo2: 61 }, when: 'fu' },
};
function PahRisk() {
  const [pre, setPre] = useState<string | null>('newI');
  const [when, setWhen] = useState<'dx' | 'fu'>('dx');
  const [v, setV] = useState<RiskV>(RISK_PRE.newI.v);
  const set = <K extends keyof RiskV>(k: K, x: RiskV[K]) => { setPre(null); setV((o) => ({ ...o, [k]: x })); };
  const fm = P.fourMean(v.fc, v.walk, v.nt, true);
  const fb = P.fourBand(fm);
  const rows3: [string, string, number, string][] = [
    ['Functional class', ['I', 'II', 'III', 'IV'][v.fc - 1], P.three.fc(v.fc), 'I-II / III / IV'], ['6-minute walk', `${v.walk} m`, P.three.walk(v.walk), '>440 / 165-440 / <165'],
    ['NT-proBNP', `${v.nt} ng/L`, P.three.nt(v.nt), '<300 / 300-1100 / >1100'], ['RA pressure', `${v.rap} mmHg`, P.three.rap(v.rap), '<8 / 8-14 / >14'],
    ['Cardiac index', `${n1(v.ci)}`, P.three.ci(v.ci), '≥2.5 / 2.0-2.4 / <2.0'], ['SvO2', `${v.svo2}%`, P.three.svo2(v.svo2), '>65 / 60-65 / <60'],
  ];
  const tm = rows3.reduce((a, r) => a + r[2], 0) / rows3.length;
  const tb = P.threeBand(tm);
  const COL4 = [GREEN, AMBER, 'hsl(20 90% 50%)', RED];
  const COL3 = [GREEN, AMBER, RED];
  const items4: [string, number, string][] = [['Functional class', P.gFc(v.fc), 'I-II 1, III 3, IV 4'], ['6-minute walk', P.g6mwd(v.walk), '>440, 320-440, 165-319, <165 m'], ['NT-proBNP', P.gNt(v.nt), '<300, 300-649, 650-1100, >1100 ng/L']];
  const step = when === 'dx'
    ? tb === 2 ? { tone: 'stop' as Tone, t: 'High risk: three drugs from the start', b: 'Parenteral prostacyclin plus an ERA plus a PDE5 inhibitor. Start the transplant conversation now.' }
      : { tone: 'warn' as Tone, t: 'Not high risk: two oral drugs together', b: 'ERA plus PDE5 inhibitor from day one (AMBITION: ambrisentan 10 mg with tadalafil 40 mg, events 18% against 31% on one drug). With heart or lung comorbidities, starting with one drug, usually the PDE5 inhibitor, may be preferred. Reassess at 3 to 4 months.' }
    : [
      { tone: 'ok' as Tone, t: 'Low risk: continue', b: 'Keep therapy and recheck every 3 to 6 months. The ERS 2026 panel made no recommendation on adding sotatercept here: too little evidence.' },
      { tone: 'warn' as Tone, t: 'Intermediate-low: add', b: 'ERS 2026 recommends add-on sotatercept from this level up. Alternatives: an oral or inhaled prostacyclin-pathway drug, or a switch from the PDE5 inhibitor to riociguat (never both together).' },
      { tone: 'stop' as Tone, t: 'Intermediate-high: escalate and refer', b: 'Parenteral prostacyclin or add-on sotatercept, and refer for transplant assessment. Repeat the catheter if the result would change treatment.' },
      { tone: 'stop' as Tone, t: 'High risk: maximal therapy', b: 'Parenteral prostacyclin if not already running, plus sotatercept. ZENITH: death, transplant or PAH hospital stay in 17.4% against 54.7%. Transplant team now.' },
    ][fb];
  return (
    <Frame id="pah-risk" title="PAH risk and the next step" sub="Three strata at diagnosis, four at follow-up. The stratum picks the drugs." src={['pe-fourstrata', 'pe-threestrata', 'pe-chin2024', 'pe-ers2026', 'pe-zenith', 'pe-ambition']}>
      <Chips label="Patients" items={Object.entries(RISK_PRE).map(([k, x]) => ({ v: k, l: x.l }))} active={pre} onPick={(k) => { setPre(k); setV(RISK_PRE[k].v); setWhen(RISK_PRE[k].when); }} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Segmented label="When" value={when} options={[{ v: 'dx', l: 'At diagnosis' }, { v: 'fu', l: 'At follow-up' }]} onChange={(x) => { setPre(null); setWhen(x); }} />
          <Segmented label="WHO functional class" value={String(v.fc)} options={[{ v: '1', l: 'I' }, { v: '2', l: 'II' }, { v: '3', l: 'III' }, { v: '4', l: 'IV' }]} onChange={(x) => set('fc', Number(x) as P.Fc)} />
          <Slider label="6-minute walk" value={v.walk} min={50} max={650} step={5} unit=" m" onChange={(x) => set('walk', x)} />
          <Slider label="NT-proBNP" value={v.nt} min={50} max={5000} step={10} unit=" ng/L" onChange={(x) => set('nt', x)} />
          {when === 'dx' && <div className="grid grid-cols-3 gap-3"><Slider label="RA" value={v.rap} min={0} max={25} onChange={(x) => set('rap', x)} hint="mmHg" /><Slider label="Index" value={v.ci} min={1} max={4.5} step={0.1} onChange={(x) => set('ci', x)} hint="L/min/m²" /><Slider label="SvO2" value={v.svo2} min={35} max={80} unit="%" onChange={(x) => set('svo2', x)} /></div>}
        </div>
        <div className="min-w-0 space-y-3">
          {when === 'dx' ? (
            <div className="rounded-xl border p-3">
              <div className="mb-2 flex justify-between gap-2 text-sm font-semibold"><span>Three strata</span><span style={{ color: COL3[tb] }}>{P.THREE[tb]}, mean {tm.toFixed(2)}</span></div>
              {rows3.map(([l, val, g, cut]) => <div key={l} className="mb-1.5 grid grid-cols-[1fr_auto] items-center gap-2 text-xs"><span>{l} <b>{val}</b><span className="block text-muted-foreground">{cut}</span></span><span className="flex gap-0.5">{[1, 2, 3].map((k) => <span key={k} className="h-4 w-6 rounded" style={{ background: k === g ? COL3[k - 1] : 'hsl(var(--muted))' }} />)}</span></div>)}
              <p className="mt-2 text-xs text-muted-foreground">1-year mortality: low under 5%, intermediate 5 to 20%, high over 20%.</p>
            </div>
          ) : (
            <div className="rounded-xl border p-3">
              <div className="mb-2 flex justify-between gap-2 text-sm font-semibold"><span>Four strata</span><span style={{ color: COL4[fb] }}>{P.FOUR[fb]}, mean {fm.toFixed(2)}</span></div>
              {items4.map(([l, g, cut]) => <div key={l} className="mb-1.5 grid grid-cols-[1fr_auto] items-center gap-2 text-xs"><span>{l}<span className="block text-muted-foreground">{cut}</span></span><span className="flex gap-0.5">{[1, 2, 3, 4].map((k) => <span key={k} className="flex h-5 w-6 items-center justify-center rounded text-[10px] font-bold text-white" style={{ background: k === g ? COL4[k - 1] : 'hsl(var(--muted))' }}>{k === g ? k : ''}</span>)}</span></div>)}
              <div className="mt-3 text-xs font-medium">1-year survival by stratum at first reassessment (French registry)</div>
              <div className="mt-1 grid grid-cols-4 gap-1 text-center text-xs">{[97, 94, 81, 65].map((s, k) => <div key={k} className={cn('rounded-lg border p-1', k === fb && 'ring-2 ring-primary')}><div className="font-bold tabular-nums" style={{ color: COL4[k] }}>{s}%</div><div className="text-[10px] leading-tight text-muted-foreground">{P.FOUR[k]}</div></div>)}</div>
            </div>
          )}
          <Verdict tone={step.tone} title={step.t}>{step.b}</Verdict>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── PH crisis */
const CRISIS_STEPS = [
  { label: 'Stop the trigger and call for help', detail: 'Stop suctioning or the painful procedure. Check the airway, the tube and the nitric oxide circuit: a disconnected line is a common trigger.' },
  { label: 'Give 100% oxygen', detail: 'Oxygen is a pulmonary vasodilator and alveolar hypoxia a constrictor.' },
  { label: 'Deepen analgesia and sedation, then paralyse if needed', detail: 'Pain and agitation raise pulmonary resistance. Watch the systemic pressure: induction can drop it and stop RV coronary flow.' },
  { label: 'Ventilate to normal CO2 and correct acidosis', detail: 'PaCO2 35 to 40 mmHg with a long expiratory time. Avoid hyperventilation and high mean airway pressure.' },
  { label: 'Start or raise inhaled nitric oxide', detail: 'First-choice vasodilator in a ventilated child. It works only where gas arrives, so systemic pressure is spared.' },
  { label: 'Defend systemic pressure', detail: 'Norepinephrine or vasopressin keeps the right coronary perfused and pushes the septum back.' },
  { label: 'Support the RV', detail: 'Milrinone, dobutamine or epinephrine. Add an IV prostanoid only if systemic pressure can take it.' },
  { label: 'Call for VA-ECMO before arrest', detail: 'Outcome is worse when cannulation happens during CPR or in established acidosis.' },
];
const PVR_KNOBS: { k: string; l: string; f: number; why: string }[] = [
  { k: 'hypox', l: 'Hypoxia', f: 1.35, why: 'Alveolar hypoxia constricts small arteries.' }, { k: 'co2', l: 'High CO2', f: 1.25, why: 'Hypercapnia acts through pH.' },
  { k: 'acid', l: 'Metabolic acidosis', f: 1.3, why: 'Acidosis constricts on its own and amplifies hypoxia.' }, { k: 'pain', l: 'Pain or suctioning', f: 1.3, why: 'Sympathetic surge.' },
  { k: 'paw', l: 'High airway pressure', f: 1.2, why: 'Overdistended alveoli squeeze their capillaries.' }, { k: 'fluid', l: 'Fluid overload', f: 1.08, why: 'Stretches the RV and bows the septum.' },
];
function PvrMeter() {
  const [on, setOn] = useState<Record<string, boolean>>({ hypox: true, pain: true });
  const [ino, setIno] = useState(false);
  const [sys, setSys] = useState(false);
  const mult = PVR_KNOBS.reduce((a, k) => a * (on[k.k] ? k.f : 1), 1) * (ino ? 0.7 : 1);
  const pa = P.clamp(42 * mult, 20, 125);
  const map = P.clamp(62 - Math.max(0, pa - 62) * 0.35 + (sys ? 16 : 0), 25, 90);
  const ratio = pa / map;
  const tone: Tone = ratio >= 1 ? 'stop' : ratio > 0.75 ? 'warn' : 'ok';
  const bar = (l: string, v: number, c: string) => (
    <div className="text-xs"><div className="flex justify-between"><span>{l}</span><b className="tabular-nums">{n0(v)} mmHg</b></div><div className="h-4 rounded-full bg-muted"><div className="h-full rounded-full transition-all" style={{ width: `${P.clamp(v / 1.25, 0, 100)}%`, background: c }} /></div></div>
  );
  return (
    <Card className="mt-3 p-4 sm:p-5">
      <h4 className="font-semibold">What moves pulmonary resistance</h4>
      <p className="text-sm text-muted-foreground">A child after heart surgery. Switch triggers on and off and keep PA pressure below systemic. Step sizes are illustrative.</p>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="grid gap-1.5 sm:grid-cols-2">
          {PVR_KNOBS.map((k) => <Item key={k.k} label={k.l} hint={k.why} on={!!on[k.k]} onChange={(x) => setOn((o) => ({ ...o, [k.k]: x }))} />)}
          <Item label="Inhaled nitric oxide" on={ino} onChange={setIno} /><Item label="Vasopressor" on={sys} onChange={setSys} />
        </div>
        <div className="min-w-0 space-y-3">
          {bar('Mean PA pressure', pa, TONE[tone])}{bar('Mean systemic pressure', map, BLUE)}
          <Verdict tone={tone} title={ratio >= 1 ? 'Suprasystemic: this is a crisis' : ratio > 0.75 ? 'Close to systemic' : 'Below systemic, output holds'}>
            {ratio >= 1 ? 'The septum bows left, LV filling and output collapse, and coronary flow to the RV stops. Remove triggers first: each one you take away works faster than a drug.' : ratio > 0.75 ? 'One more trigger is enough. Pretreat before suctioning.' : 'Keep it here: minimal handling, warm, sedated, normal CO2 and pH.'}
          </Verdict>
        </div>
      </div>
    </Card>
  );
}
function PhCrisis() {
  return (<div><Order id="ph-crisis" title="Pulmonary hypertensive crisis: first ten minutes" sub="An abrupt, sustained rise in pulmonary resistance with a fall in output. Tap the steps in order." src={['pe-epuhd', 'pe-crisissurvey', 'pe-ilcor']} steps={CRISIS_STEPS} seed={11} /><PvrMeter /></div>);
}

/* @@PE-TX-TOOLS-GO-HERE@@ */

export const TOOLS_PE: Record<string, () => ReactElement> = {
  'pe-workup': () => <PeWorkup />,
  'pe-bayes': () => <PeBayes />,
  'rv-strain': () => <RvStrain />,
  'rhc-reader': () => <RhcReader />,
  'ph-group': () => <PhGroup />,
  'pah-risk': () => <PahRisk />,
  'ph-crisis': () => <PhCrisis />,
};
