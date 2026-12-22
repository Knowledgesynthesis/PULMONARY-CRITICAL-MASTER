/* eslint-disable react-refresh/only-export-components */
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Check, Pause, Play, RotateCcw, X } from 'lucide-react';
import { Frame, Stat } from './Frame';
import { Sorter, Tree, type SortItem, type TreeNode } from './Kit';
import { Slider, Toggle, Segmented, Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Plot } from '@/components/ui/Plot';
import { pathOf } from '@/lib/plot';
import { cn } from '@/lib/utils';
import * as A from '@/lib/clinical/ards';

/* ───────────────────────── shared bits */
const BLUE = 'hsl(215 75% 55%)';
const RED = 'hsl(0 70% 52%)';
const GREEN = 'hsl(150 60% 40%)';
const AMBER = 'hsl(38 92% 50%)';
const VIOLET = 'hsl(265 60% 58%)';
const TEAL = 'hsl(175 70% 40%)';
const n0 = (v: number) => String(Math.round(Number.isFinite(v) ? v : 0));
const n1 = (v: number) => (Number.isFinite(v) ? v : 0).toFixed(1);
const n2 = (v: number) => (Number.isFinite(v) ? v : 0).toFixed(2);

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

const boxCls: Record<Tone, string> = {
  ok: 'border-emerald-500/50 bg-emerald-500/10', warn: 'border-amber-500/50 bg-amber-500/10', stop: 'border-rose-500/50 bg-rose-500/10', info: 'border-sky-500/50 bg-sky-500/10',
};
function Note({ tone, title, children }: { tone: Tone; title: string; children?: ReactNode }) {
  return (
    <div className={cn('min-w-0 rounded-xl border p-2 text-sm', boxCls[tone])}>
      <div className="font-semibold">{title}</div>
      {children && <div className="mt-0.5 text-xs opacity-90">{children}</div>}
    </div>
  );
}

function CheckRow({ ok, label, note }: { ok: boolean; label: string; note: string }) {
  return (
    <li className={cn('flex gap-2 rounded-lg px-2 py-1.5 text-sm', ok ? 'bg-emerald-500/10' : 'bg-rose-500/10')}>
      <span aria-hidden className="mt-0.5 shrink-0">{ok ? <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> : <X className="h-4 w-4 text-rose-600 dark:text-rose-400" />}</span>
      <span className="min-w-0"><span className="font-medium">{label}</span><span className="sr-only">{ok ? ': met' : ': not met'}</span><span className="block text-xs text-muted-foreground">{note}</span></span>
    </li>
  );
}

const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** rAF ticker: calls back with seconds elapsed about 30 times a second; stops on unmount, idles while hidden. */
function useTick(on: boolean, fn: (dt: number) => void) {
  const cb = useRef(fn);
  cb.current = fn;
  useEffect(() => {
    if (!on || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return;
    let raf = 0; let last: number | null = null;
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      if (document.hidden) { last = null; return; }
      if (last === null) { last = now; return; }
      const d = now - last;
      if (d < 32) return;
      last = now;
      cb.current(Math.min(0.1, d / 1000));
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [on]);
}

function PlayButton({ playing, onToggle, label = 'animation' }: { playing: boolean; onToggle: () => void; label?: string }) {
  return (
    <Button variant="outline" onClick={onToggle} aria-label={playing ? `Pause ${label}` : `Play ${label}`}>
      {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {playing ? 'Pause' : 'Play'}
    </Button>
  );
}

/* ═════════════════════════ TOPIC 1: DEFINITION AND MECHANISM */

/* ───────────── two definitions side by side */
type CritPre = 'shock' | 'hfno' | 'niv' | 'district' | 'flash';
const CRIT: Record<CritPre, { l: string; x: A.DefIn }> = {
  shock: { l: 'Ventilated septic shock', x: { support: 'vent', flow: 40, peep: 10, fio2: 0.6, useSpo2: false, pao2: 80, spo2: 92, within7: true, imaging: 'cxr', cardiac: false, risk: true, lowRes: false } },
  hfno: { l: 'Influenza on high flow', x: { support: 'hfno', flow: 50, peep: 5, fio2: 0.6, useSpo2: true, pao2: 64, spo2: 91, within7: true, imaging: 'cxr', cardiac: false, risk: true, lowRes: false } },
  niv: { l: 'Aspiration on CPAP', x: { support: 'niv', flow: 40, peep: 8, fio2: 0.5, useSpo2: false, pao2: 72, spo2: 93, within7: true, imaging: 'cxr', cardiac: false, risk: true, lowRes: false } },
  district: { l: 'District hospital, no gas', x: { support: 'low', flow: 10, peep: 5, fio2: 0.51, useSpo2: true, pao2: 60, spo2: 90, within7: true, imaging: 'us', cardiac: false, risk: true, lowRes: true } },
  flash: { l: 'Flash pulmonary edema', x: { support: 'niv', flow: 40, peep: 8, fio2: 0.6, useSpo2: false, pao2: 75, spo2: 93, within7: true, imaging: 'cxr', cardiac: true, risk: false, lowRes: false } },
};
const bandCol: Record<A.Band, string> = { mild: AMBER, moderate: 'hsl(20 85% 52%)', severe: RED };

function RatioScale({ x }: { x: A.DefIn }) {
  const v = x.useSpo2 ? A.sfRatio(x.spo2, x.fio2) : A.pfRatio(x.pao2, x.fio2);
  const cuts = x.useSpo2 ? [148, 235, 315] : [100, 200, 300];
  const max = 400;
  const sx = (r: number) => 12 + (A.clamp(r, 0, max) / max) * 336;
  const segs: [number, number, A.Band | null, string][] = [[0, cuts[0], 'severe', 'severe'], [cuts[0], cuts[1], 'moderate', 'moderate'], [cuts[1], cuts[2], 'mild', 'mild'], [cuts[2], max, null, 'above the line']];
  return (
    <svg viewBox="0 0 360 74" className="h-auto w-full" role="img" aria-label={`${x.useSpo2 ? 'SpO2/FiO2' : 'PaO2/FiO2'} ratio ${n0(v)}`}>
      {segs.map(([a, b, k, l]) => (
        <g key={l}>
          <rect x={sx(a)} y={26} width={sx(b) - sx(a)} height={18} fill={k ? bandCol[k] : GREEN} fillOpacity={0.35} />
          <text x={(sx(a) + sx(b)) / 2} y={39} textAnchor="middle" fontSize={10} fill="currentColor">{l}</text>
        </g>
      ))}
      {cuts.map((c) => <text key={c} x={sx(c)} y={57} textAnchor="middle" fontSize={10} fill="currentColor" className="text-muted-foreground">{c}</text>)}
      <path d={`M${sx(v)},24 l-6,-9 h12 z`} fill="currentColor" />
      <text x={A.clamp(sx(v), 40, 320)} y={11} textAnchor="middle" fontSize={12} fontWeight={700} fill="currentColor">{x.useSpo2 ? 'S/F' : 'P/F'} {n0(v)}</text>
      <text x={180} y={71} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted-foreground">{x.useSpo2 ? 'SpO2/FiO2, Global Definition bands' : 'PaO2/FiO2 (mmHg), Berlin and Global bands'}</text>
    </svg>
  );
}

function ArdsCriteria() {
  const [x, setX] = useState<A.DefIn>(CRIT.shock.x);
  const [pre, setPre] = useState<CritPre | null>('shock');
  const set = (p: Partial<A.DefIn>) => {
    setPre(null);
    setX((o) => { const m = { ...o, ...p }; if (m.support === 'low') { m.flow = Math.min(m.flow, 15); m.fio2 = A.round(0.21 + 0.03 * m.flow, 2); } else if (p.support === 'hfno') m.flow = Math.max(m.flow, 20); return m; });
  };
  const b = A.berlin(x); const g = A.global2024(x);
  const why = b.met && g.met ? 'Both definitions agree. A Berlin case is always a Global case; the newer one only widens the door.'
    : g.met ? `Only the Global Definition fits: ${b.checks.filter((c) => !c.ok).map((c) => c.note.replace(/\.$/, '')).join('; ')}. The lung injury is the same, so treat it the same way.`
      : b.met ? 'Berlin fits, but the Global Definition also asks for a named acute risk factor. Find it: it is the thing you need to treat.'
        : `Neither fits. First gap: ${g.checks.find((c) => !c.ok)?.label.toLowerCase()}.`;
  return (
    <Frame id="ards-criteria" title="Is it ARDS? Berlin 2012 next to the 2024 Global Definition" sub="Change one thing at a time and watch which criterion falls." src={['ar-berlin', 'ar-global']}>
      <Chips label="Patients" items={(Object.keys(CRIT) as CritPre[]).map((k) => ({ v: k, l: CRIT[k].l }))} active={pre} onPick={(k) => { setPre(k); setX(CRIT[k].x); }} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Segmented label="Support" value={x.support} onChange={(v) => set({ support: v })} options={[{ v: 'low', l: 'Mask' }, { v: 'hfno', l: 'High flow' }, { v: 'niv', l: 'NIV/CPAP' }, { v: 'vent', l: 'Ventilator' }]} />
          <div className="grid gap-3 sm:grid-cols-2">
            {x.support === 'hfno' && <Slider label="Flow" value={x.flow} min={10} max={70} step={5} unit=" L/min" onChange={(v) => set({ flow: v })} />}
            {x.support === 'low' && <Slider label="Oxygen flow" value={x.flow} min={1} max={15} unit=" L/min" onChange={(v) => set({ flow: v })} hint={`Estimated FiO2 0.21 + 0.03 x flow = ${n2(x.fio2)}`} />}
            {(x.support === 'niv' || x.support === 'vent') && <Slider label="PEEP" value={x.peep} min={0} max={20} unit=" cm H2O" onChange={(v) => set({ peep: v })} />}
            {x.support !== 'low' && <Slider label="FiO2" value={x.fio2} min={0.21} max={1} step={0.01} onChange={(v) => set({ fio2: v })} />}
          </div>
          <Segmented label="Oxygen measured by" value={x.useSpo2 ? 's' : 'p'} onChange={(v) => set({ useSpo2: v === 's' })} options={[{ v: 'p', l: 'Blood gas (PaO2)' }, { v: 's', l: 'Oximeter (SpO2)' }]} />
          {x.useSpo2 ? <Slider label="SpO2" value={x.spo2} min={70} max={100} unit="%" onChange={(v) => set({ spo2: v })} /> : <Slider label="PaO2" value={x.pao2} min={35} max={250} unit=" mmHg" onChange={(v) => set({ pao2: v })} />}
          <Segmented label="Imaging" value={x.imaging} onChange={(v) => set({ imaging: v })} options={[{ v: 'cxr', l: 'Bilateral, film or CT' }, { v: 'us', l: 'Bilateral, ultrasound' }, { v: 'one', l: 'One side' }, { v: 'none', l: 'Clear' }]} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Item label="Began within 7 days" on={x.within7} onChange={(v) => set({ within7: v })} />
            <Item label="Acute risk factor named" on={x.risk} onChange={(v) => set({ risk: v })} />
            <Item label="Heart failure or overload explains it" on={x.cardiac} onChange={(v) => set({ cardiac: v })} />
            <Item label="Resource-limited setting" on={x.lowRes} onChange={(v) => set({ lowRes: v })} />
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <RatioScale x={x} />
          <div className="grid gap-3 sm:grid-cols-2">
            {[{ k: 'Berlin 2012', d: b }, { k: 'Global 2024', d: g }].map(({ k, d }) => (
              <div key={k} className="min-w-0 rounded-xl border p-2">
                <div className="flex items-baseline justify-between gap-2"><span className="text-xs font-semibold uppercase text-muted-foreground">{k}</span></div>
                <div className="mb-1.5 font-semibold" style={{ color: d.met ? (d.band ? bandCol[d.band] : GREEN) : undefined }}>{d.title}</div>
                <ul className="space-y-1">{d.checks.map((c) => <CheckRow key={c.label} {...c} />)}</ul>
              </div>
            ))}
          </div>
          <Verdict tone={b.met || g.met ? 'warn' : 'info'} title={b.met && b.band ? `Berlin ${b.band}: hospital mortality ${A.BERLIN_MORT[b.band].pct}% (95% CI ${A.BERLIN_MORT[b.band].ci}) in the derivation cohorts` : g.met ? 'ARDS by the Global Definition' : 'Not ARDS by either definition'}>
            {why}{x.support === 'niv' && b.met && ' On NIV or CPAP, Berlin allows only the mild label, whatever the ratio.'}
          </Verdict>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── SHOWPIECE: the alveolus over 28 days */
type Bit = 'surf' | 't1' | 't2' | 'edema' | 'hm' | 'neut' | 'clot' | 'fib' | 'cap';
const BITS: Record<Bit, { l: string; c: string; say: string }> = {
  surf: { l: 'Surfactant film', c: TEAL, say: 'Made by type 2 cells. Plasma protein that leaks in inactivates it, surface tension rises and alveoli collapse at end expiration.' },
  t1: { l: 'Type 1 cells', c: 'hsl(200 55% 55%)', say: 'Thin flat cells that cover most of the gas-exchange surface. They die first and leave the basement membrane bare.' },
  t2: { l: 'Type 2 cells', c: 'hsl(140 50% 42%)', say: 'Cuboidal. They make surfactant, pump sodium and water out, then multiply in the proliferative phase and turn into new type 1 cells.' },
  edema: { l: 'Protein-rich edema', c: 'hsl(45 90% 50%)', say: 'The capillary wall leaks at normal hydrostatic pressure. Fluid protein is over 0.65 of plasma protein; in cardiogenic edema it is under.' },
  hm: { l: 'Hyaline membranes', c: 'hsl(335 70% 55%)', say: 'Fibrin, plasma protein and dead cells pressed against the wall. The signature of diffuse alveolar damage.' },
  neut: { l: 'Neutrophils', c: 'hsl(270 55% 55%)', say: 'Cross the injured wall and release proteases and oxidants, which widens the leak.' },
  clot: { l: 'Capillary microthrombi', c: 'hsl(350 55% 32%)', say: 'Block perfusion of ventilated units. Dead space rises, and a high dead space predicts death.' },
  fib: { l: 'Fibroblasts and collagen', c: 'hsl(25 55% 45%)', say: 'Some patients lay down matrix instead of clearing it: stiff lung, dead space, long ventilation.' },
  cap: { l: 'Capillary', c: RED, say: 'In a flooded alveolus blood passes without meeting gas. That is shunt, and extra FiO2 barely helps.' },
};
const ring = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const p = (a: number) => `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  return `M${p(a0)} A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)}`;
};
const NEUT = [[150, 178], [186, 196], [118, 196], [164, 214], [206, 168], [136, 152], [98, 172], [190, 226], [130, 226]];
const T2 = [0.35, 2.75, 1.05, 2.05, 4.1, 5.3, 0.0, 3.25, 1.55, 4.7, 5.75, 3.7];

function Alveolus({ p, hi }: { p: A.Phase; hi: Bit | null }) {
  const cx = 155; const cy = 155; const r = 92;
  const wall = 5 + 9 * p.edema + 15 * p.fibro;
  const level = cy + r - 2 * r * 0.78 * p.edema;
  const n2c = 2 + Math.round(10 * p.type2);
  const dim = (b: Bit) => (hi && hi !== b ? 0.25 : 1);
  return (
    <svg viewBox="0 0 330 330" className="h-auto w-full" role="img" aria-label={`Alveolus, ${p.name.toLowerCase()} phase`}>
      <defs>
        <clipPath id="ar-alv"><circle cx={cx} cy={cy} r={r - 1} /></clipPath>
      </defs>
      {/* capillary ring */}
      <g opacity={dim('cap')}>
        <circle cx={cx} cy={cy} r={r + wall + 16} fill="none" stroke="hsl(0 60% 70% / .35)" strokeWidth={28} />
        {Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2; const R = r + wall + 16; const ox = 1 - p.edema * 0.8; return <ellipse key={i} cx={cx + R * Math.cos(a)} cy={cy + R * Math.sin(a)} rx={8} ry={6} transform={`rotate(${(a * 180) / Math.PI + 90} ${cx + R * Math.cos(a)} ${cy + R * Math.sin(a)})`} fill={`hsl(${358 - 60 * (1 - ox)} 65% ${46 + 4 * ox}%)`} />; })}
      </g>
      {p.clot > 0.05 && <g opacity={dim('clot') * Math.min(1, p.clot + 0.2)}>{[2.4, 5.6, 0.7].map((a, i) => { const R = r + wall + 16; return <path key={a} d={ring(cx, cy, R, a, a + 0.16 + 0.22 * p.clot * (i === 0 ? 1.3 : 1))} stroke={BITS.clot.c} strokeWidth={24} fill="none" />; })}</g>}
      {/* interstitium */}
      <circle cx={cx} cy={cy} r={r + wall / 2} fill="none" stroke={p.fibro > 0.3 ? 'hsl(30 45% 62%)' : 'hsl(48 60% 75%)'} strokeOpacity={0.75} strokeWidth={wall} />
      {p.fibro > 0.05 && <g opacity={dim('fib') * Math.min(1, 0.35 + p.fibro)}>
        {Array.from({ length: Math.round(22 * p.fibro) }, (_, i) => { const a = i * 0.95; const R = r + wall * 0.5; return <path key={i} d={ring(cx, cy, R + ((i % 3) - 1) * wall * 0.28, a, a + 0.42)} stroke={BITS.fib.c} strokeWidth={2.2} fill="none" />; })}
        {Array.from({ length: Math.round(5 * p.fibro) }, (_, i) => <path key={`b${i}`} d={`M${78 + i * 30},${205 - (i % 2) * 14} q18,-16 34,-3 t30,-7`} stroke={BITS.fib.c} strokeWidth={2.4} fill="none" />)}
      </g>}
      {/* air space */}
      <circle cx={cx} cy={cy} r={r} fill="hsl(200 70% 85% / .22)" />
      <g clipPath="url(#ar-alv)">
        {p.edema > 0.02 && <path d={`M0,${level} q40,-7 80,0 t80,0 t80,0 t80,0 V330 H0 z`} fill={BITS.edema.c} fillOpacity={0.42 * dim('edema')} />}
      </g>
      {/* lining */}
      <g opacity={dim('surf')}><circle cx={cx} cy={cy} r={r - 11} fill="none" stroke={TEAL} strokeWidth={2} strokeDasharray="5 3" strokeOpacity={A.clamp(1 - Math.max(p.edema, p.membrane) * 1.1 - 0.5 * p.fibro, 0, 1)} /></g>
      <g opacity={dim('t1')}>{Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + 0.05; const live = A.clamp(p.type1 * 10 - i * 0.85, 0, 1); return <path key={i} d={ring(cx, cy, r - 3, a, a + 0.54)} stroke={BITS.t1.c} strokeWidth={5} strokeLinecap="round" fill="none" strokeOpacity={0.12 + 0.88 * live} strokeDasharray={live < 0.5 ? '4 4' : undefined} />; })}</g>
      {p.membrane > 0.05 && <g opacity={dim('hm') * Math.min(1, p.membrane + 0.15)}>{[0.25, 1.45, 2.6, 3.9, 5.2].map((a) => <path key={a} d={ring(cx, cy, r - 9, a, a + 0.35 + 0.65 * p.membrane)} stroke={BITS.hm.c} strokeWidth={7} strokeLinecap="round" fill="none" />)}</g>}
      <g opacity={dim('t2')}>{T2.slice(0, n2c).map((a, i) => { const X = cx + (r - 10) * Math.cos(a); const Y = cy + (r - 10) * Math.sin(a); return <g key={a} transform={`rotate(${(a * 180) / Math.PI} ${X} ${Y})`}><rect x={X - 9} y={Y - 9} width={18} height={18} rx={4} fill={BITS.t2.c} fillOpacity={i < 2 ? 0.95 : 0.8} /><circle cx={X} cy={Y} r={4} fill="hsl(140 40% 20%)" /></g>; })}</g>
      <g opacity={dim('neut')}>{NEUT.slice(0, Math.round(9 * p.neutro)).map(([X, Y]) => <g key={`${X}-${Y}`}><circle cx={X} cy={Y} r={9} fill="hsl(270 60% 85%)" stroke={BITS.neut.c} /><circle cx={X - 3} cy={Y - 2} r={3} fill={BITS.neut.c} /><circle cx={X + 3} cy={Y - 1} r={3} fill={BITS.neut.c} /><circle cx={X} cy={Y + 3} r={3} fill={BITS.neut.c} /></g>)}</g>
      <text x={cx} y={cy - 38} textAnchor="middle" fontSize={12} fill="currentColor" fontWeight={600}>{p.edema > 0.75 ? 'flooded' : 'air'}</text>
      <text x={165} y={324} textAnchor="middle" fontSize={11} fill="currentColor" className="text-muted-foreground">Schematic alveolus with its capillary, not to scale</text>
    </svg>
  );
}

function ChestAndCt({ p }: { p: A.Phase }) {
  const o = Math.max(p.edema, 0.8 * p.membrane);
  const blobs = [[52, 48, 15], [46, 72, 18], [60, 96, 17], [70, 62, 12], [118, 50, 14], [130, 76, 18], [116, 98, 17], [108, 66, 12]];
  return (
    <svg viewBox="0 0 330 150" className="h-auto w-full" role="img" aria-label="Chest film and CT slice schematic for this day">
      <defs>
        <clipPath id="ar-film"><path d="M74,22 C50,22 34,60 32,112 C50,122 68,120 78,112 C82,80 82,40 74,22 z M98,22 C122,22 138,60 140,112 C122,122 106,120 96,112 C90,80 90,40 98,22 z" /></clipPath>
        <clipPath id="ar-ct"><path d="M232,34 C206,30 190,62 194,96 C202,116 226,116 236,100 C240,78 240,54 232,34 z M260,34 C286,30 302,62 298,96 C290,116 266,116 256,100 C252,78 252,54 260,34 z" /></clipPath>
        <linearGradient id="ar-dep" x1="0" x2="0" y1="0" y2="1"><stop offset={`${A.clamp(78 - 68 * o, 5, 90)}%`} stopColor="white" stopOpacity={0.12 * o} /><stop offset="100%" stopColor="white" stopOpacity={0.95 * o} /></linearGradient>
      </defs>
      <rect x={8} y={6} width={156} height={124} rx={8} fill="hsl(220 15% 26%)" />
      <g clipPath="url(#ar-film)"><rect x={8} y={6} width={156} height={124} fill="hsl(220 20% 8%)" />
        {blobs.map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r * (0.5 + 0.7 * o)} fill="white" fillOpacity={0.62 * o} />)}
        {p.fibro > 0.1 && Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${34 + (i % 6) * 18},${40 + (i % 4) * 20} l9,7 l-6,10 l10,6`} stroke="white" strokeOpacity={0.55 * p.fibro} fill="none" />)}
      </g>
      <path d="M84,58 q-14,34 -4,54 q26,14 36,-4 q-4,-32 -20,-52 z" fill="hsl(220 8% 72%)" />
      <text x={86} y={144} textAnchor="middle" fontSize={11} fill="currentColor">Film: {o > 0.5 ? 'bilateral opacities' : p.fibro > 0.4 ? 'coarse lines remain' : o > 0.15 ? 'patchy, clearing' : 'clear'}</text>
      <rect x={172} y={6} width={150} height={124} rx={8} fill="hsl(220 15% 20%)" />
      <ellipse cx={246} cy={70} rx={70} ry={52} fill="hsl(220 8% 55%)" />
      <g clipPath="url(#ar-ct)"><rect x={180} y={20} width={130} height={100} fill="hsl(220 20% 8%)" /><rect x={180} y={30} width={130} height={86} fill="url(#ar-dep)" />
        {p.fibro > 0.1 && Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${196 + (i % 5) * 22},${48 + (i % 3) * 20} l7,6 l-4,8`} stroke="white" strokeOpacity={0.6 * p.fibro} fill="none" />)}
      </g>
      <circle cx={246} cy={104} r={8} fill="hsl(40 30% 88%)" />
      <text x={246} y={18} textAnchor="middle" fontSize={9} fill="white">front</text>
      <text x={246} y={127} textAnchor="middle" fontSize={9} fill="white">back (down when supine)</text>
      <text x={246} y={144} textAnchor="middle" fontSize={11} fill="currentColor">CT: {o > 0.5 ? 'dependent collapse' : p.fibro > 0.4 ? 'reticular change' : 'mostly aerated'}</text>
    </svg>
  );
}

const PHASE_SAY: Record<A.Phase['name'], { t: string; s: string }> = {
  Normal: { t: 'Before the hit', s: 'Thin wall, dry air space, one capillary wrapped around it. Pick a day to start.' },
  Exudative: { t: 'Exudative phase, about the first 7 days', s: 'The barrier breaks. Protein-rich fluid floods the air space, surfactant fails, hyaline membranes form. Shunt and stiffness peak here, and so does the chance to protect the lung.' },
  Proliferative: { t: 'Proliferative phase, from about day 7, often past 3 weeks', s: 'Type 2 cells multiply and pump fluid out. Most lungs start to reaerate and patients come off the ventilator.' },
  Fibrotic: { t: 'Fibrotic path', s: 'Not every patient goes here. Collagen replaces the thin wall: low compliance, high dead space, long ventilation.' },
  Repaired: { t: 'Repair', s: 'Type 2 cells have become new type 1 cells and the matrix has been cleared. Lung function usually returns further than muscle strength does.' },
};

function ArdsPhases() {
  const [day, setDay] = useState(3);
  const [heals, setHeals] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [hi, setHi] = useState<Bit | null>(null);
  useTick(playing, (dt) => setDay((d) => { const n = d + dt * 1.6; if (n >= 28) { setPlaying(false); return 28; } return n; }));
  const p = A.phaseAt(day, heals);
  const course = useMemo(() => Array.from({ length: 113 }, (_, i) => ({ d: i / 4, p: A.phaseAt(i / 4, heals) })), [heals]);
  const LINES: { k: 'edema' | 'membrane' | 'type2' | 'fibro'; l: string; c: string }[] = [{ k: 'edema', l: 'Edema', c: BITS.edema.c }, { k: 'membrane', l: 'Hyaline membranes', c: BITS.hm.c }, { k: 'type2', l: 'Type 2 cells', c: BITS.t2.c }, { k: 'fibro', l: 'Fibrosis', c: BITS.fib.c }];
  const say = PHASE_SAY[p.name];
  return (
    <Frame id="ards-phases" title="Inside the alveolus, day 0 to 28" sub="Drag the day. Tap a name to light that structure." src={['ar-nrdp', 'ar-subph']}>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0"><Alveolus p={p} hi={hi} /></div>
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[180px] flex-1"><Slider label="Day after the insult" value={A.round(day, 1)} min={0} max={28} step={0.5} onChange={(v) => { setPlaying(false); setDay(v); }} /></div>
            <PlayButton playing={playing} label="the course" onToggle={() => { if (day >= 28) setDay(0); setPlaying(!playing); }} />
          </div>
          <Segmented label="After the second week" value={heals ? 'r' : 'f'} onChange={(v) => setHeals(v === 'r')} options={[{ v: 'r', l: 'Repairs' }, { v: 'f', l: 'Scars' }]} />
          <Verdict tone={p.name === 'Exudative' ? 'stop' : p.name === 'Fibrotic' ? 'warn' : p.name === 'Proliferative' ? 'info' : 'ok'} title={say.t}>{say.s}</Verdict>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Compliance, typical shape" value={`${n0(p.crs)} mL/cm H2O`} tone={p.crs < 40 ? RED : undefined} />
            <Stat label="Shunt, typical shape" value={`${n0(p.shunt)}%`} tone={p.shunt > 20 ? RED : undefined} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(BITS) as Bit[]).map((b) => (
              <button key={b} type="button" aria-pressed={hi === b} onClick={() => setHi(hi === b ? null : b)} className={cn('flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs', hi === b ? 'border-primary bg-primary/10 font-semibold' : 'hover:bg-muted')}>
                <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: BITS[b].c }} />{BITS[b].l}
              </button>
            ))}
          </div>
          {hi && <p className="fade-in rounded-xl bg-muted/60 p-2 text-sm" aria-live="polite"><b>{BITS[hi].l}.</b> {BITS[hi].say}</p>}
        </div>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0"><ChestAndCt p={p} /></div>
        <div className="min-w-0">
          <Plot w={360} h={190} x={[0, 28]} y={[0, 1.05]} xTicks={[0, 7, 14, 21, 28]} yTicks={[]} xLabel="Days" yLabel="Amount" title="What fills the alveolus over 28 days">
            {(sx, sy) => (
              <>
                <rect x={sx(0)} y={sy(1.05)} width={sx(7) - sx(0)} height={sy(0) - sy(1.05)} fill={RED} fillOpacity={0.06} />
                {LINES.map((l) => <path key={l.k} d={pathOf(course.map((c): [number, number] => [c.d, c.p[l.k]]), sx, sy)} fill="none" stroke={l.c} strokeWidth={2.2} />)}
                <line x1={sx(day)} x2={sx(day)} y1={sy(1.05)} y2={sy(0)} stroke="currentColor" strokeWidth={1.4} strokeDasharray="3 3" />
              </>
            )}
          </Plot>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">{LINES.map((l) => <span key={l.k} className="flex items-center gap-1"><span aria-hidden className="h-0.5 w-4" style={{ background: l.c }} />{l.l}</span>)}</div>
          <p className="mt-1 text-xs text-muted-foreground">Shapes show order and overlap. Timing varies from patient to patient, and only about 45% of patients who met Berlin criteria had diffuse alveolar damage at autopsy.</p>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── edema sorter */
const EDEMA: SortItem[] = [
  { text: 'Lung ultrasound: patchy B-lines with spared areas, ragged pleural line, less sliding', bucket: 'ards', why: 'Inflammation is patchy and involves the pleura. In one key series reduced sliding was seen in every ARDS case and no cardiogenic case.' },
  { text: 'Lung ultrasound: even B-lines on both sides, smooth pleural line, normal sliding', bucket: 'cardio', why: 'Hydrostatic fluid spreads evenly and leaves the pleural surface normal.' },
  { text: 'Edema fluid to plasma protein ratio 0.82', bucket: 'ards', why: 'Over 0.65 means protein leaked through a damaged barrier (sensitivity and specificity about 81%).' },
  { text: 'BNP 1,450 pg/mL with an LVEF of 25%', bucket: 'cardio', why: 'A BNP over 500 pg/mL favours a cardiac cause, and the echo gives you the mechanism.' },
  { text: 'BNP 60 pg/mL, normal LV function', bucket: 'ards', why: 'BNP under 100 pg/mL was 95% specific for ARDS, but only 27% sensitive: a higher value does not exclude it.' },
  { text: 'CT: ground glass around the hila and upper lobes, big right effusion', bucket: 'cardio', why: 'Central or upper-lobe ground glass was 90 to 95% specific for cardiogenic edema.' },
  { text: 'PaO2/FiO2 of 140', bucket: 'none', why: 'Both can cause any degree of hypoxemia. The ratio grades severity; it does not name the cause.' },
  { text: 'Bilateral opacities on a portable film', bucket: 'none', why: 'Both conditions give this film. Portable films separate the two poorly.' },
  { text: 'Opacities clear within 24 hours of diuretic and CPAP', bucket: 'cardio', why: 'Hydrostatic fluid leaves as fast as it came. Hyaline membranes and collapse take days.' },
  { text: 'Aspiration 18 hours ago, lung densest at the back on CT', bucket: 'ards', why: 'A named risk factor inside 7 days, with weight-dependent collapse under a heavy wet lung.' },
  { text: 'A wedge pressure of 20 mmHg in a patient with septic shock after 6 L of fluid', bucket: 'none', why: 'ARDS and raised filling pressure can coexist, so Berlin dropped the wedge criterion. Ask whether overload fully explains the picture.' },
  { text: 'New S3, cold hands, raised JVP and acute mitral regurgitation on echo', bucket: 'cardio', why: 'A cardiac lesion that fully explains the edema. Treat the valve and the load.' },
];
function EdemaSorter() {
  return <Sorter id="edema-sorter" title="Leaky wall or high pressure?" sub="Sort each finding. No single test settles it; the pattern does." src={['ar-edema', 'ar-nrdp']}
    buckets={[{ id: 'ards', label: 'Favours ARDS', hue: 265, hint: 'permeability' }, { id: 'cardio', label: 'Favours cardiogenic', hue: 0, hint: 'hydrostatic' }, { id: 'none', label: 'Does not separate', hue: 210, hint: 'seen in both' }]} items={EDEMA} />;
}

/* ───────────── one gas, five indices */
interface OxIn { pao2: number; spo2: number; fio2: number; map: number; paco2: number; alt: number; link: boolean }
const OX: Record<string, { l: string; x: OxIn }> = {
  severe: { l: 'Severe ARDS', x: { pao2: 58, spo2: 88, fio2: 0.9, map: 22, paco2: 55, alt: 0, link: true } },
  same: { l: 'Same P/F, more pressure', x: { pao2: 60, spo2: 90, fio2: 0.5, map: 26, paco2: 45, alt: 0, link: true } },
  high: { l: 'Denver, 1,600 m', x: { pao2: 62, spo2: 91, fio2: 0.25, map: 8, paco2: 34, alt: 1600, link: true } },
  over: { l: 'SpO2 99%', x: { pao2: 160, spo2: 99, fio2: 0.6, map: 14, paco2: 40, alt: 0, link: true } },
};
function OxygenationIndex() {
  const [x, setX] = useState<OxIn>(OX.severe.x);
  const [pre, setPre] = useState<string | null>('severe');
  const set = (p: Partial<OxIn>) => { setPre(null); setX((o) => { const m = { ...o, ...p }; if (m.link && (p.pao2 !== undefined || p.link)) m.spo2 = A.clamp(Math.round(100 * A.satOf(m.pao2)), 50, 100); return m; }); };
  const pb = 760 * Math.exp(-x.alt / 7990);
  const pf = A.pfRatio(x.pao2, x.fio2); const sf = A.sfRatio(x.spo2, x.fio2);
  const oi = A.oxIndex(x.map, x.fio2, x.pao2); const osi = A.osIndex(x.map, x.fio2, x.spo2);
  const aa = Math.max(0, A.alveolarO2(x.fio2, x.paco2, pb) - x.pao2);
  const adj = x.alt > 1000 ? pb / 760 : 1;
  const bp = A.bandPF(pf * adj); const bs = x.spo2 <= 97 ? A.bandSF(sf * adj) : null;
  const rows: { k: string; f: string; v: string; pct: number; band: string; use: string; c: string }[] = [
    { k: 'P/F', f: `${x.pao2} / ${n2(x.fio2)}${adj < 1 ? ` x ${n2(adj)}` : ''}`, v: n0(pf * adj), pct: A.clamp(1 - (pf * adj) / 400, 0, 1), band: bp ?? 'above 300', use: 'Berlin and Global. Ignores pressure: more PEEP can improve it without healing the lung.', c: bp ? bandCol[bp] : GREEN },
    { k: 'S/F', f: `${x.spo2} / ${n2(x.fio2)}${adj < 1 ? ` x ${n2(adj)}` : ''}`, v: n0(sf * adj), pct: A.clamp(1 - (sf * adj) / 450, 0, 1), band: x.spo2 > 97 ? 'not valid: SpO2 over 97%' : bs ?? 'above 315', use: 'Global Definition, when there is no gas. Cutoffs 315, 235, 148.', c: bs ? bandCol[bs] : x.spo2 > 97 ? VIOLET : GREEN },
    { k: 'OI', f: `${x.map} x ${n2(x.fio2)} x 100 / ${x.pao2}`, v: n1(oi), pct: A.clamp(oi / 45, 0, 1), band: oi >= 40 ? 'over 40: newborn ECMO range' : oi >= 16 ? 'severe PARDS (16 or more)' : oi >= 4 ? 'mild or moderate PARDS' : 'under 4', use: 'Children and newborns. Counts the pressure you are paying for the PaO2.', c: oi >= 16 ? RED : oi >= 4 ? AMBER : GREEN },
    { k: 'OSI', f: `${x.map} x ${n2(x.fio2)} x 100 / ${x.spo2}`, v: n1(osi), pct: A.clamp(osi / 30, 0, 1), band: x.spo2 > 97 ? 'not valid: SpO2 over 97%' : osi >= 12 ? 'severe PARDS (12 or more)' : osi >= 5 ? 'mild or moderate PARDS' : 'under 5', use: 'Pediatric OI without an arterial line.', c: x.spo2 > 97 ? VIOLET : osi >= 12 ? RED : osi >= 5 ? AMBER : GREEN },
    { k: 'A-a', f: `PAO2 ${n0(A.alveolarO2(x.fio2, x.paco2, pb))} - ${x.pao2}`, v: n0(aa), pct: A.clamp(aa / 600, 0, 1), band: 'grows with FiO2', use: 'Tells lung disease from pure hypoventilation. Poor for tracking ARDS because it moves with FiO2.', c: BLUE },
  ];
  return (
    <Frame id="oxygenation-index" title="One gas, five oxygen indices" sub="Same patient, different denominators. See what each one hides." src={['ar-global', 'ar-palicc2', 'ar-peds-ecmo']}>
      <Chips label="Try" items={Object.keys(OX).map((k) => ({ v: k, l: OX[k].l }))} active={pre} onPick={(k) => { setPre(k); setX(OX[k].x); }} />
      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="min-w-0 space-y-3">
          <Slider label="PaO2" value={x.pao2} min={30} max={300} unit=" mmHg" onChange={(v) => set({ pao2: v })} />
          <Slider label="SpO2" value={x.spo2} min={50} max={100} unit="%" onChange={(v) => set({ spo2: v, link: false })} />
          <Toggle label="SpO2 follows PaO2 on the standard curve" on={x.link} onChange={(v) => set({ link: v })} />
          <Slider label="FiO2" value={x.fio2} min={0.21} max={1} step={0.01} onChange={(v) => set({ fio2: v })} />
          <Slider label="Mean airway pressure" value={x.map} min={5} max={35} unit=" cm H2O" onChange={(v) => set({ map: v })} />
          <Slider label="PaCO2" value={x.paco2} min={20} max={100} unit=" mmHg" onChange={(v) => set({ paco2: v })} />
          <Slider label="Altitude" value={x.alt} min={0} max={4000} step={100} unit=" m" onChange={(v) => set({ alt: v })} hint={`Barometric pressure about ${n0(pb)} mmHg${x.alt > 1000 ? '. Over 1,000 m: multiply P/F and S/F by pressure/760.' : ''}`} />
        </div>
        <div className="min-w-0 space-y-2" aria-live="polite">
          {rows.map((r) => (
            <div key={r.k} className="rounded-xl border p-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="font-semibold">{r.k} <span className="text-xs font-normal text-muted-foreground">{r.f}</span></span><span className="text-xl font-bold tabular-nums" style={{ color: r.c }}>{r.v}</span></div>
              <div className="my-1 h-2 rounded-full bg-muted"><div className="h-2 rounded-full transition-all" style={{ width: `${Math.max(2, r.pct * 100)}%`, background: r.c }} /></div>
              <div className="text-xs"><b>{r.band}.</b> <span className="text-muted-foreground">{r.use}</span></div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3"><Verdict tone={bp === 'severe' ? 'stop' : bp ? 'warn' : 'info'} title={x.spo2 > 97 ? 'Turn the oxygen down before you trust the oximeter' : bp ? `P/F ${n0(pf * adj)}: ${bp} band, OI ${n1(oi)}` : 'Oxygenation is above the ARDS line'}>
        {x.spo2 > 97 ? 'Above 97% the dissociation curve is flat: a PaO2 of 95 and one of 400 give the same SpO2. Lower FiO2 until SpO2 is 97% or less, then calculate.' : `Two patients can share a P/F of ${n0(pf * adj)}. The one who needs a mean pressure of 25 to get there has the sicker lung, and only OI and OSI show it.`}
      </Verdict></div>
    </Frame>
  );
}

/* ═════════════════════════ TOPIC 2: PROTECTIVE VENTILATION AND RESCUE */

/* ───────────── SHOWPIECE: the ARDSNet protocol engine */
interface NetPt { l: string; story: string; sex: A.Sex; cm: number; sick: A.Sick; v: A.VentState }
type NetId = 'first' | 'stiff' | 'acid' | 'better';
const NET: Record<NetId, NetPt> = {
  first: { l: 'First hour, 10 mL/kg', story: 'Pneumonia, just intubated. Someone dialed 10 mL/kg and FiO2 0.8 with PEEP 5.', sex: 'female', cm: 165, sick: { crs: 32, shunt: 0.38, recruit: 0.012, hco3: 23, dead: 0.3, vco2: 200, hb: 10 }, v: { vt: 10, rr: 14, peep: 5, fio2: 0.8 } },
  stiff: { l: 'Stiff lung', story: 'Severe ARDS, day 2. The plateau will not come down easily.', sex: 'male', cm: 178, sick: { crs: 23, shunt: 0.42, recruit: 0.007, hco3: 24, dead: 0.27, vco2: 220, hb: 10 }, v: { vt: 8, rr: 20, peep: 8, fio2: 0.7 } },
  acid: { l: 'Septic acidosis', story: 'Bicarbonate is 13 from lactate. The set rate of 18 cannot compensate.', sex: 'female', cm: 170, sick: { crs: 30, shunt: 0.34, recruit: 0.012, hco3: 13, dead: 0.3, vco2: 230, hb: 9 }, v: { vt: 6, rr: 18, peep: 8, fio2: 0.5 } },
  better: { l: 'Getting better', story: 'Day 5. PaO2 is high and nobody has touched the FiO2.', sex: 'male', cm: 172, sick: { crs: 42, shunt: 0.2, recruit: 0.008, hco3: 25, dead: 0.2, vco2: 200, hb: 10 }, v: { vt: 6, rr: 26, peep: 12, fio2: 0.7 } },
};
interface LogRow { h: number; pplat: number; ph: number; pf: number; spo2: number }

function PeepTable({ t, title, cur, next, on, onPick }: { t: A.Row[]; title: string; cur: number; next: number | null; on: boolean; onPick: () => void }) {
  return (
    <div className={cn('min-w-0 rounded-xl border p-2', on ? 'border-primary' : 'opacity-80')}>
      <div className="mb-1 flex items-center justify-between gap-2 text-sm"><span className="font-semibold">{title}</span>
        <button type="button" onClick={onPick} aria-pressed={on} className={cn('rounded-full border px-2 py-0.5 text-xs', on ? 'border-primary bg-primary/10 font-semibold' : 'hover:bg-muted')}>{on ? 'In use' : 'Use this table'}</button>
      </div>
      <div className="overflow-x-auto pb-1">
        <table className="w-max border-separate border-spacing-0.5 text-center text-xs tabular-nums">
          <tbody>
            <tr><th scope="row" className="pr-1 text-left font-medium text-muted-foreground">FiO2</th>{t.map(([f, p], i) => <td key={`${f}-${p}`} className={cn('min-w-[30px] rounded px-1 py-1', i === cur ? 'bg-primary font-bold text-primary-foreground' : i === next ? 'bg-amber-500/30 font-semibold' : 'bg-muted')}>{f.toFixed(1)}</td>)}</tr>
            <tr><th scope="row" className="pr-1 text-left font-medium text-muted-foreground">PEEP</th>{t.map(([f, p], i) => <td key={`${f}-${p}`} className={cn('rounded px-1 py-1', i === cur ? 'bg-primary font-bold text-primary-foreground' : i === next ? 'bg-amber-500/30 font-semibold' : 'bg-muted')}>{p}</td>)}</tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Spark({ log, get, y, goal, label, c, ticks }: { log: LogRow[]; get: (r: LogRow) => number; y: [number, number]; goal: [number, number]; label: string; c: string; ticks: number[] }) {
  const xm = Math.max(12, ...log.map((r) => r.h));
  return (
    <Plot w={240} h={130} x={[0, xm]} y={y} xTicks={[0, xm / 2, xm]} yTicks={ticks} xLabel="Hours" title={`${label} over time`} pad={{ l: 34, r: 8, t: 18, b: 30 }}>
      {(sx, sy) => (
        <>
          <rect x={sx(0)} width={sx(xm) - sx(0)} y={sy(goal[1])} height={Math.max(0, sy(goal[0]) - sy(goal[1]))} fill={GREEN} fillOpacity={0.15} />
          <text x={sx(0)} y={11} fontSize={11} fontWeight={600} fill="currentColor">{label}</text>
          {log.length > 1 && <path d={pathOf(log.map((r): [number, number] => [r.h, A.clamp(get(r), y[0], y[1])]), sx, sy)} fill="none" stroke={c} strokeWidth={2} />}
          {log.map((r) => <circle key={r.h} cx={sx(r.h)} cy={sy(A.clamp(get(r), y[0], y[1]))} r={2.8} fill={c} />)}
        </>
      )}
    </Plot>
  );
}

function ArdsNet() {
  const [id, setId] = useState<NetId>('first');
  const [sex, setSex] = useState<A.Sex>(NET.first.sex);
  const [cm, setCm] = useState(NET.first.cm);
  const [v, setV] = useState<A.VentState>(NET.first.v);
  const [sick, setSick] = useState<A.Sick>(NET.first.sick);
  const [prone, setProne] = useState(false);
  const [high, setHigh] = useState(false);
  const [show, setShow] = useState(true);
  const [hour, setHour] = useState(0);
  const [log, setLog] = useState<LogRow[]>([]);
  const [said, setSaid] = useState('');
  const load = (k: NetId) => { const p = NET[k]; setId(k); setSex(p.sex); setCm(p.cm); setV(p.v); setSick(p.sick); setProne(false); setHour(0); setLog([]); setSaid(''); };
  const kg = A.pbw(sex, cm);
  const g = A.sickGas(sick, v, kg, prone);
  const table = high ? A.HIGH_TABLE : A.LOW_TABLE;
  const orders = A.protocol(v, g, table);
  const pf = A.pfRatio(g.pao2, v.fio2);
  const row = (t: A.Row[]) => { const i = A.nearestRow(t, v.fio2, v.peep); return Math.abs(t[i][0] - v.fio2) < 0.011 && t[i][1] === v.peep ? i : -1; };
  const oxy = orders.find((o) => o.lane === 'oxygen');
  const nextRow = oxy?.next.peep !== undefined && oxy.next.fio2 !== undefined ? A.nearestRow(table, oxy.next.fio2, oxy.next.peep) : null;
  const apply = (n: Partial<A.VentState>) => setV((o) => ({ ...o, ...n }));
  const goals = [
    { l: 'Plateau 30 or less', ok: g.pplat <= 30 }, { l: 'pH 7.30 to 7.45', ok: g.ph >= 7.3 && g.ph <= 7.45 },
    { l: 'PaO2 55-80 or SpO2 88-95%', ok: (g.pao2 >= 55 && g.pao2 <= 80) || (g.spo2 >= 88 && g.spo2 <= 95) }, { l: 'Volume 4 to 6 mL/kg', ok: v.vt >= 4 && v.vt <= 6 },
  ];
  const run = () => {
    const nk = A.drift(sick, g, 2);
    const at: LogRow = { h: hour, pplat: g.pplat, ph: g.ph, pf, spo2: g.spo2 };
    const h = hour + 2;
    const g2 = A.sickGas(nk, v, kg, prone);
    setLog([...log.filter((r) => r.h !== hour), at, { h, pplat: g2.pplat, ph: g2.ph, pf: A.pfRatio(g2.pao2, v.fio2), spo2: g2.spo2 }].slice(-26));
    setHour(h); setSick(nk);
    setSaid(nk.crs < sick.crs - 0.05
      ? `Those 2 hours hurt: ${g.pplat > 30 ? `plateau ${n0(g.pplat)}` : `driving pressure ${n0(g.dp)}`} cost compliance (${n1(sick.crs)} to ${n1(nk.crs)} mL/cm H2O before PEEP effects).`
      : 'Protective settings held for 2 hours: compliance and shunt drift the right way.');
  };
  const LANE: Record<A.Order['lane'], string> = { pressure: 'Pressure', ph: 'pH', oxygen: 'Oxygen' };
  const pending = orders.filter((o) => Object.keys(o.next).length > 0);
  return (
    <Frame id="ardsnet" title="Run the ARDSNet protocol" sub="Three lanes: pressure, pH, oxygen. Set the ventilator, read the gas, apply the rule, run 2 hours." src={['ar-ardsnet', 'ar-arma', 'ar-alveoli']}>
      <Chips label="Patients" items={(Object.keys(NET) as NetId[]).map((k) => ({ v: k, l: NET[k].l }))} active={id} onPick={load} />
      <p className="mt-2 text-sm">{NET[id].story}</p>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Segmented label="Sex" value={sex} onChange={setSex} options={[{ v: 'female', l: 'Female' }, { v: 'male', l: 'Male' }]} />
            <Slider label="Height" value={cm} min={140} max={205} unit=" cm" onChange={setCm} hint={`Predicted body weight ${n1(kg)} kg`} />
            <Slider label="Tidal volume" value={v.vt} min={4} max={12} unit=" mL/kg" onChange={(x) => apply({ vt: x })} hint={`${n0(v.vt * kg)} mL`} />
            <Slider label="Rate" value={v.rr} min={8} max={35} unit="/min" onChange={(x) => apply({ rr: x })} hint={`Minute volume ${n1(g.ve)} L`} />
            <Slider label="FiO2" value={v.fio2} min={0.3} max={1} step={0.1} onChange={(x) => apply({ fio2: A.round(x, 1) })} />
            <Slider label="PEEP" value={v.peep} min={5} max={24} unit=" cm H2O" onChange={(x) => apply({ peep: x })} />
          </div>
          <div className="grid grid-cols-3 gap-2" aria-live="polite">
            <Stat label="Plateau" value={n0(g.pplat)} tone={g.pplat > 30 ? RED : GREEN} />
            <Stat label="Driving P" value={n0(g.dp)} tone={g.dp > 15 ? RED : GREEN} />
            <Stat label="Compliance" value={n0(g.crs)} />
            <Stat label="pH" value={n2(g.ph)} tone={g.ph < 7.15 ? RED : g.ph < 7.3 || g.ph > 7.45 ? AMBER : GREEN} />
            <Stat label="PaCO2" value={n0(g.paco2)} />
            <Stat label="PaO2 / SpO2" value={`${n0(g.pao2)} / ${n0(g.spo2)}%`} tone={g.pao2 < 55 && g.spo2 < 88 ? RED : g.pao2 > 80 && g.spo2 > 95 ? AMBER : GREEN} />
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-xs">{goals.map((o) => <span key={o.l} className={cn('flex items-center gap-1 rounded-lg px-2 py-1', o.ok ? 'bg-emerald-500/15' : 'bg-rose-500/15')}>{o.ok ? <Check className="h-3.5 w-3.5 shrink-0" aria-label="met" /> : <X className="h-3.5 w-3.5 shrink-0" aria-label="missed" />}{o.l}</span>)}</div>
        </div>
        <div className="min-w-0 space-y-2">
          <Toggle label="Show what the protocol says" hint="Turn off to decide first, then check" on={show} onChange={setShow} />
          {show && orders.map((o) => (
            <div key={o.lane} className={cn('rounded-xl border p-2.5 text-sm', boxCls[o.tone])}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0"><span className="text-xs font-semibold uppercase text-muted-foreground">{LANE[o.lane]}</span><div className="font-semibold">{o.text}</div></div>
                {Object.keys(o.next).length > 0 && <Button variant="outline" onClick={() => apply(o.next)} aria-label={`Apply: ${o.text}`}>Apply</Button>}
              </div>
              <div className="mt-0.5 text-xs opacity-90">{o.rule}</div>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            {show && pending.length > 1 && <Button variant="outline" onClick={() => apply(Object.assign({}, ...pending.map((o) => o.next)))}>Apply all {pending.length}</Button>}
            <Button onClick={run} disabled={hour >= 48}>Run 2 hours</Button>
            <Button variant="outline" onClick={() => load(id)}><RotateCcw className="h-4 w-4" /> Restart</Button>
          </div>
          <Toggle label="Prone position" hint={pf < 150 && v.fio2 >= 0.6 ? `P/F ${n0(pf)} on FiO2 ${v.fio2}: this patient qualifies` : `P/F ${n0(pf)}`} on={prone} onChange={setProne} />
          {said && <p className="fade-in rounded-xl bg-muted/60 p-2 text-sm" aria-live="polite"><b>Hour {hour}.</b> {said}</p>}
        </div>
      </div>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <PeepTable t={A.LOW_TABLE} title="Lower PEEP, higher FiO2" cur={row(A.LOW_TABLE)} next={!high && show ? nextRow : null} on={!high} onPick={() => setHigh(false)} />
        <PeepTable t={A.HIGH_TABLE} title="Higher PEEP, lower FiO2" cur={row(A.HIGH_TABLE)} next={high && show ? nextRow : null} on={high} onPick={() => setHigh(true)} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Solid: where you are. Amber: where the protocol sends you. ALVEOLI found the same mortality with either table; ATS 2024 suggests higher PEEP in moderate to severe ARDS, without prolonged recruitment maneuvers.</p>
      {log.length > 0 && (
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <Spark log={log} get={(r) => r.pplat} y={[10, 45]} goal={[10, 30]} ticks={[10, 20, 30, 40]} label="Plateau (cm H2O)" c={VIOLET} />
          <Spark log={log} get={(r) => r.ph} y={[6.9, 7.6]} goal={[7.3, 7.45]} ticks={[7, 7.2, 7.4, 7.6]} label="pH" c={BLUE} />
          <Spark log={log} get={(r) => r.pf} y={[0, 400]} goal={[150, 400]} ticks={[0, 150, 300]} label="P/F (mmHg)" c={TEAL} />
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">Simulated physiology for practice. The rules and both tables are the ARDSNet card; the patient's response is a model.</p>
    </Frame>
  );
}

/* ───────────── the baby lung */
const KIND: { v: A.LungKind; l: string }[] = [{ v: 'normal', l: 'Healthy' }, { v: 'mild', l: 'Mild' }, { v: 'moderate', l: 'Moderate' }, { v: 'severe', l: 'Severe' }];
const UCOL: Record<A.Unit, { c: string; l: string }> = { open: { c: 'hsl(200 75% 62%)', l: 'Open all breath' }, over: { c: RED, l: 'Overdistended' }, cycle: { c: AMBER, l: 'Opens and shuts each breath' }, shut: { c: 'hsl(270 20% 45%)', l: 'Collapsed or flooded' } };
type BabyPre = 'arma12' | 'arma6' | 'zeep' | 'toomuch' | 'prone';
const BABY: Record<BabyPre, { l: string; s: { kind: A.LungKind; vt: number; peep: number; prone: boolean } }> = {
  arma12: { l: '12 mL/kg', s: { kind: 'severe', vt: 12, peep: 10, prone: false } }, arma6: { l: '6 mL/kg', s: { kind: 'severe', vt: 6, peep: 10, prone: false } },
  zeep: { l: 'No PEEP', s: { kind: 'severe', vt: 6, peep: 0, prone: false } }, toomuch: { l: 'PEEP 22', s: { kind: 'severe', vt: 6, peep: 22, prone: false } }, prone: { l: 'Prone', s: { kind: 'severe', vt: 6, peep: 12, prone: true } },
};
function BabyLung() {
  const [s, setS] = useState(BABY.arma12.s);
  const [pre, setPre] = useState<BabyPre | null>('arma12');
  const [insp, setInsp] = useState(false);
  const set = (p: Partial<typeof s>) => { setPre(null); setS((o) => ({ ...o, ...p })); };
  const kg = 60;
  const k = useMemo(() => { const base = A.LUNG[s.kind]; return s.prone && s.kind !== 'normal' ? { ...base, vmax: base.vmax * 1.12, c: base.c - 1.5 } : base; }, [s.kind, s.prone]);
  const b = A.breathOn(k, s.peep, s.vt * kg);
  const u = A.units(s.kind, s.peep, b.pplat, s.prone);
  const flat = u.flat();
  const cnt = (z: A.Unit) => flat.filter((q) => q === z).length;
  const aer = Math.round(((48 - cnt('shut')) / 48) * 100);
  const perOpen = s.vt / Math.max(0.05, (48 - cnt('shut')) / 48);
  const curve = useMemo(() => Array.from({ length: 101 }, (_, i): [number, number] => [i * 0.5, A.pvAt(k, i * 0.5)]), [k]);
  const defl = useMemo(() => Array.from({ length: 101 }, (_, i): [number, number] => [i * 0.5, A.pvDown(k, i * 0.5)]), [k]);
  const yMax = Math.ceil((A.pvAt(k, 50) + 100) / 500) * 500;
  const tone: Tone = b.pplat > 30 || b.dp > 15 ? 'stop' : cnt('cycle') > 5 ? 'warn' : 'ok';
  const text = b.limit ? 'This lung cannot hold that breath at any safe pressure.'
    : b.pplat > 30 ? `The breath ends past the upper bend. The open front of the lung takes all ${n0(s.vt * kg)} mL and overstretches.`
      : cnt('cycle') > 5 ? `${cnt('cycle')} of 48 units snap open and shut with every breath. More PEEP or prone keeps them open.`
        : b.dp > 15 ? 'The plateau looks fine, but the driving pressure is high: the breath is too big for what is open.'
          : 'The breath sits on the steep, compliant part of the curve: little overdistension, little tidal opening and closing.';
  return (
    <Frame id="baby-lung" title="The baby lung on its pressure-volume curve" sub="Place the breath with PEEP and tidal volume. Watch which alveoli pay for it." src={['ar-babylung', 'ar-pvcurve', 'ar-amato', 'ar-arma']}>
      <Chips label="Try" items={(Object.keys(BABY) as BabyPre[]).map((q) => ({ v: q, l: BABY[q].l }))} active={pre} onPick={(q) => { setPre(q); setS(BABY[q].s); }} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Plot w={380} h={270} x={[0, 50]} y={[0, yMax]} xTicks={[0, 10, 20, 30, 40, 50]} yTicks={[0, yMax / 2, yMax]} xLabel="Airway pressure (cm H2O)" yLabel="Volume above FRC (mL)" title="Pressure-volume curve with the current breath">
            {(sx, sy) => (
              <>
                <rect x={sx(30)} y={sy(yMax)} width={sx(50) - sx(30)} height={sy(0) - sy(yMax)} fill={RED} fillOpacity={0.07} />
                <path d={pathOf(defl, sx, sy)} fill="none" stroke="currentColor" strokeOpacity={0.35} strokeWidth={1.5} strokeDasharray="4 3" />
                <path d={pathOf(curve, sx, sy)} fill="none" stroke={BLUE} strokeWidth={2.4} />
                {k.lip > 0 && <g><circle cx={sx(k.lip)} cy={sy(A.pvAt(k, k.lip))} r={4} fill={AMBER} /><text x={sx(k.lip) + 6} y={sy(A.pvAt(k, k.lip)) + 13} fontSize={10} fill="currentColor">lower bend</text></g>}
                <circle cx={sx(k.uip)} cy={sy(A.pvAt(k, k.uip))} r={4} fill={RED} /><text x={sx(k.uip) + 7} y={sy(A.pvAt(k, k.uip)) + 12} fontSize={10} fill="currentColor">upper bend</text>
                <path d={pathOf(curve.filter(([p]) => p >= s.peep && p <= b.pplat), sx, sy)} fill="none" stroke={tone === 'stop' ? RED : GREEN} strokeWidth={6} strokeLinecap="round" strokeOpacity={0.8} />
                <line x1={sx(s.peep)} x2={sx(s.peep)} y1={sy(0)} y2={sy(b.v0)} stroke="currentColor" strokeDasharray="2 2" /><line x1={sx(Math.min(50, b.pplat))} x2={sx(Math.min(50, b.pplat))} y1={sy(0)} y2={sy(b.v1)} stroke="currentColor" strokeDasharray="2 2" />
                <text x={sx(s.peep)} y={sy(yMax) + 10} textAnchor="middle" fontSize={10} fontWeight={600} fill="currentColor">PEEP {s.peep}</text>
                <text x={sx(Math.min(47, Math.max(b.pplat, s.peep + 7)))} y={sy(yMax) + 22} textAnchor="middle" fontSize={10} fontWeight={600} fill="currentColor">{b.limit ? 'over 60' : `plateau ${n0(b.pplat)}`}</text>
              </>
            )}
          </Plot>
          <p className="text-xs text-muted-foreground">Solid: inflation. Dashed: deflation, where the same pressure holds more gas (hysteresis). The lower bend is where opening starts, not the best PEEP; opening goes on all the way up.</p>
        </div>
        <div className="min-w-0 space-y-3">
          <svg viewBox="0 0 340 190" className="h-auto w-full" role="img" aria-label={`Lung slice: ${cnt('open')} open, ${cnt('cycle')} cycling, ${cnt('over')} overdistended, ${cnt('shut')} collapsed of 48 units`}>
            <path d="M40,20 H300 Q326,20 326,48 V140 Q326,172 296,172 H44 Q14,172 14,140 V48 Q14,20 40,20 z" fill="currentColor" fillOpacity={0.05} stroke="currentColor" strokeOpacity={0.4} />
            {u.map((row, r) => row.map((z, c) => { const R = z === 'over' ? 11 : z === 'shut' ? 4.5 : z === 'cycle' ? (insp ? 9 : 4.5) : insp ? 9.5 : 8; return <circle key={`${r}-${c}`} cx={42 + c * 36.5} cy={36 + r * 24} r={R} fill={UCOL[z].c} fillOpacity={0.85} stroke={z === 'cycle' ? RED : 'none'} strokeWidth={1.4} />; }))}
            <text x={170} y={13} textAnchor="middle" fontSize={11} fill="currentColor" className="text-muted-foreground">{s.prone ? 'Back (now on top)' : 'Front of the chest'}</text>
            <text x={170} y={186} textAnchor="middle" fontSize={11} fill="currentColor" className="text-muted-foreground">{s.prone ? 'Front (now underneath)' : 'Back, under the weight of the wet lung'}</text>
          </svg>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">{(Object.keys(UCOL) as A.Unit[]).map((z) => <span key={z} className="flex items-center gap-1"><span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: UCOL[z].c }} />{UCOL[z].l}: {cnt(z)}</span>)}</div>
          <Segmented label="Look at the lung" value={insp ? 'i' : 'e'} onChange={(q) => setInsp(q === 'i')} options={[{ v: 'e', l: 'End of expiration' }, { v: 'i', l: 'End of inspiration' }]} />
          <Segmented label="Lung" value={s.kind} onChange={(q) => set({ kind: q })} options={KIND} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Slider label="Tidal volume" value={s.vt} min={4} max={12} step={0.5} unit=" mL/kg" onChange={(q) => set({ vt: q })} hint={`${n0(s.vt * kg)} mL at 60 kg predicted`} />
            <Slider label="PEEP" value={s.peep} min={0} max={24} unit=" cm H2O" onChange={(q) => set({ peep: q })} />
          </div>
          <Toggle label="Prone" on={s.prone} onChange={(q) => set({ prone: q })} />
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-live="polite">
        <Stat label="Plateau" value={b.limit ? '> 60' : n0(b.pplat)} tone={b.pplat > 30 ? RED : GREEN} />
        <Stat label="Driving pressure" value={n0(b.dp)} tone={b.dp > 15 ? RED : GREEN} />
        <Stat label="Lung still ventilated" value={`${aer}%`} />
        <Stat label="Volume per open lung" value={`${n1(perOpen)} mL/kg`} tone={perOpen > 9 ? RED : undefined} />
      </div>
      <div className="mt-3"><Verdict tone={tone} title={tone === 'ok' ? 'Protective' : tone === 'warn' ? 'Tidal opening and closing' : b.pplat > 30 ? 'Overdistension' : 'Driving pressure too high'}>{text} {perOpen > 9 && `The ventilator says ${n1(s.vt)} mL/kg, the open lung feels about ${n1(perOpen)}.`}</Verdict></div>
    </Frame>
  );
}

/* ───────────── prone check */
type ProneFlag = 'spine' | 'hemo' | 'pelvis' | 'belly' | 'icp' | 'preg' | 'obese';
const PFLAG: { k: ProneFlag; l: string; hint: string; hard?: boolean }[] = [
  { k: 'spine', l: 'Unstable spinal fracture', hint: 'The one absolute contraindication', hard: true },
  { k: 'hemo', l: 'Hemodynamic instability', hint: 'Relative. Stabilize first' },
  { k: 'pelvis', l: 'Unstable pelvic or long bone fracture', hint: 'Relative. Ask orthopedics about fixation' },
  { k: 'belly', l: 'Open abdominal wound', hint: 'Relative' },
  { k: 'icp', l: 'Raised intracranial pressure', hint: 'Relative. Possible with an ICP monitor' },
  { k: 'preg', l: 'Late pregnancy', hint: 'Possible with careful support and fetal monitoring' },
  { k: 'obese', l: 'Severe obesity', hint: 'Not a contraindication' },
];
const SPOTS: { x: number; y: number; l: string; do: string }[] = [
  { x: 44, y: 76, l: 'Eyes and face', do: 'Lids closed and lubricated, no pressure on the globe. Turn the head and swap arms every 2 to 4 hours.' },
  { x: 62, y: 96, l: 'Chin, lips, tube', do: 'Recheck tube depth and capnogram after the turn. Tube obstruction is more common prone: suction before turning.' },
  { x: 92, y: 98, l: 'Shoulder', do: 'Swimmer position or arms at the side; avoid stretch on the brachial plexus.' },
  { x: 122, y: 108, l: 'Breasts and chest', do: 'Pad the upper chest. Move ECG leads to the back.' },
  { x: 172, y: 108, l: 'Abdomen', do: 'Leave it hanging free or unsupported so the diaphragm can move.' },
  { x: 208, y: 106, l: 'Iliac crest, genitals', do: 'Pad the pelvis, free the genitals, check the urinary catheter.' },
  { x: 268, y: 106, l: 'Knees and toes', do: 'Pillow under the shins; toes off the mattress.' },
];
function ProneCheck() {
  const [pf, setPf] = useState(110); const [fio2, setF] = useState(0.7); const [peep, setP] = useState(12);
  const [stab, setStab] = useState(true); const [flags, setFlags] = useState<ProneFlag[]>([]); const [spot, setSpot] = useState(0);
  const [hrs, setHrs] = useState(10);
  const [spf, setSpf] = useState(165); const [sf, setSf] = useState(0.5); const [sp, setSp] = useState(10); const [sh, setSh] = useState(4);
  const el = A.proneEligible(pf, fio2, peep);
  const hard = flags.includes('spine'); const rel = PFLAG.filter((f) => flags.includes(f.k) && !f.hard && f.k !== 'obese');
  const tone: Tone = hard ? 'stop' : !el ? 'info' : rel.length || !stab ? 'warn' : 'ok';
  const title = hard ? 'Do not prone: unstable spine' : !el ? 'Trial criteria not met' : !stab ? 'Optimize first, then recheck the gas' : rel.length ? 'Prone is indicated: solve the relative problem' : 'Prone now, for 16 hours or more';
  const stop = A.proneStop(spf, sf, sp, sh);
  const ang = (h: number) => (h / 24) * Math.PI * 2 - Math.PI / 2;
  const arc = (a: number, b: number, r: number) => ring(70, 70, r, ang(a), ang(Math.min(b, a + 23.99)));
  return (
    <Frame id="prone-check" title="Prone: who, how long, when to stop" sub="PROSEVA criteria, contraindications, the session clock and the supine test." src={['ar-proseva', 'ar-guerin', 'ar-esicm']}>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Slider label="PaO2/FiO2" value={pf} min={40} max={300} step={5} unit=" mmHg" onChange={setPf} />
          <div className="grid gap-3 sm:grid-cols-2"><Slider label="FiO2" value={fio2} min={0.3} max={1} step={0.05} onChange={setF} /><Slider label="PEEP" value={peep} min={0} max={20} unit=" cm H2O" onChange={setP} /></div>
          <Toggle label="Settings optimized and stable" hint="Low tidal volume, PEEP adjusted. PROSEVA waited 12 to 24 hours" on={stab} onChange={setStab} />
          <div className="grid gap-2 sm:grid-cols-2">{PFLAG.map((f) => <Item key={f.k} label={f.l} hint={f.hint} on={flags.includes(f.k)} onChange={(v) => setFlags(v ? [...flags, f.k] : flags.filter((q) => q !== f.k))} />)}</div>
        </div>
        <div className="min-w-0 space-y-3">
          <Verdict tone={tone} title={title}>
            <ul className="list-disc pl-4">
              <li>P/F under 150: {pf < 150 ? 'yes' : 'no'} ({pf}). FiO2 0.6 or more: {fio2 >= 0.6 ? 'yes' : 'no'}. PEEP 5 or more: {peep >= 5 ? 'yes' : 'no'}.</li>
              {rel.map((r) => <li key={r.k}>{r.l}: {r.hint.replace('Relative. ', '')}.</li>)}
              <li>{el && !hard ? 'Benefit in the trial: 28-day mortality 16.0% prone, 32.8% supine.' : hard ? 'Next step: talk to an ECMO center early if P/F stays under 80.' : 'ESICM uses P/F under 150 with PEEP 5 or more after optimization.'}</li>
            </ul>
          </Verdict>
          <svg viewBox="0 0 320 150" className="h-auto w-full" role="group" aria-label="Prone patient with pressure points">
            <rect x={14} y={118} width={292} height={12} rx={4} fill="currentColor" fillOpacity={0.18} />
            <rect x={96} y={104} width={48} height={14} rx={6} fill={TEAL} fillOpacity={0.5} /><rect x={192} y={104} width={40} height={14} rx={6} fill={TEAL} fillOpacity={0.5} /><rect x={246} y={106} width={38} height={12} rx={6} fill={TEAL} fillOpacity={0.5} />
            <circle cx={54} cy={80} r={19} fill="hsl(28 50% 68%)" /><path d="M70,76 Q92,56 130,62 L214,68 Q246,72 290,92 Q300,104 286,106 L212,104 Q176,98 140,104 Q96,108 74,94 z" fill="hsl(28 50% 68%)" />
            <path d="M100,78 Q72,58 44,52" stroke="hsl(28 45% 58%)" strokeWidth={11} strokeLinecap="round" fill="none" />
            <path d="M42,94 q-14,10 -30,4" stroke={BLUE} strokeWidth={3} fill="none" />
            {SPOTS.map((q, i) => (
              <g key={q.l} role="button" tabIndex={0} aria-label={q.l} onClick={() => setSpot(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSpot(i); } }} className="cursor-pointer">
                <circle cx={q.x} cy={q.y} r={14} fill="transparent" /><circle cx={q.x} cy={q.y} r={spot === i ? 9 : 7} fill={RED} fillOpacity={spot === i ? 1 : 0.65} stroke="white" /><text x={q.x} y={q.y + 3.5} textAnchor="middle" fontSize={9} fontWeight={700} fill="white">{i + 1}</text>
              </g>
            ))}
            <text x={160} y={145} textAnchor="middle" fontSize={11} fill="currentColor" className="text-muted-foreground">Tap a point</text>
          </svg>
          <p className="rounded-xl bg-muted/60 p-2 text-sm" aria-live="polite"><b>{SPOTS[spot].l}.</b> {SPOTS[spot].do}</p>
        </div>
      </div>
      <div className="mt-4 grid gap-4 border-t pt-4 lg:grid-cols-2">
        <div className="flex min-w-0 items-center gap-3">
          <svg viewBox="0 0 140 140" className="h-32 w-32 shrink-0" role="img" aria-label={`${hrs} hours prone of at least 16`}>
            <circle cx={70} cy={70} r={54} fill="none" stroke="currentColor" strokeOpacity={0.12} strokeWidth={14} />
            <path d={arc(0, 16, 54)} fill="none" stroke={GREEN} strokeOpacity={0.3} strokeWidth={14} />
            {hrs > 0 && <path d={arc(0, hrs, 54)} fill="none" stroke={hrs >= 16 ? GREEN : AMBER} strokeWidth={14} />}
            <text x={70} y={68} textAnchor="middle" fontSize={24} fontWeight={700} fill="currentColor">{hrs} h</text><text x={70} y={86} textAnchor="middle" fontSize={11} fill="currentColor">of 16 or more</text>
          </svg>
          <div className="min-w-0 flex-1 space-y-2"><Slider label="Hours prone so far" value={hrs} min={0} max={24} unit=" h" onChange={setHrs} />
            <p className="text-sm">{hrs < 16 ? `Stay prone ${16 - hrs} more hours, even if the PaO2 has not moved: the benefit did not depend on the oxygen response.` : 'Session complete. Turn supine and test after 4 hours. PROSEVA sessions averaged 17 hours, 4 per patient.'}</p></div>
        </div>
        <div className="min-w-0 space-y-2">
          <div className="text-sm font-semibold">Supine test: is it time to stop?</div>
          <div className="grid gap-2 sm:grid-cols-2"><Slider label="P/F supine" value={spf} min={60} max={300} step={5} onChange={setSpf} /><Slider label="FiO2 supine" value={sf} min={0.3} max={1} step={0.05} onChange={setSf} /><Slider label="PEEP supine" value={sp} min={5} max={20} onChange={setSp} /><Slider label="Hours since turned supine" value={sh} min={0} max={12} onChange={setSh} /></div>
          <Verdict tone={stop ? 'ok' : 'warn'} title={stop ? 'Stop proning' : sh < 4 ? 'Too early to judge: wait 4 hours supine' : 'Prone again today'}>{stop ? 'P/F 150 or more, PEEP 10 or less, FiO2 0.6 or less, held 4 hours supine.' : `Still missing: ${[spf < 150 && 'P/F 150 or more', sp > 10 && 'PEEP 10 or less', sf > 0.6 && 'FiO2 0.6 or less', sh < 4 && '4 hours supine'].filter(Boolean).join(', ')}.`}</Verdict>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── rescue ladder */
interface LadIn { pf: number; fio2: number; peep: number; ph: number; paco2: number; dp: number; hrs: number; proned: boolean; dys: boolean; center: boolean }
type LadPre = 'mild' | 'mod' | 'early' | 'last' | 'co2';
const LAD: Record<LadPre, { l: string; x: LadIn }> = {
  mild: { l: 'Mild, day 1', x: { pf: 240, fio2: 0.4, peep: 8, ph: 7.36, paco2: 44, dp: 11, hrs: 12, proned: false, dys: false, center: false } },
  mod: { l: 'P/F 130', x: { pf: 130, fio2: 0.6, peep: 10, ph: 7.29, paco2: 52, dp: 14, hrs: 24, proned: false, dys: false, center: false } },
  early: { l: 'P/F 85, fighting', x: { pf: 85, fio2: 0.9, peep: 12, ph: 7.24, paco2: 58, dp: 17, hrs: 20, proned: false, dys: true, center: false } },
  last: { l: 'P/F 65 after prone', x: { pf: 65, fio2: 1, peep: 14, ph: 7.22, paco2: 66, dp: 18, hrs: 72, proned: true, dys: false, center: false } },
  co2: { l: 'Hypercapnia', x: { pf: 140, fio2: 0.6, peep: 10, ph: 7.18, paco2: 82, dp: 20, hrs: 60, proned: true, dys: false, center: false } },
};
interface Rung { k: string; l: string; st: 'now' | 'consider' | 'wait' | 'avoid'; why: string; ats: string; esicm: string; ev: string }
function ladder(x: LadIn): Rung[] {
  const sev = x.pf <= 100; const mod = x.pf <= 200; const bad = x.pf < 80 || (x.ph < 7.25 && x.paco2 >= 60);
  return [
    { k: 'vt', l: 'Tidal volume 4 to 8 mL/kg, plateau under 30', st: 'now', why: x.dp > 15 ? `Driving pressure is ${x.dp}. Cut volume or find the PEEP that improves compliance.` : 'Everyone with ARDS, from the first hour.', ats: 'Strong (2017)', esicm: 'Strong', ev: 'ARMA: 31.0 vs 39.8% died' },
    { k: 'ster', l: 'Corticosteroids', st: x.hrs > 336 ? 'avoid' : 'consider', why: x.hrs > 336 ? 'More than 14 days from onset: starting now may harm.' : 'Suggested early. Choose the regimen by cause; avoid in influenza unless there is another reason.', ats: 'Conditional, moderate certainty', esicm: 'Not addressed', ev: 'Pooled RR 0.84' },
    { k: 'peep', l: 'Higher PEEP without prolonged recruitment', st: mod ? 'consider' : 'wait', why: mod ? 'Moderate to severe ARDS: titrate, then recheck driving pressure and blood pressure.' : 'Mild ARDS: no recommendation, with a possible trend to harm.', ats: 'Conditional', esicm: 'No recommendation', ev: 'Pooled RR 0.77' },
    { k: 'prone', l: 'Prone 16 hours or more', st: x.pf < 150 ? 'now' : 'wait', why: x.pf < 150 ? (x.proned ? 'Continue daily until P/F is 150 or more supine on PEEP 10 or less.' : 'P/F under 150 after optimization. Do this before you reach for ECMO.') : 'P/F is 150 or more.', ats: 'Strong, severe ARDS (2017)', esicm: 'Strong, P/F under 150', ev: 'PROSEVA: 16.0 vs 32.8% died' },
    { k: 'nmba', l: 'Neuromuscular blocker, up to 48 hours', st: (sev && x.hrs <= 48) || (x.dys && mod) ? 'consider' : 'wait', why: sev && x.hrs <= 48 ? 'Early and severe. Needs deep sedation first; stop by 48 hours when possible.' : x.dys ? 'For dyssynchrony that sedation and ventilator changes do not fix.' : 'No routine infusion.', ats: 'Conditional, early severe', esicm: 'Strong against routine use', ev: 'ACURASYS positive, ROSE 42.5 vs 42.8%' },
    { k: 'ecmo', l: 'VV ECMO at an experienced center', st: bad && x.proned ? 'now' : bad || x.pf < 100 ? 'consider' : 'wait', why: bad && x.proned ? 'Meets EOLIA-type limits despite prone: call now, transfer takes hours.' : bad ? 'Limits are met, but prone has not been tried. Call the center while you turn the patient.' : 'Not at the threshold (P/F under 80, or pH under 7.25 with PaCO2 60 or more).', ats: 'Conditional, selected severe', esicm: 'Strong, EOLIA criteria', ev: 'Two trials pooled: 36 vs 48% died' },
    { k: 'ino', l: 'Inhaled nitric oxide or epoprostenol', st: sev ? 'consider' : 'wait', why: sev ? 'A bridge that buys hours of oxygenation, never a treatment of ARDS.' : 'No outcome benefit.', ats: 'Not addressed', esicm: 'Not addressed', ev: 'Mortality RR 1.04, renal failure RR 1.59' },
    { k: 'lrm', l: 'Prolonged high-pressure recruitment', st: 'avoid', why: 'PEEP of 35 or more for a minute or longer. ART raised mortality.', ats: 'Strong against', esicm: 'Strong against', ev: 'ART: 55.3 vs 49.3% died' },
    { k: 'hfov', l: 'High-frequency oscillation', st: 'avoid', why: 'No routine role in adults with ARDS.', ats: 'Strong against (2017)', esicm: 'Not addressed', ev: 'See 2017 guideline' },
  ];
}
const RST: Record<Rung['st'], { l: string; tone: Tone }> = { now: { l: 'Do now', tone: 'ok' }, consider: { l: 'Consider', tone: 'warn' }, wait: { l: 'Not now', tone: 'info' }, avoid: { l: 'Avoid', tone: 'stop' } };
const FOREST: { l: string; m: number; lo: number; hi: number }[] = [
  { l: 'NMBA', m: 0.74, lo: 0.56, hi: 0.98 }, { l: 'VV ECMO', m: 0.76, lo: 0.6, hi: 0.95 }, { l: 'Higher PEEP, no LRM', m: 0.77, lo: 0.6, hi: 0.96 },
  { l: 'Corticosteroids', m: 0.84, lo: 0.73, hi: 0.96 }, { l: 'Inhaled NO', m: 1.04, lo: 0.9, hi: 1.19 }, { l: 'Prolonged LRM', m: 1.37, lo: 1.04, hi: 1.81 },
];
function RescueLadder() {
  const [x, setX] = useState<LadIn>(LAD.early.x); const [pre, setPre] = useState<LadPre | null>('early');
  const [open, setOpen] = useState<string>('prone');
  const set = (p: Partial<LadIn>) => { setPre(null); setX((o) => ({ ...o, ...p })); };
  const rungs = ladder(x);
  const lx = (v: number) => 128 + ((Math.log(v) - Math.log(0.5)) / (Math.log(2) - Math.log(0.5))) * 190;
  return (
    <Frame id="rescue-ladder" title="The rescue ladder" sub="Enter the bedside numbers. Each rung says whether it applies and how sure the guidelines are." src={['ar-ats2024', 'ar-esicm', 'ar-combes', 'ar-ino', 'ar-art']}>
      <Chips label="Patients" items={(Object.keys(LAD) as LadPre[]).map((k) => ({ v: k, l: LAD[k].l }))} active={pre} onPick={(k) => { setPre(k); setX(LAD[k].x); }} />
      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="min-w-0 space-y-3">
          <Slider label="PaO2/FiO2" value={x.pf} min={40} max={300} step={5} onChange={(v) => set({ pf: v })} />
          <Slider label="pH" value={x.ph} min={6.95} max={7.5} step={0.01} onChange={(v) => set({ ph: v })} />
          <Slider label="PaCO2" value={x.paco2} min={25} max={130} unit=" mmHg" onChange={(v) => set({ paco2: v })} />
          <Slider label="Driving pressure" value={x.dp} min={6} max={30} unit=" cm H2O" onChange={(v) => set({ dp: v })} />
          <Slider label="Hours since onset" value={x.hrs} min={0} max={480} step={12} unit=" h" onChange={(v) => set({ hrs: v })} hint={`Day ${Math.floor(x.hrs / 24) + 1}`} />
          <Item label="Already proned for 16 hours" on={x.proned} onChange={(v) => set({ proned: v })} />
          <Item label="Dyssynchrony despite sedation and ventilator changes" on={x.dys} onChange={(v) => set({ dys: v })} />
          <div>
            <svg viewBox="0 0 360 172" className="h-auto w-full" role="img" aria-label="Forest plot of mortality risk ratios">
              <text x={4} y={12} fontSize={11} fontWeight={600} fill="currentColor">Risk ratio for death (95% interval)</text>
              {FOREST.map((f, i) => { const y = 32 + i * 19; const c = f.hi < 1 ? GREEN : f.lo > 1 ? RED : 'hsl(220 8% 55%)'; return (
                <g key={f.l}><text x={4} y={y + 4} fontSize={10} fill="currentColor">{f.l}</text><line x1={lx(f.lo)} x2={lx(f.hi)} y1={y} y2={y} stroke={c} strokeWidth={2} /><rect x={lx(f.m) - 4} y={y - 4} width={8} height={8} fill={c} /><text x={356} y={y + 4} fontSize={10} textAnchor="end" fill="currentColor">{f.m.toFixed(2)}</text></g>); })}
              <line x1={lx(1)} x2={lx(1)} y1={20} y2={142} stroke="currentColor" strokeDasharray="3 3" />
              {[0.5, 1, 2].map((t) => <text key={t} x={lx(t)} y={155} fontSize={10} textAnchor="middle" fill="currentColor">{t}</text>)}
              <text x={lx(0.72)} y={168} fontSize={9} textAnchor="middle" fill="currentColor" className="text-muted-foreground">fewer deaths</text><text x={lx(1.4)} y={168} fontSize={9} textAnchor="middle" fill="currentColor" className="text-muted-foreground">more deaths</text>
            </svg>
            <p className="text-xs text-muted-foreground">ATS 2024 pooled estimates; nitric oxide from Cochrane 2016. LRM: lung recruitment maneuver.</p>
          </div>
        </div>
        <ol className="min-w-0 space-y-1.5" aria-live="polite">
          {rungs.map((r, i) => (
            <li key={r.k}>
              <button type="button" onClick={() => setOpen(open === r.k ? '' : r.k)} aria-expanded={open === r.k} className={cn('w-full rounded-xl border p-2.5 text-left text-sm transition hover:shadow', boxCls[RST[r.st].tone], r.st === 'wait' && 'opacity-70')}>
                <span className="flex items-start justify-between gap-2"><span className="font-semibold">{i + 1}. {r.l}</span><span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-xs font-bold">{RST[r.st].l}</span></span>
                <span className="mt-0.5 block text-xs">{r.why}</span>
                {open === r.k && <span className="fade-in mt-2 grid gap-1 border-t pt-2 text-xs sm:grid-cols-3"><span><b>ATS</b><br />{r.ats}</span><span><b>ESICM 2023</b><br />{r.esicm}</span><span><b>Evidence</b><br />{r.ev}</span></span>}
              </button>
            </li>
          ))}
        </ol>
      </div>
    </Frame>
  );
}

/* ───────────── steroids by cause and day */
type Cause = 'general' | 'cap' | 'covid' | 'pjp' | 'flu';
interface Plan { title: string; dose: string; bars: { d: number; pred: number; soft?: boolean }[]; src: string; note: string; tone: Tone }
const span = (a: number, b: number, pred: number, soft = false) => Array.from({ length: b - a + 1 }, (_, i) => ({ d: a + i, pred, soft }));
function steroidPlan(c: Cause, day: number, long: boolean): Plan {
  if (c === 'flu') return { title: 'Influenza: no corticosteroid for the lung', dose: 'Give antivirals. Use steroids only for another reason, such as an asthma attack or refractory septic shock.', bars: [], src: 'IDSA 2018 and WHO 2024 advise against', note: 'Influenza was excluded from CAPE COD.', tone: 'stop' };
  if (c === 'cap') return { title: 'Severe CAP: hydrocortisone 200 mg/day IV', dose: `Start within 24 hours of severity. ${long ? 'Not improved at day 4: 200 mg/day for 7 days, then taper, 14 days in total.' : 'Improved at day 4: 200 mg/day for 4 days, then taper, 8 days in total.'} Stop at ICU discharge.`, bars: long ? [...span(1, 7, 50), ...span(8, 14, 20, true)] : [...span(1, 4, 50), ...span(5, 8, 20, true)], src: 'CAPE COD: 28-day death 6.2 vs 11.9%', note: 'Excluded influenza, aspiration and septic shock at baseline. Taper steps are drawn as one block.', tone: 'ok' };
  if (c === 'covid') return { title: 'COVID-19 on oxygen or a ventilator: dexamethasone 6 mg daily', dose: 'Up to 10 days or until discharge. No benefit without an oxygen need.', bars: span(1, 10, 40), src: 'RECOVERY', note: 'Add baricitinib or tocilizumab if the patient worsens fast (IDSA 2025).', tone: 'ok' };
  if (c === 'pjp') return { title: 'Pneumocystis with PaO2 under 70 or A-a 35 or more: prednisone', dose: '40 mg twice daily days 1 to 5, 40 mg daily days 6 to 10, 20 mg daily days 11 to 21. Start within 72 hours of the antimicrobial.', bars: [...span(1, 5, 80), ...span(6, 10, 40), ...span(11, 21, 20)], src: 'HHS guideline 2026 (HIV)', note: 'Outside HIV the evidence is weaker: a 2025 trial fell short of significance (21.5 vs 32.4% died, P = .069).', tone: 'ok' };
  return { title: 'Moderate to severe ARDS: dexamethasone 20 mg, then 10 mg', dose: '20 mg IV daily days 1 to 5, 10 mg daily days 6 to 10. Stop at extubation.', bars: [...span(1, 5, 133), ...span(6, 10, 67)], src: 'DEXA-ARDS: 60-day death 21 vs 36%', note: day > 1 ? 'The trial enrolled patients with P/F 200 or less soon after onset. Guidelines name no preferred drug or dose.' : 'Guidelines (ATS, SCCM 2024) suggest a steroid but name no preferred drug or dose.', tone: 'ok' };
}
function SteroidArds() {
  const [c, setC] = useState<Cause>('general'); const [day, setDay] = useState(2); const [long, setLong] = useState(false);
  const p = steroidPlan(c, day, long);
  const late = day > 14 && c !== 'pjp' && c !== 'flu';
  const max = 140;
  return (
    <Frame id="steroid-ards" title="Which steroid, from which day" sub="Cause picks the regimen. Day of onset decides whether to start." src={['ar-dexaards', 'ar-sccm', 'ar-ats2024', 'ar-capecod', 'ar-covid', 'ar-pjp', 'ar-flu', 'ar-steroidconv']}>
      <Segmented label="Cause" value={c} onChange={setC} options={[{ v: 'general', l: 'Sepsis, aspiration, other' }, { v: 'cap', l: 'Severe bacterial CAP' }, { v: 'covid', l: 'COVID-19' }, { v: 'pjp', l: 'Pneumocystis' }, { v: 'flu', l: 'Influenza' }]} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Slider label="Days since ARDS began" value={day} min={0} max={28} onChange={setDay} hint="Late start (after day 14) may raise mortality" />
          {c === 'cap' && <Toggle label="Still not improved on day 4" hint="Switches from the 8-day to the 14-day course" on={long} onChange={setLong} />}
          <Verdict tone={late ? 'stop' : p.tone} title={late ? `Day ${day}: do not start a steroid for ARDS itself` : p.title}>{late ? 'ATS 2024: starting more than 2 weeks after onset may cause harm. If a patient is already on a course, finish the taper.' : p.dose}</Verdict>
          <div className="grid gap-2 sm:grid-cols-2"><Note tone="info" title="Evidence">{p.src}</Note><Note tone="warn" title="Know this">{p.note}</Note></div>
        </div>
        <div className="min-w-0">
          <Plot w={380} h={210} x={[0.5, 21.5]} y={[0, max]} xTicks={[1, 5, 10, 14, 21]} yTicks={[0, 40, 80, 120]} xLabel="Treatment day" yLabel="Prednisone equivalent, mg/day" title="Daily steroid dose as prednisone equivalent">
            {(sx, sy) => (<>
              {!late && p.bars.map((b) => <rect key={b.d} x={sx(b.d - 0.42)} width={sx(1.84) - sx(1)} y={sy(b.pred)} height={sy(0) - sy(b.pred)} fill={VIOLET} fillOpacity={b.soft ? 0.35 : 0.85} rx={2} />)}
              {(late || !p.bars.length) && <text x={sx(11)} y={sy(70)} textAnchor="middle" fontSize={14} fontWeight={600} fill="currentColor">No steroid course</text>}
            </>)}
          </Plot>
          <p className="text-xs text-muted-foreground">Prednisone 5 mg = hydrocortisone 20 mg = methylprednisolone 4 mg = dexamethasone 0.75 mg. Pale bars: taper. Watch glucose (hyperglycemia RR 1.11), infection and muscle weakness, and think of Strongyloides and TB first where they are endemic.</p>
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════════════════ TOPIC 3: ECMO */

/* ───────────── SHOWPIECE: the circuit */
const satCol = (s: number) => { const t = A.clamp((s - 45) / 53, 0, 1); return `hsl(${n0(250 + 108 * t)} ${n0(55 + 15 * t)}% ${n0(44 + 6 * t)}%)`; };
function Tube({ d, sat, w = 9, phase, speed, faint }: { d: string; sat: number; w?: number; phase: number; speed: number; faint?: boolean }) {
  return (
    <g opacity={faint ? 0.35 : 1}>
      <path d={d} fill="none" stroke={satCol(sat)} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round" />
      {speed > 0 && <path d={d} fill="none" stroke="white" strokeOpacity={0.75} strokeWidth={2} strokeDasharray="3 13" strokeDashoffset={n1(-((phase * speed * 9) % 16))} strokeLinejoin="round" />}
    </g>
  );
}
function Lab({ x, y, t, v, a = 'start' }: { x: number; y: number; t: string; v?: string; a?: 'start' | 'middle' | 'end' }) {
  return <text x={x} y={y} fontSize={10} textAnchor={a} fill="currentColor">{t}{v && <tspan fontWeight={700}> {v}</tspan>}</text>;
}

type VvPre = 'base' | 'low' | 'sepsis' | 'recirc' | 'co2' | 'wean';
interface VvS extends A.VvIn { co2pre: number }
const VV0: VvS = { flow: 4.5, co: 7, recirc: 0.1, sweep: 4, fdo2: 1, native: 0.05, fio2: 0.4, hb: 10, vo2: 220, vco2: 200, co2pre: 60 };
const VVP: Record<VvPre, { l: string; x: VvS; brief: string }> = {
  base: { l: 'Running well', x: VV0, brief: 'Lungs do almost nothing. The circuit carries the patient at about 64% of cardiac output.' },
  low: { l: 'SaO2 in the 70s', x: { ...VV0, flow: 2.8 }, brief: 'Flow is 2.8 L/min and SaO2 has fallen. What buys the most?' },
  sepsis: { l: 'High-output sepsis', x: { ...VV0, flow: 4.5, co: 11.5, hb: 8, vo2: 280 }, brief: 'Same pump flow as yesterday, but the heart now pumps 11.5 L/min past the circuit.' },
  recirc: { l: 'Bright drainage blood', x: { ...VV0, flow: 5, recirc: 0.5 }, brief: 'The drainage tube looks red. Raising the flow made the patient worse.' },
  co2: { l: 'CO2 dropped too fast', x: { ...VV0, sweep: 9, co2pre: 95 }, brief: 'PaCO2 was 95 before cannulation. Someone opened the sweep to 9 L/min.' },
  wean: { l: 'Lungs are back', x: { ...VV0, native: 0.8, flow: 3, sweep: 1.5, fdo2: 0.4, vo2: 210 }, brief: 'Compliance is up and the film is clearing. Try the sweep at zero.' },
};
type VaPre = 'shock' | 'north' | 'distend' | 'fixed';
const VA0: A.VaIn = { flow: 4, native: 0.35, heart: 1, fio2: 0.5, fdo2: 1, hb: 10, vo2: 220, lpCannula: true, vent: false, vav: false };
const VAP: Record<VaPre, { l: string; x: A.VaIn; brief: string }> = {
  shock: { l: 'Day 1, weak heart', x: VA0, brief: 'The heart ejects 1 L/min. Pump blood fills almost the whole aorta.' },
  north: { l: 'Heart wakes, lungs have not', x: { ...VA0, heart: 3.8, flow: 3, native: 0.12 }, brief: 'Legs pink, lips blue. The femoral gas is perfect.' },
  distend: { l: 'Valve stays shut', x: { ...VA0, flow: 5, heart: 0.3 }, brief: 'Pulse pressure is 3 mmHg and froth is coming up the tube.' },
  fixed: { l: 'Ready to test', x: { ...VA0, flow: 1.2, heart: 4.6, native: 0.9 }, brief: 'Heart and lungs are recovering, flow is down to 1.2 L/min.' },
};

interface Fix { l: string; p: Partial<VvS>; why: string }
function vvFixes(x: VvS): Fix[] {
  const f: Fix[] = [];
  const up = A.round(Math.min(6.5, x.flow + 1.2), 1); const short = x.recirc >= 0.3;
  if (x.flow < 6.5) f.push({ l: `Raise flow to ${n1(up)} L/min`, p: short ? { flow: up, recirc: A.round(Math.min(0.7, x.recirc + 0.15), 2) } : { flow: up }, why: short ? 'With the tips this close, more flow means more recirculation: the extra liters go round the short circuit.' : 'More of the venous return passes the membrane. Cannula size and volume status set the ceiling.' });
  if (x.recirc > 0.15) f.push({ l: 'Separate the cannula tips', p: { recirc: 0.1 }, why: 'Returned blood stops going straight back to the pump.' });
  if (x.co > 8) f.push({ l: `Slow the heart to ${n1(Math.max(6.5, x.co - 3))} L/min`, p: { co: A.round(Math.max(6.5, x.co - 3), 1) }, why: 'Treat fever, pain and sepsis first; a beta-blocker in selected patients. SaO2 rises, but total delivery may fall.' });
  if (x.hb < 12) f.push({ l: `Transfuse to Hb ${A.round(x.hb + 2, 1)}`, p: { hb: A.round(Math.min(15, x.hb + 2), 1) }, why: 'Each liter of pump flow carries more oxygen, and venous saturation rises.' });
  if (x.vo2 > 180) f.push({ l: 'Cool, sedate, paralyze', p: { vo2: 170 }, why: 'Lower oxygen use raises venous saturation.' });
  if (x.sweep === 0 && x.flow > 0) f.unshift({ l: 'Turn the sweep back on, 2 L/min', p: { sweep: 2 }, why: 'Without gas the membrane is only a tube.' });
  if (x.fdo2 < 1) f.push({ l: 'FdO2 to 1.0', p: { fdo2: 1 }, why: 'The membrane needs full oxygen when the lungs do nothing.' });
  return f;
}

function VvBody({ x, o, phase }: { x: VvS; o: ReturnType<typeof A.vv>; phase: number }) {
  const q = x.flow > 0 ? 0.6 + x.flow / 3 : 0; const c = 0.6 + x.co / 4;
  return (
    <svg viewBox="0 0 460 360" className="h-auto w-full" role="img" aria-label={`Venovenous ECMO: arterial saturation ${n0(o.sao2)} percent, drainage ${n0(o.drain)} percent`}>
      <Anatomy lungs={x.native} />
      <Tube d="M235,308 H215 V190 H230" sat={o.svo2} phase={phase} speed={c} />
      <Tube d="M272,232 H286 V128" sat={o.pa} phase={phase} speed={c} />
      <Tube d="M362,126 V188 H344" sat={o.sao2} phase={phase} speed={c} />
      <Tube d="M344,234 H392 V50 Q392,26 411,26 Q430,26 430,50 V308 H405" sat={o.sao2} phase={phase} speed={c} />
      <Chambers ra={o.pa} rv={o.pa} la={o.sao2} lv={o.sao2} />
      {/* circuit */}
      <Tube d="M214,276 H112" sat={o.drain} w={10} phase={phase} speed={q} />
      <Tube d="M88,262 V206" sat={o.drain} w={10} phase={phase} speed={q} />
      <Tube d="M88,112 V28 H226 V182" sat={o.post} w={10} phase={phase} speed={q} />
      {x.recirc > 0.02 && <g><path d="M222,184 C196,200 196,240 210,266" fill="none" stroke={satCol(100)} strokeWidth={1.5 + 9 * x.recirc} strokeDasharray="6 5" strokeDashoffset={n1(-((phase * 14) % 11))} /><Lab x={194} y={222} a="end" t="recirculation" v={`${n0(x.recirc * 100)}%`} /></g>}
      <Circuit sat={o.post} drain={o.drain} phase={phase * q} sweep={x.sweep} />
      <Lab x={118} y={268} t="drainage" v={`${n0(o.drain)}%`} />
      <Lab x={98} y={22} t="return" v={`${n0(o.post)}%`} />
      <Lab x={292} y={150} t="PA" v={`${n0(o.pa)}%`} />
      <Lab x={352} y={254} t="SaO2" v={`${n0(o.sao2)}%`} />
      <Lab x={222} y={330} t="SvO2" v={`${n0(o.svo2)}%`} />
    </svg>
  );
}
function Anatomy({ lungs }: { lungs: number }) {
  return (
    <g>
      <rect x={186} y={6} width={266} height={330} rx={26} fill="currentColor" fillOpacity={0.04} stroke="currentColor" strokeOpacity={0.25} />
      {[[286, 34], [352, 30]].map(([cx, rx]) => <g key={cx}><ellipse cx={cx} cy={84} rx={rx} ry={44} fill={`hsl(200 ${n0(20 + 60 * lungs)}% ${n0(48 + 22 * lungs)}%)`} fillOpacity={0.55} stroke="currentColor" strokeOpacity={0.4} /><text x={cx} y={88} textAnchor="middle" fontSize={10} fill="currentColor">{lungs < 0.3 ? 'white lung' : lungs < 0.7 ? 'opening' : 'lung'}</text></g>)}
      <rect x={235} y={291} width={170} height={34} rx={9} fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeOpacity={0.3} /><text x={320} y={312} textAnchor="middle" fontSize={11} fill="currentColor">organs</text>
    </g>
  );
}
function Chambers({ ra, rv, la, lv, big }: { ra: number; rv: number; la: number; lv: number; big?: boolean }) {
  const B = ({ x, y, w, h, s, l }: { x: number; y: number; w: number; h: number; s: number; l: string }) => <g><rect x={x} y={y} width={w} height={h} rx={8} fill={satCol(s)} stroke="hsl(var(--background))" strokeWidth={2} /><text x={x + w / 2} y={y + h / 2 + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="white">{l}</text></g>;
  return <g>{B({ x: 228, y: 168, w: 46, h: 42, s: ra, l: 'RA' })}{B({ x: 228, y: 212, w: 46, h: 46, s: rv, l: 'RV' })}{B({ x: 300, y: 168, w: 46, h: 42, s: la, l: 'LA' })}{big ? B({ x: 294, y: 212, w: 66, h: 62, s: lv, l: 'LV' }) : B({ x: 300, y: 212, w: 46, h: 46, s: lv, l: 'LV' })}</g>;
}
function Circuit({ sat, drain, phase, sweep }: { sat: number; drain: number; phase: number; sweep: number }) {
  const a = (phase * 120) % 360;
  return (
    <g>
      <defs><linearGradient id="ar-mem" x1="0" x2="0" y1="1" y2="0"><stop offset="0%" stopColor={satCol(drain)} /><stop offset="100%" stopColor={satCol(sat)} /></linearGradient></defs>
      <circle cx={88} cy={278} r={25} fill="hsl(var(--card))" stroke="currentColor" strokeWidth={2} />
      <g transform={`rotate(${n0(a)} 88 278)`}>{[0, 90, 180, 270].map((r) => <path key={r} d="M88,278 q10,-6 12,-18" transform={`rotate(${r} 88 278)`} stroke={satCol(drain)} strokeWidth={4} fill="none" strokeLinecap="round" />)}</g>
      <text x={88} y={317} textAnchor="middle" fontSize={10} fill="currentColor">centrifugal pump</text>
      <rect x={56} y={112} width={64} height={94} rx={10} fill="url(#ar-mem)" stroke="currentColor" strokeWidth={2} />
      {[128, 142, 156, 170, 184].map((y) => <line key={y} x1={62} x2={114} y1={y} y2={y} stroke="white" strokeOpacity={0.55} />)}
      <text x={88} y={163} textAnchor="middle" fontSize={10} fontWeight={700} fill="white">membrane</text>
      <path d="M8,140 H54" stroke={TEAL} strokeWidth={4} strokeDasharray="6 4" strokeDashoffset={n1(-((phase * (sweep > 0 ? 12 : 0)) % 10))} fill="none" strokeOpacity={sweep > 0 ? 1 : 0.25} /><Lab x={6} y={132} t="sweep" v={n1(sweep)} />
      <path d="M54,186 H12" stroke="currentColor" strokeOpacity={0.4} strokeWidth={3} strokeDasharray="3 4" fill="none" /><Lab x={6} y={202} t="CO2 out" />
    </g>
  );
}

const SITE: { k: A.Site; l: string; say: string; x: number; y: number }[] = [
  { k: 'coronary', l: 'Coronaries', say: 'First branch: always fed by whatever the heart ejects.', x: 366, y: 226 },
  { k: 'brainR', l: 'Right arm and brain', say: 'The only place that warns you. Put the arterial line and oximeter here.', x: 392, y: 42 },
  { k: 'armL', l: 'Left arm', say: 'May still look fine when the right brain is hypoxemic.', x: 427, y: 36 },
  { k: 'gut', l: 'Kidneys and gut', say: 'Usually on the pump side of the mixing point.', x: 430, y: 170 },
  { k: 'legs', l: 'Legs', say: 'Closest to the return cannula: a femoral gas looks perfect to the end.', x: 430, y: 296 },
];

function EcmoCircuit() {
  const [mode, setMode] = useState<'vv' | 'va'>('vv');
  const [pre, setPre] = useState<VvPre | null>('low'); const [x, setX] = useState<VvS>(VVP.low.x);
  const [apre, setApre] = useState<VaPre | null>('north'); const [y, setY] = useState<A.VaIn>(VAP.north.x);
  const [playing, setPlaying] = useState(() => !prefersReduced()); const [phase, setPhase] = useState(0);
  useTick(playing, (dt) => setPhase((p) => (p + dt) % 720));
  const set = (p: Partial<VvS>) => { setPre(null); setX((o) => ({ ...o, ...p })); };
  const sety = (p: Partial<A.VaIn>) => { setApre(null); setY((o) => ({ ...o, ...p })); };
  const o = A.vv(x); const v = A.va(y);
  const fall = ((x.co2pre - o.paco2) / x.co2pre) * 100;
  const fixes = vvFixes(x).map((f) => ({ ...f, o: A.vv({ ...x, ...f.p }) })).sort((a, b) => b.o.sao2 - a.o.sao2);
  const vvTone: Tone = o.sao2 < 80 || o.doVo < 3 ? 'stop' : o.sao2 < 88 || fall > 50 ? 'warn' : 'ok';
  const why = x.sweep === 0 ? 'With no sweep the membrane adds no oxygen and removes no CO2, so these numbers are the native lungs alone.' : x.recirc >= 0.3 ? `Half the story is recirculation: ${n0(x.recirc * 100)}% of the returned blood goes straight back to the pump, so only ${n1(o.eff)} of ${n1(x.flow)} L/min helps. Drainage saturation ${n0(o.drain)}% is the clue; more flow makes it worse.`
    : o.ratio < 0.6 && x.native < 0.4 ? `Pump flow is ${n0(o.ratio * 100)}% of cardiac output. The rest passes through lungs that add no oxygen and dilutes the red blood. Above 60%, SaO2 stayed over 90% in the study that set this rule.`
      : x.native >= 0.4 ? 'The native lung is sharing the work. Turn the sweep down and see who is really doing it.' : `Pump flow is ${n0(o.ratio * 100)}% of cardiac output, enough to carry lungs that do nothing.`;
  const dis = v.distend;
  const L = 572; const mixAt = A.clamp(v.mix, 0, 1);
  return (
    <Frame id="ecmo-circuit" title="The living ECMO circuit" sub="Colour shows oxygen saturation. Move a slider and follow the blood." src={['ar-schmidt', 'ar-elsovv', 'ar-elsova', 'ar-cavayas']}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-[220px] flex-1 sm:max-w-sm"><Segmented label="Circuit" value={mode} onChange={setMode} options={[{ v: 'vv', l: 'VV: lungs' }, { v: 'va', l: 'VA: heart and lungs' }]} /></div>
        <PlayButton playing={playing} label="blood flow" onToggle={() => setPlaying(!playing)} />
      </div>
      <div className="mt-2">{mode === 'vv' ? <Chips label="Patients" items={(Object.keys(VVP) as VvPre[]).map((k) => ({ v: k, l: VVP[k].l }))} active={pre} onPick={(k) => { setPre(k); setX(VVP[k].x); }} /> : <Chips label="Patients" items={(Object.keys(VAP) as VaPre[]).map((k) => ({ v: k, l: VAP[k].l }))} active={apre} onPick={(k) => { setApre(k); setY(VAP[k].x); }} />}</div>
      <p className="mt-2 text-sm">{mode === 'vv' ? (pre ? VVP[pre].brief : 'Your own settings.') : (apre ? VAP[apre].brief : 'Your own settings.')}</p>
      {mode === 'vv' ? (
        <>
          <div className="mt-3 grid gap-4 lg:grid-cols-2">
            <div className="min-w-0"><VvBody x={x} o={o} phase={phase} /></div>
            <div className="min-w-0 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Slider label="Pump flow" value={x.flow} min={0} max={7} step={0.1} unit=" L/min" onChange={(q) => set({ flow: q })} hint="Sets oxygenation" />
                <Slider label="Sweep gas" value={x.sweep} min={0} max={10} step={0.5} unit=" L/min" onChange={(q) => set({ sweep: q })} hint="Sets PaCO2" />
                <Slider label="Cardiac output" value={x.co} min={3} max={13} step={0.5} unit=" L/min" onChange={(q) => set({ co: q })} />
                <Slider label="Native lung function" value={A.round(x.native * 100)} min={0} max={100} step={1} unit="%" onChange={(q) => set({ native: q / 100 })} />
                <Slider label="Recirculation" value={A.round(x.recirc * 100)} min={0} max={70} step={5} unit="%" onChange={(q) => set({ recirc: q / 100 })} />
                <Slider label="Hemoglobin" value={x.hb} min={6} max={15} step={0.5} unit=" g/dL" onChange={(q) => set({ hb: q })} />
                <Slider label="Oxygen in the sweep (FdO2)" value={x.fdo2} min={0.21} max={1} step={0.01} onChange={(q) => set({ fdo2: q })} />
                <Slider label="PaCO2 before ECMO" value={x.co2pre} min={35} max={130} unit=" mmHg" onChange={(q) => set({ co2pre: q })} />
              </div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5" aria-live="polite">
            <Stat label="SaO2" value={`${n0(o.sao2)}%`} tone={o.sao2 < 80 ? RED : o.sao2 < 88 ? AMBER : GREEN} />
            <Stat label="PaCO2" value={n0(o.paco2)} tone={fall > 50 || o.paco2 > 60 ? AMBER : undefined} />
            <Stat label="Flow / cardiac output" value={`${n0(o.ratio * 100)}%`} tone={o.ratio < 0.6 ? AMBER : GREEN} />
            <Stat label="O2 delivery" value={`${n0(o.do2)} mL/min`} />
            <Stat label="Delivery / use" value={`${n1(o.doVo)} : 1`} tone={o.doVo < 3 ? RED : GREEN} />
          </div>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <Verdict tone={vvTone} title={o.sao2 < 80 ? `SaO2 ${n0(o.sao2)}%: find the reason before you turn anything` : fall > 50 ? `PaCO2 down ${n0(fall)}%: too fast` : x.sweep === 0 ? (o.paco2 < 50 && o.sao2 >= 92 ? 'Sweep off and the lungs hold: hold 2 to 3 hours, then decannulate' : 'Sweep off and the lungs cannot carry it') : 'The circuit is doing its job'}>
              {fall > 50 ? 'A fall of more than 50% in the first 24 hours went with more brain complications (9.8 vs 6.4%). Start the sweep low and step it up.' : why} {o.sao2 >= 80 && o.sao2 < 90 && ' An SaO2 of 80 to 90% is usual on VV; judge delivery, lactate and organs, not the number alone.'}
            </Verdict>
            <div className="min-w-0 rounded-xl border p-2.5">
              <div className="text-sm font-semibold">What each move buys for SaO2</div>
              {fixes.length === 0 && <p className="text-sm text-muted-foreground">Nothing left to add here.</p>}
              <ul className="mt-1 space-y-1">{fixes.map((f) => (
                <li key={f.l}><button type="button" onClick={() => set(f.p)} className="w-full rounded-lg border px-2 py-1.5 text-left text-sm hover:border-primary hover:bg-primary/5">
                  <span className="flex items-baseline justify-between gap-2"><span className="font-medium">{f.l}</span><span className="shrink-0 tabular-nums" style={{ color: f.o.sao2 > o.sao2 + 1 ? GREEN : undefined }}>{n0(o.sao2)} to {n0(f.o.sao2)}%</span></span><span className="block text-xs text-muted-foreground">{f.why}</span>
                </button></li>))}</ul>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="mt-3 grid gap-4 lg:grid-cols-2">
            <div className="min-w-0">
              <svg viewBox="0 0 460 360" className="h-auto w-full" role="img" aria-label={`Femoral venoarterial ECMO. Right arm saturation ${n0(v.sites.brainR)} percent, legs ${n0(v.sites.legs)} percent`}>
                <Anatomy lungs={dis ? Math.min(y.native, 0.2) : y.native} />
                <Tube d="M235,308 H215 V190 H230" sat={v.svo2} phase={phase} speed={1.2} />
                <Tube d="M272,232 H286 V128" sat={v.svo2} phase={phase} speed={y.heart / 3} />
                <Tube d="M362,126 V188 H344" sat={v.native} phase={phase} speed={y.heart / 3} />
                <path d="M344,234 H392 V50 Q392,26 411,26 Q430,26 430,50 V326" pathLength={L} fill="none" stroke={satCol(v.post)} strokeWidth={13} strokeLinejoin="round" />
                <path d="M344,234 H392 V50 Q392,26 411,26 Q430,26 430,50 V326" pathLength={L} fill="none" stroke={satCol(v.native)} strokeWidth={13} strokeLinejoin="round" strokeDasharray={`${n0(mixAt * L)} ${L}`} />
                <path d="M344,234 H392 V50 Q392,26 411,26 Q430,26 430,50 V326" pathLength={L} fill="none" stroke="hsl(50 95% 55%)" strokeWidth={17} strokeDasharray={`7 ${L}`} strokeDashoffset={n0(-(mixAt * L - 3))} />
                <Tube d="M424,308 H405" sat={v.sites.gut} phase={phase} speed={1} w={6} />
                <Chambers ra={v.svo2} rv={v.svo2} la={v.native} lv={v.native} big={dis} />
                <Tube d="M214,276 H112" sat={v.svo2} w={10} phase={phase} speed={y.flow / 2.5} />
                <Tube d="M88,262 V206" sat={v.svo2} w={10} phase={phase} speed={y.flow / 2.5} />
                <Tube d="M88,112 V96 H146 V348 H430 V328" sat={v.post} w={10} phase={phase} speed={y.flow / 2.5} />
                {y.vav && <Tube d="M88,96 V28 H226 V178" sat={v.post} w={6} phase={phase} speed={y.flow / 3} />}
                {y.vent && <g><path d="M330,262 V284 H196 V278" fill="none" stroke={AMBER} strokeWidth={3} strokeDasharray="5 3" /><Lab x={246} y={280} t="LV vent" /></g>}
                <Circuit sat={v.post} drain={v.svo2} phase={(phase * y.flow) / 2.5} sweep={4} />
                {SITE.map((s) => <g key={s.k}><circle cx={s.x} cy={s.y} r={5} fill="white" stroke="currentColor" /></g>)}
                <Lab x={384} y={24} a="end" t="right arm" v={`${n0(v.sites.brainR)}%`} /><Lab x={424} y={284} a="end" t="legs" v={`${n0(v.sites.legs)}%`} /><Lab x={366} y={254} t="LV" v={`${n0(v.native)}%`} />
                <Lab x={236} y={338} t="return to femoral artery" />
              </svg>
              <p className="text-xs text-muted-foreground">Yellow ring: the mixing point, where blood from the heart meets blood from the pump.</p>
            </div>
            <div className="min-w-0 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Slider label="Pump flow" value={y.flow} min={0.5} max={6} step={0.1} unit=" L/min" onChange={(q) => sety({ flow: q })} hint="Raises afterload" />
                <Slider label="Output of the heart" value={y.heart} min={0.1} max={6} step={0.1} unit=" L/min" onChange={(q) => sety({ heart: q })} />
                <Slider label="Native lung function" value={A.round(y.native * 100)} min={0} max={100} unit="%" onChange={(q) => sety({ native: q / 100 })} />
                <Slider label="Ventilator FiO2" value={y.fio2} min={0.21} max={1} step={0.01} onChange={(q) => sety({ fio2: q })} />
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <Toggle label="LV vent" on={y.vent} onChange={(q) => sety({ vent: q })} /><Toggle label="V-AV return" on={y.vav} onChange={(q) => sety({ vav: q })} /><Toggle label="Distal leg cannula" on={y.lpCannula} onChange={(q) => sety({ lpCannula: q })} />
              </div>
              <ul className="space-y-1" aria-live="polite">{SITE.map((s) => (
                <li key={s.k} className="rounded-lg border px-2 py-1.5 text-sm"><span className="flex items-center justify-between gap-2"><span className="flex items-center gap-1.5 font-medium"><span aria-hidden className="h-3 w-3 rounded-full" style={{ background: satCol(v.sites[s.k]) }} />{s.l}</span><b className="tabular-nums">{n0(v.sites[s.k])}%</b></span><span className="block text-xs text-muted-foreground">{s.say}</span></li>))}</ul>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"><Stat label="Total flow" value={`${n1(v.total)} L/min`} /><Stat label="MAP" value={n0(v.map)} /><Stat label="Pulse pressure" value={n0(v.pp)} tone={v.pp < 10 ? RED : undefined} /><Stat label="SvO2" value={`${n0(v.svo2)}%`} /></div>
          <div className="mt-3 grid gap-2 lg:grid-cols-2">
            <Verdict tone={v.harlequin ? 'stop' : v.mix >= 0.4 ? 'warn' : 'ok'} title={v.harlequin ? 'Differential hypoxemia (Harlequin, north-south)' : v.mix >= 0.4 ? 'The heart now feeds the brain: watch the right radial gas' : 'Pump blood reaches the arch'}>
              {v.harlequin ? 'The heart ejects blood from failing lungs into the arch while the pump feeds the legs. Fix the lungs first (FiO2, PEEP, diuresis), then add a venous return limb (V-AV) or change to VV if the heart has recovered. Pushing pump flow moves the mixing point back but loads the LV.' : v.mix >= 0.4 ? 'Its saturation depends on the native lungs. Keep ventilating them.' : 'Low native output keeps the mixing point in the ascending aorta. It will move as the heart recovers.'}
            </Verdict>
            <Verdict tone={dis ? 'stop' : v.limb ? 'warn' : 'ok'} title={dis ? 'LV distension: the valve is barely opening' : v.limb ? 'Femoral cannula without distal perfusion' : 'LV ejecting, leg perfused'}>
              {dis ? 'Retrograde flow raises afterload; blood stands still, the lung floods and clot forms. Lowest flow that perfuses, inotrope, lower MAP, then a vent (balloon pump, Impella, septostomy, surgical).' : v.limb ? 'The cannula can block the leg. A 6 to 8 Fr distal cannula cut leg ischemia from 25.4 to 9.7%. Check Doppler and NIRS.' : y.vent ? 'The vent decompresses the ventricle.' : 'Pulse pressure over 10 mmHg says the aortic valve opens.'}
            </Verdict>
          </div>
        </>
      )}
      <p className="mt-2 text-xs text-muted-foreground">A content-balance model at steady state for a 70 kg adult. Use it for direction and size of change, not for a patient's numbers.</p>
    </Frame>
  );
}

/* ───────────── referral clock */
type OptK = 'vt' | 'peep' | 'fio2' | 'rr' | 'prone' | 'nmba';
const OPT: { k: OptK; l: string; hint: string }[] = [
  { k: 'vt', l: 'VT 6 mL/kg, plateau at or under limit', hint: 'EOLIA: 32 or less after optimization' }, { k: 'peep', l: 'PEEP 10 or more', hint: 'Entry condition' }, { k: 'fio2', l: 'FiO2 0.80 or more', hint: 'Entry condition' },
  { k: 'rr', l: 'Rate up to 35', hint: 'For the pH criterion' }, { k: 'prone', l: 'Prone tried or not possible', hint: 'ELSO: include a prone trial' }, { k: 'nmba', l: 'NMBA considered', hint: 'Early severe ARDS' },
];
type ExK = 'mv7' | 'brain' | 'bleed' | 'noexit' | 'immuno' | 'bmi';
const EXC: { k: ExK; l: string; hard?: boolean; say: string }[] = [
  { k: 'noexit', l: 'No expected recovery and no exit plan', hard: true, say: 'the one absolute contraindication in the ELSO adult guideline' },
  { k: 'brain', l: 'CNS bleed or major brain injury', say: 'relative; discuss with neurosurgery' }, { k: 'bleed', l: 'Systemic bleeding or no anticoagulation', say: 'relative; heparin-free runs are possible' },
  { k: 'mv7', l: 'Ventilated 7 days or more', say: 'excluded in EOLIA; relative in ELSO when settings were injurious' }, { k: 'immuno', l: 'Immunosuppressed', say: 'relative; survival is lower (RESP -2)' }, { k: 'bmi', l: 'BMI over 45', say: 'an EOLIA exclusion, not an ELSO contraindication' },
];
const ECP: Record<string, { l: string; x: { pf: number; ph: number; paco2: number; hours: number }; opt: OptK[]; ex: ExK[] }> = {
  go: { l: 'P/F 62 for 8 h, proned', x: { pf: 62, ph: 7.27, paco2: 58, hours: 8 }, opt: ['vt', 'peep', 'fio2', 'rr', 'prone', 'nmba'], ex: [] },
  early: { l: 'P/F 72, 2 h, supine', x: { pf: 72, ph: 7.31, paco2: 50, hours: 2 }, opt: ['vt', 'peep'], ex: [] },
  co2: { l: 'pH 7.16, PaCO2 88', x: { pf: 120, ph: 7.16, paco2: 88, hours: 7 }, opt: ['vt', 'peep', 'fio2', 'rr', 'prone'], ex: [] },
  late: { l: 'Day 12 of ventilation', x: { pf: 60, ph: 7.22, paco2: 70, hours: 24 }, opt: ['vt', 'peep', 'fio2', 'rr', 'prone', 'nmba'], ex: ['mv7'] },
};
function EcmoCriteria() {
  const [x, setX] = useState(ECP.early.x); const [opt, setOpt] = useState<OptK[]>(ECP.early.opt); const [ex, setEx] = useState<ExK[]>([]); const [pre, setPre] = useState<string | null>('early');
  const set = (p: Partial<typeof x>) => { setPre(null); setX((o) => ({ ...o, ...p })); };
  const c = A.eolia(x); const met = c.some((q) => q.met); const run = c.some((q) => q.value && !q.time);
  const left = OPT.filter((o) => !opt.includes(o.k)); const hard = ex.includes('noexit');
  const need = left.filter((o) => o.k !== 'nmba' && (o.k !== 'rr' || c[2].value));
  const tone: Tone = hard ? 'stop' : met && !need.length ? 'stop' : met || run ? 'warn' : 'ok';
  const title = hard ? 'ECMO has no destination here: goals-of-care talk' : met && !need.length ? 'Refer now' : met ? 'Threshold met: optimize and phone the center in parallel' : run ? 'Value met, clock still running' : 'Below the ECMO threshold';
  return (
    <Frame id="ecmo-criteria" title="VV ECMO: refer or optimize?" sub="EOLIA thresholds run on a clock, and only after the ventilator is optimized." src={['ar-eolia', 'ar-elsovv', 'ar-combes']}>
      <Chips label="Patients" items={Object.keys(ECP).map((k) => ({ v: k, l: ECP[k].l }))} active={pre} onPick={(k) => { setPre(k); setX(ECP[k].x); setOpt(ECP[k].opt); setEx(ECP[k].ex); }} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2"><Slider label="PaO2/FiO2" value={x.pf} min={35} max={200} onChange={(q) => set({ pf: q })} /><Slider label="Hours at these values" value={x.hours} min={0} max={24} unit=" h" onChange={(q) => set({ hours: q })} /><Slider label="pH" value={x.ph} min={6.9} max={7.45} step={0.01} onChange={(q) => set({ ph: q })} /><Slider label="PaCO2" value={x.paco2} min={30} max={130} unit=" mmHg" onChange={(q) => set({ paco2: q })} /></div>
          <div className="text-sm font-medium">Optimized first?</div>
          <div className="grid gap-2 sm:grid-cols-2">{OPT.map((o) => <Item key={o.k} label={o.l} hint={o.hint} on={opt.includes(o.k)} onChange={(q) => { setPre(null); setOpt(q ? [...opt, o.k] : opt.filter((r) => r !== o.k)); }} />)}</div>
          <div className="text-sm font-medium">Anything against it?</div>
          <div className="grid gap-2 sm:grid-cols-2">{EXC.map((o) => <Item key={o.k} label={o.l} on={ex.includes(o.k)} onChange={(q) => { setPre(null); setEx(q ? [...ex, o.k] : ex.filter((r) => r !== o.k)); }} />)}</div>
        </div>
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-3 gap-2">{c.map((q) => { const f = q.value ? A.clamp(x.hours / q.need, 0, 1) : 0; const col = q.met ? RED : q.value ? AMBER : 'hsl(220 8% 60%)'; return (
            <div key={q.label} className="min-w-0 rounded-xl border p-2 text-center">
              <svg viewBox="0 0 90 90" className="mx-auto h-20 w-20" role="img" aria-label={`${q.label}: ${q.met ? 'met' : q.value ? 'value met, waiting for time' : 'not met'}`}><circle cx={45} cy={45} r={34} fill="none" stroke="currentColor" strokeOpacity={0.12} strokeWidth={9} />{f > 0.01 && <path d={ring(45, 45, 34, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 1.999)} fill="none" stroke={col} strokeWidth={9} />}<text x={45} y={43} textAnchor="middle" fontSize={15} fontWeight={700} fill="currentColor">{q.value ? `${x.hours} h` : 'no'}</text><text x={45} y={58} textAnchor="middle" fontSize={9} fill="currentColor">over {q.need} h</text></svg>
              <div className="text-xs">{q.label}</div>
            </div>); })}</div>
          <Verdict tone={tone} title={title}>
            <ul className="list-disc pl-4">
              {need.length > 0 && !hard && (met || run) && <li>Still to do: {need.map((n) => n.l).join('; ')}.</li>}
              {ex.map((e) => { const q = EXC.find((z) => z.k === e); return q ? <li key={e}>{q.l}: {q.say}.</li> : null; })}
              <li>{met && !hard ? 'Transfer teams need hours. ELSO: poorer survival the longer the ventilation before ECMO.' : hard ? 'ECMO is a bridge to recovery or transplant.' : run ? 'Recheck the gas on the hour. Prone while you wait.' : 'Keep protective ventilation and prone if P/F is under 150.'}</li>
            </ul>
          </Verdict>
          <div className="rounded-xl border p-2.5">
            <div className="text-sm font-semibold">Deaths with ECMO and without</div>
            <svg viewBox="0 0 340 104" className="h-auto w-full" role="img" aria-label="EOLIA 60-day deaths 35 versus 46 percent; pooled 90-day deaths 36 versus 48 percent">
              {[{ l: 'EOLIA, day 60', e: 35, k: 46, n: 'RR 0.76 (0.55-1.04), P = .09' }, { l: 'EOLIA + CESAR, day 90', e: 36, k: 48, n: 'RR 0.75 (0.60-0.94)' }].map((t, i) => <g key={t.l} transform={`translate(0 ${i * 50})`}><text x={4} y={12} fontSize={10} fill="currentColor"><tspan fontWeight={700}>{t.l}</tspan>  {t.n}</text><rect x={4} y={17} width={t.e * 5} height={11} fill={TEAL} rx={2} /><text x={t.e * 5 + 9} y={26} fontSize={10} fill="currentColor">ECMO {t.e}%</text><rect x={4} y={31} width={t.k * 5} height={11} fill="hsl(220 8% 60%)" rx={2} /><text x={t.k * 5 + 9} y={40} fontSize={10} fill="currentColor">control {t.k}%</text></g>)}
            </svg>
            <p className="text-xs text-muted-foreground">EOLIA stopped early, and 28% of controls crossed over to ECMO. That is why one trial is "negative" and the pooled data are not.</p>
          </div>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── RESP */
const RP: Record<string, { l: string; age: number; mv: number; dx: A.RespDx; f: A.RespFlag[] }> = {
  flu: { l: 'Influenza, 34 y, 30 h', age: 34, mv: 30, dx: 'viral', f: ['nmba'] }, asthma: { l: 'Status asthmaticus', age: 26, mv: 6, dx: 'asthma', f: ['co2', 'nmba'] },
  hard: { l: 'Transplant, day 9', age: 61, mv: 216, dx: 'bacterial', f: ['immuno', 'infection', 'bicarb'] }, asp: { l: 'Aspiration after arrest', age: 52, mv: 60, dx: 'aspiration', f: ['arrest', 'pip'] },
};
function RespScore() {
  const [age, setAge] = useState(34); const [mv, setMv] = useState(30); const [dx, setDx] = useState<A.RespDx>('viral'); const [f, setF] = useState<A.RespFlag[]>(['nmba']); const [pre, setPre] = useState<string | null>('flu'); const [save, setSave] = useState(false);
  const s = A.respScore(age, mv, dx, f); const k = A.respClass(s);
  const parts = [{ l: `Age ${age}`, p: A.respAge(age) }, { l: `Ventilated ${mv} h`, p: A.respMv(mv) }, { l: A.RESP_DX[dx].l, p: A.RESP_DX[dx].pts }, ...A.RESP_FLAGS.filter((q) => f.includes(q.k)).map((q) => ({ l: q.l.replace(/ \(.*/, ''), p: q.pts }))];
  const sx = (v: number) => 170 + A.clamp(v, -22, 15) * 4.5 + 15;
  return (
    <Frame id="resp-score" title="RESP score: survival on VV ECMO" sub="Twelve items known before cannulation. It informs the talk with the family and the center; it does not decide who gets ECMO." src={['ar-resp', 'ar-respitems', 'ar-save']}>
      <Chips label="Patients" items={Object.keys(RP).map((q) => ({ v: q, l: RP[q].l }))} active={pre} onPick={(q) => { const r = RP[q]; setPre(q); setAge(r.age); setMv(r.mv); setDx(r.dx); setF(r.f); }} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2"><Slider label="Age" value={age} min={18} max={85} unit=" y" onChange={(q) => { setPre(null); setAge(q); }} hint="50-59: -2. 60 and over: -3" /><Slider label="Ventilated before ECMO" value={mv} min={0} max={336} step={6} unit=" h" onChange={(q) => { setPre(null); setMv(q); }} hint="Under 48 h: +3. To 7 days: +1" /></div>
          <div className="text-sm font-medium">Diagnosis</div>
          <div className="grid grid-cols-2 gap-1.5">{(Object.keys(A.RESP_DX) as A.RespDx[]).map((q) => <button key={q} type="button" aria-pressed={dx === q} onClick={() => { setPre(null); setDx(q); }} className={cn('rounded-lg border px-2 py-1.5 text-left text-xs', dx === q ? 'border-primary bg-primary/10 font-semibold' : 'hover:bg-muted')}>{A.RESP_DX[q].l} <span className="text-muted-foreground">+{A.RESP_DX[q].pts}</span></button>)}</div>
          <div className="grid gap-1.5 sm:grid-cols-2">{A.RESP_FLAGS.map((q) => <Item key={q.k} label={q.l} tag={q.pts > 0 ? `+${q.pts}` : String(q.pts)} on={f.includes(q.k)} onChange={(v) => { setPre(null); setF(v ? [...f, q.k] : f.filter((z) => z !== q.k)); }} />)}</div>
        </div>
        <div className="min-w-0 space-y-3" aria-live="polite">
          <div className="grid grid-cols-3 gap-2"><Stat label="RESP" value={s > 0 ? `+${s}` : s} /><Stat label="Class" value={k.c} /><Stat label="Hospital survival" value={`${k.surv}%`} tone={k.surv > 60 ? GREEN : k.surv > 40 ? AMBER : RED} /></div>
          <svg viewBox="0 0 340 150" className="h-auto w-full" role="img" aria-label={`Survival by RESP class, class ${k.c} marked`}>
            {A.RESP_CLASS.map((r, i) => <g key={r.c}><rect x={16 + i * 64} y={118 - r.surv} width={48} height={r.surv} rx={4} fill={r.c === k.c ? VIOLET : 'currentColor'} fillOpacity={r.c === k.c ? 1 : 0.18} /><text x={40 + i * 64} y={113 - r.surv} textAnchor="middle" fontSize={11} fontWeight={700} fill="currentColor">{r.surv}%</text><text x={40 + i * 64} y={131} textAnchor="middle" fontSize={11} fill="currentColor">{r.c}</text><text x={40 + i * 64} y={144} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted-foreground">{r.range}</text></g>)}
          </svg>
          <svg viewBox={`0 0 340 ${parts.length * 18 + 10}`} className="h-auto w-full" role="img" aria-label="Points by item">
            <line x1={sx(0)} x2={sx(0)} y1={2} y2={parts.length * 18 + 4} stroke="currentColor" strokeOpacity={0.4} />
            {parts.map((q, i) => <g key={q.l}><rect x={Math.min(sx(0), sx(q.p))} y={6 + i * 18} width={Math.max(1.5, Math.abs(sx(q.p) - sx(0)))} height={10} rx={2} fill={q.p >= 0 ? GREEN : RED} /><text x={q.p >= 0 ? sx(0) - 5 : sx(0) + 5} y={15 + i * 18} textAnchor={q.p >= 0 ? 'end' : 'start'} fontSize={10} fill="currentColor">{q.l.length > 29 ? `${q.l.slice(0, 28)}.` : q.l} {q.p > 0 ? `+${q.p}` : q.p}</text></g>)}
          </svg>
          <Verdict tone={k.surv > 60 ? 'ok' : k.surv > 40 ? 'warn' : 'stop'} title={`Class ${k.c}: about ${k.surv} in 100 left the hospital alive`}>From 2,355 adults on ECMO, 57% survived. The c-statistic was 0.74 at derivation: useful for groups, wrong often enough for one person.</Verdict>
          <Toggle label="Compare: SAVE score for VA ECMO" on={save} onChange={setSave} />
          {save && <div className="fade-in overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1">Class</th><th>SAVE</th><th>Survival</th></tr></thead><tbody>{A.SAVE_CLASS.map((q) => <tr key={q.c} className="border-t"><td className="py-1 font-semibold">{q.c}</td><td>{q.range}</td><td>{q.surv}%</td></tr>)}</tbody></table><p className="mt-1 text-xs text-muted-foreground">Up: young age (18-38: +7), myocarditis, transplant, diastolic pressure 40 or more. Down: chronic kidney failure (-6), 30 hours or more intubated (-4), arrest, liver or brain failure. Then add the constant, -6.</p></div>}
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── alarm tree */
const ALARM: Record<string, TreeNode> = {
  start: { q: 'The ECMO alarm sounds. What do you see?', options: [{ label: 'The drainage tubing shakes and flow swings', next: 'chatter' }, { label: 'Flow fell, no shaking, return pressure is high', next: 'high' }, { label: 'SaO2 dropped but flow is unchanged', next: 'desat' }, { label: 'Air in the tubing', next: 'air' }, { label: 'The pump has stopped', result: { tone: 'stop', title: 'Pump stop: clamp, crank, ventilate', body: 'Clamp near the patient (in VA flow would run backwards, artery to vein). Hand-crank or change to the backup console. Put the ventilator back to full support and FiO2 1.0. Call the perfusionist and look for power, battery and pump-head clot.', src: ['ar-elsogen', 'ar-elsocirc'] } }, { label: 'A cannula has come out', result: { tone: 'stop', title: 'Decannulation: clamp, press, transfuse', body: 'Clamp the lines near the patient, press on the site, full ventilator support, massive transfusion, and recannulate if the patient cannot survive without ECMO.', src: ['ar-elsogen'] } }] },
  chatter: { q: 'Chatter: the drainage side is sucking against a wall or an empty vein. Turn the rpm down in small steps until it stops. Then: what is behind it?', help: 'Drainage pressure should not be more negative than about -100 mmHg.', options: [{ label: 'Bleeding, diuresis or vasodilation; it stops with leg raise', result: { tone: 'warn', title: 'Low venous volume', body: 'Give volume or blood in small amounts and look for the bleeding. Do not answer chatter with more rpm: suction rises, red cells break, flow does not improve.', src: ['ar-ibcc'] } }, { label: 'Coughing, straining, tense abdomen', result: { tone: 'warn', title: 'Raised chest or abdominal pressure', body: 'Treat cough and pain, decompress the abdomen, lower excess PEEP.', src: ['ar-ibcc'] } }, { label: 'Hypotension and high venous pressure', result: { tone: 'stop', title: 'Tamponade or tension pneumothorax', body: 'Ultrasound now. Both stop venous return. Drain with the ECMO team present: these patients bleed.', src: ['ar-ibcc'] } }, { label: 'None of these; kink or shifted cannula', result: { tone: 'info', title: 'Cannula problem', body: 'Walk the tubing for kinks, image the tips by echo or film, reposition. Clot in the cannula is the other cause.', src: ['ar-ibcc'] } }] },
  high: { q: 'Where is the resistance?', help: 'Compare pressure before and after the membrane.', options: [{ label: 'High before AND after the membrane', result: { tone: 'warn', title: 'Obstruction to return', body: 'Kink, cannula against the wall, clot in the return cannula, or in VA a high arterial pressure. Straighten the line, lower rpm, treat hypertension. Keep pressures under 300 mmHg to limit hemolysis.', src: ['ar-ibcc'] } }, { label: 'High before, normal after: gradient over 60 mmHg', result: { tone: 'stop', title: 'Membrane clot', body: 'Gradient usually under 50. Over 60 suggests, over 100 strongly suggests a clotted lung. Look for dark clot, rising D-dimer and plasma hemoglobin, falling platelets. Plan an exchange before it fails.', src: ['ar-ibcc', 'ar-elsocirc'] } }] },
  desat: { q: 'Look at the two tubes. What color is the blood?', options: [{ label: 'Both dark: return blood is not bright', next: 'mem' }, { label: 'Both bright red', result: { tone: 'warn', title: 'Recirculation', body: 'Returned blood goes straight back to the pump: drainage saturation over 75 to 80% while the patient falls. Lower flow a little and saturation rises. Then separate the cannula tips (echo or film).', src: ['ar-ibcc', 'ar-elsovv'] } }, { label: 'Dark drainage, bright return', next: 'pt' }] },
  mem: { q: 'Is the sweep gas connected and running on 100% oxygen?', options: [{ label: 'No: hose off, flow zero or blender wrong', result: { tone: 'stop', title: 'Gas failure', body: 'Reconnect, FdO2 1.0, restore the sweep. The fastest fix in ECMO, so check it first.', src: ['ar-elsocirc'] } }, { label: 'Yes', result: { tone: 'stop', title: 'Oxygenator failure', body: 'Sigh the membrane with a brief high sweep to clear water, then take a post-membrane gas. PO2 should exceed 300 mmHg on 100% oxygen; under 200 means consider a new membrane.', src: ['ar-elsocirc', 'ar-ibcc'] } }] },
  pt: { q: 'The membrane works, so the patient changed. Which?', options: [{ label: 'Fever, sepsis, agitation: high cardiac output', result: { tone: 'warn', title: 'Flow to output ratio has fallen', body: 'More blood bypasses the circuit. Raise flow if the cannula allows, cool, sedate, treat sepsis, transfuse if anemic. Aim for flow over 60% of cardiac output.', src: ['ar-schmidt', 'ar-elsovv'] } }, { label: 'New collapse, effusion or pneumothorax', result: { tone: 'warn', title: 'Native lung got worse', body: 'Ultrasound and film. The lung that gave the last 10% is gone: drain, clear plugs, or raise flow.', src: ['ar-elsovv'] } }, { label: 'VA patient: only the right hand is low', result: { tone: 'stop', title: 'Differential hypoxemia', body: 'The heart recovers and pumps blood from bad lungs into the arch. Ventilate the lungs better, then V-AV or a switch to VV.', src: ['ar-elsova'] } }] },
  air: { q: 'Where is the air?', options: [{ label: 'Return side or pump head: it could reach the patient', result: { tone: 'stop', title: 'Clamp and stop now', body: 'Stop the pump and clamp near the patient. Head down, FiO2 1.0, full ventilator support. De-air or change the circuit, then find the leak. In VA, a bubble goes to the brain.', src: ['ar-elsogen', 'ar-ibcc'] } }, { label: 'Fine bubbles on the drainage side', result: { tone: 'warn', title: 'Air drawn in by suction', body: 'The drainage side is negative, so any open tap, loose connector or central line on the venous side pulls air. Lower rpm, close and tighten every port, keep watch on the pump head.', src: ['ar-elsocirc'] } }] },
};
function EcmoAlarm() { return <Tree id="ecmo-alarm" title="ECMO alarm: cause and first act" sub="Walk the circuit from drainage to return." src={['ar-ibcc', 'ar-elsogen']} start="start" nodes={ALARM} />; }

export const TOOLS_ARDS: Record<string, () => ReactElement> = {
  'ards-criteria': () => <ArdsCriteria />,
  'ards-phases': () => <ArdsPhases />,
  'edema-sorter': () => <EdemaSorter />,
  'oxygenation-index': () => <OxygenationIndex />,
  'ardsnet': () => <ArdsNet />,
  'baby-lung': () => <BabyLung />,
  'prone-check': () => <ProneCheck />,
  'rescue-ladder': () => <RescueLadder />,
  'steroid-ards': () => <SteroidArds />,
  'ecmo-circuit': () => <EcmoCircuit />,
  'ecmo-criteria': () => <EcmoCriteria />,
  'resp-score': () => <RespScore />,
  'ecmo-alarm': () => <EcmoAlarm />,
};
