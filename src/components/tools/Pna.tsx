/* eslint-disable react-refresh/only-export-components */
import { useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Segmented, Slider, Toggle, Verdict } from '@/components/ui/Controls';
import { Plot } from '@/components/ui/Plot';
import { pathOf } from '@/lib/plot';
import { cn } from '@/lib/utils';
import {
  BUGS, CURB_MORT, PSI_MORT, RECOVERY, SEASON, capRegimen, capSite, classifyPna, coverOf, coverage, covid, curb65, hapvap, paxlovid, pjp, pjpPred, psi,
  severe2007, shots, stability, stopDay, vae, vancAuc, virusPlan,
  type CapIn, type CapPatient, type DayObs, type HapIn, type O2, type Risk, type Say, type ScoreItem, type Tier, type VaeIn, type Virus, type VirusIn, type Who,
} from '@/lib/clinical/pna';
import { Frame, Stat } from './Frame';

/* ───────────── small shared pieces */
const FG = 'hsl(var(--foreground))';
const GREEN = 'hsl(145 60% 42%)';
const AMBER = 'hsl(38 90% 48%)';
const RED = 'hsl(350 75% 52%)';
const BLUE = 'hsl(210 75% 52%)';
const MUTE = 'hsl(var(--muted-foreground))';

function Presets({ items, onPick, label = 'Try' }: { items: { l: string; on: () => void }[]; onPick?: (k: number) => void; label?: string }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-muted-foreground">{label}:</span>
      {items.map((p, k) => (
        <button key={p.l} type="button" onClick={() => { p.on(); onPick?.(k); }} className="rounded-full border px-2.5 py-1 text-xs font-medium hover:bg-muted">{p.l}</button>
      ))}
    </div>
  );
}
function Panel({ title, children, className }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0 rounded-xl border p-3', className)}>
      {title && <div className="mb-2 text-sm font-semibold">{title}</div>}
      {children}
    </div>
  );
}
function Items({ items, points = true }: { items: ScoreItem[]; points?: boolean }) {
  return (
    <ul className="space-y-1 text-sm">
      {items.map((i) => (
        <li key={i.label} className={cn('flex items-start justify-between gap-2 rounded-lg px-2 py-0.5', i.on ? 'bg-amber-500/15 font-medium' : 'text-muted-foreground')}>
          <span className="flex min-w-0 items-start gap-1.5"><span aria-hidden className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', i.on ? 'bg-amber-500' : 'bg-muted-foreground/30')} />{i.label}</span>
          {points && <span className="shrink-0 tabular-nums">{i.on ? `+${i.pts}` : '0'}</span>}
        </li>
      ))}
    </ul>
  );
}
const List = ({ items }: { items: string[] }) => <ul className="list-disc space-y-1 pl-4 text-sm">{items.map((x) => <li key={x}>{x}</li>)}</ul>;

/* ═════════════ 1. CAP severity: three tools on one patient */
const P0: CapPatient = { age: 72, female: false, nursingHome: false, cancer: false, liver: false, hf: true, stroke: false, renal: false, confusion: true, rr: 32, sbp: 104, dbp: 58, temp: 38.9, hr: 118, ph: 7.38, bun: 34, na: 134, glucose: 160, hct: 38, pao2: 56, fio2: 0.21, effusion: false, multilobar: false, wbc: 15, plt: 210, fluids: false, vaso: false, vent: false };
const WELL: CapPatient = { ...P0, age: 45, hf: false, confusion: false, rr: 20, sbp: 124, dbp: 76, temp: 38.4, hr: 96, bun: 13, na: 138, glucose: 105, hct: 42, pao2: 74, wbc: 13 };
const CAP_PRESETS: { l: string; p: CapPatient }[] = [
  { l: '72, confused', p: P0 },
  { l: '28, blue but "low risk"', p: { ...WELL, age: 28, rr: 28, hr: 112, pao2: 50, multilobar: true } },
  { l: '63, multilobar', p: { ...WELL, age: 63, rr: 34, sbp: 102, dbp: 64, hr: 116, bun: 26, pao2: 76, fio2: 0.4, multilobar: true } },
  { l: '45, looks well', p: WELL },
  { l: '80, well but old', p: { ...WELL, age: 80, rr: 22, bun: 18, pao2: 66 } },
];
const SITE = {
  icu: { tone: 'stop' as const, t: 'ICU now' },
  step: { tone: 'stop' as const, t: 'Severe CAP: high-dependency or ICU bed' },
  ward: { tone: 'warn' as const, t: 'Admit to the ward' },
  home: { tone: 'ok' as const, t: 'Treat at home' },
};
const PSI_CLASS = ['I', 'II', 'III', 'IV', 'V'];

function CapSeverity() {
  const [p, setP] = useState<CapPatient>(P0);
  const set = <K extends keyof CapPatient>(k: K, v: CapPatient[K]) => setP((o) => ({ ...o, [k]: v }));
  const c = curb65(p); const f = psi(p); const s = severe2007(p); const site = capSite(p);
  const bands = [{ to: 70, l: 'II', h: 145 }, { to: 90, l: 'III', h: 80 }, { to: 130, l: 'IV', h: 38 }, { to: 220, l: 'V', h: 350 }];
  const px = (v: number) => 10 + (Math.min(220, Math.max(0, v)) / 220) * 340;
  const tog: { k: keyof CapPatient; l: string }[] = [
    { k: 'confusion', l: 'New confusion' }, { k: 'multilobar', l: 'More than one lobe' }, { k: 'effusion', l: 'Pleural effusion' }, { k: 'fluids', l: 'Needs aggressive fluids' },
    { k: 'vaso', l: 'On a vasopressor' }, { k: 'vent', l: 'On a ventilator' }, { k: 'female', l: 'Female' }, { k: 'nursingHome', l: 'Nursing home' },
    { k: 'cancer', l: 'Cancer' }, { k: 'liver', l: 'Liver disease' }, { k: 'hf', l: 'Heart failure' }, { k: 'stroke', l: 'Stroke' }, { k: 'renal', l: 'Kidney disease' },
  ];
  return (
    <Frame id="cap-severity" title="One patient, three severity tools" sub="CURB-65 and PSI predict death. The 2007 criteria decide who needs an ICU." src={['pn-lim2003', 'pn-curb-rep', 'pn-fine1997', 'pn-psi-msd', 'pn-ats2019']}>
      <Presets items={CAP_PRESETS.map((x) => ({ l: x.l, on: () => setP(x.p) }))} label="Patients" />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.25fr]">
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            <Slider label="Age" value={p.age} min={18} max={100} unit=" y" onChange={(v) => set('age', v)} />
            <Slider label="Resp. rate" value={p.rr} min={10} max={50} unit="/min" onChange={(v) => set('rr', v)} />
            <Slider label="Systolic BP" value={p.sbp} min={60} max={200} onChange={(v) => setP((o) => ({ ...o, sbp: v, dbp: Math.min(o.dbp, v - 10) }))} />
            <Slider label="Diastolic BP" value={p.dbp} min={30} max={110} onChange={(v) => setP((o) => ({ ...o, dbp: Math.min(v, o.sbp - 10) }))} />
            <Slider label="Heart rate" value={p.hr} min={50} max={180} unit="/min" onChange={(v) => set('hr', v)} />
            <Slider label="Temperature" value={p.temp} min={33} max={41.5} step={0.1} unit=" °C" onChange={(v) => set('temp', v)} />
            <Slider label="BUN" value={p.bun} min={5} max={100} unit=" mg/dL" hint={`${(p.bun * 0.357).toFixed(1)} mmol/L`} onChange={(v) => set('bun', v)} />
            <Slider label="PaO₂" value={p.pao2} min={35} max={150} unit=" mmHg" onChange={(v) => set('pao2', v)} />
            <Slider label="FiO₂" value={p.fio2} min={0.21} max={1} step={0.01} hint={`P/F ${Math.round(s.pf)}`} onChange={(v) => set('fio2', v)} />
            <Slider label="WBC" value={p.wbc} min={1} max={40} unit=" x10³" onChange={(v) => set('wbc', v)} />
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {tog.map((t) => <Toggle key={t.k} label={t.l} on={p[t.k] as boolean} onChange={(v) => setP((o) => ({ ...o, [t.k]: v }))} />)}
          </div>
          <details className="rounded-xl border p-3 text-sm">
            <summary className="cursor-pointer font-medium">More labs (PSI and platelets)</summary>
            <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
              <Slider label="Arterial pH" value={p.ph} min={6.9} max={7.6} step={0.01} onChange={(v) => set('ph', v)} />
              <Slider label="Sodium" value={p.na} min={110} max={155} onChange={(v) => set('na', v)} />
              <Slider label="Glucose" value={p.glucose} min={50} max={600} step={5} unit=" mg/dL" onChange={(v) => set('glucose', v)} />
              <Slider label="Hematocrit" value={p.hct} min={15} max={55} unit="%" onChange={(v) => set('hct', v)} />
              <Slider label="Platelets" value={p.plt} min={20} max={600} step={10} unit=" x10³" onChange={(v) => set('plt', v)} />
            </div>
          </details>
        </div>
        <div className="min-w-0 space-y-3">
          <Verdict tone={SITE[site.site].tone} title={SITE[site.site].t}><ul className="space-y-1">{site.why.map((w) => <li key={w}>{w}</li>)}</ul></Verdict>
          <Panel title={<>CURB-65: {c.total} of 5, 30-day mortality {c.mort}%</>}>
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
              <Items items={c.items} />
              <Plot w={260} h={170} x={[-0.5, 5.5]} y={[0, 60]} xTicks={[0, 1, 2, 3, 4, 5]} yTicks={[0, 20, 40, 60]} xLabel="CURB-65 score" yLabel="30-day deaths, %" title="Thirty-day mortality by CURB-65 score">
                {(sx, sy) => CURB_MORT.map((m, k) => (
                  <g key={k}>
                    <rect x={sx(k) - 12} width={24} y={sy(m)} height={Math.max(1, sy(0) - sy(m))} rx={3} fill={k === c.total ? RED : MUTE} fillOpacity={k === c.total ? 0.95 : 0.35} />
                    <text x={sx(k)} y={sy(m) - 4} fontSize={9} textAnchor="middle" fill="currentColor" fontWeight={k === c.total ? 700 : 400}>{m}</text>
                  </g>
                ))}
              </Plot>
            </div>
          </Panel>
          <Panel title={<>PSI: {f.classOne ? 'class I (no points needed)' : `${f.total} points, class ${PSI_CLASS[f.cls - 1]}`}, mortality {f.mort}</>}>
            <svg viewBox="0 0 360 62" className="h-auto w-full" role="img" aria-label={`PSI ruler, ${f.total} points`}>
              {bands.map((b, k) => { const from = k ? bands[k - 1].to : 0; return (
                <g key={b.l}>
                  <rect x={px(from)} y={24} width={px(b.to) - px(from)} height={16} fill={`hsl(${b.h} 65% 50%)`} fillOpacity={0.45} />
                  <text x={(px(from) + px(b.to)) / 2} y={36} fontSize={10} textAnchor="middle" fill="currentColor">{b.l}</text>
                  {k < 3 && <text x={px(b.to)} y={54} fontSize={9} textAnchor="middle" fill="currentColor">{b.to}</text>}
                </g>); })}
              <path d={`M${px(f.total)},22 l-6,-10 h12 z`} fill={RED} />
              <text x={Math.min(330, Math.max(24, px(f.total)))} y={9} fontSize={10} fontWeight={700} textAnchor="middle" fill="currentColor">{f.total}</text>
            </svg>
            <div className="mt-1 text-xs text-muted-foreground">Counted: {f.items.filter((i) => i.on).map((i) => `${i.label} (${i.pts})`).join(', ')}.</div>
            <div className="mt-1 text-xs text-muted-foreground">Class mortality I to V: {PSI_MORT.join(', ')}.</div>
          </Panel>
          <Panel title={<>2007 severe CAP: {s.nMaj} major, {s.nMin} of 9 minor{s.severe ? ' = severe' : ' = not severe'}</>}>
            <Items items={[...s.major, ...s.minor]} points={false} />
          </Panel>
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════ 2. Chest X-ray patterns and the silhouette sign */
type Lobe = 'RUL' | 'RML' | 'RLL' | 'LUL' | 'LIN' | 'LLL';
const LOBES: { id: Lobe; name: string; border: string; loses: string; tip: string }[] = [
  { id: 'RUL', name: 'Right upper lobe', border: 'none of the four', loses: 'Upper right mediastinal edge only', tip: 'The horizontal fissure gives a sharp, straight lower edge.' },
  { id: 'RML', name: 'Right middle lobe', border: 'rhb', loses: 'Right heart border', tip: 'The right diaphragm stays sharp. On the lateral view it is a thin wedge over the heart.' },
  { id: 'RLL', name: 'Right lower lobe', border: 'rd', loses: 'Right hemidiaphragm', tip: 'The right heart border stays sharp, unless the medial basal segment is involved.' },
  { id: 'LUL', name: 'Left upper lobe (upper division)', border: 'knob', loses: 'Aortic knob and upper left mediastinum', tip: 'Often a hazy veil without a sharp lower edge: the left lung has no horizontal fissure.' },
  { id: 'LIN', name: 'Lingula', border: 'lhb', loses: 'Left heart border', tip: 'The lingula is the left lung’s middle lobe. The left diaphragm stays sharp.' },
  { id: 'LLL', name: 'Left lower lobe', border: 'ld', loses: 'Left hemidiaphragm and descending aorta', tip: 'It hides behind the heart. Always look through the heart shadow.' },
];
const LOBE_PATH: Record<Lobe, string> = {
  RUL: 'M150 62 C112 50 74 88 61 148 L150 152 Z',
  RML: 'M152 156 L64 160 C76 198 108 240 152 264 Z',
  RLL: 'M54 176 C47 215 46 250 50 276 C80 249 124 247 150 266 C116 242 90 212 78 176 Z',
  LUL: 'M212 62 C250 50 288 88 301 146 L214 156 Z',
  LIN: 'M212 162 L302 168 C303 204 290 240 270 266 C262 222 238 186 212 162 Z',
  LLL: 'M206 176 C246 200 292 196 306 206 C314 244 314 268 311 286 C285 260 240 262 214 280 L206 268 Z',
};
type Pattern = 'lobar' | 'broncho' | 'inter' | 'cavity' | 'effusion';
const PATTERNS: { v: Pattern; l: string; see: string; think: string; trap: string }[] = [
  { v: 'lobar', l: 'Lobar', see: 'A dense, uniform opacity that stops at a fissure, with black air bronchograms inside.', think: 'Pneumococcus first. Legionella and Klebsiella can look the same.', trap: 'Collapse also whitens a lobe, but it pulls the fissure and mediastinum toward it. Consolidation keeps its volume.' },
  { v: 'broncho', l: 'Bronchopneumonia', see: 'Patchy, ill-defined opacities around the airways, often in both lower zones.', think: 'S. aureus, H. influenzae, gram-negatives, aspiration.', trap: 'Patches that fuse can mimic a lobar pneumonia or edema.' },
  { v: 'inter', l: 'Interstitial', see: 'Fine lines and haze in both lungs, no clear lobe, no air bronchograms.', think: 'Viruses, Mycoplasma, and Pneumocystis when it is perihilar.', trap: 'Early PJP can have a normal film. So can heart failure look like this: check the heart size and the history.' },
  { v: 'cavity', l: 'Cavity', see: 'A ring with a wall and a flat air-fluid level.', think: 'Lung abscess (aspiration), S. aureus, gram-negatives, tuberculosis, cancer.', trap: 'An apical cavity is tuberculosis until sputum says otherwise: isolate first.' },
  { v: 'effusion', l: 'Effusion', see: 'White base with a curved upper edge that climbs the chest wall. The costophrenic angle is gone.', think: 'Parapneumonic effusion or empyema.', trap: 'It hides the pneumonia under it. Scan with ultrasound and tap it if it is more than small.' },
];
const BLOBS: [number, number, number][] = [[84, 214, 15], [104, 236, 13], [72, 240, 12], [122, 218, 10], [96, 192, 9], [282, 222, 14], [262, 244, 11], [292, 250, 13], [250, 216, 9], [276, 196, 8]];

function Film({ lobe, pattern, clue, pick, onPick, label }: { lobe: Lobe | null; pattern: Pattern; clue: boolean; pick?: Lobe | null; onPick?: (l: Lobe) => void; label: string }) {
  const lost = pattern === 'lobar' && lobe ? LOBES.find((x) => x.id === lobe)?.border : pattern === 'effusion' ? 'rd' : '';
  const line = (id: string, d: string) => (
    <g key={id}>
      <path d={d} fill="none" stroke="#e8edf2" strokeWidth={2.4} strokeOpacity={lost === id ? 0 : 0.9} />
      {clue && lost === id && <path d={d} fill="none" stroke="hsl(45 95% 60%)" strokeWidth={2.4} strokeDasharray="4 4" />}
    </g>
  );
  const lines: ReactNode[] = [];
  if (pattern === 'inter') {
    for (let k = 0; k < 34; k += 1) {
      const left = k % 2 === 0; const a = (k * 37) % 100; const b = (k * 61) % 100;
      const x = left ? 74 + a * 0.68 : 228 + a * 0.66; const y = 100 + b * 1.45;
      lines.push(<path key={k} d={`M${x} ${y} q${left ? -8 : 8} ${6 + (k % 5)} ${left ? -4 : 4} ${16 + (k % 7)} M${x - 6} ${y + 6} l14 ${k % 3 ? 3 : -4}`} stroke="#dfe6ec" strokeWidth={1.1} strokeOpacity={0.55} fill="none" />);
    }
  }
  return (
    <svg viewBox="0 0 360 330" className="h-auto w-full rounded-xl" role="img" aria-label={label}>
      <defs>
        <filter id="pn-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" /></filter>
        <clipPath id="pn-lungs"><path d="M150 60 C110 48 72 88 58 150 C47 205 45 250 50 276 C80 249 124 247 150 266 Z M210 60 C250 48 290 88 302 150 C314 205 316 250 312 288 C285 261 240 262 212 282 Z" /></clipPath>
      </defs>
      <rect width={360} height={330} rx={12} fill="#1b2026" />
      <path d="M40 330 C28 220 34 110 92 44 C130 22 230 22 268 44 C326 110 332 220 320 330 Z" fill="#59636d" />
      <path d="M150 60 C110 48 72 88 58 150 C47 205 45 250 50 276 C80 249 124 247 150 266 Z" fill="#12161a" />
      <path d="M210 60 C250 48 290 88 302 150 C314 205 316 250 312 288 C285 261 240 262 212 282 Z" fill="#12161a" />
      {[0, 1, 2, 3, 4, 5].map((k) => (
        <g key={k} stroke="#9aa5af" strokeOpacity={0.28} strokeWidth={5} fill="none">
          <path d={`M168 ${72 + k * 30} C120 ${60 + k * 32} 74 ${84 + k * 34} 52 ${128 + k * 33}`} />
          <path d={`M192 ${72 + k * 30} C240 ${60 + k * 32} 286 ${84 + k * 34} 308 ${128 + k * 33}`} />
        </g>
      ))}
      <path d="M172 34 h16 v290 h-16 z" fill="#aab4bd" fillOpacity={0.5} />
      <path d="M174 30 h12 v78 h-12 z" fill="#0c0f12" fillOpacity={0.75} />
      <path d="M150 172 C136 200 138 244 152 270 C190 292 244 290 270 268 C264 222 238 184 212 160 C196 150 164 152 150 172 Z" fill="#c2cad1" fillOpacity={0.8} />
      <circle cx={208} cy={122} r={14} fill="#c2cad1" fillOpacity={0.75} />
      <path d="M50 276 C80 249 124 247 150 266 L150 330 L42 330 Z" fill="#b2bbc3" fillOpacity={0.85} />
      <path d="M312 288 C285 261 240 262 212 282 L212 330 L320 330 Z" fill="#b2bbc3" fillOpacity={0.85} />
      <circle cx={262} cy={286} r={13} fill="#12161a" fillOpacity={0.55} />
      <g clipPath="url(#pn-lungs)">
        {pattern === 'lobar' && lobe && <path d={LOBE_PATH[lobe]} fill="#dbe2e8" fillOpacity={0.88} filter="url(#pn-soft)" />}
        {pattern === 'broncho' && BLOBS.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#dbe2e8" fillOpacity={0.62} filter="url(#pn-soft)" />)}
        {pattern === 'inter' && <><ellipse cx={125} cy={170} rx={36} ry={60} fill="#dbe2e8" fillOpacity={0.16} filter="url(#pn-soft)" /><ellipse cx={240} cy={170} rx={36} ry={60} fill="#dbe2e8" fillOpacity={0.16} filter="url(#pn-soft)" />{lines}</>}
        {pattern === 'effusion' && <path d="M44 176 C56 214 88 232 152 238 L152 300 L40 300 Z" fill="#dbe2e8" fillOpacity={0.93} filter="url(#pn-soft)" />}
      </g>
      {pattern === 'lobar' && lobe && (lobe === 'RUL' || lobe === 'RLL' || lobe === 'LLL' || lobe === 'LUL') && (
        <path d={lobe === 'RUL' ? 'M140 112 l-24 -8 m10 4 l-10 12 m-4 -14 l-14 -6' : lobe === 'RLL' ? 'M104 204 l-14 16 m6 -8 l-14 2 m6 8 l-6 16' : lobe === 'LUL' ? 'M222 112 l24 -8 m-10 4 l10 12 m4 -14 l14 -6' : 'M250 214 l12 18 m-6 -10 l16 4 m-10 6 l6 16'} stroke="#12161a" strokeWidth={3} strokeLinecap="round" fill="none" strokeOpacity={0.75} />
      )}
      {pattern === 'cavity' && (
        <g>
          <circle cx={100} cy={128} r={24} fill="#12161a" stroke="#dbe2e8" strokeWidth={8} strokeOpacity={0.9} />
          <path d="M77 134 H123 A24 24 0 0 1 77 134 Z" fill="#dbe2e8" fillOpacity={0.9} />
        </g>
      )}
      {line('rhb', 'M150 172 C137 200 139 242 151 264')}
      {line('lhb', 'M214 162 C239 186 263 222 269 264')}
      {line('rd', 'M50 276 C80 249 124 247 150 266')}
      {line('ld', 'M312 288 C285 261 240 262 214 281')}
      {clue && lost === 'ld' && <path d="M201 140 V262" stroke="hsl(45 95% 60%)" strokeWidth={2} strokeDasharray="4 4" />}
      {lost !== 'ld' && <path d="M201 140 V262" stroke="#e8edf2" strokeWidth={1.6} strokeOpacity={0.6} />}
      {clue && lost === 'knob' && <circle cx={208} cy={122} r={15} fill="none" stroke="hsl(45 95% 60%)" strokeWidth={2.2} strokeDasharray="4 4" />}
      {onPick && LOBES.map((l) => (
        <path key={l.id} d={LOBE_PATH[l.id]} fill="hsl(200 90% 60%)" fillOpacity={pick === l.id ? 0.22 : 0.001} stroke={pick === l.id ? 'hsl(200 90% 65%)' : 'none'} strokeWidth={1.5} className="cursor-pointer" onClick={() => onPick(l.id)} />
      ))}
      <text x={14} y={24} fontSize={13} fontWeight={700} fill="#e8edf2">R</text>
      <text x={338} y={24} fontSize={13} fontWeight={700} fill="#e8edf2">L</text>
    </svg>
  );
}
function Lateral({ lobe }: { lobe: Lobe }) {
  const right = lobe[0] === 'R';
  const P: Record<Lobe, string> = {
    RUL: 'M92 18 C60 22 40 50 34 92 L88 92 L112 62 C116 44 108 24 92 18 Z', RML: 'M34 92 L88 92 L52 168 C40 160 30 128 34 92 Z', RLL: 'M112 62 C130 92 134 140 128 178 C104 160 76 160 52 168 L88 92 Z',
    LUL: 'M92 18 C60 22 38 54 34 100 L84 106 L112 62 C116 44 108 24 92 18 Z', LIN: 'M34 100 L84 106 L52 168 C40 160 30 132 34 100 Z', LLL: 'M112 62 C130 92 134 140 128 178 C104 160 76 160 52 168 L84 106 Z',
  };
  const set = (right ? ['RUL', 'RML', 'RLL'] : ['LUL', 'LIN', 'LLL']) as Lobe[];
  return (
    <svg viewBox="0 0 160 200" className="h-auto w-full max-w-[180px]" role="img" aria-label={`Side view: ${LOBES.find((l) => l.id === lobe)?.name}`}>
      {set.map((l) => <path key={l} d={P[l]} fill={l === lobe ? AMBER : 'currentColor'} fillOpacity={l === lobe ? 0.6 : 0.08} stroke="currentColor" strokeWidth={1.4} />)}
      <text x={6} y={110} fontSize={10} fill="currentColor">front</text>
      <text x={134} y={110} fontSize={10} fill="currentColor">back</text>
      <text x={80} y={195} fontSize={10} textAnchor="middle" fill="currentColor">{right ? 'right lung, side view' : 'left lung, side view'}</text>
    </svg>
  );
}
const QUIZ: Lobe[] = ['RML', 'LLL', 'RUL', 'LIN', 'RLL', 'LUL'];
function CxrPatterns() {
  const [mode, setMode] = useState<'learn' | 'quiz'>('learn');
  const [pattern, setPattern] = useState<Pattern>('lobar');
  const [lobe, setLobe] = useState<Lobe>('RML');
  const [clue, setClue] = useState(true);
  const [q, setQ] = useState(0);
  const [ans, setAns] = useState<Lobe | null>(null);
  const [score, setScore] = useState(0);
  const P = PATTERNS.find((x) => x.v === pattern) ?? PATTERNS[0];
  const L = LOBES.find((x) => x.id === lobe) ?? LOBES[0];
  const target = QUIZ[q % QUIZ.length];
  const T = LOBES.find((x) => x.id === target) ?? LOBES[0];
  const answer = (l: Lobe) => { if (ans) return; setAns(l); if (l === target) setScore((x) => x + 1); };
  const done = q >= QUIZ.length;
  return (
    <Frame id="cxr-patterns" title="Read the film: which border went missing?" sub="Two things of the same density that touch lose the line between them (silhouette sign)." src={['pn-silhouette', 'pn-aspiration', 'pn-pjp-oi']}>
      <Segmented value={mode} onChange={(v) => { setMode(v); setQ(0); setAns(null); setScore(0); }} options={[{ v: 'learn', l: 'Learn' }, { v: 'quiz', l: 'Find the lobe' }]} label="Mode" />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="mx-auto w-full min-w-0 max-w-md">
          {mode === 'learn'
            ? <Film lobe={lobe} pattern={pattern} clue={clue} pick={pattern === 'lobar' ? lobe : null} onPick={pattern === 'lobar' ? setLobe : undefined} label={`Chest X-ray schematic: ${P.l}${pattern === 'lobar' ? `, ${L.name}` : ''}`} />
            : <Film lobe={done ? null : target} pattern="lobar" clue={!!ans} label="Quiz film: find the consolidated lobe" />}
          <p className="mt-1 text-xs text-muted-foreground">Schematic. The patient’s right is on your left.</p>
        </div>
        <div className="min-w-0 space-y-3">
          {mode === 'learn' ? (
            <>
              <Segmented value={pattern} onChange={setPattern} options={PATTERNS.map((x) => ({ v: x.v, l: x.l }))} label="Pattern" />
              <Panel title={P.l}>
                <dl className="space-y-1.5 text-sm">
                  <div><dt className="inline font-semibold">You see: </dt><dd className="inline">{P.see}</dd></div>
                  <div><dt className="inline font-semibold">Think of: </dt><dd className="inline">{P.think}</dd></div>
                  <div><dt className="inline font-semibold">Trap: </dt><dd className="inline">{P.trap}</dd></div>
                </dl>
              </Panel>
              {pattern === 'lobar' && (
                <>
                  <div className="flex flex-wrap gap-1.5">{LOBES.map((l) => <button key={l.id} type="button" aria-pressed={lobe === l.id} onClick={() => setLobe(l.id)} className={cn('rounded-lg border px-2.5 py-1.5 text-xs font-medium', lobe === l.id ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>{l.id === 'LIN' ? 'Lingula' : l.id}</button>)}</div>
                  <div className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-xl border p-3" aria-live="polite">
                    <div className="text-sm"><div className="font-semibold">{L.name}</div><div className="mt-1"><b>Erased:</b> {L.loses}.</div><div className="mt-1 text-muted-foreground">{L.tip}</div></div>
                    <div className="w-28 sm:w-36"><Lateral lobe={lobe} /></div>
                  </div>
                  <Toggle label="Mark the lost border" on={clue} onChange={setClue} />
                </>
              )}
            </>
          ) : done ? (
            <Verdict tone={score >= 5 ? 'ok' : 'warn'} title={`${score} of ${QUIZ.length} right`}>
              <p>Right heart: middle lobe. Left heart: lingula. Right diaphragm: right lower. Left diaphragm or aorta: left lower.</p>
              <Button variant="outline" className="mt-2" onClick={() => { setQ(0); setAns(null); setScore(0); }}><RotateCcw className="h-4 w-4" /> Again</Button>
            </Verdict>
          ) : (
            <>
              <div className="flex justify-between text-sm"><span>Film {q + 1} of {QUIZ.length}: where is the consolidation?</span><span className="tabular-nums">{score} right</span></div>
              <div className="grid grid-cols-2 gap-2">
                {LOBES.map((l) => <button key={l.id} type="button" disabled={!!ans} onClick={() => answer(l.id)} className={cn('rounded-xl border p-2 text-left text-sm', !ans && 'hover:bg-muted', ans && l.id === target && 'border-emerald-500 bg-emerald-500/10', ans === l.id && l.id !== target && 'border-rose-500 bg-rose-500/10')}>{l.name}</button>)}
              </div>
              {ans && <Verdict tone={ans === target ? 'ok' : 'stop'} title={ans === target ? `Right: ${T.name}` : `It is the ${T.name.toLowerCase()}`}>Erased: {T.loses.toLowerCase()}. {T.tip}<div className="mt-2"><Button onClick={() => { setQ(q + 1); setAns(null); }}>{q + 1 === QUIZ.length ? 'Score' : 'Next film'}</Button></div></Verdict>}
            </>
          )}
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════ 3. CAP regimen builder with spectrum map and duration clock */
const C0: CapIn = { who: 'adult', setting: 'ward', comorbid: true, mrsa: 'none', psa: 'none', allergy: 'none', qt: false, macrolideLow: false, weight: 20, ageY: 6, immunized: true, atypical: false };
const CAP_CASES: { l: string; v: CapIn }[] = [
  { l: 'Healthy adult, home', v: { ...C0, setting: 'outpt', comorbid: false } },
  { l: 'Diabetes, home', v: { ...C0, setting: 'outpt' } },
  { l: 'Ward, long QT', v: { ...C0, qt: true } },
  { l: 'ICU, grew MRSA before', v: { ...C0, setting: 'severe', mrsa: 'prior' } },
  { l: 'Child 20 kg, home', v: { ...C0, who: 'child', setting: 'outpt' } },
  { l: 'Child, not immunized, admitted', v: { ...C0, who: 'child', immunized: false, weight: 12, ageY: 2 } },
];
const RISK: { v: Risk; l: string }[] = [{ v: 'none', l: 'None' }, { v: 'hosp', l: 'Hospital + IV antibiotics <90 d' }, { v: 'prior', l: 'Grown before' }];
const COVER_TXT = ['no activity', 'partial, or resistance is common', 'usually active'];

function DurationClock({ minDays, severe, child }: { minDays: number; severe: boolean; child: boolean }) {
  const [day, setDay] = useState(3);
  const [stable, setStable] = useState(true);
  const seg = (k: number, r1: number, r2: number) => {
    const a0 = (k / 10) * 2 * Math.PI - Math.PI / 2 + 0.03; const a1 = ((k + 1) / 10) * 2 * Math.PI - Math.PI / 2 - 0.03;
    const pt = (r: number, a: number) => `${(80 + r * Math.cos(a)).toFixed(1)} ${(80 + r * Math.sin(a)).toFixed(1)}`;
    return `M${pt(r1, a0)} L${pt(r2, a0)} A${r2} ${r2} 0 0 1 ${pt(r2, a1)} L${pt(r1, a1)} A${r1} ${r1} 0 0 0 ${pt(r1, a0)} Z`;
  };
  const stop = day >= minDays && stable;
  const mid = child && !severe ? 'Finish the 5-day course while the child improves.' : `Minimum ${minDays} days.`;
  return (
    <div className="grid items-center gap-3 sm:grid-cols-[150px_1fr]">
      <svg viewBox="0 0 160 160" className="mx-auto h-auto w-full max-w-[150px]" role="img" aria-label={`Day ${day} of treatment, minimum ${minDays}`}>
        {Array.from({ length: 10 }, (_, k) => (
          <path key={k} d={seg(k, 48, 72)} fill={k < minDays ? BLUE : MUTE} fillOpacity={k < day ? 0.95 : k < minDays ? 0.3 : 0.15} stroke={k + 1 === minDays ? AMBER : 'none'} strokeWidth={2.5} />
        ))}
        <text x={80} y={76} textAnchor="middle" fontSize={12} fill="currentColor">day</text>
        <text x={80} y={100} textAnchor="middle" fontSize={26} fontWeight={700} fill="currentColor">{day}</text>
      </svg>
      <div className="min-w-0 space-y-2">
        <Slider label="Day of treatment" value={day} min={1} max={10} onChange={setDay} />
        <Toggle label={child ? 'Improving: no fever, eating, breathing easily' : 'Clinically stable (all seven criteria)'} on={stable} onChange={setStable} />
        <Verdict tone={stop ? 'ok' : stable ? 'info' : 'warn'} title={stop ? 'Stop antibiotics' : stable ? 'Keep going: under the minimum' : day >= 3 ? 'Not stable: look for a reason' : 'Continue'}>
          {stop ? (severe ? 'Stable and past the floor for severe disease.' : 'Stable and past the minimum. More days add harm, not cure.') : stable ? mid : day >= 3 ? 'Think of empyema, abscess, a resistant or unusual organism, or a wrong diagnosis. Do not just add days.' : 'Reassess every day. Most patients turn by day 3.'}
        </Verdict>
      </div>
    </div>
  );
}

function CapRegimen() {
  const [v, setV] = useState<CapIn>(C0);
  const [focus, setFocus] = useState<string | null>(null);
  const set = (o: Partial<CapIn>) => { setV((x) => ({ ...x, ...o })); setFocus(null); };
  const r = useMemo(() => capRegimen(v), [v]);
  const keys = r.drugs.map((d) => d.key);
  const cov = coverage(keys);
  const child = v.who === 'child';
  const shown = focus && keys.includes(focus) ? focus : null;
  return (
    <Frame id="cap-regimen" title="Build the CAP regimen" sub="Change the patient and watch the drugs, the bugs they reach and the clock change." src={['pn-ats2019', 'pn-ats2025', 'pn-capecod', 'pn-ers2023', 'pn-pids2011', 'pn-afp2012', 'pn-scoutcap', 'pn-vanc2020']}>
      <Presets items={CAP_CASES.map((x) => ({ l: x.l, on: () => { setV(x.v); setFocus(null); } }))} label="Patients" />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.35fr]">
        <div className="min-w-0 space-y-3">
          <Segmented value={v.who} onChange={(x) => set({ who: x })} options={[{ v: 'adult', l: 'Adult' }, { v: 'child', l: 'Child' }]} label="Who" />
          <Segmented value={v.setting} onChange={(x) => set({ setting: x })} options={[{ v: 'outpt', l: 'Home' }, { v: 'ward', l: 'Ward' }, { v: 'severe', l: child ? 'ICU / severe' : 'Severe CAP' }]} label="Setting" />
          <Segmented value={v.allergy} onChange={(x) => set({ allergy: x })} options={[{ v: 'none', l: 'None' }, { v: 'mild', l: 'Mild rash' }, { v: 'severe', l: 'Anaphylaxis, SJS' }]} label="Penicillin allergy" />
          <Segmented value={v.mrsa} onChange={(x) => set({ mrsa: x })} options={RISK} label="MRSA risk" />
          {!child && <Segmented value={v.psa} onChange={(x) => set({ psa: x })} options={RISK} label="Pseudomonas risk" />}
          {child ? (
            <>
              <Slider label="Weight" value={v.weight} min={4} max={70} unit=" kg" onChange={(x) => set({ weight: x })} />
              <Slider label="Age" value={v.ageY} min={1} max={17} unit=" y" onChange={(x) => set({ ageY: x })} />
              <div className="grid gap-1.5 sm:grid-cols-2">
                <Toggle label="Fully immunized" on={v.immunized} onChange={(x) => set({ immunized: x })} hint="Hib and pneumococcus" />
                <Toggle label="Atypical picture" on={v.atypical} onChange={(x) => set({ atypical: x })} hint="Slow onset, wheeze" />
              </div>
            </>
          ) : (
            <div className="grid gap-1.5 sm:grid-cols-2">
              <Toggle label="Comorbidity" on={v.comorbid} onChange={(x) => set({ comorbid: x })} hint="Heart, lung, liver, kidney, diabetes, cancer, alcohol, asplenia" />
              <Toggle label="Long QT" on={v.qt} onChange={(x) => set({ qt: x })} hint="Avoid macrolides and fluoroquinolones" />
              <Toggle label="Macrolide resistance <25%" on={v.macrolideLow} onChange={(x) => set({ macrolideLow: x })} hint="Local pneumococcus" />
            </div>
          )}
        </div>
        <div className="min-w-0 space-y-3">
          <Panel title={r.title}>
            <div className="space-y-2" aria-live="polite">
              {r.drugs.map((d) => (
                <button key={d.key} type="button" aria-pressed={shown === d.key} onClick={() => setFocus(shown === d.key ? null : d.key)} className={cn('w-full rounded-xl border p-2.5 text-left text-sm transition', shown === d.key ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>
                  <div className="font-semibold">{d.name}</div>
                  <div className="tabular-nums">{d.dose}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">{d.why}</div>
                </button>
              ))}
            </div>
            {r.alt.length > 0 && <div className="mt-3"><div className="text-xs font-semibold text-muted-foreground">Or</div><List items={r.alt} /></div>}
          </Panel>
          <Panel title={shown ? `What ${r.drugs.find((d) => d.key === shown)?.name.split(' (')[0].toLowerCase()} covers` : 'What the whole regimen covers'}>
            <div className="grid grid-cols-3 gap-1.5">
              {BUGS.map((b) => {
                const c = shown ? coverOf(shown, b.id) : cov[b.id];
                return (
                  <div key={b.id} title={COVER_TXT[c]} className="rounded-lg border p-2 text-center text-xs" style={{ background: c === 2 ? 'hsl(145 60% 42% / .22)' : c === 1 ? 'hsl(38 90% 48% / .2)' : undefined, borderColor: c === 2 ? GREEN : c === 1 ? AMBER : undefined }}>
                    <div className={cn('font-medium', c === 0 && 'text-muted-foreground')}>{b.name}</div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">{c === 2 ? 'covered' : c === 1 ? 'partial' : 'not covered'}</div>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Tap a drug to see its share. Uncovered boxes are a choice: MRSA and Pseudomonas stay dark unless a risk factor is present. Teaching summary; your antibiogram decides.</p>
          </Panel>
          <Panel title={<>How long: {r.duration}</>}><DurationClock key={`${v.who}${v.setting}`} minDays={r.minDays} severe={v.setting === 'severe'} child={child} /></Panel>
          <div className="grid gap-3 sm:grid-cols-2">
            <Panel title="Test first"><List items={r.tests} /></Panel>
            <Panel title="Why and watch out"><List items={r.notes} /></Panel>
          </div>
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════ 4. Stability by day */
const obs = (o: Partial<DayObs>): DayObs => ({ temp: 37.1, hr: 82, rr: 18, sbp: 124, spo2: 95, mental: true, oral: true, ...o });
const COURSES: { l: string; severe: boolean; d: DayObs[]; note: string }[] = [
  { l: 'Quick responder', severe: false, note: 'Fever breaks on day 2.', d: [obs({ temp: 39.2, hr: 112, rr: 28, spo2: 90, oral: false }), obs({ temp: 37.7, hr: 96, rr: 22, spo2: 93 }), obs({}), obs({ hr: 78 }), obs({ hr: 76, spo2: 96 }), obs({ hr: 74, spo2: 97 }), obs({ hr: 72, spo2: 97 })] },
  { l: 'Slow but steady', severe: false, note: 'Heart and breathing rates lag behind the fever.', d: [obs({ temp: 39.5, hr: 124, rr: 32, spo2: 86, oral: false, mental: false }), obs({ temp: 38.8, hr: 114, rr: 28, spo2: 88, oral: false }), obs({ temp: 38.1, hr: 106, rr: 26, spo2: 90 }), obs({ temp: 37.6, hr: 102, rr: 24, spo2: 91 }), obs({ temp: 37.3, hr: 94, rr: 22, spo2: 93 }), obs({ hr: 86, rr: 20 }), obs({ hr: 82 })] },
  { l: 'Severe, ICU', severe: true, note: 'Stable on day 3, but severe CAP has a 5-day floor.', d: [obs({ temp: 39.6, hr: 130, rr: 36, sbp: 84, spo2: 85, oral: false, mental: false }), obs({ temp: 38.2, hr: 104, rr: 26, sbp: 102, spo2: 91, oral: false }), obs({ temp: 37.5, hr: 92, rr: 20, spo2: 93 }), obs({}), obs({ hr: 78 }), obs({ hr: 76 }), obs({ hr: 74 })] },
  { l: 'Relapse: empyema', severe: false, note: 'Better on day 3, febrile again on day 4.', d: [obs({ temp: 39.1, hr: 116, rr: 28, spo2: 89, oral: false }), obs({ temp: 38.0, hr: 102, rr: 24, spo2: 92 }), obs({ temp: 37.6, hr: 94, rr: 20 }), obs({ temp: 38.9, hr: 112, rr: 26, spo2: 91 }), obs({ temp: 39.0, hr: 116, rr: 28, spo2: 90 }), obs({ temp: 38.7, hr: 110, rr: 26, spo2: 91 }), obs({ temp: 38.6, hr: 108, rr: 26, spo2: 91 })] },
];
type NumKey = 'temp' | 'hr' | 'rr' | 'sbp' | 'spo2';
const VITALS: { k: NumKey; l: string; lim: number; lo: number; hi: number; good: 'below' | 'above'; ticks: number[] }[] = [
  { k: 'temp', l: 'Temperature, °C', lim: 37.8, lo: 36, hi: 41, good: 'below', ticks: [37, 39, 41] },
  { k: 'hr', l: 'Heart rate, /min', lim: 100, lo: 50, hi: 150, good: 'below', ticks: [50, 100, 150] },
  { k: 'rr', l: 'Resp. rate, /min', lim: 24, lo: 10, hi: 44, good: 'below', ticks: [12, 24, 36] },
  { k: 'spo2', l: 'SpO₂, %', lim: 90, lo: 80, hi: 100, good: 'above', ticks: [80, 90, 100] },
];
function TreatDays() {
  const [pre, setPre] = useState(0);
  const [days, setDays] = useState<DayObs[]>(COURSES[0].d);
  const [severe, setSevere] = useState(false);
  const [sel, setSel] = useState(2);
  const edit = (o: Partial<DayObs>) => setDays((d) => d.map((x, k) => (k === sel ? { ...x, ...o } : x)));
  const cur = days[sel]; const st = stability(cur); const res = stopDay(days, severe);
  const failed = st.items.filter((x) => !x.ok);
  const early = days.findIndex((d) => stability(d).stable);
  const relapse = early >= 0 && days.slice(early).some((d) => !stability(d).stable);
  return (
    <Frame id="treat-days" title="Which day do you stop?" sub="All seven stability criteria, checked every day. Tap a day and change its numbers." src={['pn-ats2025', 'pn-ats2019', 'pn-ptc']}>
      <Presets items={COURSES.map((x, k) => ({ l: x.l, on: () => { setPre(k); setDays(x.d); setSevere(x.severe); setSel(2); } }))} label="Courses" />
      <p className="mb-2 text-sm text-muted-foreground">{COURSES[pre].note}</p>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d, k) => { const ok = stability(d).stable; const stop = res.stop === k + 1; return (
          <button key={k} type="button" aria-pressed={sel === k} aria-label={`Day ${k + 1}, ${ok ? 'stable' : 'not stable'}`} onClick={() => setSel(k)} className={cn('rounded-lg border-2 p-1.5 text-center text-xs font-semibold', sel === k ? 'border-primary' : 'border-transparent')} style={{ background: ok ? 'hsl(145 60% 42% / .25)' : 'hsl(350 75% 52% / .18)' }}>
            <div>Day {k + 1}</div>
            <div className="flex justify-center">{ok ? <Check className="h-4 w-4" style={{ color: GREEN }} /> : <X className="h-4 w-4" style={{ color: RED }} />}</div>
            <div className="text-[10px]">{stop ? 'STOP' : '\u00a0'}</div>
          </button>); })}
      </div>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
          {VITALS.map((v) => (
            <Plot key={v.k} w={240} h={130} x={[1, 7]} y={[v.lo, v.hi]} xTicks={[1, 2, 3, 4, 5, 6, 7]} yTicks={v.ticks} title={v.l} pad={{ l: 34, r: 10, t: 18, b: 20 }}>
              {(sx, sy) => (
                <g>
                  <text x={36} y={11} fontSize={10} fontWeight={600} fill="currentColor">{v.l}</text>
                  <rect x={sx(1)} width={sx(7) - sx(1)} y={v.good === 'below' ? sy(v.lim) : sy(v.hi)} height={v.good === 'below' ? sy(v.lo) - sy(v.lim) : sy(v.lim) - sy(v.hi)} fill={GREEN} fillOpacity={0.12} />
                  <line x1={sx(1)} x2={sx(7)} y1={sy(v.lim)} y2={sy(v.lim)} stroke={GREEN} strokeDasharray="4 3" />
                  <path d={pathOf(days.map((d, k) => [k + 1, Math.min(v.hi, Math.max(v.lo, d[v.k]))] as [number, number]), sx, sy)} fill="none" stroke={BLUE} strokeWidth={2} />
                  {days.map((d, k) => <circle key={k} cx={sx(k + 1)} cy={sy(Math.min(v.hi, Math.max(v.lo, d[v.k])))} r={k === sel ? 5 : 3} fill={k === sel ? AMBER : BLUE} />)}
                </g>
              )}
            </Plot>
          ))}
        </div>
        <div className="min-w-0 space-y-3">
          <Verdict tone={res.stop ? 'ok' : 'stop'} title={res.stop ? `Stop after day ${res.stop}` : 'No stop day yet: not stable at the end of the chart'}>
            {res.stop ? `Stable from day ${res.firstStable} on. ${severe ? 'Severe CAP: 5 days or more.' : 'Nonsevere CAP: under 5 days, minimum 3.'} ${res.stop > res.firstStable ? `The ${res.min}-day floor sets the date.` : 'Stability sets the date.'}${relapse ? ' An earlier good day did not hold.' : ''}` : relapse ? 'Better, then febrile again: ultrasound the chest for empyema, then review drug, bug and diagnosis.' : 'No better by 72 h: look for empyema, abscess, resistance, TB, embolism or cancer.'}
          </Verdict>
          <Toggle label="Severe CAP" on={severe} onChange={setSevere} hint="Moves the floor from 3 to 5 days" />
          <Panel title={`Day ${sel + 1}: ${st.stable ? 'stable' : `${failed.length} of 7 not met`}`}>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              <Slider label="Temp" value={cur.temp} min={36} max={41} step={0.1} unit=" °C" onChange={(x) => edit({ temp: x })} />
              <Slider label="HR" value={cur.hr} min={50} max={150} onChange={(x) => edit({ hr: x })} />
              <Slider label="RR" value={cur.rr} min={10} max={44} onChange={(x) => edit({ rr: x })} />
              <Slider label="SBP" value={cur.sbp} min={70} max={180} onChange={(x) => edit({ sbp: x })} />
              <Slider label="SpO₂" value={cur.spo2} min={80} max={100} unit="%" onChange={(x) => edit({ spo2: x })} />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5"><Toggle label="Clear mind" on={cur.mental} onChange={(x) => edit({ mental: x })} /><Toggle label="Eating" on={cur.oral} onChange={(x) => edit({ oral: x })} /></div>
            <ul className="mt-2 flex flex-wrap gap-1.5 text-xs">{st.items.map((x) => <li key={x.label} className={cn('rounded-full px-2 py-0.5', x.ok ? 'bg-emerald-500/15' : 'bg-rose-500/20 font-semibold')}>{x.label}: {x.val}</li>)}</ul>
          </Panel>
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════ 5. CAP, HAP or VAP: two clocks */
const TYPES = [
  { v: 'CAP', l: 'CAP' }, { v: 'HAP', l: 'HAP' }, { v: 'vHAP', l: 'Ventilated HAP' }, { v: 'VAP', l: 'VAP' },
] as const;
const TYPE_TXT = {
  CAP: { t: 'Community-acquired pneumonia', h: 210, next: 'Treat as CAP. Cover MRSA or Pseudomonas only for prior isolation, or hospital stay with IV antibiotics in 90 days.' },
  HAP: { t: 'Hospital-acquired pneumonia', h: 38, next: 'One antipseudomonal drug that covers MSSA. Add MRSA cover or a second drug only if a rule fires.' },
  vHAP: { t: 'Ventilated hospital-acquired pneumonia', h: 20, next: 'High-risk HAP: two antipseudomonal drugs plus MRSA cover. Do not count it as VAP.' },
  VAP: { t: 'Ventilator-associated pneumonia', h: 350, next: 'Tracheal aspirate, then an antipseudomonal drug. Check the five MDR risk factors and unit resistance.' },
};
const STORIES: { txt: string; on: number; tube: number | null }[] = [
  { txt: 'Fever and an infiltrate 30 h after admission for a hip fracture. Never intubated.', on: 30, tube: null },
  { txt: 'Intubated in the emergency room for a head injury (hour 1). New infiltrate at hour 96.', on: 96, tube: 1 },
  { txt: 'Pneumonia on the ward at hour 120. Intubated for it at hour 130.', on: 120, tube: 130 },
  { txt: 'Intubated at hour 72 for surgery. New infiltrate at hour 100.', on: 100, tube: 72 },
  { txt: 'Day 6 on the ward after a stroke, breathing by himself: fever, infiltrate.', on: 140, tube: null },
];
function PnaClassifier() {
  const [on, setOn] = useState(96);
  const [tube, setTube] = useState(24);
  const [vent, setVent] = useState(true);
  const [quiz, setQuiz] = useState<number | null>(null);
  const [guess, setGuess] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const drag = useRef<'on' | 'tube' | null>(null);
  const svg = useRef<SVGSVGElement | null>(null);
  const X0 = 18; const W = 324; const LO = -48; const HI = 240;
  const x = (t: number) => X0 + ((Math.min(HI, Math.max(LO, t)) - LO) / (HI - LO)) * W;
  const r = classifyPna(on, vent ? tube : null);
  const T = TYPE_TXT[r.type];
  const hide = quiz !== null && !guess;
  const timeAt = (cx: number) => {
    const b = svg.current?.getBoundingClientRect();
    if (!b || !b.width) return null;
    return Math.round((((cx - b.left) / b.width) * 360 - X0) / W * (HI - LO) + LO);
  };
  const move = (cx: number) => {
    const t = timeAt(cx); if (t === null || !drag.current) return;
    if (drag.current === 'on') setOn(Math.min(HI, Math.max(LO, t))); else setTube(Math.min(HI, Math.max(0, t)));
  };
  const down = (cx: number, id: number) => {
    if (quiz !== null) return;
    const t = timeAt(cx); if (t === null) return;
    drag.current = vent && Math.abs(t - tube) < Math.abs(t - on) ? 'tube' : 'on';
    try { svg.current?.setPointerCapture(id); } catch { /* pointer already released */ }
    move(cx);
  };
  const load = (k: number) => { const s = STORIES[k]; setQuiz(k); setGuess(null); setOn(s.on); setVent(s.tube !== null); if (s.tube !== null) setTube(s.tube); };
  return (
    <Frame id="pna-classifier" title="CAP, HAP or VAP? Read the two clocks" sub="Drag the onset or the tube along the timeline. Hours count from admission." src={['pn-idsa2016']}>
      <div className="mb-2 flex flex-wrap gap-2">
        <Button variant={quiz === null ? 'soft' : 'outline'} onClick={() => { setQuiz(null); setGuess(null); }}>Explore</Button>
        <Button variant={quiz !== null ? 'soft' : 'outline'} onClick={() => { setScore(0); load(0); }}>Name five patients</Button>
      </div>
      {quiz !== null && <div className="mb-2 rounded-xl border-2 border-dashed p-3 text-sm font-medium">{quiz + 1} of {STORIES.length}. {STORIES[quiz].txt}</div>}
      <svg ref={svg} viewBox="0 0 360 178" className={cn('h-auto w-full touch-none select-none', quiz === null && 'cursor-ew-resize')} role="img" aria-label={`Timeline: symptoms at hour ${on}${vent ? `, intubation at hour ${tube}` : ', never intubated'}`}
        onPointerDown={(e) => down(e.clientX, e.pointerId)} onPointerMove={(e) => move(e.clientX)} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        <text x={X0} y={36} fontSize={10} fill="currentColor"><tspan fontWeight={600}>Hospital clock</tspan>: HAP from 48 h</text>
        <rect x={x(LO)} width={x(48) - x(LO)} y={40} height={24} fill="hsl(210 75% 52% / .3)" />
        <rect x={x(48)} width={x(HI) - x(48)} y={40} height={24} fill="hsl(38 90% 48% / .35)" />
        <text x={x(-24)} y={56} fontSize={11} fontWeight={700} textAnchor="middle" fill="currentColor">CAP</text>
        <text x={x(216)} y={56} fontSize={11} fontWeight={700} textAnchor="middle" fill="currentColor">HAP</text>
        <text x={X0} y={88} fontSize={10} fill="currentColor"><tspan fontWeight={600}>Ventilator clock</tspan>{vent ? ': VAP after 48 h' : ': no tube'}</text>
        <rect x={X0} width={W} y={94} height={24} fill={MUTE} fillOpacity={0.12} />
        {vent && <rect x={x(tube)} width={Math.max(0, x(tube + 48) - x(tube))} y={94} height={24} fill={MUTE} fillOpacity={0.35} />}
        {vent && tube + 48 < HI && <rect x={x(tube + 48)} width={x(HI) - x(tube + 48)} y={94} height={24} fill="hsl(350 75% 52% / .35)" />}
        {vent && tube + 48 < HI - 40 && <text x={x(216)} y={110} fontSize={11} fontWeight={700} textAnchor="middle" fill="currentColor">VAP</text>}
        <path d={`M${x(0)} 40 V64 M${x(0)} 94 V128`} stroke="currentColor" strokeWidth={1.5} />
        <text x={x(0)} y={140} fontSize={9} textAnchor="middle" fill="currentColor">admitted</text>
        {[48, 96, 144, 192, 240].map((t) => <g key={t}><line x1={x(t)} x2={x(t)} y1={118} y2={123} stroke="currentColor" strokeOpacity={0.5} /><text x={Math.min(344, x(t))} y={140} fontSize={9} textAnchor="middle" fill="currentColor">{t} h</text></g>)}
        {vent && <g><line x1={x(tube)} x2={x(tube)} y1={93} y2={150} stroke={BLUE} strokeWidth={3} /><circle cx={x(tube)} cy={106} r={8} fill={BLUE} /><text x={Math.min(330, Math.max(30, x(tube)))} y={162} fontSize={10} textAnchor="middle" fill="currentColor">tube at {tube} h</text></g>}
        <g><line x1={x(on)} x2={x(on)} y1={20} y2={128} stroke={RED} strokeWidth={3} /><circle cx={x(on)} cy={24} r={8} fill={RED} /><text x={Math.min(300, Math.max(60, x(on)))} y={12} fontSize={10} textAnchor="middle" fontWeight={700} fill="currentColor">pneumonia at {on} h</text></g>
        <text x={180} y={175} fontSize={9} textAnchor="middle" fill="currentColor" fillOpacity={0.7}>hours after admission</text>
      </svg>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {quiz === null ? (
          <div className="space-y-2">
            <Slider label="Pneumonia begins" value={on} min={LO} max={HI} unit=" h" onChange={setOn} />
            <Toggle label="Intubated" on={vent} onChange={setVent} />
            {vent && <Slider label="Intubated at" value={tube} min={0} max={HI} unit=" h" onChange={setTube} />}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">{TYPES.map((t) => <button key={t.v} type="button" disabled={!!guess} onClick={() => { setGuess(t.v); if (t.v === r.type) setScore((s) => s + 1); }} className={cn('rounded-xl border p-2 text-sm font-medium', !guess && 'hover:bg-muted', guess && t.v === r.type && 'border-emerald-500 bg-emerald-500/10', guess === t.v && t.v !== r.type && 'border-rose-500 bg-rose-500/10')}>{t.l}</button>)}</div>
            {guess && <div className="flex items-center justify-between text-sm"><span>{score} right</span>{quiz + 1 < STORIES.length ? <Button onClick={() => load(quiz + 1)}>Next patient</Button> : <Button variant="outline" onClick={() => { setScore(0); load(0); }}><RotateCcw className="h-4 w-4" /> Again</Button>}</div>}
          </div>
        )}
        {hide ? <Verdict tone="info" title="Which name fits?">Read the hospital clock, then the ventilator clock.</Verdict> : (
          <div className="rounded-xl border p-3 text-sm" aria-live="polite" style={{ borderColor: `hsl(${T.h} 70% 50%)`, background: `hsl(${T.h} 70% 50% / .1)` }}>
            <div className="font-semibold">{T.t}</div>
            <p className="mt-1">{r.rule}</p>
            <p className="mt-1 text-muted-foreground">{T.next}</p>
          </div>
        )}
      </div>
    </Frame>
  );
}

/* ═════════════ 6. HAP / VAP empiric regimen */
const H0: HapIn = { kind: 'VAP', iv90: true, shock: false, ards: false, los5: true, rrt: false, ventForHap: false, mrsaKnown: true, mrsaPct: 15, gnKnown: true, gnPct: 8, allergy: false, aki: false, weight: 80 };
const HOFF: HapIn = { ...H0, iv90: false, los5: false, mrsaPct: 8, gnPct: 5 };
function Lamp({ on, title, why, off }: { on: boolean; title: string; why: string[]; off: string }) {
  return (
    <div className={cn('rounded-xl border p-3 text-sm', on ? 'border-rose-500/50 bg-rose-500/10' : 'border-emerald-500/50 bg-emerald-500/10')}>
      <div className="flex items-center gap-2 font-semibold"><span aria-hidden className="h-3 w-3 rounded-full" style={{ background: on ? RED : GREEN }} />{title}</div>
      {on ? <ul className="mt-1 list-disc pl-5">{why.map((w) => <li key={w}>{w}</li>)}</ul> : <p className="mt-1">{off}</p>}
    </div>
  );
}
function HapvapRegimen() {
  const [v, setV] = useState<HapIn>(H0);
  const [dose, setDose] = useState(1250);
  const [every, setEvery] = useState<'8' | '12' | '24'>('12');
  const [cl, setCl] = useState(5);
  const set = (o: Partial<HapIn>) => setV((x) => ({ ...x, ...o }));
  const r = hapvap(v); const vap = v.kind === 'VAP';
  const auc = vancAuc(dose, Number(every), cl);
  const gx = (a: number) => 20 + (Math.min(1000, Math.max(0, a)) / 1000) * 320;
  return (
    <Frame id="hapvap-regimen" title="How broad do you go?" sub="Every extra drug needs a rule that fires. Here are the rules." src={['pn-idsa2016', 'pn-vanc2020', 'pn-ers2017']}>
      <Presets label="Patients" items={[
        { l: 'Early VAP, no risks', on: () => setV(HOFF) },
        { l: 'VAP day 9 with shock', on: () => setV({ ...H0, shock: true }) },
        { l: 'Ward HAP, stable', on: () => setV({ ...HOFF, kind: 'HAP' }) },
        { l: 'HAP, kidney injury, allergy', on: () => setV({ ...H0, kind: 'HAP', los5: false, aki: true, allergy: true }) },
        { l: 'No local data', on: () => setV({ ...HOFF, mrsaKnown: false, gnKnown: false }) },
      ]} />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <div className="min-w-0 space-y-2">
          <Segmented value={v.kind} onChange={(x) => set({ kind: x })} options={[{ v: 'HAP', l: 'HAP' }, { v: 'VAP', l: 'VAP' }]} label="Pneumonia" />
          <Toggle label="IV antibiotics in the past 90 days" on={v.iv90} onChange={(x) => set({ iv90: x })} />
          <Toggle label="Septic shock now" on={v.shock} onChange={(x) => set({ shock: x })} />
          {vap ? (
            <>
              <Toggle label="ARDS before VAP" on={v.ards} onChange={(x) => set({ ards: x })} />
              <Toggle label="5 or more hospital days before VAP" on={v.los5} onChange={(x) => set({ los5: x })} />
              <Toggle label="Acute dialysis before VAP" on={v.rrt} onChange={(x) => set({ rrt: x })} />
            </>
          ) : <Toggle label="Needs ventilatory support for the HAP" on={v.ventForHap} onChange={(x) => set({ ventForHap: x })} />}
          <Toggle label="Unit MRSA rate is known" on={v.mrsaKnown} onChange={(x) => set({ mrsaKnown: x })} />
          {v.mrsaKnown && <Slider label="MRSA share of S. aureus" value={v.mrsaPct} min={0} max={60} unit="%" onChange={(x) => set({ mrsaPct: x })} />}
          {vap && <Toggle label="Gram-negative resistance is known" on={v.gnKnown} onChange={(x) => set({ gnKnown: x })} />}
          {vap && v.gnKnown && <Slider label="Resistant to your single drug" value={v.gnPct} min={0} max={50} unit="%" onChange={(x) => set({ gnPct: x })} />}
          <Toggle label="Anaphylaxis to penicillin" on={v.allergy} onChange={(x) => set({ allergy: x })} />
          <Toggle label="Acute kidney injury" on={v.aki} onChange={(x) => set({ aki: x })} />
          <Slider label="Weight" value={v.weight} min={40} max={160} unit=" kg" onChange={(x) => set({ weight: x })} />
        </div>
        <div className="min-w-0 space-y-3">
          <div className="grid gap-2 sm:grid-cols-2" aria-live="polite">
            <Lamp on={r.mrsa} title={r.mrsa ? 'Cover MRSA' : 'No MRSA cover'} why={r.mrsaWhy} off="No rule fires. The beta-lactam covers MSSA." />
            <Lamp on={r.two} title={r.two ? 'Two gram-negative drugs' : 'One gram-negative drug'} why={r.twoWhy} off="No rule fires. One antipseudomonal is enough." />
          </div>
          {r.grey && <p className="text-xs text-muted-foreground">The guideline gives 10 to 20% as a range for VAP: units choose their own cut-off inside it. Europe uses 25%.</p>}
          <Panel title={`Start now: ${r.drugs.length} drug${r.drugs.length === 1 ? '' : 's'}`}>
            <ul className="space-y-2">{r.drugs.map((d) => <li key={d.key} className="rounded-lg bg-muted/60 p-2.5 text-sm"><div className="font-semibold">{d.name}</div><div className="tabular-nums">{d.dose}</div><div className="mt-0.5 text-xs text-muted-foreground">{d.why}</div></li>)}</ul>
            <p className="mt-2 text-xs text-muted-foreground">Sample first. Review on day 2 to 3. Plan 7 days in all.</p>
          </Panel>
          <Panel title="Vancomycin: is this dose in the window?">
            <svg viewBox="0 0 360 64" className="h-auto w-full" role="img" aria-label={`AUC ${Math.round(auc)}, target 400 to 600`}>
              <rect x={gx(0)} width={gx(1000) - gx(0)} y={24} height={14} rx={7} fill={MUTE} fillOpacity={0.2} />
              <rect x={gx(400)} width={gx(600) - gx(400)} y={24} height={14} fill={GREEN} fillOpacity={0.55} />
              <rect x={gx(600)} width={gx(1000) - gx(600)} y={24} height={14} fill={RED} fillOpacity={0.22} />
              {[0, 400, 600, 1000].map((t) => <text key={t} x={gx(t)} y={54} fontSize={10} textAnchor="middle" fill="currentColor">{t}</text>)}
              <path d={`M${gx(auc)},22 l-6,-9 h12 z`} fill={FG} /><rect x={gx(auc) - 1} width={2} y={22} height={18} fill={FG} />
              <text x={Math.min(330, Math.max(30, gx(auc)))} y={10} fontSize={10} fontWeight={700} textAnchor="middle" fill="currentColor">AUC {Math.round(auc)}</text>
            </svg>
            <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
              <Slider label="Dose" value={dose} min={250} max={2500} step={250} unit=" mg" onChange={setDose} />
              <Slider label="Clearance" value={cl} min={1} max={10} step={0.5} unit=" L/h" onChange={setCl} />
            </div>
            <div className="mt-2"><Segmented value={every} onChange={setEvery} options={[{ v: '8', l: 'every 8 h' }, { v: '12', l: 'every 12 h' }, { v: '24', l: 'every 24 h' }]} label="Interval" /></div>
            <p className="mt-2 text-sm">{Math.round(dose * (24 / Number(every))).toLocaleString('en-US')} mg/day ÷ {cl} L/h = <b>{Math.round(auc)}</b> mg·h/L. {auc < 400 ? 'Too low: risk of failure.' : auc <= 600 ? 'In the target window.' : 'Too high: kidney injury risk.'} A daily dose of {Math.round((cl * 500) / 50) * 50} mg gives about 500.</p>
          </Panel>
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════ 7. De-escalation timeline */
interface DeOpt { t: string; ok?: boolean; stop: string[]; add?: string[]; why: string }
interface DeStage { day: number; news: string; opts: DeOpt[] }
const SCEN: { l: string; intro: string; start: string[]; stages: DeStage[]; lesson: string }[] = [
  {
    l: 'Gram-positive cocci', intro: 'VAP on ventilator day 6. You start cefepime and vancomycin after a tracheal aspirate.', start: ['Cefepime', 'Vancomycin'], lesson: 'Two subtractions in three days, then a hard stop.',
    stages: [
      { day: 1, news: 'MRSA nasal PCR: negative. Gram stain: gram-positive cocci in clusters.', opts: [
        { t: 'Keep both one more day for the culture', stop: [], why: 'Defensible for hours, but the swab already gives 95% certainty in VAP. Each day of vancomycin costs kidney.' },
        { t: 'Stop vancomycin, keep cefepime', ok: true, stop: ['Vancomycin'], why: 'Clusters mean staphylococci, and the negative swab makes them MSSA. Cefepime covers MSSA.' },
        { t: 'Stop cefepime, keep vancomycin', stop: ['Cefepime'], why: 'Vancomycin is the weaker drug against MSSA and covers no gram-negatives.' }] },
      { day: 3, news: 'Aspirate: heavy S. aureus, methicillin-susceptible. FiO₂ 0.60 to 0.40.', opts: [
        { t: 'Change to cefazolin alone', ok: true, stop: ['*'], add: ['Cefazolin'], why: 'Cefazolin, oxacillin or nafcillin are preferred for proven MSSA, and they spare gram-negatives in the gut.' },
        { t: 'Leave the current drugs: the patient is improving', stop: [], why: 'The patient improves because of the MSSA activity. The antipseudomonal part only breeds resistance.' },
        { t: 'Add vancomycin back: it is S. aureus', stop: [], add: ['Vancomycin'], why: 'Susceptible to methicillin means a beta-lactam works, and works better.' }] },
      { day: 7, news: 'No fever, FiO₂ 0.30, scant secretions. X-ray: faint infiltrate.', opts: [
        { t: 'Go on to day 14 because of the X-ray', stop: [], why: 'The film clears weeks later. IDSA/ATS recommends 7 days.' },
        { t: 'Repeat the aspirate and continue until it is sterile', stop: [], why: 'Airways stay colonized. A sterile aspirate is not a treatment goal.' },
        { t: 'Stop today', ok: true, stop: ['*'], why: 'Seven days with a clinical response. Plan the breathing trial.' }] },
    ],
  },
  {
    l: 'Clean cultures', intro: 'New bilateral infiltrates and a temperature of 38.3 °C on day 5 after cardiac surgery. Cultures, then piperacillin-tazobactam and linezolid.', start: ['Pip-tazo', 'Linezolid'], lesson: 'The best result of a good sample is permission to stop.',
    stages: [
      { day: 1, news: 'MRSA nasal PCR: negative. Gram stain: few neutrophils, no organisms.', opts: [
        { t: 'Stop linezolid', ok: true, stop: ['Linezolid'], why: 'Swab and Gram stain agree: no reason for MRSA cover.' },
        { t: 'Broaden to meropenem while you wait', stop: ['Pip-tazo'], add: ['Meropenem'], why: 'Nothing here points to resistance. Broadening on a blank Gram stain is fear, not data.' },
        { t: 'Change nothing before the final culture', stop: [], why: 'You have enough to drop one drug today.' }] },
      { day: 3, news: 'Culture taken before antibiotics: no growth. After diuresis the infiltrates and the oxygen need have gone.', opts: [
        { t: 'Finish 7 days to be safe', stop: [], why: 'It was pulmonary edema. Four more days treat nobody and select resistance.' },
        { t: 'Narrow to ceftriaxone', stop: ['*'], add: ['Ceftriaxone'], why: 'Narrower, but still treating an infection that is not there.' },
        { t: 'Stop all antibiotics', ok: true, stop: ['*'], why: 'A negative pre-antibiotic sample plus another explanation that fits: stop.' }] },
      { day: 5, news: 'Temperature 38.4 °C. Lungs clear, X-ray clear. The central line site is red. Aspirate: Candida.', opts: [
        { t: 'Start fluconazole for the Candida', stop: [], add: ['Fluconazole'], why: 'Candida in an airway sample is colonization.' },
        { t: 'Blood cultures and look at the line', ok: true, stop: ['*'], why: 'The chest is clean and the line is not. Treat the source you can see.' },
        { t: 'Restart piperacillin-tazobactam for the lungs', stop: [], add: ['Pip-tazo'], why: 'No infiltrate, no pneumonia.' }] },
    ],
  },
  {
    l: 'Pseudomonas and shock', intro: 'VAP on day 10 with septic shock. You start meropenem, amikacin and vancomycin.', start: ['Meropenem', 'Amikacin', 'Vancomycin'], lesson: 'Double cover buys the first days. After that it buys toxicity.',
    stages: [
      { day: 1, news: 'MRSA nasal PCR: negative. Gram stain: gram-negative rods. Norepinephrine falling.', opts: [
        { t: 'Stop amikacin, keep the other two', stop: ['Amikacin'], why: 'The wrong one: the bug is gram-negative and susceptibilities are not known yet.' },
        { t: 'Stop vancomycin, keep the other two', ok: true, stop: ['Vancomycin'], why: 'Gram-negative rods and a negative swab end the case for MRSA cover.' },
        { t: 'Stop meropenem, keep amikacin', stop: ['Meropenem', 'Vancomycin'], why: 'An aminoglycoside must not be the only drug: it reaches the lung poorly.' }] },
      { day: 3, news: 'Pseudomonas, susceptible to cefepime, meropenem and amikacin. Off norepinephrine.', opts: [
        { t: 'Cefepime alone', ok: true, stop: ['*'], add: ['Cefepime'], why: 'Shock has gone, the isolate is susceptible: one active drug, and it spares the carbapenem.' },
        { t: 'Meropenem and amikacin to the end', stop: ['Vancomycin'], add: ['Meropenem', 'Amikacin'], why: 'Combination is only suggested while septic shock or a high risk of death persists.' },
        { t: 'Amikacin alone', stop: ['*'], add: ['Amikacin'], why: 'Never as monotherapy, even with a susceptible report.' }] },
      { day: 7, news: 'Afebrile, FiO₂ 0.35. Colleagues suggest 14 days "because it is Pseudomonas".', opts: [
        { t: 'Agree: 14 days for non-fermenters', stop: [], why: 'The 7-day recommendation includes Pseudomonas. Watch for relapse instead.' },
        { t: 'Switch to ciprofloxacin tablets for 7 more', stop: ['*'], add: ['Ciprofloxacin'], why: 'Oral is still more antibiotic. He has responded.' },
        { t: 'Stop today', ok: true, stop: ['*'], why: 'Seven days, clinical response, done.' }] },
    ],
  },
];
function lanes(sc: (typeof SCEN)[number], picks: number[]) {
  const spans: { d: string; a: number; b: number }[] = [];
  const act = new Map<string, number>(sc.start.map((d) => [d, 0]));
  let last = 0;
  picks.forEach((k, i) => {
    const st = sc.stages[i]; const o = st.opts[k]; last = st.day;
    const stop = o.stop.includes('*') ? [...act.keys()] : o.stop;
    stop.forEach((d) => { const a = act.get(d); if (a !== undefined) { spans.push({ d, a, b: st.day }); act.delete(d); } });
    (o.add ?? []).forEach((d) => { if (!act.has(d)) act.set(d, st.day); });
  });
  const end = picks.length === sc.stages.length ? 14 : last;
  act.forEach((a, d) => spans.push({ d, a, b: Math.max(a, end) }));
  return { spans, total: spans.reduce((s, x) => s + (x.b - x.a), 0) };
}
function Deescalate() {
  const [k, setK] = useState(0);
  const [picks, setPicks] = useState<number[]>([]);
  const sc = SCEN[k];
  const done = picks.length === sc.stages.length;
  const now = lanes(sc, picks);
  const best = lanes(sc, sc.stages.map((s) => s.opts.findIndex((o) => o.ok)));
  const names = [...new Set([...sc.start, ...now.spans.map((s) => s.d)])];
  const x = (d: number) => 96 + (d / 14) * 242;
  const right = picks.filter((p, i) => sc.stages[i].opts[p].ok).length;
  const st = sc.stages[picks.length];
  return (
    <Frame id="deescalate" title="Take drugs away" sub="Results arrive. Each choice changes the drugs the patient gets for the rest of the week." src={['pn-idsa2016', 'pn-nares']}>
      <Segmented value={String(k)} onChange={(v) => { setK(Number(v)); setPicks([]); }} options={SCEN.map((s, i) => ({ v: String(i), l: s.l }))} label="Patient" />
      <p className="mt-2 text-sm">{sc.intro}</p>
      <svg viewBox={`0 0 360 ${44 + names.length * 24}`} className="mt-2 h-auto w-full" role="img" aria-label={`Antibiotic timeline, ${now.total} drug-days so far`}>
        {[0, 3, 7, 10, 14].map((d) => <g key={d}><line x1={x(d)} x2={x(d)} y1={18} y2={24 + names.length * 24} stroke="currentColor" strokeOpacity={d === 7 ? 0.6 : 0.15} strokeDasharray={d === 7 ? '4 3' : undefined} /><text x={x(d)} y={12} fontSize={10} textAnchor="middle" fill="currentColor">day {d}</text></g>)}
        {names.map((n, i) => (
          <g key={n}>
            <text x={2} y={38 + i * 24} fontSize={11} fill="currentColor">{n}</text>
            {now.spans.filter((s) => s.d === n).map((s) => <rect key={`${s.a}-${s.b}`} x={x(s.a)} width={Math.max(5, x(s.b) - x(s.a))} y={27 + i * 24} height={15} rx={4} fill={`hsl(${(i * 67 + 200) % 360} 60% 50%)`} fillOpacity={0.8} />)}
          </g>
        ))}
        <text x={x(7)} y={40 + names.length * 24} fontSize={9} textAnchor="middle" fill="currentColor">7-day course</text>
      </svg>
      <ol className="mt-2 space-y-2">
        {picks.map((p, i) => { const s = sc.stages[i]; const o = s.opts[p]; return (
          <li key={i} className={cn('rounded-xl p-2.5 text-sm', o.ok ? 'bg-emerald-500/10' : 'bg-rose-500/10')}><b>Day {s.day}: {o.t}.</b> {o.why}{!o.ok && <span className="block text-xs text-muted-foreground">Better: {s.opts.find((z) => z.ok)?.t.toLowerCase()}.</span>}</li>); })}
      </ol>
      <div className="mt-3" aria-live="polite">
        {done ? (
          <Verdict tone={right === sc.stages.length ? 'ok' : 'warn'} title={`${right} of ${sc.stages.length} best choices: ${now.total} drug-days, best path ${best.total}`}>
            {sc.lesson}{now.total > best.total ? ` You gave ${now.total - best.total} drug-days that added risk without benefit.` : now.total < best.total ? ' Fewer drug-days, but with a gap in the cover the patient needed.' : ''}
            <div className="mt-2"><Button variant="outline" onClick={() => setPicks([])}><RotateCcw className="h-4 w-4" /> Again</Button></div>
          </Verdict>
        ) : (
          <div className="rounded-xl border p-3">
            <div className="text-sm font-semibold">Day {st.day}</div>
            <p className="text-sm">{st.news}</p>
            <div className="mt-2 grid gap-2">{st.opts.map((o, i) => <button key={o.t} type="button" onClick={() => setPicks([...picks, i])} className="rounded-xl border p-2.5 text-left text-sm hover:border-primary hover:bg-primary/5">{o.t}</button>)}</div>
          </div>
        )}
      </div>
    </Frame>
  );
}

/* ═════════════ 8. CDC ventilator-associated events */
const VAE_PRE: { l: string; v: VaeIn; note: string }[] = [
  { l: 'PEEP climbs', note: 'Two calm days, then PEEP up by 3 for two days.', v: { peep: [8, 6, 5, 5, 8, 8, 7, 6, 5, 5], fio2: [60, 50, 40, 40, 40, 40, 40, 40, 40, 40], tempWbc: false, abx4: false, crit: 0 } },
  { l: 'Full PVAP', note: 'FiO₂ up by 20 points, fever, antibiotics, purulent secretions with S. aureus.', v: { peep: [5, 5, 5, 5, 6, 6, 5, 5, 5, 5], fio2: [50, 40, 40, 40, 65, 60, 50, 45, 40, 40], tempWbc: true, abx4: true, crit: 2 } },
  { l: 'One bad day', note: 'A single day of high FiO₂ is not sustained.', v: { peep: [5, 5, 5, 5, 5, 5, 5, 5, 5, 5], fio2: [40, 40, 40, 70, 40, 40, 40, 40, 40, 40], tempWbc: true, abx4: true, crit: 0 } },
  { l: 'PEEP 3 to 6 trap', note: 'PEEP 0 to 5 all count as 5, so 3 to 6 is a rise of 1.', v: { peep: [3, 3, 6, 6, 6, 6, 5, 5, 5, 5], fio2: [40, 40, 40, 40, 40, 40, 40, 40, 40, 40], tempWbc: false, abx4: false, crit: 0 } },
];
function VaeTier() {
  const [v, setV] = useState<VaeIn>(VAE_PRE[0].v);
  const [note, setNote] = useState(VAE_PRE[0].note);
  const [sel, setSel] = useState(4);
  const r = vae(v);
  const upd = (k: 'peep' | 'fio2', val: number) => setV((o) => ({ ...o, [k]: o[k].map((x, i) => (i === sel ? val : x)) }));
  const chart = (k: 'peep' | 'fio2', lab: string, lo: number, hi: number, ticks: number[], delta: number) => {
    const arr = k === 'peep' ? r.eff : v.fio2;
    const base = r.day > 0 ? arr[r.day - 3] : null;
    return (
      <Plot w={360} h={150} x={[0.5, 10.5]} y={[lo, hi]} xTicks={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]} yTicks={ticks} yLabel={lab} title={`${lab} by ventilator day`} pad={{ l: 44, r: 8, t: 8, b: 20 }}>
        {(sx, sy) => {
          const bw = sx(2) - sx(1);
          return (
            <g>
              {r.day > 0 && <rect x={sx(r.day - 2) - bw / 2} width={bw * 2} y={sy(hi)} height={sy(lo) - sy(hi)} fill={GREEN} fillOpacity={0.15} />}
              {r.day > 0 && <rect x={sx(r.day) - bw / 2} width={bw * 2} y={sy(hi)} height={sy(lo) - sy(hi)} fill={RED} fillOpacity={0.15} />}
              {arr.map((a, i) => <rect key={i} x={sx(i + 1) - bw * 0.36} width={bw * 0.72} y={sy(a)} height={Math.max(1, sy(lo) - sy(a))} rx={2} fill={i === sel ? AMBER : BLUE} fillOpacity={0.85} className="cursor-pointer" onClick={() => setSel(i)} />)}
              {base !== null && <line x1={sx(0.5)} x2={sx(10.5)} y1={sy(Math.min(hi, base + delta))} y2={sy(Math.min(hi, base + delta))} stroke={RED} strokeDasharray="5 3" />}
            </g>
          );
        }}
      </Plot>
    );
  };
  const steps = [
    { t: 'VAC', on: r.vac, d: r.vac ? `Event day ${r.day}, by ${r.by}.` : 'Needs 2 stable days, then 2 days of higher settings.' },
    { t: 'IVAC', on: r.ivac, d: 'VAC plus abnormal temperature or WBC, plus a new antimicrobial for 4 or more days.' },
    { t: 'PVAP', on: r.pvap, d: v.crit === 1 ? 'Culture at threshold: aspirate 10⁵, BAL 10⁴, protected brush 10³ CFU/mL.' : v.crit === 2 ? 'Purulent secretions (≥25 neutrophils, ≤10 squamous cells per field) plus an organism.' : v.crit === 3 ? 'Pleural fluid, histology, Legionella or a viral test.' : 'IVAC plus one microbiology criterion.' },
  ];
  return (
    <Frame id="vae-tier" title="VAE surveillance engine" sub="CDC NHSN 2026 rules on daily minimum PEEP and FiO₂. Tap a bar and change it." src={['pn-vae2026', 'pn-pedvae']}>
      <Presets label="Charts" items={VAE_PRE.map((p) => ({ l: p.l, on: () => { setV(p.v); setNote(p.note); setSel(4); } }))} />
      <p className="mb-2 text-sm text-muted-foreground">{note}</p>
      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="min-w-0 space-y-2">
          {chart('peep', 'PEEP, cm H₂O', 0, 20, [0, 5, 10, 15, 20], 3)}
          {chart('fio2', 'FiO₂, %', 20, 100, [20, 40, 60, 80, 100], 20)}
          <p className="text-xs text-muted-foreground">Ventilator day on the x axis. Green: baseline. Red: the event. Dashed: the line the settings had to cross. PEEP under 5 is drawn as 5.</p>
          <div className="flex flex-wrap gap-1">{v.peep.map((_, i) => <button key={i} type="button" aria-pressed={sel === i} onClick={() => setSel(i)} className={cn('rounded-lg border px-2.5 py-1 text-xs', sel === i ? 'border-primary bg-primary/10 font-semibold' : 'hover:bg-muted')}>Day {i + 1}</button>)}</div>
          <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
            <Slider label={`Minimum PEEP, day ${sel + 1}`} value={v.peep[sel]} min={0} max={20} unit=" cm H₂O" onChange={(x) => upd('peep', x)} />
            <Slider label={`Minimum FiO₂, day ${sel + 1}`} value={v.fio2[sel]} min={21} max={100} unit="%" onChange={(x) => upd('fio2', x)} />
          </div>
        </div>
        <div className="min-w-0 space-y-2">
          <Verdict tone={r.tier === 'none' ? 'ok' : r.tier === 'PVAP' ? 'stop' : 'warn'} title={r.tier === 'none' ? 'No ventilator-associated event' : r.tier === 'VAC' ? 'VAC: ventilator-associated condition' : r.tier === 'IVAC' ? 'IVAC: infection-related VAC' : 'PVAP: possible VAP'}>{r.tier === 'none' ? 'No pair of stable days is followed by two days of worse settings.' : `Baseline days ${r.day - 2} and ${r.day - 1}. ${r.by} rose enough on days ${r.day} and ${r.day + 1}.`}</Verdict>
          {steps.map((s) => <div key={s.t} className={cn('rounded-xl border p-2.5 text-sm', s.on ? 'border-amber-500/60 bg-amber-500/10' : 'opacity-70')}><span className="flex items-center gap-1.5 font-semibold">{s.on ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}{s.t}</span>{s.d}</div>)}
          <Toggle label="Temp >38 or <36 °C, or WBC ≥12,000 or ≤4,000" on={v.tempWbc} onChange={(x) => setV((o) => ({ ...o, tempWbc: x }))} />
          <Toggle label="New antimicrobial for 4 or more days" on={v.abx4} onChange={(x) => setV((o) => ({ ...o, abx4: x }))} />
          <Segmented value={String(v.crit) as '0' | '1' | '2' | '3'} onChange={(x) => setV((o) => ({ ...o, crit: Number(x) as 0 | 1 | 2 | 3 }))} options={[{ v: '0', l: 'None' }, { v: '1', l: 'Culture' }, { v: '2', l: 'Pus + bug' }, { v: '3', l: 'Other test' }]} label="Microbiology" />
          <p className="text-xs text-muted-foreground">Edema, atelectasis and ARDS also trigger a VAC. The count compares units; it does not diagnose pneumonia. Children: FiO₂ up 0.25 or mean airway pressure up 4 cm H₂O.</p>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── recommendation rows shared by the virus tools */
const SAY: Record<Say, { t: string; c: string; bg: string }> = {
  use: { t: 'Use', c: GREEN, bg: 'hsl(145 60% 42% / .14)' },
  consider: { t: 'Consider', c: BLUE, bg: 'hsl(210 75% 52% / .12)' },
  avoid: { t: 'Avoid', c: RED, bg: 'hsl(350 75% 52% / .12)' },
  no: { t: 'Not here', c: MUTE, bg: 'transparent' },
};
function RxRows({ rows }: { rows: { drug: string; dose: string; say: Say; why: string }[] }) {
  return (
    <ul className="space-y-1.5" aria-live="polite">
      {rows.map((r) => (
        <li key={r.drug} className="rounded-xl border p-2.5 text-sm" style={{ background: SAY[r.say].bg, borderColor: r.say === 'no' ? undefined : SAY[r.say].c }}>
          <div className="flex flex-wrap items-center justify-between gap-x-2"><span className={cn('font-semibold', r.say === 'no' && 'text-muted-foreground')}>{r.drug}</span><span className="rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: r.say === 'no' ? 'hsl(220 8% 45%)' : `color-mix(in srgb, ${SAY[r.say].c} 78%, black)` }}>{SAY[r.say].t}</span></div>
          {r.dose && r.say !== 'no' && r.say !== 'avoid' && <div className="tabular-nums">{r.dose}</div>}
          <div className="mt-0.5 text-xs text-muted-foreground">{r.why}</div>
        </li>
      ))}
    </ul>
  );
}

/* ═════════════ 9. Which virus, which test, which drug */
const V0: VirusIn = { virus: 'unknown', ageY: 68, weight: 78, day: 4, site: 'ward', risk: true, preg: false, airway: true, immuno: false, crcl: 55, ddi: false };
const VPRE: { l: string; v: VirusIn }[] = [
  { l: '68, COPD, admitted', v: V0 },
  { l: 'Child 24 kg, asthma', v: { ...V0, virus: 'flu', ageY: 7, weight: 24, day: 1, site: 'home', risk: false, crcl: 120 } },
  { l: 'Baby 7 months, flu', v: { ...V0, virus: 'flu', ageY: 7 / 12, weight: 8, day: 1, site: 'home', risk: false, airway: false, crcl: 120 } },
  { l: 'Transplant, COVID', v: { ...V0, virus: 'covid', ageY: 52, weight: 72, day: 3, site: 'home', airway: false, immuno: true, crcl: 48, ddi: true } },
  { l: '29, pregnant, flu', v: { ...V0, virus: 'flu', ageY: 29, weight: 70, day: 2, site: 'home', risk: false, airway: false, preg: true, crcl: 110 } },
  { l: 'Dairy worker, red eyes', v: { ...V0, virus: 'h5', ageY: 40, weight: 82, day: 3, site: 'home', risk: false, airway: false, crcl: 100 } },
];
const CLUES: Record<Virus, string> = {
  unknown: 'Fever, cough and aches do not separate influenza, COVID-19 and RSV. Test.',
  flu: 'Sudden onset, high fever, aches. Fall and winter; most seasons peak from December to February.',
  covid: 'Year-round, with a summer and a winter peak.',
  rsv: 'Wheeze and poor feeding in infants; exacerbations of heart and lung disease in older adults. October to April.',
  h5: 'Contact with dairy cows, poultry or wild birds in the 10 days before. Red eyes can be the only sign.',
};
const WIN: Record<Virus, { d: string; to: number; h: number }[]> = {
  unknown: [{ d: 'Influenza, outpatient: most benefit', to: 2, h: 145 }, { d: 'Influenza, hospitalized: any day', to: 14, h: 80 }], flu: [{ d: 'Outpatient: most benefit', to: 2, h: 145 }, { d: 'Hospitalized: any day', to: 14, h: 80 }],
  covid: [{ d: 'Nirmatrelvir-ritonavir', to: 5, h: 210 }, { d: 'Molnupiravir', to: 5, h: 280 }, { d: 'Remdesivir, 3 days', to: 7, h: 38 }],
  rsv: [], h5: [{ d: 'Oseltamivir: any day', to: 14, h: 145 }],
};
function VirusPicker() {
  const [v, setV] = useState<VirusIn>(V0);
  const set = (o: Partial<VirusIn>) => setV((x) => ({ ...x, ...o }));
  const baby = v.ageY < 1;
  const p = virusPlan(v);
  const win = WIN[v.virus];
  const x = (d: number) => 14 + (d / 14) * 332;
  return (
    <Frame id="virus-picker" title="Which test, which drug, is there still time?" sub="Set the patient. Doses follow weight, age and kidney function." src={['pn-cdcflu', 'pn-highrisk', 'pn-idsaflu', 'pn-whoflu', 'pn-remapflu', 'pn-cdccovid', 'pn-covid-av', 'pn-paxlovid', 'pn-veklury', 'pn-h5n1', 'pn-pedcovid']}>
      <Presets label="Patients" items={VPRE.map((q) => ({ l: q.l, on: () => setV(q.v) }))} />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.25fr]">
        <div className="min-w-0 space-y-3">
          <Segmented value={v.virus} onChange={(q) => set({ virus: q })} options={[{ v: 'unknown', l: 'Not tested' }, { v: 'flu', l: 'Influenza' }, { v: 'covid', l: 'COVID-19' }, { v: 'rsv', l: 'RSV' }, { v: 'h5', l: 'H5N1?' }]} label="Virus" />
          <p className="text-xs text-muted-foreground">{CLUES[v.virus]}</p>
          <Segmented value={v.site} onChange={(q) => set({ site: q })} options={[{ v: 'home', l: 'Home' }, { v: 'ward', l: 'Ward' }, { v: 'icu', l: 'ICU' }]} label="Where" />
          <Toggle label="Under 1 year old" on={baby} onChange={(b) => set(b ? { ageY: 0.5, weight: 7, preg: false } : { ageY: 30, weight: 70 })} />
          {baby ? <Slider label="Age" value={Math.round(v.ageY * 12)} min={0} max={11} unit=" months" onChange={(q) => set({ ageY: q / 12 })} /> : <Slider label="Age" value={v.ageY} min={1} max={95} unit=" y" onChange={(q) => set({ ageY: q, preg: q >= 12 && q <= 50 ? v.preg : false })} />}
          <Slider label="Weight" value={v.weight} min={3} max={130} unit=" kg" onChange={(q) => set({ weight: q })} />
          <Slider label="Days since symptoms began" value={v.day} min={0} max={14} onChange={(q) => set({ day: q })} />
          {v.ageY >= 12 && <Slider label="Creatinine clearance" value={v.crcl} min={5} max={130} step={5} unit=" mL/min" onChange={(q) => set({ crcl: q })} />}
          <div className="grid gap-1.5 sm:grid-cols-2">
            <Toggle label="Chronic disease" on={v.risk} onChange={(q) => set({ risk: q })} hint="Heart, kidney, diabetes, BMI ≥40" />
            <Toggle label="Asthma or COPD" on={v.airway} onChange={(q) => set({ airway: q })} />
            <Toggle label="Weak immunity" on={v.immuno} onChange={(q) => set({ immuno: q })} />
            {v.ageY >= 12 && v.ageY <= 50 && <Toggle label="Pregnant" on={v.preg} onChange={(q) => set({ preg: q })} />}
            {v.virus === 'covid' && <Toggle label="Drug that clashes with ritonavir" on={v.ddi} onChange={(q) => set({ ddi: q })} hint="Tacrolimus, simvastatin" />}
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <Panel title="Test"><List items={p.tests} /></Panel>
          {win.length > 0 && (
            <Panel title="Window clock">
              <svg viewBox={`0 0 360 ${26 + win.length * 32}`} className="h-auto w-full" role="img" aria-label={`Day ${v.day} of illness against treatment windows`}>
                {win.map((w, k) => (
                  <g key={w.d}>
                    <text x={x(0)} y={11 + k * 32} fontSize={11} fill="currentColor">{w.d}{v.day > w.to ? ' (past)' : ''}</text>
                    <rect x={x(0)} width={x(w.to) - x(0)} y={15 + k * 32} height={12} rx={4} fill={`hsl(${w.h} 65% 48%)`} fillOpacity={v.day <= w.to ? 0.65 : 0.2} />
                    <rect x={x(w.to)} width={Math.max(0, x(14) - x(w.to))} y={15 + k * 32} height={12} rx={4} fill={MUTE} fillOpacity={0.12} />
                    <circle cx={x(v.day)} cy={21 + k * 32} r={6} fill={RED} stroke="hsl(var(--background))" strokeWidth={1.5} />
                  </g>
                ))}
                {[0, 2, 5, 7, 10, 14].map((d) => <text key={d} x={x(d)} y={18 + win.length * 32} fontSize={10} textAnchor="middle" fill="currentColor">{d}</text>)}
              </svg>
              <p className="text-xs text-muted-foreground">Days since symptoms began. Red dot: this patient.</p>
            </Panel>
          )}
          <Panel title={v.virus === 'unknown' ? 'Treat for influenza while you wait?' : 'Treatment'}>
            <RxRows rows={p.rx} />
          </Panel>
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════ 10. COVID-19 ladder */
const gauss = (d: number, m: number, s: number) => Math.exp(-((d - m) ** 2) / (2 * s * s));
function CovidLadder() {
  const [o2, setO2] = useState<O2>('low');
  const [day, setDay] = useState(8);
  const [tier, setTier] = useState<Tier>('increased');
  const [egfr, setEgfr] = useState(80);
  const r = covid(o2, day, tier);
  const rows = r.out.map((x) => (x.drug === 'Nirmatrelvir-ritonavir' && o2 === 'none' ? { ...x, dose: paxlovid(egfr) } : x));
  const pts = (f: (d: number) => number) => Array.from({ length: 57 }, (_, k) => [k / 4, f(k / 4)] as [number, number]);
  const virus = pts((d) => gauss(d, 3.2, 2.2)); const infl = pts((d) => 0.95 / (1 + Math.exp(-(d - 8) * 1.1)) * (d > 11 ? Math.exp(-(d - 11) * 0.12) : 1));
  const hot = o2 === 'none' ? 'none' : o2 === 'imv' ? 'imv' : 'low';
  return (
    <Frame id="covid-ladder" title="COVID-19: match the drug to the oxygen and the day" sub="Early illness is virus. Late illness is inflammation." src={['pn-recovery', 'pn-covid-av', 'pn-covid-im', 'pn-covid-idsa', 'pn-pinetree', 'pn-recovery-oral', 'pn-paxlovid']}>
      <Presets label="Patients" items={[
        { l: 'Day 2, 78 years, room air', on: () => { setO2('none'); setDay(2); setTier('high'); } },
        { l: 'Day 8, 3 L/min', on: () => { setO2('low'); setDay(8); setTier('increased'); } },
        { l: 'Day 9, high flow', on: () => { setO2('hfnc'); setDay(9); setTier('increased'); } },
        { l: 'Day 11, ventilated', on: () => { setO2('imv'); setDay(11); setTier('increased'); } },
      ]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Segmented value={o2} onChange={setO2} options={[{ v: 'none', l: 'Room air' }, { v: 'low', l: 'Low flow' }, { v: 'hfnc', l: 'High flow / NIV' }, { v: 'imv', l: 'Ventilator / ECMO' }]} label="Oxygen need" />
          <Slider label="Day of illness" value={day} min={0} max={14} onChange={setDay} />
          <Segmented value={tier} onChange={setTier} options={[{ v: 'high', l: 'High risk' }, { v: 'increased', l: 'Increased' }, { v: 'low', l: 'None' }]} label="Risk of progression" />
          <p className="text-xs text-muted-foreground">High: 75 and over, transplant, B-cell depletion, treated blood cancer, CD4 under 200, long-term steroids. Increased: 65 to 74, asthma, diabetes, obesity, pregnancy.</p>
          {o2 === 'none' && <Slider label="eGFR" value={egfr} min={5} max={120} step={5} unit=" mL/min" onChange={setEgfr} />}
          <Plot w={360} h={170} x={[0, 14]} y={[0, 1.1]} xTicks={[0, 2, 4, 6, 8, 10, 12, 14]} xLabel="day of illness" yLabel="relative level (schematic)" title="Viral load and inflammation by day of illness, schematic">
            {(sx, sy) => (
              <g>
                <path d={`${pathOf(virus, sx, sy)} L${sx(14)},${sy(0)} L${sx(0)},${sy(0)} Z`} fill={BLUE} fillOpacity={0.2} /><path d={pathOf(virus, sx, sy)} fill="none" stroke={BLUE} strokeWidth={2} />
                <path d={`${pathOf(infl, sx, sy)} L${sx(14)},${sy(0)} L${sx(0)},${sy(0)} Z`} fill={RED} fillOpacity={0.15} /><path d={pathOf(infl, sx, sy)} fill="none" stroke={RED} strokeWidth={2} />
                <text x={sx(0.4)} y={sy(1.02)} fontSize={11} fill="currentColor">virus: antivirals</text><text x={sx(13.9)} y={sy(1.02)} fontSize={11} textAnchor="end" fill="currentColor">inflammation: steroids</text>
                <line x1={sx(day)} x2={sx(day)} y1={sy(0)} y2={sy(1.1)} stroke={AMBER} strokeWidth={2.5} strokeDasharray="4 3" />
              </g>
            )}
          </Plot>
          <Panel title="RECOVERY: 28-day deaths, dexamethasone vs usual care">
            <svg viewBox="0 0 360 132" className="h-auto w-full" role="img" aria-label="RECOVERY mortality by respiratory support">
              {RECOVERY.map((g, k) => (
                <g key={g.id} opacity={g.id === hot ? 1 : 0.45}>
                  <text x={4} y={24 + k * 42} fontSize={11} fontWeight={g.id === hot ? 700 : 400} fill="currentColor">{g.label}</text>
                  <rect x={84} y={8 + k * 42} width={g.usual * 5} height={13} rx={3} fill={MUTE} fillOpacity={0.6} /><text x={90 + g.usual * 5} y={18 + k * 42} fontSize={10} fill="currentColor">{g.usual.toFixed(1)}% usual</text>
                  <rect x={84} y={24 + k * 42} width={g.dex * 5} height={13} rx={3} fill={g.dex < g.usual ? GREEN : RED} /><text x={90 + g.dex * 5} y={34 + k * 42} fontSize={10} fill="currentColor">{g.dex.toFixed(1)}% dex</text>
                </g>
              ))}
            </svg>
          </Panel>
        </div>
        <div className="min-w-0 space-y-2">
          <div className="text-sm font-semibold">{r.setting}, day {day}</div>
          <RxRows rows={rows} />
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════ 11. Pneumocystis engine */
interface PjpIn { hiv: boolean; cd4: number; ster: boolean; slow: boolean; desat: boolean; eff: boolean; bdg: number; ldh: number; pao2: number; paco2: number; weight: number; mgkg: number; child: boolean }
const PJ0: PjpIn = { hiv: true, cd4: 60, ster: false, slow: true, desat: true, eff: false, bdg: 320, ldh: 610, pao2: 62, paco2: 32, weight: 70, mgkg: 15, child: false };
function PjpEngine() {
  const [v, setV] = useState<PjpIn>(PJ0);
  const set = (o: Partial<PjpIn>) => setV((x) => ({ ...x, ...o }));
  const g = pjp({ hiv: v.hiv, pao2: v.pao2, paco2: v.paco2, weight: v.weight, mgkg: v.mgkg });
  const PAO2 = g.aa + v.pao2;
  const atRisk = v.hiv ? v.cd4 < 200 : v.ster;
  const forIt = [atRisk && (v.hiv ? `CD4 ${v.cd4}: 90% of cases in HIV are under 200` : 'Long-term steroids or another T-cell drug'), v.slow && 'Dry cough and breathlessness for days to weeks', v.desat && 'SpO₂ falls on walking', v.bdg >= 80 && `Beta-D-glucan ${v.bdg} pg/mL (80 or more)`, v.ldh > 500 && `LDH ${v.ldh} U/L (common, not specific)`].filter(Boolean) as string[];
  const against = [!atRisk && (v.hiv ? 'CD4 of 200 or more' : 'No clear immune risk'), v.eff && 'Effusion or cavity: look for bacteria, TB or fungus', v.bdg < 80 && 'Beta-D-glucan under 80 pg/mL makes PJP unlikely'].filter(Boolean) as string[];
  const lik = v.bdg < 80 || (!atRisk && forIt.length < 3) ? 'low' : atRisk && forIt.length >= 3 && !v.eff ? 'high' : 'mid';
  const pred = (d: number) => (v.child ? Math.min(pjpPred(d), v.weight * (d <= 5 ? 2 : d <= 10 ? 1 : 0.5)) : pjpPred(d));
  const ax = (mm: number) => 20 + (Math.min(160, Math.max(0, mm)) / 160) * 320;
  const prophy = v.child ? 'Children with HIV: every infant from 4 to 6 weeks to 12 months; CD4 under 500 at 1 to 5 years; under 200 from 6 years.' : v.hiv ? (v.cd4 < 200 ? `CD4 ${v.cd4}: after day 21, one tablet of TMP-SMX daily until CD4 is 200 or more for over 3 months on therapy.` : 'CD4 of 200 or more: no primary prophylaxis on this count alone.') : 'Without HIV: prophylaxis if the regimen carries over 3.5% risk, such as prednisone 20 mg/day or more for a month or longer.';
  return (
    <Frame id="pjp-engine" title="Pneumocystis engine" sub="How likely, how much TMP-SMX, and do steroids go in?" src={['pn-pjp-oi', 'pn-pjp-ped', 'pn-pic', 'pn-lowtmp', 'pn-asco-pjp']}>
      <Presets label="Patients" items={[
        { l: 'HIV, CD4 60', on: () => setV(PJ0) },
        { l: 'PaO₂ 74 trap', on: () => setV({ ...PJ0, pao2: 74, paco2: 30 }) },
        { l: 'Vasculitis on prednisone', on: () => setV({ ...PJ0, hiv: false, ster: true, pao2: 54, paco2: 30, weight: 62, bdg: 420, ldh: 480 }) },
        { l: 'Infant with HIV, 5 kg', on: () => setV({ ...PJ0, child: true, cd4: 150, weight: 5, pao2: 52, paco2: 34 }) },
        { l: 'Cavity, glucan 40', on: () => setV({ ...PJ0, cd4: 260, slow: false, desat: false, eff: true, bdg: 40, ldh: 260, pao2: 78, paco2: 38 }) },
      ]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Segmented value={v.hiv ? 'hiv' : 'non'} onChange={(x) => set({ hiv: x === 'hiv' })} options={[{ v: 'hiv', l: 'HIV' }, { v: 'non', l: 'No HIV' }]} label="Host" />
          {v.hiv ? <Slider label="CD4 count" value={v.cd4} min={0} max={800} step={10} unit=" /mm³" onChange={(x) => set({ cd4: x })} /> : <Toggle label="Prednisone 20 mg or more for a month, transplant or chemotherapy" on={v.ster} onChange={(x) => set({ ster: x })} />}
          <div className="grid gap-1.5 sm:grid-cols-2">
            <Toggle label="Slow onset, dry cough" on={v.slow} onChange={(x) => set({ slow: x })} />
            <Toggle label="Desaturates on walking" on={v.desat} onChange={(x) => set({ desat: x })} />
            <Toggle label="Effusion or cavity" on={v.eff} onChange={(x) => set({ eff: x })} />
            <Toggle label="Child (weight-based prednisone)" on={v.child} onChange={(x) => set({ child: x })} />
          </div>
          <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
            <Slider label="Beta-D-glucan" value={v.bdg} min={20} max={500} step={10} unit=" pg/mL" onChange={(x) => set({ bdg: x })} />
            <Slider label="LDH" value={v.ldh} min={120} max={1200} step={10} unit=" U/L" onChange={(x) => set({ ldh: x })} />
            <Slider label="PaO₂ on room air" value={v.pao2} min={35} max={100} unit=" mmHg" onChange={(x) => set({ pao2: x })} />
            <Slider label="PaCO₂" value={v.paco2} min={20} max={50} unit=" mmHg" onChange={(x) => set({ paco2: x })} />
            <Slider label="Weight" value={v.weight} min={3} max={120} unit=" kg" onChange={(x) => set({ weight: x })} />
            <Slider label="TMP dose" value={v.mgkg} min={10} max={20} unit=" mg/kg/day" onChange={(x) => set({ mgkg: x })} />
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <Verdict tone={lik === 'high' ? 'stop' : lik === 'mid' ? 'warn' : 'ok'} title={lik === 'high' ? 'PJP likely: treat now, prove it with induced sputum or BAL' : lik === 'mid' ? 'Possible: get a BAL, and treat first if hypoxemic' : 'PJP unlikely: look for another cause'}>
            {forIt.length > 0 && <div><b>For:</b> {forIt.join('; ')}.</div>}{against.length > 0 && <div><b>Against:</b> {against.join('; ')}.</div>}
          </Verdict>
          <Panel title={<>A-a gradient {Math.round(g.aa)} mmHg: {g.sev} disease</>}>
            <svg viewBox="0 0 360 84" className="h-auto w-full" role="img" aria-label={`Alveolar PO2 ${Math.round(PAO2)}, arterial ${v.pao2}, gradient ${Math.round(g.aa)}`}>
              <text x={4} y={12} fontSize={10} fill="currentColor">alveolar PO₂ {Math.round(PAO2)}</text><rect x={ax(0)} width={ax(PAO2) - ax(0)} y={16} height={14} rx={3} fill={BLUE} fillOpacity={0.5} />
              <text x={4} y={44} fontSize={10} fill="currentColor">arterial PO₂ {v.pao2}</text><rect x={ax(0)} width={ax(v.pao2) - ax(0)} y={48} height={14} rx={3} fill={RED} fillOpacity={0.6} />
              <rect x={ax(v.pao2)} width={Math.max(0, ax(PAO2) - ax(v.pao2))} y={48} height={14} fill={AMBER} fillOpacity={0.45} /><text x={(ax(v.pao2) + ax(PAO2)) / 2} y={59} fontSize={10} textAnchor="middle" fill="currentColor">gap {Math.round(g.aa)}</text>
              <line x1={ax(70)} x2={ax(70)} y1={46} y2={68} stroke="currentColor" strokeWidth={1.5} strokeDasharray="3 2" /><text x={ax(70)} y={79} fontSize={10} textAnchor="middle" fill="currentColor">70</text>
            </svg>
            <p className="text-xs text-muted-foreground">0.21 x (760 - 47) - {v.paco2}/0.8 - {v.pao2}. Mild under 35, moderate 35 to 44, severe 45 or more. Sea level, room air.</p>
          </Panel>
          <Verdict tone={g.steroid ? 'warn' : 'ok'} title={g.steroid ? 'Add prednisone, within 72 h' : 'No steroids'}>
            {g.steroid ? `Door open: ${[v.pao2 < 70 && `PaO₂ ${v.pao2} is under 70`, g.aa >= 35 && `A-a ${Math.round(g.aa)} is 35 or more`].filter(Boolean).join(' and ')}.${v.hiv ? '' : ' Outside HIV the PIC trial leaned toward benefit (deaths 21.5% vs 32.4%, p = 0.07): not proven.'}` : 'PaO₂ is 70 or more and the gradient is under 35.'}
          </Verdict>
          {g.steroid && (
            <Plot w={360} h={130} x={[0.5, 21.5]} y={[0, Math.max(10, Math.ceil(pred(1) / 10) * 10)]} xTicks={[1, 5, 10, 15, 21]} yTicks={[0, pred(11), pred(6), pred(1)].map((n) => Math.round(n * 10) / 10).filter((n, i, a) => a.indexOf(n) === i)} xLabel="day" yLabel="prednisone, mg/day" title="Prednisone schedule over 21 days">
              {(sx, sy) => Array.from({ length: 21 }, (_, k) => <rect key={k} x={sx(k + 1) - 6} width={12} y={sy(pred(k + 1))} height={Math.max(0, sy(0) - sy(pred(k + 1)))} rx={2} fill={k < 5 ? RED : k < 10 ? AMBER : GREEN} fillOpacity={0.75} />)}
            </Plot>
          )}
          {g.steroid && v.child && <p className="text-xs text-muted-foreground">Child: 1 mg/kg twice daily days 1 to 5, 0.5 to 1 mg/kg twice daily days 6 to 10 (lower end drawn), 0.5 mg/kg once daily days 11 to 21. Capped here at the adult dose.</p>}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Stat label="TMP per day" value={`${Math.round(g.tmpDay).toLocaleString('en-US')} mg`} />
            <Stat label="Every 8 h" value={`${Math.round(g.tmpDose8)} mg`} />
            <Stat label={v.child ? 'SMX per day' : 'Double-strength tablets'} value={v.child ? `${Math.round(g.smxDay).toLocaleString('en-US')} mg` : `${g.dsPerDay.toFixed(1)} a day`} />
          </div>
          <p className="text-sm">{v.mgkg < 15 ? 'Under the guideline range of 15 to 20. Retrospective data (532 patients) suggest it may work with less toxicity; the guideline has not changed.' : 'Trimethoprim part, 21 days. IV if moderate or severe. Watch potassium, creatinine, blood count and rash.'}</p>
          <p className="text-sm text-muted-foreground">{prophy}</p>
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════ 12. Season map */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TRACK: { k: keyof typeof SEASON; l: string; h: number; txt: string }[] = [
  { k: 'flu', l: 'Influenza', h: 210, txt: 'Peaks December to February. February was the peak month in 17 of 42 seasons.' },
  { k: 'rsv', l: 'RSV', h: 350, txt: 'Starts mid-October, peaks late December, ends mid-April.' },
  { k: 'hmpv', l: 'hMPV', h: 38, txt: 'Starts around New Year, peaks in late March, ends by June.' },
  { k: 'covid', l: 'COVID-19', h: 280, txt: 'Two peaks: July to September and December to February.' },
];
const WHOS: { v: Who; l: string }[] = [
  { v: 'infant', l: 'Baby <8 mo' }, { v: 'toddler', l: 'High-risk toddler' }, { v: 'child', l: 'Child' }, { v: 'preg', l: 'Pregnant' }, { v: 'adult', l: 'Adult <50' }, { v: 'risk50', l: '50 to 74, at risk' }, { v: 'a65', l: '65 to 74, well' }, { v: 'a75', l: '75 and over' },
];
const SHOT = { now: { t: 'Now', c: 'hsl(145 60% 30%)' }, later: { t: 'Later', c: 'hsl(30 85% 36%)' }, any: { t: 'Any month', c: 'hsl(210 70% 40%)' }, no: { t: 'No', c: 'hsl(220 8% 45%)' } };
function SeasonMap() {
  const [m, setM] = useState(11);
  const [who, setWho] = useState<Who>('preg');
  const [ga, setGa] = useState(34);
  const C = 170;
  const sector = (k: number, r1: number, r2: number) => {
    const a0 = (k / 12) * 2 * Math.PI - Math.PI / 2; const a1 = ((k + 1) / 12) * 2 * Math.PI - Math.PI / 2;
    const p = (r: number, a: number) => `${(C + r * Math.cos(a)).toFixed(1)} ${(C + r * Math.sin(a)).toFixed(1)}`;
    return `M${p(r1, a0)} L${p(r2, a0)} A${r2} ${r2} 0 0 1 ${p(r2, a1)} L${p(r1, a1)} A${r1} ${r1} 0 0 0 ${p(r1, a0)} Z`;
  };
  const list = shots(m, who, ga);
  const act = TRACK.map((t) => ({ ...t, v: SEASON[t.k][m - 1] })).sort((a, b) => b.v - a.v);
  return (
    <Frame id="season-map" title="The respiratory year" sub="Tap a month. Darker means more activity. Then see who needs which shot." src={['pn-hmpv', 'pn-fluseason', 'pn-covidseason', 'pn-adultvax', 'pn-rsv', 'pn-rsvinf', 'pn-fluvax', 'pn-covidvax', 'pn-acog']}>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="mx-auto w-full min-w-0 max-w-md">
          <svg viewBox="0 0 340 340" className="h-auto w-full" role="img" aria-label={`Respiratory virus activity ring, ${MON[m - 1]} selected`}>
            {MON.map((name, k) => {
              const a = ((k + 0.5) / 12) * 2 * Math.PI - Math.PI / 2;
              return (
                <g key={name} className="cursor-pointer" onClick={() => setM(k + 1)}>
                  <path d={sector(k, 50, 166)} fill={k + 1 === m ? 'hsl(var(--primary))' : 'transparent'} fillOpacity={0.1} />
                  {TRACK.map((t, j) => <path key={t.k} d={sector(k, 124 - j * 24, 146 - j * 24)} fill={`hsl(${t.h} 75% 48%)`} fillOpacity={0.05 + 0.9 * SEASON[t.k][k]} stroke="hsl(var(--background))" strokeWidth={1} />)}
                  <text x={C + 156 * Math.cos(a)} y={C + 156 * Math.sin(a) + 4} fontSize={11} fontWeight={k + 1 === m ? 800 : 400} textAnchor="middle" fill="currentColor">{name}</text>
                </g>
              );
            })}
            <path d={sector(m - 1, 50, 147)} fill="none" stroke={FG} strokeWidth={2} />
            <text x={C} y={C + 6} fontSize={20} fontWeight={700} textAnchor="middle" fill="currentColor">{MON[m - 1]}</text>
          </svg>
          <Slider label="Month" value={m} min={1} max={12} hint={MON[m - 1]} onChange={setM} />
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">{TRACK.map((t) => <span key={t.k} className="flex items-center gap-1"><span aria-hidden className="h-3 w-3 rounded" style={{ background: `hsl(${t.h} 75% 48%)` }} />{t.l}</span>)}<span className="text-muted-foreground">(outer to inner ring)</span></div>
          <p className="mt-1 text-xs text-muted-foreground">US pattern. Shading is schematic; the start, peak and end months are CDC data.</p>
        </div>
        <div className="min-w-0 space-y-3">
          <Panel title={`Around in ${MON[m - 1]}`}>
            <ul className="space-y-1.5 text-sm">{act.map((t) => <li key={t.k}><div className="flex items-center gap-2"><span className="w-20 shrink-0 font-medium">{t.l}</span><span className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${Math.round(t.v * 100)}%`, background: `hsl(${t.h} 75% 48%)` }} /></span></div><div className="text-xs text-muted-foreground">{t.txt}</div></li>)}</ul>
          </Panel>
          <div>
            <div className="mb-1 text-sm font-medium">Who is in front of you?</div>
            <div className="flex flex-wrap gap-1.5">{WHOS.map((w) => <button key={w.v} type="button" aria-pressed={who === w.v} onClick={() => setWho(w.v)} className={cn('rounded-lg border px-2.5 py-1.5 text-xs font-medium', who === w.v ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>{w.l}</button>)}</div>
          </div>
          {who === 'preg' && <Slider label="Weeks of pregnancy" value={ga} min={6} max={40} onChange={setGa} />}
          <ul className="space-y-1.5" aria-live="polite">
            {list.map((s) => <li key={s.name} className="rounded-xl border p-2.5 text-sm"><div className="flex items-center justify-between gap-2"><span className="font-semibold">{s.name}</span><span className="rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: SHOT[s.say].c }}>{SHOT[s.say].t}</span></div><div className="mt-0.5 text-muted-foreground">{s.text}</div></li>)}
          </ul>
        </div>
      </div>
    </Frame>
  );
}

export const TOOLS_PNA: Record<string, () => ReactElement> = {
  'cap-severity': () => <CapSeverity />,
  'cxr-patterns': () => <CxrPatterns />,
  'cap-regimen': () => <CapRegimen />,
  'treat-days': () => <TreatDays />,
  'pna-classifier': () => <PnaClassifier />,
  'hapvap-regimen': () => <HapvapRegimen />,
  'deescalate': () => <Deescalate />,
  'vae-tier': () => <VaeTier />,
  'virus-picker': () => <VirusPicker />,
  'covid-ladder': () => <CovidLadder />,
  'pjp-engine': () => <PjpEngine />,
  'season-map': () => <SeasonMap />,
};
