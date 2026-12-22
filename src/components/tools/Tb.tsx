/* eslint-disable react-refresh/only-export-components */
import { useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { Segmented, Slider, Toggle, Verdict } from '@/components/ui/Controls';
import { Plot } from '@/components/ui/Plot';
import { pathOf } from '@/lib/plot';
import { cn } from '@/lib/utils';
import * as T from '@/lib/clinical/tb';
import { Frame, Stat } from './Frame';

/* ───────────── small shared pieces */
const FG = 'hsl(var(--foreground))';
const GREEN = 'hsl(150 60% 40%)';
const AMBER = 'hsl(38 92% 48%)';
const RED = 'hsl(352 75% 52%)';
const BLUE = 'hsl(212 75% 54%)';
const VIOLET = 'hsl(268 60% 58%)';
const TEAL = 'hsl(176 65% 38%)';
const f1 = (v: number) => (Number.isFinite(v) ? v : 0).toFixed(1);
const f2 = (v: number) => (Number.isFinite(v) ? v : 0).toFixed(2);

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
      className={cn('flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left text-sm transition', on ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>
      <span className="min-w-0">{label}{hint && <span className="block text-xs text-muted-foreground">{hint}</span>}</span>
      <span aria-hidden className={cn('flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md px-1 text-xs font-bold', on ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>{tag ?? (on ? <Check className="h-3.5 w-3.5" /> : '')}</span>
    </button>
  );
}
const boxCls: Record<T.Say, string> = {
  ok: 'border-emerald-500/50 bg-emerald-500/10', warn: 'border-amber-500/50 bg-amber-500/10', stop: 'border-rose-500/50 bg-rose-500/10', info: 'border-sky-500/50 bg-sky-500/10',
};
function Note({ tone, title, children }: { tone: T.Say; title: string; children?: ReactNode }) {
  return (
    <div className={cn('min-w-0 rounded-xl border p-2 text-sm', boxCls[tone])}>
      <div className="font-semibold">{title}</div>
      {children && <div className="mt-0.5 text-xs opacity-90">{children}</div>}
    </div>
  );
}
function CheckRow({ ok, label, note }: { ok: boolean; label: string; note?: string }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white', ok ? 'bg-emerald-600' : 'bg-muted-foreground/50')}>{ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}</span>
      <span className="min-w-0"><span className="font-medium">{label}</span>{note && <span className="block text-xs text-muted-foreground">{note}</span>}</span>
    </div>
  );
}
function Head({ children }: { children: ReactNode }) { return <div className="mb-1.5 text-sm font-semibold">{children}</div>; }
function List({ items }: { items: string[] }) { return <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm">{items.map((t) => <li key={t}>{t}</li>)}</ul>; }

/* ═════════════════════════ TOPIC 1: TB INFECTION */

/* ───────────── skin test reader */
const MM = 6.2; // px per mm in the forearm drawing
function Forearm({ ind, ery, cal, ghost }: { ind: number; ery: number; cal: number; ghost?: boolean }) {
  const cx = 190, cy = 104, r = (ind * MM) / 2, e = (ery * MM) / 2, c = (cal * MM) / 2;
  const jaw = 126;
  return (
    <svg viewBox="0 0 360 208" className="h-auto w-full" role="img" aria-label={ghost ? 'Forearm with a skin test reaction to measure' : `Forearm with ${ind} mm induration and ${ery} mm redness`}>
      <defs>
        <radialGradient id="tb-ind" cx="42%" cy="35%" r="70%"><stop offset="0%" stopColor="hsl(12 70% 82%)" /><stop offset="70%" stopColor="hsl(8 62% 68%)" /><stop offset="100%" stopColor="hsl(6 55% 56%)" /></radialGradient>
        <linearGradient id="tb-arm" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="hsl(26 45% 66%)" /><stop offset="45%" stopColor="hsl(28 58% 79%)" /><stop offset="100%" stopColor="hsl(24 42% 62%)" /></linearGradient>
      </defs>
      <path d="M0,22 C90,10 180,16 262,34 C300,42 318,44 360,46 L360,164 C318,166 300,168 262,176 C180,194 90,198 0,188 Z" fill="url(#tb-arm)" />
      <path d="M306,47 q-6,58 0,117 M314,46 q-5,58 0,118" stroke="hsl(20 35% 50%)" strokeOpacity=".5" fill="none" />
      <path d="M20,120 C90,108 150,140 235,128 C280,122 320,124 356,120" stroke="hsl(205 45% 55%)" strokeOpacity=".35" strokeWidth="4" fill="none" />
      <text x="8" y="16" fontSize="10" fill={FG}>elbow</text><text x="352" y="16" fontSize="10" textAnchor="end" fill={FG}>wrist</text>
      {ery > 0 && <ellipse cx={cx} cy={cy} rx={e * 1.08} ry={e} fill="hsl(355 80% 58%)" fillOpacity=".34" />}
      {ind > 0 && <><ellipse cx={cx + 2} cy={cy + 3} rx={r * 1.1} ry={r} fill="hsl(10 40% 30%)" fillOpacity=".3" /><ellipse cx={cx} cy={cy} rx={r * 1.1} ry={r} fill="url(#tb-ind)" stroke="hsl(6 50% 46%)" strokeWidth=".8" /></>}
      <circle cx={cx} cy={cy} r="1.2" fill="hsl(0 60% 30%)" />
      <g stroke={FG} strokeWidth="2.2" strokeLinecap="round">
        <line x1={cx - 26} x2={cx + jaw} y1={cy - c} y2={cy - c} /><line x1={cx - 26} x2={cx + jaw} y1={cy + c} y2={cy + c} /><line x1={cx + jaw} x2={cx + jaw} y1={cy - Math.max(c, 4)} y2={cy + Math.max(c, 4)} strokeWidth="5" />
      </g>
      <rect x={cx + jaw - 34} y={cy - 9} width="68" height="18" rx="5" fill="hsl(var(--card))" stroke={FG} strokeOpacity=".5" />
      <text x={cx + jaw} y={cy + 4} fontSize="12" fontWeight="700" textAnchor="middle" fill={FG}>{ghost ? `${cal} mm` : `${ind} mm`}</text>
      <text x="8" y="203" fontSize="9.5" fill={FG}>Caliper runs across the arm, at right angles to its long axis</text>
    </svg>
  );
}
function CutBar({ mm, cut }: { mm: number; cut: number }) {
  const X = (v: number) => 14 + (Math.min(25, v) / 25) * 332;
  return (
    <svg viewBox="0 0 360 56" className="h-auto w-full" role="img" aria-label={`Reading ${mm} mm against a cut-off of ${cut} mm`}>
      <rect x={X(0)} y="22" width={X(cut) - X(0)} height="12" fill={GREEN} fillOpacity=".35" /><rect x={X(cut)} y="22" width={X(25) - X(cut)} height="12" fill={RED} fillOpacity=".4" />
      {[5, 10, 15].map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1="17" y2="39" stroke={FG} strokeWidth={v === cut ? 3 : 1} strokeOpacity={v === cut ? 1 : 0.4} /><text x={X(v)} y="51" fontSize="10" textAnchor="middle" fontWeight={v === cut ? 700 : 400} fill={FG}>{v} mm</text></g>)}
      <path d={`M${X(mm)},20 l-6,-11 h12 z`} fill={mm >= cut ? RED : GREEN} />
    </svg>
  );
}
interface TstCase { l: string; ind: number; ery: number; g: string[]; say: string }
const TSTQ: TstCase[] = [
  { l: 'Resident, 29, no risk factor, baseline test', ind: 12, ery: 18, g: [], say: 'No risk factor: the line is 15 mm.' },
  { l: 'Child, 3 years, moved from a low-incidence country, no contact', ind: 11, ery: 11, g: ['child'], say: 'Age under 5 puts the line at 10 mm.' },
  { l: 'Woman, 41, on a TNF blocker for 2 years', ind: 6, ery: 9, g: ['immuno'], say: 'On a TNF blocker the line is 5 mm.' },
  { l: 'Man, 35, born in Vietnam, healthy', ind: 4, ery: 21, g: ['born'], say: 'The redness is 21 mm but only the 4 mm of firm swelling counts.' },
  { l: 'Father of a child with TB', ind: 5, ery: 5, g: ['contact'], say: 'A recent contact is positive from 5 mm.' },
  { l: 'Prison nurse, 50', ind: 9, ery: 14, g: ['settings'], say: 'High-risk setting: the line is 10 mm, so 9 mm is negative.' },
];
function TstReader() {
  const [mode, setMode] = useState<'explore' | 'read' | 'two'>('explore');
  const [ind, setInd] = useState(8); const [ery, setEry] = useState(16);
  const [g, setG] = useState<string[]>(['born']); const [bcg, setBcg] = useState(true);
  const [q, setQ] = useState(0); const [cal, setCal] = useState(20); const [ans, setAns] = useState<boolean | null>(null);
  const [a, setA] = useState(3); const [b, setB] = useState(13);
  const cut = T.tstCut(g), pos = T.tstPositive(ind, g);
  const why = T.TST_GROUPS.filter((x) => g.includes(x.id) && x.cut === cut);
  const c = TSTQ[q % TSTQ.length]; const cpos = T.tstPositive(c.ind, c.g); const calOk = Math.abs(cal - c.ind) <= 1;
  const two = T.twoStep(a, b, g);
  const contact = g.includes('contact');
  return (
    <Frame id="tst-reader" title="Read the skin test" sub="Same swelling, different answer: the person sets the cut-off, not the arm." src={['tb-cdc-tst']}>
      <Segmented value={mode} onChange={setMode} options={[{ v: 'explore', l: 'Explore' }, { v: 'read', l: 'Measure and call it' }, { v: 'two', l: 'Two-step test' }]} label="Mode" />
      {mode === 'explore' && (
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <Forearm ind={ind} ery={Math.max(ery, ind)} cal={ind} />
            <CutBar mm={ind} cut={cut} />
            <Slider label="Induration (firm, raised)" value={ind} min={0} max={25} unit=" mm" onChange={setInd} accent={RED} />
            <Slider label="Redness (erythema)" value={Math.max(ery, ind)} min={0} max={25} unit=" mm" onChange={setEry} hint="Move it: the result never changes. Redness is not measured." accent="hsl(355 80% 65%)" />
          </div>
          <div className="min-w-0 space-y-3">
            <Verdict tone={pos ? 'stop' : 'ok'} title={`${ind} mm is ${pos ? 'POSITIVE' : 'negative'} at a cut-off of ${cut} mm`}>
              {cut === 15 ? 'No risk factor picked: 15 mm.' : why.map((w) => `${w.label}: ${w.why}`).join('. ') + '.'}
              {pos ? ' Next: symptoms and a chest film to exclude TB disease.' : contact ? ' A recent contact can be negative for 8 to 10 weeks: repeat then.' : ''}
            </Verdict>
            <div><Head>Who is this? (tap all that apply; the lowest cut-off wins)</Head>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {T.TST_GROUPS.map((x) => <Item key={x.id} label={x.label} tag={`${x.cut}`} on={g.includes(x.id)} onChange={(v) => setG(v ? [...g, x.id] : g.filter((y) => y !== x.id))} />)}
              </div>
            </div>
            <Toggle label="Had BCG vaccine" on={bcg} onChange={setBcg} hint={bcg ? 'Can cause a false positive, most in the first 2 years after a newborn dose, but the result is read as if there was no BCG. A blood test avoids the problem.' : 'A blood test and a skin test are then equally fair.'} />
          </div>
        </div>
      )}
      {mode === 'read' && (
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <Forearm ind={c.ind} ery={c.ery} cal={cal} ghost />
            <Slider label="Close the caliper on the firm swelling" value={cal} min={0} max={25} unit=" mm" onChange={(v) => { setCal(v); }} />
          </div>
          <div className="min-w-0 space-y-3">
            <div className="rounded-xl border-2 border-dashed p-3 font-medium">{c.l}</div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={ans !== null} onClick={() => setAns(true)}>Positive</Button>
              <Button variant="outline" disabled={ans !== null} onClick={() => setAns(false)}>Negative</Button>
            </div>
            {ans !== null && (
              <Verdict tone={ans === cpos ? 'ok' : 'stop'} title={`${ans === cpos ? 'Right' : 'Wrong'}: ${c.ind} mm is ${cpos ? 'positive' : 'negative'} here`}>
                {c.say} {calOk ? 'Your caliper was on the edges of the induration.' : `Your caliper read ${cal} mm; the firm swelling is ${c.ind} mm. ${cal > c.ind + 1 ? 'You may have measured the redness.' : ''}`}
                <div className="mt-2"><Button onClick={() => { setQ(q + 1); setAns(null); setCal(20); }}>Next arm</Button></div>
              </Verdict>
            )}
          </div>
        </div>
      )}
      {mode === 'two' && (
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <p className="text-sm text-muted-foreground">Used once, at the start, for people who will be tested again, such as health care staff. The second test comes 1 to 3 weeks after a negative first one.</p>
            <div className="grid grid-cols-2 gap-2"><Forearm ind={a} ery={a + 2} cal={a} /><Forearm ind={T.tstPositive(a, g) ? 0 : b} ery={T.tstPositive(a, g) ? 0 : b + 2} cal={T.tstPositive(a, g) ? 0 : b} /></div>
            <Slider label="First test" value={a} min={0} max={20} unit=" mm" onChange={setA} />
            <Slider label="Second test, 1 to 3 weeks later" value={b} min={0} max={20} unit=" mm" onChange={setB} />
          </div>
          <div className="min-w-0 space-y-3">
            <Verdict tone={two.tone} title={two.title}>{two.text}</Verdict>
            <Note tone="info" title={`Cut-off used: ${cut} mm`}>It follows the groups picked under Explore. Blood tests do not cause boosting, so one IGRA is enough for a baseline.</Note>
          </div>
        </div>
      )}
    </Frame>
  );
}

/* ───────────── blood test reader */
const QP = [
  { l: 'Clear positive', v: [0.05, 2.1, 2.4, 9] }, { l: 'Just over the line', v: [0.1, 0.45, 0.3, 8] }, { l: 'High background', v: [4, 4.6, 4.7, 9.5] }, { l: 'Advanced HIV, weak control', v: [0.1, 0.15, 0.1, 0.4] }, { l: 'Nil over 8', v: [8.5, 9.8, 9.6, 10] },
] as const;
function Well({ n, label, tone }: { n: number; label: string; tone: string }) {
  const dots = Array.from({ length: Math.min(40, Math.max(0, n)) }, (_, i) => { const a = i * 2.39996, r = 3.6 * Math.sqrt(i + 0.6); return [40 + r * Math.cos(a) * 1.35, 40 + r * Math.sin(a) * 1.35]; });
  return (
    <svg viewBox="0 0 80 100" className="h-auto w-full" role="img" aria-label={`${label}: ${n} spots`}>
      <circle cx="40" cy="40" r="35" fill="hsl(210 30% 60% / .15)" stroke={FG} strokeOpacity=".4" />
      {dots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2" fill={tone} />)}
      <text x="40" y="88" fontSize="9.5" textAnchor="middle" fill={FG}>{label}</text><text x="40" y="98" fontSize="9.5" fontWeight="700" textAnchor="middle" fill={FG}>{n}</text>
    </svg>
  );
}
const igraTone: Record<string, T.Say> = { positive: 'stop', negative: 'ok', indeterminate: 'warn', borderline: 'warn', invalid: 'warn' };
function IgraReader() {
  const [kind, setKind] = useState<'qft' | 'spot'>('qft');
  const [v, setV] = useState<number[]>([0.1, 0.45, 0.3, 8]);
  const [s, setS] = useState<number[]>([1, 9, 4, 30]);
  const set = (i: number, x: number) => setV(v.map((y, k) => (k === i ? x : y)));
  const setSp = (i: number, x: number) => setS(s.map((y, k) => (k === i ? x : y)));
  const r = T.qftRead(v[0], v[1], v[2], v[3]); const sp = T.tspotRead(s[0], s[1], s[2], s[3]);
  const line = v[0] + Math.max(0.35, 0.25 * v[0]);
  const names = ['Nil', 'TB1', 'TB2', 'Mitogen'], cols = ['hsl(215 12% 55%)', RED, 'hsl(18 80% 52%)', VIOLET];
  return (
    <Frame id="igra-reader" title="Read the blood test" sub="QuantiFERON-TB Gold Plus in IU/mL, or T-SPOT.TB in spots." src={['tb-qft', 'tb-tspot', 'tb-cdc-igra']}>
      <Segmented value={kind} onChange={setKind} options={[{ v: 'qft', l: 'QuantiFERON-Plus' }, { v: 'spot', l: 'T-SPOT.TB' }]} label="Test" />
      {kind === 'qft' ? (
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <Chips label="Try" items={QP.map((p, i) => ({ v: String(i), l: p.l }))} onPick={(k) => setV([...QP[Number(k)].v])} />
            <Plot w={360} h={220} x={[0, 4]} y={[0, 10]} yTicks={[0, 2, 4, 6, 8, 10]} yLabel="Interferon-gamma (IU/mL)" title="Four tubes and the cut-off line">
              {(sx, sy) => (
                <g>
                  {v.map((h, i) => <g key={names[i]}><rect x={sx(i) + 14} width={sx(1) - sx(0) - 28} y={sy(Math.min(10, h))} height={Math.max(0, sy(0) - sy(Math.min(10, h)))} rx="4" fill={cols[i]} fillOpacity=".8" /><text x={sx(i + 0.5)} y={sy(0) + 13} fontSize="11" textAnchor="middle" fill={FG}>{names[i]}</text><text x={sx(i + 0.5)} y={sy(Math.min(10, h)) - 4} fontSize="10" fontWeight="700" textAnchor="middle" fill={FG}>{f2(h)}</text></g>)}
                  {line <= 10 && <line x1={sx(1) + 4} x2={sx(3) - 4} y1={sy(line)} y2={sy(line)} stroke={FG} strokeWidth="1.8" strokeDasharray="5 3" />}
                  <line x1={sx(0)} x2={sx(1)} y1={sy(8)} y2={sy(8)} stroke={AMBER} strokeWidth="1.8" strokeDasharray="3 3" />
                </g>
              )}
            </Plot>
            <p className="text-xs text-muted-foreground">Dashed black line: the height a TB tube must reach, {f2(line)} IU/mL now (Nil plus 0.35, or Nil plus a quarter of Nil if that is more). Amber line: Nil limit 8.0.</p>
            {names.map((n, i) => <Slider key={n} label={n} value={v[i]} min={0} max={10} step={0.05} unit=" IU/mL" onChange={(x) => set(i, x)} accent={cols[i]} />)}
          </div>
          <div className="min-w-0 space-y-3">
            <Verdict tone={igraTone[r.result]} title={r.result.toUpperCase()}>{r.why}</Verdict>
            <div className="grid grid-cols-3 gap-2"><Stat label="TB1 - Nil" value={f2(r.tb1)} /><Stat label="TB2 - Nil" value={f2(r.tb2)} /><Stat label="Mitogen - Nil" value={f2(r.mit)} /></div>
            <div className="space-y-2 rounded-xl bg-muted/50 p-3">
              <CheckRow ok={v[0] <= 8} label="Nil at or under 8.0" note="Background low enough to read" />
              <CheckRow ok={r.tb1 >= 0.35 || r.tb2 >= 0.35} label="A TB tube at least 0.35 over Nil" />
              <CheckRow ok={(r.tb1 >= 0.35 && r.tb1 >= r.quarter) || (r.tb2 >= 0.35 && r.tb2 >= r.quarter)} label={`That tube also at least 25% of Nil (${f2(r.quarter)})`} />
              <CheckRow ok={r.mit >= 0.5} label="Mitogen at least 0.50 over Nil" note="Needed only to trust a negative" />
            </div>
            <Note tone="info" title={r.result === 'indeterminate' ? 'Indeterminate is not negative' : r.result === 'positive' ? 'Positive means infection, new or old, or disease' : 'Negative does not exclude TB disease'}>
              {r.result === 'indeterminate' ? 'Repeat with a fresh sample or use the other test. If it stays indeterminate, decide on exposure, film and risk.' : r.result === 'positive' ? 'Ask about symptoms and take a chest film before any treatment. Values just over 0.35 in a low-risk person deserve a second test.' : 'After a recent exposure repeat 8 to 10 weeks after the last contact. In a sick person go for sputum.'}
            </Note>
          </div>
        </div>
      ) : (
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <div className="grid grid-cols-4 gap-2"><Well n={s[0]} label="Nil" tone="hsl(215 12% 55%)" /><Well n={s[1]} label="Panel A" tone={RED} /><Well n={s[2]} label="Panel B" tone="hsl(18 80% 52%)" /><Well n={s[3]} label="Control" tone={VIOLET} /></div>
            {['Nil', 'Panel A', 'Panel B', 'Positive control'].map((n, i) => <Slider key={n} label={n} value={s[i]} min={0} max={i === 0 ? 15 : 40} unit=" spots" onChange={(x) => setSp(i, x)} />)}
          </div>
          <div className="min-w-0 space-y-3">
            <Verdict tone={igraTone[sp.result]} title={sp.result.toUpperCase()}>{sp.why}</Verdict>
            <div className="overflow-hidden rounded-xl border text-sm">
              {[['Positive', '8 or more over Nil', 'positive'], ['Borderline: repeat', '5, 6 or 7 over Nil', 'borderline'], ['Negative', '4 or fewer over Nil', 'negative'], ['Invalid', 'Nil over 10, or control under 20 with no positive panel', 'invalid']].map(([a, b, k]) => <div key={k} className={cn('flex justify-between gap-2 border-b px-3 py-1.5 last:border-0', sp.result === k && 'bg-primary/15 font-semibold')}><span>{a}</span><span className="text-right">{b}</span></div>)}
            </div>
            <Note tone="info" title={`Highest panel minus Nil: ${sp.top} spots`}>Each spot is one T cell that released interferon-gamma. The lab standardizes the cell count, which helps when lymphocytes are low.</Note>
          </div>
        </div>
      )}
    </Frame>
  );
}

/* ───────────── TB infection regimen picker */
type TbiPre = 'adult' | 'child' | 'preg' | 'hiv' | 'warf' | 'mdr';
const TBI: Record<TbiPre, { l: string; x: T.TbiIn }> = {
  adult: { l: 'Healthy adult', x: { age: 34, kg: 68, hiv: 'no', preg: false, recent: false, rif: false, liver: false, index: 'ds' } },
  child: { l: 'Child, 1 year, contact', x: { age: 1, kg: 10, hiv: 'no', preg: false, recent: true, rif: false, liver: false, index: 'ds' } },
  preg: { l: 'Pregnant, recent contact', x: { age: 27, kg: 66, hiv: 'no', preg: true, recent: true, rif: false, liver: false, index: 'ds' } },
  hiv: { l: 'HIV on dolutegravir', x: { age: 41, kg: 62, hiv: 'dtg', preg: false, recent: false, rif: false, liver: false, index: 'ds' } },
  warf: { l: 'Interacting drug, cannot change', x: { age: 66, kg: 80, hiv: 'no', preg: false, recent: false, rif: true, liver: false, index: 'ds' } },
  mdr: { l: 'MDR contact', x: { age: 9, kg: 28, hiv: 'no', preg: false, recent: true, rif: false, liver: false, index: 'mdr' } },
};
const stLab: Record<T.TbiOpt['st'], { l: string; tone: T.Say }> = { first: { l: 'First choice', tone: 'ok' }, ok: { l: 'Good option', tone: 'info' }, alt: { l: 'Alternative', tone: 'warn' }, avoid: { l: 'Avoid here', tone: 'stop' } };
function DoseCalendar({ id, months }: { id: T.TbiId; months: number }) {
  const weeks = Math.round(months * 4.345), weekly = id === '3HP';
  const n = weeks * 7;
  const c = 7.2;
  return (
    <svg viewBox={`0 0 ${40 * c} ${7 * c + 12}`} className="h-auto w-full" role="img" aria-label={`Dose calendar: ${weekly ? 'one dose a week' : 'one dose a day'} for ${weeks} weeks`}>
      {Array.from({ length: 40 * 7 }, (_, i) => { const w = Math.floor(i / 7), d = i % 7; const inC = i < n; const dose = inC && (weekly ? d === 0 && w < 12 : true); return <rect key={i} x={w * c + 0.6} y={d * c + 0.6} width={c - 1.2} height={c - 1.2} rx="1.2" fill={dose ? TEAL : 'currentColor'} fillOpacity={dose ? 0.95 : inC ? 0.16 : 0.05} className="text-muted-foreground" />; })}
      {[4, 13, 17, 26, 39].map((w) => <text key={w} x={w * c} y={7 * c + 9} fontSize="7" textAnchor={w === 39 ? 'end' : w === 13 ? 'end' : 'middle'} fill={FG}>wk {w}</text>)}
    </svg>
  );
}
function TbiRegimen() {
  const [x, setX] = useState<T.TbiIn>(TBI.adult.x); const [sel, setSel] = useState<T.TbiId>('3HP');
  const up = (p: Partial<T.TbiIn>) => setX({ ...x, ...p });
  const opts = useMemo(() => T.tbiOptions(x), [x]);
  const cur = opts.find((o) => o.id === sel) ?? opts[0];
  return (
    <Frame id="tbi-regimen" title="Choose a TB infection regimen" sub="Exclude TB disease first. Then match the course to the person." src={['tb-cdc-ltbi', 'tb-ltbi2020', 'tb-who-tpt', 'tb-brief', 'tb-hivart', 'tb-preg']}>
      <Chips label="Try" items={(Object.keys(TBI) as TbiPre[]).map((k) => ({ v: k, l: TBI[k].l }))} onPick={(k) => { setX(TBI[k].x); setSel(T.tbiOptions(TBI[k].x)[0].id); }} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-2 gap-3"><Slider label="Age" value={x.age} min={0} max={90} unit=" y" onChange={(v) => up({ age: v, preg: v >= 12 && v <= 50 ? x.preg : false })} /><Slider label="Weight" value={x.kg} min={3} max={120} unit=" kg" onChange={(v) => up({ kg: v })} /></div>
          <Segmented label="Source case" value={x.index} onChange={(v) => up({ index: v })} options={[{ v: 'ds', l: 'Susceptible or unknown' }, { v: 'inh', l: 'INH-resistant' }, { v: 'mdr', l: 'MDR / RIF-resistant' }]} />
          <Segmented label="HIV" value={x.hiv} onChange={(v) => up({ hiv: v })} options={[{ v: 'no', l: 'No' }, { v: 'dtg', l: 'On dolutegravir' }, { v: 'pi', l: 'On a protease inhibitor' }]} />
          <div className="grid gap-1.5 sm:grid-cols-2">
            <Item label="Pregnant" on={x.preg} onChange={(v) => up({ preg: v && x.age >= 12 && x.age <= 50 })} /><Item label="Recent contact" on={x.recent} onChange={(v) => up({ recent: v })} />
            <Item label="Liver disease or daily alcohol" on={x.liver} onChange={(v) => up({ liver: v })} /><Item label="Drug that clashes with rifamycins" hint="warfarin, some DOACs, methadone, azoles" on={x.rif} onChange={(v) => up({ rif: v })} />
          </div>
          {x.preg && <Note tone={x.recent || x.hiv !== 'no' ? 'warn' : 'info'} title={x.recent || x.hiv !== 'no' ? 'Do not wait: treat during pregnancy' : 'Most can wait until 2 to 3 months after birth'}>{x.recent || x.hiv !== 'no' ? 'Recent infection or immunosuppression outweighs the higher liver risk of pregnancy. Check liver tests and give pyridoxine with isoniazid.' : 'Liver injury from these drugs is more common in pregnancy and the first 3 months after it.'}</Note>}
          {x.age < 5 && x.recent && x.index !== 'mdr' && <Note tone="warn" title="Window treatment">Start now, even if the first test is negative. Repeat the test 8 to 10 weeks after the last contact. Stop if it is negative and the child is at least 6 months old.</Note>}
        </div>
        <div className="min-w-0 space-y-2" aria-live="polite">
          {opts.map((o) => (
            <button key={o.id} type="button" onClick={() => setSel(o.id)} aria-pressed={cur.id === o.id} className={cn('flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition', boxCls[stLab[o.st].tone], cur.id === o.id && 'ring-2 ring-primary', o.st === 'avoid' && 'opacity-70')}>
              <span className="min-w-0"><b>{o.name}</b><span className="block text-xs opacity-80">{o.why}</span></span><span className="shrink-0 text-xs font-semibold">{stLab[o.st].l}</span>
            </button>
          ))}
          <div className="rounded-xl bg-muted/50 p-3 text-muted-foreground">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-foreground"><b>{cur.name}</b><span className="text-sm">{cur.count}</span></div>
            {cur.st !== 'avoid' ? <div className="text-foreground"><List items={cur.dose} /></div> : <p className="mt-1 text-sm">{cur.why}</p>}
            <div className="mt-2"><DoseCalendar id={cur.id} months={cur.id === '6H' ? 6 : cur.months} /></div>
          </div>
          <Note tone="info" title="Follow-up">See the person every month. Baseline liver tests for {x.liver || x.hiv !== 'no' || x.preg ? 'this person: yes' : 'liver disease, alcohol, injection drug use, HIV, pregnancy or recent birth'}. Hold the drugs at ALT 3 times the limit with symptoms, or 5 times without.</Note>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── risk of progression */
function People({ sick, label, sub }: { sick: number; label: string; sub: string }) {
  const n = Math.max(0, Math.min(100, sick)); const full = Math.floor(n + 1e-9), part = n - full;
  return (
    <div className="min-w-0">
      <div className="text-sm font-semibold">{label}</div>
      <svg viewBox="0 0 200 150" className="h-auto w-full text-muted-foreground" role="img" aria-label={`${label}: ${f1(n)} of 100 people develop TB`}>
        {Array.from({ length: 100 }, (_, i) => { const x = (i % 20) * 10 + 5, y = Math.floor(i / 20) * 30 + 8; const on = i < full, half = i === full && part > 0.05; return <g key={i} fill={on || half ? RED : 'currentColor'} fillOpacity={on ? 1 : half ? 0.25 + part * 0.6 : 0.28}><circle cx={x} cy={y} r="3" /><path d={`M${x - 3.6},${y + 16} v-7 q0,-5 3.6,-5 q3.6,0 3.6,5 v7 z`} /></g>; })}
      </svg>
      <div className="text-xs text-muted-foreground">{sub}</div>
    </div>
  );
}
function ProgressRisk() {
  const [who, setWho] = useState<'adult' | 'child'>('adult');
  const [L, setL] = useState(7); const [yrs, setYrs] = useState(0); const [f, setF] = useState<string>('none'); const [end, setEnd] = useState<'lo' | 'hi'>('lo');
  const [band, setBand] = useState(0);
  const fac = T.RISK_FACTORS.find((x) => x.id === f); const rr = fac ? fac[end] : 1;
  const r = T.remaining(L / 100, yrs, rr) * 100; const t = T.treated(r / 100) * 100;
  const c = T.CHILD_RISK[band]; const fmt = (p: [number, number]) => (p[0] === p[1] ? `${p[0]}%` : p[0] === 0 ? `under ${p[1]}%` : `${p[0]} to ${p[1]}%`);
  const curve = useMemo(() => Array.from({ length: 81 }, (_, i) => [i / 4, (1 - Math.pow(1 - (L / 100) * T.spent(i / 4), rr)) * 100] as [number, number]), [L, rr]);
  const top = Math.max(10, Math.ceil(curve[80][1] / 10) * 10);
  return (
    <Frame id="progress-risk" title="Who goes on to TB disease?" sub="100 infected people, with and without treatment." src={['tb-cdc-risk', 'tb-ai2016', 'tb-behr', 'tb-usps', 'tb-marais', 'tb-martinez']}>
      <Segmented label="Group" value={who} onChange={setWho} options={[{ v: 'adult', l: 'Adult or teen' }, { v: 'child', l: 'Child, by age at infection' }]} />
      {who === 'adult' ? (
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <Slider label="Lifetime risk without a risk factor" value={L} min={5} max={10} unit="%" onChange={setL} hint="CDC: about 5 to 10%" />
            <Slider label="Years since infection, still well" value={yrs} min={0} max={20} unit=" y" onChange={setYrs} hint="About 45% of all cases show in year 1, 62% by year 2, 83% by year 5" />
            <Chips label="Risk factor" active={f} items={[{ v: 'none', l: 'None' }, ...T.RISK_FACTORS.map((x) => ({ v: x.id, l: `${x.label} (${x.lo === x.hi ? x.lo : `${x.lo} to ${x.hi}`} x)` }))]} onPick={setF} />
            {fac && fac.lo !== fac.hi && <Segmented label="Published range" value={end} onChange={setEnd} options={[{ v: 'lo', l: `Low end: ${fac.lo} x` }, { v: 'hi', l: `High end: ${fac.hi} x` }]} />}
            <Plot w={360} h={190} x={[0, 20]} y={[0, top]} xTicks={[0, 2, 5, 10, 15, 20]} yTicks={[0, top / 2, top]} xLabel="Years since infection" yLabel="TB so far (%)" title="Cumulative risk of TB after infection">
              {(sx, sy) => <g><path d={pathOf(curve, sx, sy)} fill="none" stroke={RED} strokeWidth="2.5" /><rect x={sx(0)} y={sy(top)} width={Math.max(0, sx(yrs) - sx(0))} height={sy(0) - sy(top)} fill="currentColor" fillOpacity=".08" /><line x1={sx(yrs)} x2={sx(yrs)} y1={sy(0)} y2={sy(top)} stroke={FG} strokeDasharray="4 3" /></g>}
            </Plot>
          </div>
          <div className="min-w-0 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><People sick={r} label="No treatment" sub={`${f1(r)} of 100 from now on`} /><People sick={t} label="Treated" sub={`${f1(t)} of 100 (isoniazid relative risk 0.35)`} /></div>
            <Verdict tone={r >= 20 ? 'stop' : r >= 8 ? 'warn' : 'info'} title={`Treating 100 such people prevents about ${f1(r - t)} cases`}>
              {fac ? `${fac.label} multiplies the hazard ${fac[end]} times. ` : ''}{yrs <= 2 ? 'Most of the danger lies in the first 2 years, so recent infection is itself a strong reason to treat.' : 'The person has outlived most of the early risk; a new risk factor brings it back.'}
            </Verdict>
            <p className="text-xs text-muted-foreground">A teaching model: published lifetime risk, timing and relative risks joined in one hazard. The tail after year 5 is drawn by hand. The sources do not say how two risk factors combine, so pick one.</p>
          </div>
        </div>
      ) : (
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <div className="space-y-1.5">
              {T.CHILD_RISK.map((b, i) => { const lung = (b.lung[0] + b.lung[1]) / 2, sev = (b.severe[0] + b.severe[1]) / 2; return (
                <button key={b.band} type="button" onClick={() => setBand(i)} aria-pressed={i === band} className={cn('block w-full rounded-xl border p-2 text-left text-sm', i === band ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>
                  <span className="font-medium">{b.band}</span>
                  <span className="mt-1 flex h-3 overflow-hidden rounded bg-emerald-500/30"><span style={{ width: `${sev}%`, background: RED }} /><span style={{ width: `${lung}%`, background: AMBER }} /></span>
                </button>); })}
            </div>
            <p className="text-xs text-muted-foreground">Red: disseminated TB or meningitis. Amber: lung TB. Green: no disease. Bars use the middle of each range. Children followed before treatment existed.</p>
          </div>
          <div className="min-w-0 space-y-3">
            <People sick={(c.lung[0] + c.lung[1]) / 2 + (c.severe[0] + c.severe[1]) / 2} label={`Infected at ${c.band.toLowerCase()}`} sub="Any TB disease, middle of the range" />
            <div className="grid grid-cols-3 gap-2"><Stat label="No disease" value={fmt(c.none)} tone={GREEN} /><Stat label="Lung TB" value={fmt(c.lung)} tone={AMBER} /><Stat label="Severe" value={fmt(c.severe)} tone={RED} /></div>
            <Verdict tone={band <= 1 ? 'stop' : band === 4 ? 'warn' : 'info'} title={band <= 1 ? 'The highest risk of any age' : band === 4 ? 'Risk climbs again from about 10 years' : 'The safest years, but not safe'}>
              Modern contact studies: untreated children under 5 with a positive test had 19% TB within 2 years. Preventive treatment cut TB by 91% in test-positive children. 83% of cases under 5 were found within 90 days, so start at once.
            </Verdict>
          </div>
        </div>
      )}
    </Frame>
  );
}

/* ═════════════════════════ TOPIC 2: TB DISEASE */

/* ───────────── spectrum */
type SpPre = 'inf' | 'trap' | 'sub' | 'win' | 'mil' | 'ntm';
const SPEC: Record<SpPre, { l: string; x: T.SpecIn }> = {
  inf: { l: 'Positive test, well', x: { test: 'pos', exposed: false, sx: false, cxr: 'normal', smear: 'none', naat: 'none', culture: 'none' } },
  trap: { l: 'Negative IGRA, cavity', x: { test: 'neg', exposed: false, sx: true, cxr: 'active', smear: 'neg', naat: 'none', culture: 'none' } },
  sub: { l: 'Well, NAAT positive', x: { test: 'pos', exposed: true, sx: false, cxr: 'active', smear: 'neg', naat: 'pos', culture: 'none' } },
  win: { l: 'Contact last week', x: { test: 'neg', exposed: true, sx: false, cxr: 'normal', smear: 'none', naat: 'none', culture: 'none' } },
  mil: { l: 'Infant, miliary film', x: { test: 'neg', exposed: true, sx: true, cxr: 'miliary', smear: 'none', naat: 'none', culture: 'none' } },
  ntm: { l: 'Smear positive, NAAT negative', x: { test: 'none', exposed: false, sx: true, cxr: 'active', smear: 'pos', naat: 'neg', culture: 'none' } },
};
const STAGES = ['No infection', 'TB infection', 'Uncertain', 'No symptoms', 'Symptoms'];
function TbSpectrum() {
  const [x, setX] = useState<T.SpecIn>(SPEC.trap.x);
  const up = (p: Partial<T.SpecIn>) => setX({ ...x, ...p });
  const r = T.spectrum(x);
  const X = (p: number) => 36 + (p / 4) * 288;
  const load = [0, 0.12, 0.35, 0.7, 1];
  const yOf = (p: number) => { const i = Math.min(3, Math.floor(p)); return 92 - 62 * (load[i] + (load[i + 1] - load[i]) * (p - i)); };
  const seg = <K extends string>(l: string, val: K, o: { v: K; l: string }[], on: (v: K) => void) => <Segmented label={l} value={val} options={o} onChange={on} />;
  const lab: { v: 'none' | 'neg' | 'pos'; l: string }[] = [{ v: 'none', l: 'Not back' }, { v: 'neg', l: 'Negative' }, { v: 'pos', l: 'Positive' }];
  return (
    <Frame id="tb-spectrum" title="Where on the TB spectrum?" sub="Set the findings. The marker moves, and the tool names what you still cannot exclude." src={['tb-cdc-risk', 'tb-diag2017', 'tb-ultra', 'tb-peds', 'tb-ats2016']}>
      <Chips label="Try" items={(Object.keys(SPEC) as SpPre[]).map((k) => ({ v: k, l: SPEC[k].l }))} onPick={(k) => setX(SPEC[k].x)} />
      <svg viewBox="0 0 360 128" className="mt-3 h-auto w-full" role="img" aria-label={`Position on the TB spectrum: ${r.title}`}>
        <defs><linearGradient id="tb-spec" x1="0" x2="1"><stop offset="0" stopColor={GREEN} stopOpacity=".5" /><stop offset=".3" stopColor={BLUE} stopOpacity=".5" /><stop offset=".55" stopColor={AMBER} stopOpacity=".6" /><stop offset="1" stopColor={RED} stopOpacity=".75" /></linearGradient></defs>
        <path d={`M${X(0)},92 ${Array.from({ length: 41 }, (_, i) => `L${X(i / 10).toFixed(1)},${yOf(i / 10).toFixed(1)}`).join(' ')} L${X(4)},92 Z`} fill="url(#tb-spec)" />
        <line x1={X(0)} x2={X(4)} y1="92" y2="92" stroke={FG} strokeOpacity=".5" />
        <text x="12" y="62" fontSize="9" fill={FG} transform="rotate(-90 12 62)" textAnchor="middle">bacillary load</text>
        {STAGES.map((s, i) => <text key={s} x={X(i)} y="106" fontSize="8.5" textAnchor="middle" fill={FG} fontWeight={Math.round(r.pos) === i ? 700 : 400}>{s}</text>)}
        <text x={X(3.5)} y="119" fontSize="8.5" textAnchor="middle" fill={FG}>TB disease</text><line x1={X(2.7)} x2={X(4.3)} y1="110" y2="110" stroke={RED} />
        <g style={{ transform: `translateX(${X(r.pos)}px)`, transition: 'transform .5s' }}><line x1="0" x2="0" y1="14" y2="92" stroke={FG} strokeWidth="2" /><circle cx="0" cy="14" r="7" fill={r.isolate ? RED : GREEN} stroke={FG} /></g>
      </svg>
      <div className="mt-2 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-2.5">
          {seg('TST or IGRA', x.test, [{ v: 'none', l: 'Not done' }, { v: 'neg', l: 'Negative' }, { v: 'pos', l: 'Positive' }], (v) => up({ test: v }))}
          {seg('Chest film', x.cxr, [{ v: 'normal', l: 'Normal' }, { v: 'old', l: 'Old scars' }, { v: 'active', l: 'Infiltrate, cavity, nodes' }, { v: 'miliary', l: 'Miliary' }], (v) => up({ cxr: v }))}
          <div className="grid grid-cols-2 gap-2"><Item label="Symptoms" hint="cough, fever, sweats, weight loss" on={x.sx} onChange={(v) => up({ sx: v })} /><Item label="Recent exposure" on={x.exposed} onChange={(v) => up({ exposed: v })} /></div>
          {seg('AFB smear (3 sputa)', x.smear, lab, (v) => up({ smear: v }))}
          {seg('NAAT', x.naat, lab, (v) => up({ naat: v }))}
          {seg('Culture', x.culture, lab, (v) => up({ culture: v }))}
        </div>
        <div className="min-w-0 space-y-3">
          <Verdict tone={r.tone} title={r.title}>{r.why}</Verdict>
          <Note tone={r.isolate ? 'stop' : 'ok'} title={r.isolate ? 'Airborne precautions: yes' : 'Airborne precautions: no'} />
          <div className="rounded-xl bg-muted/50 p-3"><Head>Next</Head><List items={r.next} /></div>
          <Note tone="info" title="Not excluded yet">{r.cannot}</Note>
          <div className="grid grid-cols-2 gap-2"><Stat label="Ultra, all lung TB" value="91%" /><Stat label="Ultra, smear-negative" value="81%" /></div>
          <p className="text-xs text-muted-foreground">Sensitivity of one Xpert Ultra test against culture (Cochrane): 90.7% and 80.7%. One in five smear-negative cases is missed.</p>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── regimen timeline */
const DRUGC: Record<string, string> = { Isoniazid: 'hsl(212 75% 54%)', Rifampin: 'hsl(18 85% 52%)', Rifapentine: 'hsl(30 90% 50%)', Pyrazinamide: 'hsl(150 55% 40%)', Ethambutol: 'hsl(285 50% 55%)', Moxifloxacin: 'hsl(330 65% 55%)', Levofloxacin: 'hsl(330 65% 55%)', Bedaquiline: 'hsl(230 60% 58%)', Pretomanid: 'hsl(176 65% 36%)', Linezolid: 'hsl(45 90% 42%)', Steroid: 'hsl(0 0% 55%)' };
type RegPre = 'std' | 'cav' | 'kid' | 'teen' | 'preg' | 'men' | 'inh' | 'mdr';
const RP: T.RegPt = { age: 40, kg: 70, site: 'lung', res: 'ds', preg: false, hiv: 'no', cavity: false, pos2: false, noPza: false };
const REG: Record<RegPre, { l: string; p: T.RegPt }> = {
  std: { l: 'Adult, lung TB', p: RP }, cav: { l: 'Cavity, culture positive at 2 months', p: { ...RP, kg: 58, cavity: true, pos2: true } }, kid: { l: 'Child, 4 years, nodes only', p: { ...RP, age: 4, kg: 15, site: 'mild' } },
  teen: { l: 'Teen, 13 years, cavity', p: { ...RP, age: 13, kg: 46, cavity: true } }, preg: { l: 'Pregnant', p: { ...RP, age: 28, kg: 64, preg: true } }, men: { l: 'Child, meningitis', p: { ...RP, age: 2, kg: 11, site: 'cns' } },
  inh: { l: 'Isoniazid-resistant', p: { ...RP, res: 'inh' } }, mdr: { l: 'Rifampin-resistant', p: { ...RP, age: 33, kg: 61, res: 'rif' } },
};
const REGN: Record<T.RegId, string> = { hrze: 'HRZE / HR', hpzm: 'HPZM', shine: 'Child 4-month', hr: 'REZ + Lfx', bpalm: 'BPaLM', bpal: 'BPaL', tbm: 'Meningitis' };
function Gantt({ plan, hot, setHot }: { plan: T.Plan; hot: string | null; setHot: (d: string | null) => void }) {
  const max = 12, x0 = 78, w = 272, rowH = 24;
  const X = (m: number) => x0 + (m / max) * w; const H = 22 + plan.bars.length * rowH + 36;
  return (
    <svg viewBox={`0 0 360 ${H}`} className="h-auto w-full" role="img" aria-label={`Drug timeline: ${plan.name}`}>
      {Array.from({ length: 13 }, (_, m) => <g key={m}><line x1={X(m)} x2={X(m)} y1="16" y2={H - 32} stroke={FG} strokeOpacity={m === 2 ? 0.6 : 0.12} strokeDasharray={m === 2 ? '4 3' : undefined} />{m % 2 === 0 && <text x={X(m)} y="11" fontSize="9" textAnchor="middle" fill={FG}>{m}</text>}</g>)}
      <text x="4" y="11" fontSize="9" fill={FG}>Month</text>
      {plan.bars.map((b, i) => { const y = 20 + i * rowH; const c = DRUGC[b.drug] ?? BLUE; return (
        <g key={b.drug} onPointerEnter={() => setHot(b.drug)} onPointerLeave={() => setHot(null)} opacity={hot && hot !== b.drug ? 0.35 : 1}>
          <text x="4" y={y + 14} fontSize="10" fill={FG} fontWeight={hot === b.drug ? 700 : 400}>{b.drug}</text>
          <rect x={X(b.from)} y={y + 3} width={Math.max(2, X(b.to) - X(b.from))} height={rowH - 8} rx="4" fill={c} fillOpacity={b.opt ? 0.25 : 0.85} stroke={c} strokeDasharray={b.opt ? '4 3' : undefined} />
          {b.drug === 'Bedaquiline' && <rect x={X(0)} y={y + 3} width={X(0.46) - X(0)} height={rowH - 8} rx="4" fill="hsl(230 70% 35%)" />}
          {b.drug === 'Steroid' && <path d={`M${X(0)},${y + 3} L${X(1.75)},${y + rowH - 5} L${X(1.75)},${y + 3} z`} fill="hsl(var(--card))" />}
        </g>); })}
      <g fontSize="8.5" fill={FG}><circle cx={X(2)} cy={H - 25} r="4.5" fill={AMBER} /><text x={X(2) + 8} y={H - 22}>2-month culture</text><rect x={X(plan.months) - 1.5} y="16" width="3" height={H - 28} fill={GREEN} /><text x={Math.min(X(plan.months), 354)} y={H - 3} textAnchor={plan.months > 11 ? 'end' : 'middle'} fontWeight="700">end: {plan.months % 1 ? `week ${Math.round(plan.months * 4.345)}` : `month ${plan.months}`}</text></g>
    </svg>
  );
}
function TbRegimen() {
  const [p, setP] = useState<T.RegPt>(RP); const [sel, setSel] = useState<T.RegId | null>(null); const [hot, setHot] = useState<string | null>(null);
  const up = (q: Partial<T.RegPt>) => { setP({ ...p, ...q }); setSel(null); };
  const fit = useMemo(() => T.regFit(p), [p]);
  const best = fit[0]; const cur = sel ?? best.id; const plan = T.regPlan(cur, p); const c = fit.find((f) => f.id === cur);
  return (
    <Frame id="tb-regimen" title="Build the TB regimen" sub="The person, the site and the resistance result choose the course. Doses follow the weight." src={['tb-ats2025', 'tb-cdc-tx', 'tb-dose2016', 'tb-dosecard', 'tb-shine-dose', 'tb-who-hr', 'tb-who-tbm', 'tb-ats2016']}>
      <Chips label="Try" items={(Object.keys(REG) as RegPre[]).map((k) => ({ v: k, l: REG[k].l }))} onPick={(k) => { setP(REG[k].p); setSel(null); }} />
      <div className="mt-3 grid gap-4 lg:grid-cols-5">
        <div className="min-w-0 space-y-3 lg:col-span-2">
          <div className="grid grid-cols-2 gap-3"><Slider label="Age" value={p.age} min={0} max={85} unit=" y" onChange={(v) => up({ age: v, preg: v >= 12 && v <= 50 && p.preg })} /><Slider label="Weight" value={p.kg} min={4} max={100} unit=" kg" onChange={(v) => up({ kg: v })} /></div>
          <Segmented label="Site" value={p.site} onChange={(v) => up({ site: v })} options={[{ v: 'lung', l: 'Lung' }, { v: 'mild', l: 'Nonsevere' }, { v: 'cns', l: 'Meningitis' }]} />
          <Segmented label="Resistance test" value={p.res} onChange={(v) => up({ res: v })} options={[{ v: 'ds', l: 'None' }, { v: 'inh', l: 'INH' }, { v: 'rif', l: 'RIF' }, { v: 'riffq', l: 'RIF + FQ' }]} />
          <Segmented label="HIV" value={p.hiv} onChange={(v) => up({ hiv: v })} options={[{ v: 'no', l: 'No' }, { v: 'art', l: 'On ART' }, { v: 'noart', l: 'No ART' }]} />
          <div className="grid grid-cols-2 gap-1.5">
            <Item label="Pregnant" on={p.preg} onChange={(v) => up({ preg: v && p.age >= 12 && p.age <= 50 })} /><Item label="No PZA in first 2 months" on={p.noPza} onChange={(v) => up({ noPza: v })} />
            <Item label="Cavity on first film" on={p.cavity} onChange={(v) => up({ cavity: v })} /><Item label="Culture positive at 2 months" on={p.pos2} onChange={(v) => up({ pos2: v })} />
          </div>
          {p.site === 'mild' && <p className="text-xs text-muted-foreground">Nonsevere: peripheral nodes, chest nodes without airway obstruction, a simple effusion, or one lobe with few bacilli, no cavity and no miliary pattern.</p>}
        </div>
        <div className="min-w-0 space-y-3 lg:col-span-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Regimens">
            {fit.map((f) => <button key={f.id} type="button" onClick={() => setSel(f.id)} aria-pressed={cur === f.id} className={cn('rounded-lg border px-2 py-1 text-xs font-medium', f.ok ? 'border-emerald-500/60 bg-emerald-500/10' : 'opacity-60', cur === f.id && 'ring-2 ring-primary')}>{f.ok ? '✓ ' : '✕ '}{REGN[f.id]}</button>)}
          </div>
          <Verdict tone={c?.ok ? 'ok' : 'stop'} title={c?.ok ? plan.name : `${REGN[cur]} does not fit this person`}>{c?.why}</Verdict>
          <Gantt plan={plan} hot={hot} setHot={setHot} />
          <div className="grid gap-1.5 sm:grid-cols-2">
            {plan.bars.map((b) => <button key={b.drug} type="button" onClick={() => setHot(hot === b.drug ? null : b.drug)} className="flex items-start gap-2 rounded-xl bg-muted/50 px-2 py-1.5 text-left text-xs"><span className="mt-0.5 h-3 w-3 shrink-0 rounded" style={{ background: DRUGC[b.drug] ?? BLUE }} /><span><b>{b.drug}</b> {b.opt && '(optional) '}<span className="block text-muted-foreground">{b.dose}</span></span></button>)}
          </div>
          <Note tone={plan.months >= 9 ? 'warn' : 'info'} title="Why this length"><ul className="list-disc space-y-0.5 pl-4">{plan.notes.map((n) => <li key={n}>{n}</li>)}</ul></Note>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── toxicity */
type Tox = 'hep' | 'uric' | 'eye' | 'nerve' | 'qt' | 'orange' | 'blood' | 'tendon';
const TOX: { v: Tox; l: string; act: string }[] = [
  { v: 'hep', l: 'Nausea, jaundice, high ALT', act: 'Stop at ALT 3 times the limit with symptoms, or 5 times without. Restart one drug at a time (below).' },
  { v: 'uric', l: 'Joint pain, high uric acid', act: 'Pyrazinamide raises uric acid and causes joint pain; true gout is rare. It ends at 2 months, so check first whether it is still needed.' },
  { v: 'eye', l: 'Blurred vision, red-green loss', act: 'Stop ethambutol the same day and arrange an eye examination. Linezolid can also injure the optic nerve.' },
  { v: 'nerve', l: 'Numb, burning feet', act: 'Isoniazid: pyridoxine 100 mg/day. Linezolid: reduce or stop; it may not recover.' },
  { v: 'qt', l: 'Long QT, faint', act: 'Check potassium, magnesium and calcium, stop other QT drugs. QTcF over 500 ms: hold the causing drugs.' },
  { v: 'orange', l: 'Orange urine, tears, sweat', act: 'Harmless. Warn before the first dose; it can stain contact lenses.' },
  { v: 'blood', l: 'Low platelets, anemia', act: 'Linezolid: blood count every 1 to 2 weeks for 6 to 8 weeks, then monthly; reduce or stop. A sudden platelet fall on a rifamycin: stop it.' },
  { v: 'tendon', l: 'Tendon or joint pain on a quinolone', act: 'Stop loading the tendon and review the fluoroquinolone.' },
];
const DR: { d: string; t: Partial<Record<Tox, 1 | 2>> }[] = [
  { d: 'Isoniazid', t: { hep: 2, nerve: 2, eye: 1 } }, { d: 'Rifampin', t: { hep: 1, orange: 2, blood: 1 } }, { d: 'Pyrazinamide', t: { hep: 2, uric: 2 } }, { d: 'Ethambutol', t: { eye: 2 } },
  { d: 'Moxifloxacin', t: { qt: 2, tendon: 2 } }, { d: 'Bedaquiline', t: { qt: 2, hep: 1 } }, { d: 'Pretomanid', t: { hep: 2 } }, { d: 'Linezolid', t: { blood: 2, nerve: 2, eye: 2 } },
];
function TbToxicity() {
  const [t, setT] = useState<Tox>('hep'); const [alt, setAlt] = useState(4); const [sx, setSx] = useState(true); const [step, setStep] = useState(0);
  const r = T.altRule(alt, sx); const cur = TOX.find((x) => x.v === t) ?? TOX[0];
  const CURVE: [number, number][] = [[0, 0.8], [5, 1.4], [9, 3.2], [12, 6.4], [15, 5.6], [20, 3.4], [25, 1.8], [30, 1.3], [36, 1.1], [42, 1]];
  const RE = [
    { d: 12, l: 'Stop', s: 'ALT 6.4 times the limit. Stop isoniazid, rifampin and pyrazinamide. If the TB cannot wait, bridge with drugs that spare the liver, such as ethambutol plus a fluoroquinolone.' },
    { d: 25, l: 'Rifampin', s: 'ALT is under 2 times the limit: restart rifampin, with or without ethambutol.' },
    { d: 30, l: 'Isoniazid', s: 'After 3 to 7 days with a stable ALT: add isoniazid. Check ALT again.' },
    { d: 36, l: 'Pyrazinamide?', s: 'Usually not. After a severe or long hepatitis leave it out and treat for 9 months in all. If ALT rises again, the last drug added is the culprit.' },
  ];
  return (
    <Frame id="tb-toxicity" title="Which drug did that?" sub="Tap a problem. Strong color marks the usual culprit." src={['tb-hepat', 'tb-dosecard', 'tb-ats2025', 'tb-cdc-tx', 'tb-pret']}>
      <div className="flex flex-wrap gap-1.5">{TOX.map((x) => <button key={x.v} type="button" onClick={() => setT(x.v)} aria-pressed={t === x.v} className={cn('rounded-full border px-2.5 py-1 text-xs font-medium', t === x.v ? 'border-primary bg-primary/15' : 'hover:bg-muted')}>{x.l}</button>)}</div>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {DR.map((d) => { const v = d.t[t]; return <div key={d.d} className={cn('rounded-xl border p-2 text-center text-xs font-semibold transition', !v && 'opacity-35')} style={v ? { background: `hsl(352 75% 52% / ${v === 2 ? 0.35 : 0.14})`, borderColor: RED } : undefined}>{d.d}<span className="block font-normal">{v === 2 ? 'usual' : v === 1 ? 'possible' : 'no'}</span></div>; })}
          </div>
          <div className="mt-2"><Note tone={t === 'orange' ? 'ok' : 'warn'} title={cur.l}>{cur.act}</Note></div>
          <div className="mt-4 rounded-xl border p-3">
            <Head>Liver rule</Head>
            <svg viewBox="0 0 360 52" className="h-auto w-full" role="img" aria-label={`ALT ${alt} times the upper limit`}>
              <rect x="10" y="18" width="102" height="12" fill={GREEN} fillOpacity=".45" /><rect x="112" y="18" width="68" height="12" fill={AMBER} fillOpacity=".5" /><rect x="180" y="18" width="170" height="12" fill={RED} fillOpacity=".5" />
              {[1, 3, 5, 10].map((v) => <text key={v} x={10 + v * 34} y="44" fontSize="10" textAnchor="middle" fill={FG}>{v}x</text>)}
              <path d={`M${10 + alt * 34},17 l-6,-11 h12 z`} fill={FG} />
            </svg>
            <Slider label="ALT, times the upper limit" value={alt} min={0.5} max={10} step={0.5} unit="x" onChange={setAlt} />
            <div className="mt-2"><Toggle label="Symptoms of hepatitis" hint="nausea, vomiting, abdominal pain, fatigue, dark urine, jaundice" on={sx} onChange={setSx} /></div>
            <div className="mt-2"><Verdict tone={r.tone} title={r.title}>{r.text}</Verdict></div>
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <Head>Restart after hepatitis, one drug at a time</Head>
          <Plot w={360} h={220} x={[0, 42]} y={[0, 7]} xTicks={[0, 7, 14, 21, 28, 35, 42]} yTicks={[0, 1, 2, 3, 5, 7]} xLabel="Days" yLabel="ALT (x upper limit)" title="ALT during and after drug hepatitis, drawn example">
            {(sx, sy) => { const day = RE[step].d; const pts = CURVE.filter((c) => c[0] <= day + (step === 3 ? 6 : 0)); return (
              <g>
                <line x1={sx(0)} x2={sx(42)} y1={sy(5)} y2={sy(5)} stroke={RED} strokeDasharray="4 3" /><line x1={sx(0)} x2={sx(42)} y1={sy(2)} y2={sy(2)} stroke={GREEN} strokeDasharray="4 3" />
                <text x={sx(0.5)} y={sy(5) - 4} fontSize="9" fill={FG}>stop at 5x</text><text x={sx(12.6)} y={sy(2) - 4} fontSize="9" fill={FG}>restart under 2x</text>
                <path d={pathOf(CURVE, sx, sy)} fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="2" /><path d={pathOf(pts, sx, sy)} fill="none" stroke={BLUE} strokeWidth="3" />
                {RE.slice(0, step + 1).map((e, i) => <g key={e.l}><line x1={sx(e.d)} x2={sx(e.d)} y1={sy(0)} y2={sy(6.8)} stroke={i === 0 ? RED : TEAL} strokeWidth="1.5" /><text x={sx(e.d) + (i === 3 ? 40 : 3)} textAnchor={i === 3 ? 'end' : 'start'} y={sy(6.7 - (i === 0 ? 0 : i * 0.65))} fontSize="9.5" fontWeight="700" fill={FG}>{e.l}</text></g>)}
              </g>); }}
          </Plot>
          <div className="flex flex-wrap gap-1.5">{RE.map((e, i) => <button key={e.l} type="button" onClick={() => setStep(i)} aria-pressed={i === step} className={cn('rounded-lg border px-2.5 py-1 text-xs font-medium', i === step && 'border-primary bg-primary/15')}>{i + 1}. {e.l}</button>)}</div>
          <Verdict tone={step === 0 ? 'stop' : step === 3 ? 'warn' : 'ok'} title={`Day ${RE[step].d}: ${RE[step].l}`}>{RE[step].s}</Verdict>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── chest film patterns */
type Cx = 'normal' | 'primary' | 'cavity' | 'miliary' | 'effusion' | 'nodes';
const CXR: Record<Cx, { l: string; look: string; mean: string; next: string }> = {
  normal: { l: 'Normal', look: 'Clear lungs, sharp hila, sharp angles.', mean: 'With a positive test and no symptoms: TB infection. In advanced HIV a normal film does not exclude TB disease.', next: 'Treat TB infection if the test is positive.' },
  primary: { l: 'Primary complex', look: 'A small patch in the middle or lower zone plus enlarged nodes at the same hilum.', mean: 'New infection that did not stop. Typical in children and in people never infected before.', next: 'Respiratory samples, contact search. Often nonsevere: 4 months may be enough.' },
  cavity: { l: 'Upper lobe cavity', look: 'Ring shadow with patchy infiltrate in the apical or posterior upper lobe. Look also at the top of the lower lobe.', mean: 'Reactivation pattern: many bacilli, very contagious.', next: 'Airborne precautions, 3 sputa. A cavity plus a positive culture at 2 months means 9 months of HR-based treatment.' },
  miliary: { l: 'Miliary', look: 'Countless even dots, usually under 2 mm on a plain film, in both lungs.', mean: 'Spread through the blood. The skin test is negative in 35 to 74% of children with it. Infants and immunosuppressed people are at risk.', next: 'Start treatment without waiting for culture. Lumbar puncture: look for meningitis.' },
  effusion: { l: 'Pleural effusion', look: 'One-sided fluid with a curved upper edge that hides the angle.', mean: 'An immune reaction to few bacilli in the pleura: a lymphocytic exudate.', next: 'Pleural fluid ADA, culture and NAAT. Send sputum too.' },
  nodes: { l: 'Child: hilar nodes', look: 'Lumpy hilum or a wide mediastinum; the airway may be squeezed.', mean: 'The most telling film sign of TB in a young child. Ask for a side view.', next: 'Gastric aspirates in the early morning. With airway obstruction it no longer counts as nonsevere.' },
};
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
function Chest({ k, marks }: { k: Cx; marks: boolean }) {
  const mil = useMemo(() => Array.from({ length: 190 }, (_, i) => { const L = i % 2 === 0; const y = 62 + rnd(i) * 150; const half = 14 + ((y - 50) / 165) * 30; const cx = L ? 118 : 222; return [cx + (rnd(i + 400) - 0.5) * 2 * half, y, 1.1 + rnd(i + 900) * 0.9]; }), []);
  const ring = (x: number, y: number, t: string) => marks && <g><circle cx={x} cy={y} r="30" fill="none" stroke={AMBER} strokeWidth="2" strokeDasharray="5 4" /><text x={x} y={y - 35} fontSize="11" fontWeight="700" textAnchor="middle" fill={AMBER}>{t}</text></g>;
  return (
    <svg viewBox="0 0 340 280" className="h-auto w-full rounded-xl" role="img" aria-label={marks ? `Chest film sketch: ${CXR[k].l}` : 'Chest film sketch to name'}>
      <defs><radialGradient id="tb-lung"><stop offset="0%" stopColor="hsl(210 10% 9%)" /><stop offset="85%" stopColor="hsl(210 10% 15%)" /><stop offset="100%" stopColor="hsl(210 8% 24%)" /></radialGradient><filter id="tb-blur"><feGaussianBlur stdDeviation="4" /></filter><filter id="tb-b2"><feGaussianBlur stdDeviation="1.4" /></filter></defs>
      <rect width="340" height="280" fill="hsl(210 8% 36%)" />
      <path d="M126,34 C94,40 72,100 66,168 C62,206 66,226 74,234 C96,214 128,212 148,222 C156,180 156,90 150,56 C147,40 138,32 126,34 Z" fill="url(#tb-lung)" />
      <path d="M214,34 C246,40 268,100 274,168 C278,210 276,234 268,240 C250,226 224,222 206,228 C222,204 214,176 196,158 C188,130 188,80 192,56 C194,40 202,32 214,34 Z" fill="url(#tb-lung)" />
      <path d="M156,20 h28 v66 q10,20 20,42 q34,34 14,96 q-34,12 -66,2 q-8,-120 0,-150 z" fill="hsl(210 8% 78%)" fillOpacity=".72" filter="url(#tb-b2)" />
      <rect x="163" y="8" width="12" height="70" rx="5" fill="hsl(210 8% 28%)" fillOpacity=".8" /><path d="M169,78 l-20,22 M169,78 l22,20" stroke="hsl(210 8% 30%)" strokeWidth="6" strokeOpacity=".7" fill="none" />
      {Array.from({ length: 7 }, (_, i) => <g key={i} fill="none" stroke="hsl(210 8% 78%)" strokeOpacity=".22" strokeWidth="5"><path d={`M154,${50 + i * 24} C120,${32 + i * 24} 78,${54 + i * 25} 60,${96 + i * 25}`} /><path d={`M186,${50 + i * 24} C220,${32 + i * 24} 262,${54 + i * 25} 280,${96 + i * 25}`} /></g>)}
      <path d="M150,40 C120,26 84,30 58,46 M190,40 C220,26 256,30 282,46" stroke="hsl(210 8% 82%)" strokeOpacity=".55" strokeWidth="6" fill="none" />
      <g fill="hsl(210 8% 80%)" fillOpacity=".55" filter="url(#tb-b2)"><ellipse cx="147" cy="122" rx="9" ry="15" /><ellipse cx="195" cy="114" rx="8" ry="13" /></g>
      {k === 'primary' && <g><path d="M96,168 q18,-16 34,2 q6,20 -16,24 q-24,-2 -18,-26 z" fill="hsl(0 0% 92%)" fillOpacity=".8" filter="url(#tb-blur)" /><ellipse cx="140" cy="120" rx="17" ry="20" fill="hsl(0 0% 92%)" fillOpacity=".85" filter="url(#tb-b2)" /><path d="M118,164 L134,136" stroke="hsl(0 0% 90%)" strokeOpacity=".6" strokeWidth="3" />{ring(112, 180, 'focus')}{ring(142, 118, 'node')}</g>}
      {k === 'cavity' && <g><path d="M96,58 q26,-18 44,6 q8,28 -14,42 q-34,4 -36,-22 z" fill="hsl(0 0% 90%)" fillOpacity=".6" filter="url(#tb-blur)" /><circle cx="118" cy="82" r="13" fill="hsl(210 10% 10%)" stroke="hsl(0 0% 94%)" strokeWidth="5" />{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={92 + rnd(i) * 46} cy={112 + rnd(i + 9) * 34} r={3 + rnd(i + 5) * 2.5} fill="hsl(0 0% 90%)" fillOpacity=".55" filter="url(#tb-b2)" />)}{ring(118, 82, 'cavity')}</g>}
      {k === 'miliary' && <g>{mil.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="hsl(0 0% 94%)" fillOpacity=".8" />)}{ring(110, 150, 'tiny even dots')}</g>}
      {k === 'effusion' && <g><path d="M65,148 Q80,198 112,194 Q136,188 151,172 L149,222 C128,212 96,214 74,234 C66,226 63,190 65,148 Z" fill="hsl(0 0% 90%)" fillOpacity=".9" filter="url(#tb-b2)" />{ring(92, 196, 'lost angle')}</g>}
      {k === 'nodes' && <g fill="hsl(0 0% 94%)" fillOpacity=".85" filter="url(#tb-b2)"><circle cx="138" cy="110" r="15" /><circle cx="130" cy="132" r="13" /><circle cx="148" cy="92" r="12" /></g>}
      {k === 'nodes' && ring(138, 114, 'hilar nodes')}
      <text x="12" y="20" fontSize="12" fontWeight="700" fill="hsl(0 0% 96%)">R</text>
    </svg>
  );
}
const QO: Cx[] = ['cavity', 'nodes', 'miliary', 'primary', 'effusion', 'normal', 'miliary', 'cavity'];
function CxrTb() {
  const [mode, setMode] = useState<'learn' | 'quiz'>('learn'); const [k, setK] = useState<Cx>('cavity'); const [i, setI] = useState(0); const [pick, setPick] = useState<Cx | null>(null); const [ok, setOk] = useState(0);
  const q = QO[i % QO.length]; const show = mode === 'learn' ? k : q; const open = mode === 'learn' || pick !== null;
  return (
    <Frame id="cxr-tb" title="Name the TB film" sub="Six drawn patterns. Learn them, then test yourself." src={['tb-cavity', 'tb-miliary', 'tb-peds', 'tb-diag2017']}>
      <Segmented value={mode} onChange={(v) => { setMode(v); setPick(null); setI(0); setOk(0); }} options={[{ v: 'learn', l: 'Learn' }, { v: 'quiz', l: 'Quiz' }]} label="Mode" />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0"><Chest k={show} marks={open} /></div>
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(CXR) as Cx[]).map((c) => <button key={c} type="button" disabled={mode === 'quiz' && pick !== null} aria-pressed={mode === 'learn' ? k === c : pick === c}
              onClick={() => { if (mode === 'learn') setK(c); else { setPick(c); if (c === q) setOk(ok + 1); } }}
              className={cn('rounded-xl border p-2 text-left text-sm', mode === 'learn' && k === c && 'border-primary bg-primary/10', mode === 'quiz' && pick !== null && c === q && 'ring-2 ring-emerald-500', mode === 'quiz' && pick === c && c !== q && 'ring-2 ring-rose-500')}>{CXR[c].l}</button>)}
          </div>
          {open ? (
            <div className="space-y-2" aria-live="polite">
              {mode === 'quiz' && <Note tone={pick === q ? 'ok' : 'stop'} title={pick === q ? 'Right' : `It is: ${CXR[q].l}`} />}
              <Note tone="info" title="What you see">{CXR[show].look}</Note><Note tone="warn" title="What it means">{CXR[show].mean}</Note><Note tone="ok" title="What next">{CXR[show].next}</Note>
              {mode === 'quiz' && <div className="flex items-center justify-between text-sm"><span>{ok} right of {i + 1}</span><Button onClick={() => { setI(i + 1); setPick(null); if ((i + 1) % QO.length === 0) setOk(0); }}>Next film</Button></div>}
            </div>
          ) : <p className="text-sm text-muted-foreground">Check the apices, the hila, the angles, then the pattern of the dots. Tap your answer.</p>}
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── isolation */
type IsPre = 'er' | 'ward' | 'home' | 'kids';
const ISO: Record<IsPre, { l: string; x: T.IsoIn }> = {
  er: { l: 'Suspected, first smear negative', x: { place: 'hospital', status: 'suspected', altDx: false, smears: 1, days: 0, better: false, rr: false, vulnerable: false, heavy: false } },
  ward: { l: 'Confirmed, day 9 in hospital', x: { place: 'hospital', status: 'confirmed', altDx: false, smears: 2, days: 9, better: true, rr: false, vulnerable: false, heavy: true } },
  home: { l: 'Home, day 6, smear still positive', x: { place: 'home', status: 'confirmed', altDx: false, smears: 0, days: 6, better: true, rr: false, vulnerable: false, heavy: false } },
  kids: { l: 'Home, day 6, baby in the house', x: { place: 'home', status: 'confirmed', altDx: false, smears: 0, days: 6, better: true, rr: false, vulnerable: true, heavy: false } },
};
function TbIsolation() {
  const [x, setX] = useState<T.IsoIn>(ISO.home.x); const up = (p: Partial<T.IsoIn>) => setX({ ...x, ...p }); const r = T.isolation(x); const hosp = x.place === 'hospital';
  const lv = ['none', 'moderate', 'extensive', 'airborne'].indexOf(r.level);
  const door = r.level === 'none' ? 34 : r.level === 'moderate' ? 16 : 0;
  return (
    <Frame id="tb-isolation" title="Isolate, or let go?" sub="Hospital and home follow different rules. The community rule changed in 2024." src={['tb-ntca', 'tb-ntca-ed', 'tb-ntca-md', 'tb-hosp']}>
      <Chips label="Try" items={(Object.keys(ISO) as IsPre[]).map((k) => ({ v: k, l: ISO[k].l }))} onPick={(k) => setX(ISO[k].x)} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Segmented label="Where" value={x.place} onChange={(v) => up({ place: v })} options={[{ v: 'hospital', l: 'Hospital' }, { v: 'home', l: 'Home, community' }]} />
          <Segmented label="TB is" value={x.status} onChange={(v) => up({ status: v, altDx: v === 'confirmed' ? false : x.altDx })} options={[{ v: 'suspected', l: 'Suspected' }, { v: 'confirmed', l: 'Confirmed' }]} />
          {(hosp || x.status === 'confirmed') && hosp && <Slider label="Negative smears in a row" value={x.smears} min={0} max={3} onChange={(v) => up({ smears: v })} hint="8 to 24 hours apart, at least one from early morning" />}
          <Slider label="Days of effective treatment" value={x.days} min={0} max={21} unit=" d" onChange={(v) => up({ days: v })} />
          <div className="grid grid-cols-2 gap-1.5">
            {x.status === 'suspected' && <Item label="Another diagnosis explains it" on={x.altDx} onChange={(v) => up({ altDx: v })} />}
            <Item label="Clinically better" on={x.better} onChange={(v) => up({ better: v })} /><Item label="Rifampin resistance" on={x.rr} onChange={(v) => up({ rr: v })} />
            {!hosp && <><Item label="Contact: under 5 years or immunosuppressed" on={x.vulnerable} onChange={(v) => up({ vulnerable: v })} /><Item label="Cavity or heavy smear before treatment" on={x.heavy} onChange={(v) => up({ heavy: v })} /></>}
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <svg viewBox="0 0 360 150" className="h-auto w-full" role="img" aria-label={r.title}>
            <rect x="20" y="20" width="210" height="112" rx="6" fill="currentColor" fillOpacity=".05" stroke={FG} strokeOpacity=".6" strokeWidth="2" />
            <text x="30" y="37" fontSize="10.5" fill={FG}>{hosp ? 'Negative-pressure room' : 'Home'}</text>
            {hosp && <g stroke={BLUE} strokeWidth="2" fill="none"><path d="M300,60 h-52 m8,-5 l-9,5 l9,5" /><path d="M120,20 v-14 m-5,7 l5,-8 l5,8" /><text x="254" y="52" fontSize="9" fill={BLUE} stroke="none">air in</text><text x="130" y="14" fontSize="9" fill={BLUE} stroke="none">out through a HEPA filter</text></g>}
            {!hosp && <g><rect x="50" y="52" width="38" height="30" fill={BLUE} fillOpacity=".25" stroke={BLUE} /><path d="M69,52 v30 M50,67 h38" stroke={BLUE} /><text x="50" y="94" fontSize="9" fill={FG}>open window</text></g>}
            <g><circle cx="150" cy="72" r="11" fill={lv === 0 ? GREEN : lv === 1 ? AMBER : RED} fillOpacity=".8" /><path d="M134,118 q0,-30 16,-30 q16,0 16,30 z" fill={lv === 0 ? GREEN : lv === 1 ? AMBER : RED} fillOpacity=".8" /></g>
            {lv > 0 && Array.from({ length: lv >= 2 ? 22 : 7 }, (_, i) => <circle key={i} cx={168 + rnd(i + 3) * 54} cy={52 + rnd(i + 70) * 50} r="1.7" fill={RED} fillOpacity=".75" />)}
            <g transform={`rotate(${-door} 230 126)`}><rect x="227" y="76" width="6" height="50" fill={FG} fillOpacity=".7" /></g>
            <g><circle cx="300" cy="82" r="9" fill="currentColor" fillOpacity=".45" /><path d="M287,122 q0,-26 13,-26 q13,0 13,26 z" fill="currentColor" fillOpacity=".45" />{r.level === 'airborne' && <path d="M293,84 h14 q0,9 -7,9 q-7,0 -7,-9" fill="hsl(var(--card))" stroke={FG} />}<text x="300" y="138" fontSize="9" textAnchor="middle" fill={FG}>{r.level === 'airborne' ? 'N95' : 'visitor'}</text></g>
          </svg>
          <Verdict tone={r.tone} title={r.title}>{r.why.join(' ')}</Verdict>
          {r.missing.length > 0 && <Note tone="warn" title="Still missing"><ul className="list-disc pl-4">{r.missing.map((m) => <li key={m}>{m}</li>)}</ul></Note>}
          <div className="overflow-x-auto"><table className="w-full min-w-[300px] text-xs"><thead><tr className="text-left"><th className="py-1 pr-2">Rule</th><th className="pr-2">Hospital</th><th>Community (2024)</th></tr></thead><tbody>{[['Smears', '3 negative', 'not used after treatment starts'], ['Treatment', '2 weeks or more', 'at least 5 days'], ['Clinical state', 'improving', 'weighed case by case']].map(([a, b, c]) => <tr key={a} className="border-t"><td className="py-1 pr-2 font-medium">{a}</td><td className="pr-2">{b}</td><td>{c}</td></tr>)}</tbody></table></div>
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════════════════ TOPIC 3: NTM AND FUNGI */

/* ───────────── NTM criteria */
type NtPre = 'one' | 'nod' | 'cav' | 'ref';
const NT0: T.NtmIn = { sx: true, excl: true, img: 'nodular', sputa: 2, same: true, bal: false, biopsy: false, bug: 'mac', smear: false, macR: false, kg: 54 };
const NTM: Record<NtPre, { l: string; x: T.NtmIn; ref: boolean }> = {
  one: { l: 'One positive sputum', x: { ...NT0, sputa: 1 }, ref: false }, nod: { l: 'Nodular bronchiectatic MAC', x: NT0, ref: false }, cav: { l: 'Cavitary MAC, COPD', x: { ...NT0, img: 'cavity', smear: true, sputa: 3, kg: 62 }, ref: false }, ref: { l: 'Still positive at 6 months', x: { ...NT0, sputa: 3, smear: true }, ref: true },
};
function NtmCriteria() {
  const [x, setX] = useState<T.NtmIn>(NTM.nod.x); const [ref, setRef] = useState(false); const [conv, setConv] = useState(4);
  const up = (p: Partial<T.NtmIn>) => setX({ ...x, ...p }); const r = T.ntm(x); const daily = x.img === 'cavity'; const d = T.macDoses(x.kg, daily || ref);
  const gates = [{ l: 'Clinical', on: r.clin }, { l: 'Imaging', on: r.rad }, { l: 'Culture', on: r.micro }];
  const plan = x.bug === 'mac'
    ? [`Azithromycin ${d.azi}`, `Ethambutol ${d.emb}`, `Rifampin ${d.rif}`, ...(daily || x.macR ? [`Amikacin ${d.amk} for the first 2 to 3 months (or streptomycin)`] : []), ...(ref ? ['Add amikacin liposome inhalation 590 mg once a day'] : [])]
    : x.bug === 'kansasii' ? ['Rifampin 10 mg/kg daily (max 600 mg)', 'Ethambutol 15 mg/kg daily', 'Isoniazid 5 mg/kg (max 300 mg) or azithromycin 250 mg daily'] : ['At least 3 active drugs at the start, chosen by susceptibility', 'IV: amikacin plus imipenem, cefoxitin or tigecycline', 'Oral: azithromycin if there is no inducible resistance, plus clofazimine or linezolid'];
  const end = conv + 12;
  return (
    <Frame id="ntm-criteria" title="NTM: disease or passenger?" sub="All three gates must open. Then decide whether to treat." src={['tb-ntm', 'tb-ntm-dose', 'tb-encore', 'tb-alis-fda']}>
      <Chips label="Try" items={(Object.keys(NTM) as NtPre[]).map((k) => ({ v: k, l: NTM[k].l }))} onPick={(k) => { setX(NTM[k].x); setRef(NTM[k].ref); }} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <svg viewBox="0 0 360 96" className="h-auto w-full" role="img" aria-label={`${gates.filter((g) => g.on).length} of 3 criteria met`}>
            <line x1="10" x2="350" y1="50" y2="50" stroke={FG} strokeOpacity=".25" strokeWidth="6" />
            <line x1="10" x2={!r.clin ? 70 : !r.rad ? 170 : !r.micro ? 270 : 350} y1="50" y2="50" stroke={TEAL} strokeWidth="6" />
            {gates.map((g, i) => <g key={g.l} transform={`translate(${80 + i * 100} 50)`}><rect x="-4" y={g.on ? -44 : -22} width="8" height="44" rx="3" fill={g.on ? GREEN : RED} style={{ transition: 'all .3s' }} /><circle r="11" fill={g.on ? GREEN : RED} /><text y="4" fontSize="12" fontWeight="700" textAnchor="middle" fill="white">{g.on ? '✓' : '✕'}</text><text y="32" fontSize="11" textAnchor="middle" fill={FG}>{g.l}</text></g>)}
          </svg>
          <div className="grid grid-cols-2 gap-1.5"><Item label="Lung or systemic symptoms" on={x.sx} onChange={(v) => up({ sx: v })} /><Item label="Other causes excluded" on={x.excl} onChange={(v) => up({ excl: v })} /></div>
          <Segmented label="Imaging" value={x.img} onChange={(v) => up({ img: v })} options={[{ v: 'none', l: 'Neither' }, { v: 'nodular', l: 'Bronchiectasis + small nodules' }, { v: 'cavity', l: 'Cavity' }]} />
          <Slider label="Positive sputum cultures (separate samples)" value={x.sputa} min={0} max={4} onChange={(v) => up({ sputa: v })} />
          <div className="grid grid-cols-2 gap-1.5"><Item label="All the same species" on={x.same} onChange={(v) => up({ same: v })} /><Item label="1 positive wash or lavage" on={x.bal} onChange={(v) => up({ bal: v })} /><Item label="Biopsy plus culture" on={x.biopsy} onChange={(v) => up({ biopsy: v })} /><Item label="Smear positive" on={x.smear} onChange={(v) => up({ smear: v })} /></div>
          <Segmented label="Species" value={x.bug} onChange={(v) => { up({ bug: v }); if (v !== 'mac') setRef(false); }} options={[{ v: 'mac', l: 'MAC' }, { v: 'kansasii', l: 'M. kansasii' }, { v: 'abscessus', l: 'M. abscessus' }]} />
          <div className="grid grid-cols-2 gap-1.5"><Item label="Macrolide-resistant" on={x.macR} onChange={(v) => up({ macR: v })} /><Item label="Culture positive after 6 months" on={ref} onChange={(v) => setRef(v && x.bug === 'mac')} /></div>
          <Slider label="Weight" value={x.kg} min={35} max={100} unit=" kg" onChange={(v) => up({ kg: v })} />
        </div>
        <div className="min-w-0 space-y-3">
          <Verdict tone={r.meets ? (r.urgent ? 'stop' : 'warn') : 'info'} title={r.meets ? 'Meets the criteria for NTM lung disease' : 'Does not meet the criteria'}>
            Culture: {r.how}. {r.meets ? (r.urgent ? 'Positive smear or a cavity: treat now rather than watch.' : 'Meeting the criteria does not force treatment. The guideline leans to treatment; watching is an option in mild, stable disease after a shared decision.') : 'Collect more sputum, treat the bronchiectasis, repeat CT and cultures. Exclude TB first.'}
          </Verdict>
          {r.meets && <div className="rounded-xl bg-muted/50 p-3"><Head>{x.bug === 'mac' ? `MAC: ${ref ? 'refractory, daily' : daily ? 'cavitary, daily' : 'nodular bronchiectatic, 3 times a week'}` : x.bug === 'kansasii' ? 'M. kansasii: behaves most like TB' : 'M. abscessus: the hardest to treat'}</Head><List items={plan} />{x.macR && x.bug === 'mac' && <p className="mt-2 text-xs text-muted-foreground">Macrolide resistance: the macrolide no longer counts as an active drug. Ask an expert center.</p>}</div>}
          {r.meets && (
            <div className="rounded-xl border p-3">
              <Slider label="First month of negative cultures (conversion)" value={conv} min={1} max={12} onChange={setConv} />
              <svg viewBox="0 0 360 50" className="mt-1 h-auto w-full" role="img" aria-label={`Treatment ends at month ${end}`}>
                {Array.from({ length: 24 }, (_, i) => { const m = i + 1; const c = m < conv ? RED : m < end ? GREEN : 'currentColor'; return <g key={m}><rect x={4 + i * 14.7} y="8" width="13" height="18" rx="3" fill={c} fillOpacity={m < end ? 0.75 : 0.12} className="text-muted-foreground" />{m % 3 === 0 && <text x={10 + i * 14.7} y="40" fontSize="8.5" textAnchor="middle" fill={FG}>{m}</text>}</g>; })}
              </svg>
              <p className="text-sm"><b>{x.bug === 'kansasii' ? 'At least 12 months in all.' : x.bug === 'abscessus' ? 'Length set case by case with an expert.' : `Stop no earlier than month ${end}`}</b>{x.bug === 'mac' && ': 12 months counted from conversion, not from the start.'} Culture every month.</p>
            </div>
          )}
          <Note tone="info" title="Inhaled amikacin moves earlier">In ENCORE (newly diagnosed MAC, 2026 meeting data) conversion at month 13 was 82.4% with it and 55.6% without. The FDA decision on first-line use is due on January 28, 2027; the label still says refractory MAC only.</Note>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── fungus finder */
const TILES: [string, number, number][] = [['AK', 0, 0], ['ME', 0, 10], ['MB', 1, 3], ['WI', 1, 5], ['ON', 1, 6], ['QC', 1, 8], ['VT', 1, 9], ['NH', 1, 10], ['WA', 2, 0], ['ID', 2, 1], ['MT', 2, 2], ['ND', 2, 3], ['MN', 2, 4], ['IL', 2, 5], ['MI', 2, 6], ['NY', 2, 8], ['MA', 2, 9], ['OR', 3, 0], ['NV', 3, 1], ['WY', 3, 2], ['SD', 3, 3], ['IA', 3, 4], ['IN', 3, 5], ['OH', 3, 6], ['PA', 3, 7], ['NJ', 3, 8], ['CT', 3, 9], ['RI', 3, 10], ['CA', 4, 0], ['UT', 4, 1], ['CO', 4, 2], ['NE', 4, 3], ['MO', 4, 4], ['KY', 4, 5], ['WV', 4, 6], ['VA', 4, 7], ['MD', 4, 8], ['DE', 4, 9], ['AZ', 5, 1], ['NM', 5, 2], ['KS', 5, 3], ['AR', 5, 4], ['TN', 5, 5], ['NC', 5, 6], ['SC', 5, 7], ['DC', 5, 8], ['OK', 6, 3], ['LA', 6, 4], ['MS', 6, 5], ['AL', 6, 6], ['GA', 6, 7], ['HI', 7, 0], ['MX', 7, 1], ['TX', 7, 3], ['FL', 7, 8]];
type Endemic = 'histo' | 'blasto' | 'cocci';
const AREA: Record<Endemic, { core: string; some: string; c: string; n: string }> = {
  histo: { core: 'OH IN IL KY TN MO AR MS', some: 'IA WI MI MN WV VA PA MD NY LA AL GA NC SC OK KS TX FL ON QC', c: BLUE, n: 'Histoplasma' },
  blasto: { core: 'MN WI ON', some: 'MI IL IN OH KY TN MS AR LA AL GA NC SC VA WV MO IA PA NY VT QC MB', c: VIOLET, n: 'Blastomyces' },
  cocci: { core: 'AZ CA', some: 'NV NM UT TX WA MX', c: AMBER, n: 'Coccidioides' },
};
const inA = (a: string, s: string) => a.split(' ').includes(s);
const zoneOf = (s: string): T.Zone => s === 'TX' ? 'texas' : inA(AREA.cocci.core, s) || inA(AREA.cocci.some, s) ? 'southwest' : ['MN', 'WI', 'ON', 'MI', 'MB', 'NY', 'VT', 'QC'].includes(s) ? 'lakes' : inA(AREA.histo.core, s) || inA(AREA.histo.some, s) ? 'ohio' : 'other';
function USMap({ at, setAt, layer }: { at: string; setAt: (s: string) => void; layer: Endemic }) {
  const a = AREA[layer];
  return (
    <svg viewBox="0 0 352 262" className="h-auto w-full" role="group" aria-label={`Tile map of North America, ${a.n} areas shaded`}>
      {TILES.map(([s, r, c]) => { const core = inA(a.core, s), some = inA(a.some, s); const on = at === s; return (
        <g key={s} role="button" tabIndex={0} aria-label={`${s}${core ? ', core area' : some ? ', occurs' : ''}`} aria-pressed={on} onClick={() => setAt(s)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setAt(s); } }} className="cursor-pointer">
          <rect x={c * 32 + 1} y={r * 32 + 1} width="29" height="29" rx="5" fill={core || some ? a.c : 'currentColor'} fillOpacity={core ? 0.85 : some ? 0.38 : 0.09} stroke={on ? FG : 'none'} strokeWidth="2.5" className="text-muted-foreground" />
          <text x={c * 32 + 15.5} y={r * 32 + 20} fontSize="11" fontWeight={on ? 800 : 500} textAnchor="middle" fill={FG}>{s}</text>
        </g>); })}
    </svg>
  );
}
function CtSlice({ ct }: { ct: T.Ct }) {
  const G = 'hsl(0 0% 88%)';
  return (
    <svg viewBox="0 0 220 150" className="h-auto w-full rounded-xl" role="img" aria-label="Schematic CT slice with the chosen pattern">
      <rect width="220" height="150" fill="hsl(210 10% 8%)" /><ellipse cx="110" cy="76" rx="102" ry="66" fill="hsl(210 6% 52%)" /><ellipse cx="66" cy="76" rx="42" ry="50" fill="hsl(210 10% 12%)" /><ellipse cx="156" cy="76" rx="40" ry="50" fill="hsl(210 10% 12%)" /><ellipse cx="116" cy="62" rx="24" ry="28" fill="hsl(210 6% 60%)" /><circle cx="111" cy="124" r="10" fill={G} /><circle cx="100" cy="66" r="4" fill="hsl(210 10% 12%)" /><circle cx="128" cy="66" r="4" fill="hsl(210 10% 12%)" />
      {ct === 'halo' && <g><circle cx="60" cy="70" r="25" fill={G} fillOpacity=".3" /><circle cx="60" cy="70" r="13" fill={G} /></g>}
      {ct === 'reverse' && <g><circle cx="60" cy="72" r="24" fill={G} fillOpacity=".28" /><circle cx="60" cy="72" r="24" fill="none" stroke={G} strokeWidth="7" /></g>}
      {ct === 'cavity' && <circle cx="60" cy="62" r="17" fill="hsl(210 10% 6%)" stroke={G} strokeWidth="4" />}
      {ct === 'ball' && <g><circle cx="60" cy="64" r="21" fill="hsl(210 10% 6%)" stroke={G} strokeWidth="4" /><circle cx="60" cy="71" r="12" fill={G} fillOpacity=".9" /></g>}
      {ct === 'consol' && <path d="M30,96 q10,-34 46,-30 q26,16 12,44 q-28,18 -58,-14z" fill={G} fillOpacity=".78" />}
      {ct === 'nodules' && [[45, 50], [70, 88], [52, 104], [80, 56], [150, 50], [172, 84], [146, 104]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="6" fill={G} fillOpacity=".9" />)}
      {ct === 'nodes' && <g fill={G}><circle cx="92" cy="80" r="9" /><circle cx="98" cy="94" r="7" /><circle cx="140" cy="82" r="9" /><circle cx="56" cy="58" r="4" /><circle cx="74" cy="98" r="3.5" /><circle cx="162" cy="96" r="4" /></g>}
      {ct === 'mucus' && <g stroke="hsl(0 0% 98%)" strokeWidth="8" strokeLinecap="round" fill="none"><path d="M88,74 L62,60 M66,62 L48,44 M66,64 L42,66" /><path d="M136,74 L160,58 M158,60 L172,42" /></g>}
    </svg>
  );
}
const FG_INFO: Record<T.Fungus, { n: string; test: string; tx: string; dur: string; src: string[] }> = {
  histo: { n: 'Histoplasmosis', test: 'Urine plus serum antigen (about 93% in acute lung disease when both are sent), serology.', tx: 'Mild and immunocompetent: no drug. Lasting over a month, or a high risk of spread: itraconazole. Severe: liposomal amphotericin B first.', dur: '6 to 12 weeks; chronic cavitary 12 to 24 months', src: ['tb-histo2025', 'tb-histo-msd', 'tb-atsfungal'] },
  blasto: { n: 'Blastomycosis', test: 'Look at the sputum: broad-based budding yeast. Culture, urine antigen (cross-reacts with Histoplasma), antibody.', tx: 'Itraconazole 200 mg three times a day for 3 days, then once or twice a day. Severe: lipid amphotericin B 3 to 5 mg/kg/day for 1 to 2 weeks first.', dur: '6 to 12 months; 12 or more if immunosuppressed', src: ['tb-blasto', 'tb-atsfungal'] },
  cocci: { n: 'Coccidioidomycosis (Valley fever)', test: 'Serology, repeated if negative; antigen if immunosuppressed. Warn the lab before culture.', tx: 'Mild: watch. Debilitating, extensive, diabetes or frail: fluconazole 400 mg a day or more. Headache: lumbar puncture.', dur: '3 to 6 months; meningitis for life', src: ['tb-cocci', 'tb-atsfungal'] },
  ia: { n: 'Invasive aspergillosis', test: 'Serum galactomannan, then lavage galactomannan (index 1.0: 90% sensitive, 94% specific).', tx: 'Voriconazole 6 mg/kg IV every 12 h for 2 doses, then 4 mg/kg every 12 h. Or isavuconazole or liposomal amphotericin B.', dur: 'at least 6 to 12 weeks', src: ['tb-ia2016', 'tb-vori', 'tb-atsfungal'] },
  mucor: { n: 'Mucormycosis', test: 'Tissue now: broad hyphae with few septa. Galactomannan does not detect it.', tx: 'Emergency surgery where possible plus liposomal amphotericin B 5 to 10 mg/kg/day. Correct ketoacidosis. Voriconazole does not work.', dur: 'until imaging and immune recovery; step down to isavuconazole or posaconazole', src: ['tb-mucor', 'tb-mucor-br', 'tb-cresemba'] },
  crypto: { n: 'Cryptococcosis', test: 'Serum cryptococcal antigen (over 99% sensitive and specific). Lumbar puncture if HIV, symptoms or a positive antigen.', tx: 'Mild to moderate and only in the lung: fluconazole 400 mg/day. Severe or with meningitis: liposomal amphotericin B plus flucytosine.', dur: '6 to 12 months', src: ['tb-crypto', 'tb-crypto2010'] },
  ball: { n: 'Aspergilloma / chronic pulmonary aspergillosis', test: 'Aspergillus IgG plus CT; films from the last months.', tx: 'Single, stable, silent: watch. Hemoptysis: resect if fit. Progressive cavities: itraconazole or voriconazole.', dur: 'at least 6 months for the chronic cavitary form', src: ['tb-ia2016'] },
  abpa: { n: 'Allergic bronchopulmonary aspergillosis', test: 'A. fumigatus IgE first, then total IgE, eosinophils, IgG and CT.', tx: 'Prednisolone 0.5 mg/kg/day with a taper, or itraconazole 400 mg/day.', dur: '4 months', src: ['tb-abpa'] },
};
type FfPre = 'ky' | 'az' | 'mn' | 'aml' | 'dka' | 'old' | 'asth';
const FF: Record<FfPre, { l: string; at: string; host: T.Host; ct: T.Ct; ex: T.Expo; layer: Endemic }> = {
  ky: { l: 'Kentucky, cleaned a barn', at: 'KY', host: 'normal', ct: 'nodes', ex: 'bats', layer: 'histo' }, az: { l: 'Arizona, dust storm', at: 'AZ', host: 'normal', ct: 'cavity', ex: 'dust', layer: 'cocci' }, mn: { l: 'Minnesota, cut wood by a river', at: 'MN', host: 'normal', ct: 'consol', ex: 'wood', layer: 'blasto' },
  aml: { l: 'Leukemia, neutropenia', at: 'NY', host: 'neutro', ct: 'halo', ex: 'none', layer: 'histo' }, dka: { l: 'Ketoacidosis', at: 'TX', host: 'dka', ct: 'reverse', ex: 'none', layer: 'cocci' }, old: { l: 'Old TB cavity', at: 'CA', host: 'oldcavity', ct: 'ball', ex: 'none', layer: 'cocci' }, asth: { l: 'Asthma, mucus plugs', at: 'GA', host: 'asthma', ct: 'mucus', ex: 'none', layer: 'histo' },
};
const PC = { place: BLUE, host: VIOLET, image: AMBER, exposure: TEAL } as const;
function FungusFinder() {
  const [x, setX] = useState(FF.ky); const up = (p: Partial<typeof x>) => setX({ ...x, ...p }); const [open, setOpen] = useState<T.Fungus | null>(null);
  const rank = useMemo(() => T.rankFungi(zoneOf(x.at), x.host, x.ct, x.ex), [x]);
  const topId = open ?? rank[0].id; const info = FG_INFO[topId]; const max = Math.max(1, rank[0].pts);
  return (
    <Frame id="fungus-finder" title="Which fungus?" sub="Place, host, CT pattern and exposure. Tap a state." src={['tb-cdcmap', 'tb-mazi', 'tb-blasto-cdc', 'tb-histo-msd', 'tb-moldct', 'tb-atsfungal']}>
      <Chips label="Try" items={(Object.keys(FF) as FfPre[]).map((k) => ({ v: k, l: FF[k].l }))} onPick={(k) => { setX(FF[k]); setOpen(null); }} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Segmented label="Shade the map for" value={x.layer} onChange={(v) => up({ layer: v })} options={(Object.keys(AREA) as Endemic[]).map((k) => ({ v: k, l: AREA[k].n }))} />
          <USMap at={x.at} setAt={(s) => { up({ at: s }); setOpen(null); }} layer={x.layer} />
          <p className="text-xs text-muted-foreground">Dark: core area. Light: occurs. States are assigned from the regions CDC describes, so borders are rough. These maps lag behind: counted by diagnosis, 94% of states had at least one county above the threshold for histoplasmosis, 69% for coccidioidomycosis and 78% for blastomycosis. A state off the map does not exclude any of them.</p>
          <Segmented label="Host" value={x.host} onChange={(v) => { up({ host: v }); setOpen(null); }} options={[{ v: 'normal', l: 'Healthy' }, { v: 'neutro', l: 'Neutropenic' }, { v: 'tnf', l: 'TNF blocker' }, { v: 'hiv', l: 'HIV' }, { v: 'dka', l: 'Ketoacidosis' }, { v: 'asthma', l: 'Asthma, CF' }, { v: 'oldcavity', l: 'Old cavity' }]} />
          <Segmented label="Exposure" value={x.ex} onChange={(v) => { up({ ex: v }); setOpen(null); }} options={[{ v: 'none', l: 'None known' }, { v: 'bats', l: 'Bird or bat droppings' }, { v: 'wood', l: 'Wet soil, wood' }, { v: 'dust', l: 'Desert dust' }, { v: 'pigeon', l: 'Pigeons' }]} />
        </div>
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-5 gap-3"><div className="col-span-3 min-w-0"><CtSlice ct={x.ct} /></div>
            <div className="col-span-2 flex min-w-0 flex-col gap-1">{([['nodes', 'Hilar nodes'], ['consol', 'Consolidation'], ['nodules', 'Nodules'], ['halo', 'Halo'], ['reverse', 'Reversed halo'], ['cavity', 'Cavity'], ['ball', 'Ball in cavity'], ['mucus', 'Dense mucus']] as [T.Ct, string][]).map(([v, l]) => <button key={v} type="button" onClick={() => { up({ ct: v }); setOpen(null); }} aria-pressed={x.ct === v} className={cn('rounded-md border px-2 py-0.5 text-left text-xs', x.ct === v ? 'border-primary bg-primary/15 font-semibold' : 'hover:bg-muted')}>{l}</button>)}</div></div>
          <div className="space-y-1" aria-live="polite">
            {rank.slice(0, 5).map((r) => <button key={r.id} type="button" onClick={() => setOpen(r.id)} aria-pressed={topId === r.id} className={cn('block w-full rounded-lg border px-2 py-1 text-left text-xs', topId === r.id && 'border-primary bg-primary/10')}><span className="flex justify-between gap-2"><b>{FG_INFO[r.id].n}</b><span>{f1(r.pts)}</span></span><span className="mt-0.5 flex h-2 overflow-hidden rounded bg-muted">{r.parts.map((p) => <span key={p.k} style={{ width: `${(p.v / max) * 100}%`, background: PC[p.k] }} />)}</span></button>)}
            <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">{(Object.keys(PC) as (keyof typeof PC)[]).map((k) => <span key={k} className="flex items-center gap-1"><span className="h-2 w-3 rounded" style={{ background: PC[k] }} />{k}</span>)}<span>Weights are for teaching, not a validated score.</span></div>
          </div>
          <div className="rounded-xl bg-muted/50 p-3 text-sm"><div className="font-semibold">{info.n} <Cite ids={info.src} /></div><p className="mt-1"><b>Test:</b> {info.test}</p><p className="mt-1"><b>Treat:</b> {info.tx}</p><p className="mt-1"><b>How long:</b> {info.dur}</p></div>
          {x.ct === 'halo' && <Note tone="info" title="Halo then crescent">The halo is bleeding around an infarct and fades early. The air crescent comes 2 to 3 weeks later, when neutrophils return, and is a good sign.</Note>}
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── ABPA */
type AbPre = 'cls' | 'low' | 'sens' | 'ham';
const ABP: Record<AbPre, { l: string; x: T.AbpaIn }> = {
  cls: { l: 'Classic', x: { base: true, afIge: 12, total: 2400, igg: true, eos: 900, ct: true, ham: false } }, low: { l: 'IgE 420, everything else fits', x: { base: true, afIge: 3, total: 420, igg: true, eos: 700, ct: true, ham: false } },
  sens: { l: 'Sensitized asthma only', x: { base: true, afIge: 1.2, total: 260, igg: false, eos: 450, ct: false, ham: false } }, ham: { l: 'High-attenuation mucus', x: { base: true, afIge: 20, total: 5000, igg: true, eos: 1200, ct: true, ham: true } },
};
function Meter({ label, v, cut, max, unit }: { label: string; v: number; cut: number; max: number; unit: string }) {
  const p = (q: number) => Math.min(100, (Math.log10(1 + q) / Math.log10(1 + max)) * 100); const ok = v >= cut;
  return <div><div className="flex justify-between text-xs"><span className="font-medium">{label}</span><span className="tabular-nums">{v} {unit}</span></div><div className="relative mt-0.5 h-4 rounded bg-muted"><div className="h-full rounded" style={{ width: `${p(v)}%`, background: ok ? RED : TEAL, opacity: 0.75 }} /><div className="absolute -top-0.5 h-5 w-0.5" style={{ left: `${p(cut)}%`, background: FG }} /></div><div className="text-[11px] text-muted-foreground">Line at {cut} (log scale)</div></div>;
}
function AbpaCheck() {
  const [mode, setMode] = useState<'dx' | 'fu'>('dx'); const [x, setX] = useState<T.AbpaIn>(ABP.cls.x); const up = (p: Partial<T.AbpaIn>) => setX({ ...x, ...p }); const r = T.abpa(x);
  const [b, setB] = useState(2400); const [now, setNow] = useState(1500); const [wk, setWk] = useState(8); const [worse, setWorse] = useState(false); const [kg, setKg] = useState(60); const c = T.abpaCourse(b, now, worse, wk);
  const steroid: [number, number][] = [[0, 0.5 * kg], [2, 0.5 * kg], [2, 0.25 * kg], [10, 0.25 * kg], [12, 0.17 * kg], [14, 0.08 * kg], [16, 0]];
  return (
    <Frame id="abpa-check" title="Is it ABPA?" sub="Revised ISHAM criteria, 2024: the IgE line moved from 1,000 to 500." src={['tb-abpa']}>
      <Segmented value={mode} onChange={setMode} options={[{ v: 'dx', l: 'Diagnose' }, { v: 'fu', l: 'Treat and follow' }]} label="Mode" />
      {mode === 'dx' ? (
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <Chips label="Try" items={(Object.keys(ABP) as AbPre[]).map((k) => ({ v: k, l: ABP[k].l }))} onPick={(k) => setX(ABP[k].x)} />
            <Item label="Asthma, cystic fibrosis, COPD or bronchiectasis" on={x.base} onChange={(v) => up({ base: v })} />
            <Slider label="A. fumigatus IgE" value={x.afIge} min={0} max={30} step={0.05} unit=" kUA/L" onChange={(v) => up({ afIge: Math.round(v * 100) / 100 })} />
            <Slider label="Total IgE" value={x.total} min={0} max={6000} step={20} unit=" IU/mL" onChange={(v) => up({ total: v })} />
            <Slider label="Blood eosinophils (old values count)" value={x.eos} min={0} max={3000} step={50} unit=" /µL" onChange={(v) => up({ eos: v })} />
            <div className="grid grid-cols-2 gap-1.5"><Item label="A. fumigatus IgG raised" on={x.igg} onChange={(v) => up({ igg: v })} /><Item label="CT: bronchiectasis or mucus plugs" on={x.ct} onChange={(v) => up({ ct: v })} /><Item label="High-attenuation mucus on CT" on={x.ham} onChange={(v) => up({ ham: v, ct: v || x.ct })} /></div>
          </div>
          <div className="min-w-0 space-y-3">
            <Verdict tone={r.meets ? 'stop' : r.nearly ? 'warn' : 'ok'} title={r.meets ? 'ABPA' : r.nearly ? 'Probably ABPA: IgE under 500, all else fits' : 'Not ABPA on these numbers'}>
              {r.byHam ? 'High-attenuation mucus is pathognomonic: it confirms ABPA even when other criteria are missing.' : r.meets ? 'Predisposing disease, both essential tests and at least 2 supporting findings.' : r.nearly ? 'A total IgE under 500 may be accepted when all other criteria are met. Recheck off steroids.' : !r.spec ? 'No Aspergillus IgE: this is the screening test, and it is negative.' : !r.tot ? 'Aspergillus-sensitized, but total IgE is under 500. Repeat if control worsens.' : 'Not enough supporting findings.'}
            </Verdict>
            <div className="space-y-2 rounded-xl bg-muted/50 p-3">
              <Head>Essential: both</Head><Meter label="A. fumigatus IgE" v={x.afIge} cut={0.35} max={30} unit="kUA/L" /><Meter label="Total IgE" v={x.total} cut={500} max={6000} unit="IU/mL" />
              <Head>Supporting: any 2 ({r.others} now)</Head><CheckRow ok={x.igg} label="A. fumigatus IgG" /><CheckRow ok={x.eos >= 500} label="Eosinophils 500 or more" /><CheckRow ok={x.ct || x.ham} label="Fitting CT, or fleeting shadows on films" />
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <Slider label="Weight" value={kg} min={20} max={110} unit=" kg" onChange={setKg} />
            <Plot w={360} h={200} x={[0, 17]} y={[0, 60]} xTicks={[0, 2, 4, 6, 8, 10, 12, 14, 16]} yTicks={[0, 15, 30, 45, 60]} xLabel="Weeks" yLabel="Prednisolone (mg)" title="One prednisolone course for acute ABPA">
              {(sx, sy) => <g><path d={pathOf(steroid, sx, sy)} fill="none" stroke={AMBER} strokeWidth="3" /><text x={sx(0.2)} y={sy(0.5 * kg) - 5} fontSize="10" fontWeight="700" fill={FG}>{Math.round(0.5 * kg)} mg daily</text><text x={sx(5.2)} y={sy(0.25 * kg) - 5} fontSize="10" textAnchor="middle" fill={FG}>same dose on alternate days</text><line x1={sx(8)} x2={sx(8)} y1={sy(0)} y2={sy(58)} stroke={TEAL} strokeDasharray="4 3" /><text x={sx(8) + 3} y={sy(54)} fontSize="9.5" fill={FG}>judge response</text></g>}
            </Plot>
            <Note tone="info" title="Two equal first choices">Prednisolone 0.5 mg/kg/day for 2 to 4 weeks, then taper to a total of 4 months. Or itraconazole 400 mg/day in 2 doses for 4 months, trough at least 0.5 mg/L. Keep the combination for repeated exacerbations. The line shows the average daily dose.</Note>
          </div>
          <div className="min-w-0 space-y-3">
            <Slider label="Total IgE at the last stable point or start" value={b} min={500} max={6000} step={50} unit=" IU/mL" onChange={setB} /><Slider label="Total IgE now" value={now} min={100} max={9000} step={50} unit=" IU/mL" onChange={setNow} /><Slider label="Weeks since then" value={wk} min={0} max={24} onChange={setWk} />
            <Toggle label="Clinically or on the film worse for over 14 days" on={worse} onChange={setWorse} />
            <Stat label="Change in total IgE" value={`${c.ch >= 0 ? '+' : ''}${Math.round(c.ch * 100)}%`} tone={c.ch >= 0.5 ? RED : c.ch <= -0.2 ? GREEN : undefined} />
            <Verdict tone={c.tone} title={c.title}>{c.text}</Verdict>
            <Note tone="info" title="Remission">At least 6 months better, off steroids, with no IgE rise of 50% or more. Worse each time steroids stop: treatment-dependent ABPA. Add itraconazole or a biologic such as omalizumab.</Note>
          </div>
        </div>
      )}
    </Frame>
  );
}

/* ───────────── cavity differential */
const CAUSE: Record<T.Cause, { n: string; tell: string; next: string }> = {
  tb: { n: 'Tuberculosis', tell: 'Upper lobe or top of the lower lobe, spots around it, weeks of symptoms.', next: 'Airborne precautions, 3 sputa with NAAT.' },
  ntm: { n: 'NTM', tell: 'COPD or bronchiectasis, slow course, middle lobe and lingula nodules.', next: '2 or more sputum cultures of the same species, after TB is excluded.' },
  abscess: { n: 'Lung abscess', tell: 'Dependent segment, air-fluid level, aspiration risk, foul sputum.', next: 'Beta-lactam plus beta-lactamase inhibitor for 3 to 6 weeks or longer, until the film is clear or stable. No better by day 7 to 10: look again.' },
  ball: { n: 'Aspergilloma', tell: 'A ball that moves inside an old cavity, with a crescent of air. Hemoptysis.', next: 'CT prone and supine, Aspergillus IgG.' },
  cocci: { n: 'Coccidioidomycosis', tell: 'Southwest, thin wall, often single and silent. More often in diabetes (34% against 12%).', next: 'Serology. Silent cavity: no drug.' },
  emboli: { n: 'Septic emboli', tell: 'Many small nodules at the edges, some hollow, fever.', next: 'Blood cultures, echocardiogram, look for the infected vein.' },
  cancer: { n: 'Lung cancer', tell: 'Thick, uneven wall, smoker, no fever, no better on antibiotics.', next: 'CT, tissue.' },
  gpa: { n: 'Granulomatosis with polyangiitis', tell: 'Several cavities with nose, sinus or kidney signs.', next: 'Urine microscopy, ANCA, tissue.' },
};
const CLUES: { v: T.Clue; l: string }[] = [{ v: 'upper', l: 'Upper lobe' }, { v: 'dependent', l: 'Dependent segment' }, { v: 'periph', l: 'Many, at the edges' }, { v: 'rml', l: 'Middle lobe, lingula' }, { v: 'fluid', l: 'Air-fluid level' }, { v: 'sat', l: 'Small spots around it' }, { v: 'moves', l: 'Ball inside, moves' }, { v: 'acute', l: 'Days of high fever' }, { v: 'slow', l: 'Weeks to months' }, { v: 'smoker', l: 'Heavy smoker' }, { v: 'aspir', l: 'Alcohol, seizures, bad teeth' }, { v: 'born', l: 'Born where TB is common' }, { v: 'ivdu', l: 'Injects drugs, or has a line' }, { v: 'copd', l: 'COPD, bronchiectasis' }, { v: 'sw', l: 'Lived in the Southwest' }, { v: 'kidney', l: 'Sinus disease, red cells in urine' }];
function CavityDifferential() {
  const [wall, setWall] = useState(8); const [cl, setCl] = useState<T.Clue[]>(['upper', 'sat', 'born', 'slow']); const [open, setOpen] = useState<T.Cause | null>(null);
  const rank = useMemo(() => T.cavityRank(cl, wall), [cl, wall]); const max = Math.max(1, rank[0].pts); const id = open ?? rank[0].id; const w = T.wallBand(wall); const tie = rank[0].pts === 0;
  const px = 2.1; const R = 56; const has = (c: T.Clue) => cl.includes(c);
  return (
    <Frame id="cavity-differential" title="A hole in the lung" sub="Set the wall, tap the clues, watch the list reorder." src={['tb-cavity', 'tb-abscess', 'tb-ntm']}>
      <Chips label="Try" items={[{ v: 'tb', l: 'TB' }, { v: 'ab', l: 'Abscess' }, { v: 'ca', l: 'Cancer' }, { v: 'ball', l: 'Aspergilloma' }, { v: 'em', l: 'Emboli' }, { v: 'co', l: 'Valley fever' }]} onPick={(k) => { setOpen(null); const m: Record<string, [number, T.Clue[]]> = { tb: [8, ['upper', 'sat', 'born', 'slow']], ab: [10, ['dependent', 'fluid', 'aspir', 'acute']], ca: [18, ['smoker', 'slow', 'upper']], ball: [4, ['upper', 'moves', 'slow']], em: [5, ['periph', 'ivdu', 'acute']], co: [2, ['sw']] }; setWall(m[k][0]); setCl(m[k][1]); }} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <svg viewBox="0 0 360 170" className="h-auto w-full rounded-xl" role="img" aria-label={`Cavity with a wall of ${wall} mm`}>
            <rect width="360" height="170" fill="hsl(210 10% 14%)" />
            {has('sat') && Array.from({ length: 12 }, (_, i) => <circle key={i} cx={40 + rnd(i + 21) * 280} cy={14 + rnd(i + 55) * 142} r={2.5 + rnd(i) * 3} fill="hsl(0 0% 85%)" fillOpacity=".6" />)}
            <circle cx="180" cy="84" r={R + 12} fill="hsl(0 0% 80%)" fillOpacity={has('acute') ? 0.4 : 0.14} />
            <circle cx="180" cy="84" r={R} fill="hsl(0 0% 86%)" /><circle cx="180" cy="84" r={Math.max(6, R - wall * px)} fill="hsl(210 12% 7%)" />
            {has('fluid') && <g><clipPath id="tb-cav"><circle cx="180" cy="84" r={Math.max(6, R - wall * px)} /></clipPath><rect x="110" y="100" width="140" height="60" fill="hsl(0 0% 74%)" clipPath="url(#tb-cav)" /></g>}
            {has('moves') && <circle cx="180" cy={84 + Math.max(0, R - wall * px) * 0.42} r={Math.max(3, (R - wall * px) * 0.5)} fill="hsl(0 0% 84%)" />}
            {has('periph') && [[34, 40], [328, 60], [318, 134], [46, 130]].map(([x, y]) => <g key={x}><circle cx={x} cy={y} r="12" fill="hsl(0 0% 84%)" /><circle cx={x} cy={y} r="5" fill="hsl(210 12% 7%)" /></g>)}
            <line x1={180 + R - wall * px} x2={180 + R} y1="84" y2="84" stroke={AMBER} strokeWidth="3" /><text x={180 + R + 6} y="88" fontSize="13" fontWeight="700" fill={AMBER}>{wall} mm</text>
          </svg>
          <Slider label="Thickest part of the wall" value={wall} min={1} max={24} unit=" mm" onChange={(v) => { setWall(v); setOpen(null); }} />
          <div className="rounded-xl border p-3 text-sm"><Head>Single cavity on a plain film, wall {w.l}</Head><div className="flex h-5 overflow-hidden rounded text-[11px] font-semibold text-white"><span className="flex items-center justify-center bg-emerald-600" style={{ width: `${w.benign}%` }}>{w.benign}%{w.benign > 25 ? ' benign' : ''}</span><span className="flex items-center justify-center bg-rose-600" style={{ width: `${100 - w.benign}%` }}>{100 - w.benign}%{w.benign < 75 ? ' cancer' : ''}</span></div><p className="mt-1 text-xs text-muted-foreground">{w.n} were not cancer in the original series. The wall suggests; it does not decide.</p></div>
        </div>
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap gap-1.5">{CLUES.map((c) => <button key={c.v} type="button" aria-pressed={has(c.v)} onClick={() => { setCl(has(c.v) ? cl.filter((y) => y !== c.v) : [...cl, c.v]); setOpen(null); }} className={cn('rounded-full border px-2.5 py-1 text-xs font-medium', has(c.v) ? 'border-primary bg-primary/15' : 'hover:bg-muted')}>{c.l}</button>)}</div>
          <div className="grid gap-1 sm:grid-cols-2">{rank.map((r) => <button key={r.id} type="button" onClick={() => setOpen(r.id)} aria-pressed={id === r.id} className={cn('rounded-lg border px-2 py-1 text-left text-xs', id === r.id && 'border-primary bg-primary/10')}><b>{CAUSE[r.id].n}</b><span className="mt-1 block h-1.5 rounded bg-muted"><span className="block h-full rounded" style={{ width: `${(r.pts / max) * 100}%`, background: TEAL }} /></span></button>)}</div>
          <Verdict tone="info" title={tie && !open ? 'Tap a clue to start' : CAUSE[id].n}>{tie && !open ? 'Place, tempo and host narrow the list more than the wall does.' : <>{CAUSE[id].tell} <b>Next:</b> {CAUSE[id].next}</>}</Verdict>
          <Note tone="warn" title="Before anything else">An upper-lobe cavity goes into airborne precautions until TB is excluded, whatever leads the list. The bar weights are a teaching aid.</Note>
        </div>
      </div>
    </Frame>
  );
}

export const TOOLS_TB: Record<string, () => ReactElement> = {
  'tst-reader': () => <TstReader />,
  'igra-reader': () => <IgraReader />,
  'tbi-regimen': () => <TbiRegimen />,
  'progress-risk': () => <ProgressRisk />,
  'tb-spectrum': () => <TbSpectrum />,
  'tb-regimen': () => <TbRegimen />,
  'tb-toxicity': () => <TbToxicity />,
  'cxr-tb': () => <CxrTb />,
  'tb-isolation': () => <TbIsolation />,
  'ntm-criteria': () => <NtmCriteria />,
  'fungus-finder': () => <FungusFinder />,
  'abpa-check': () => <AbpaCheck />,
  'cavity-differential': () => <CavityDifferential />,
};
