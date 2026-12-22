/* eslint-disable react-refresh/only-export-components */
import { useEffect, useId, useMemo, useRef, useState, type MouseEvent, type ReactElement, type ReactNode } from 'react';
import { Check, Pause, Play, RotateCcw } from 'lucide-react';
import { Frame, Stat } from './Frame';
import { Slider, Toggle, Segmented, Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { Plot } from '@/components/ui/Plot';
import { pathOf } from '@/lib/plot';
import { cn } from '@/lib/utils';
import * as G from '@/lib/clinical/gas';

/* ───────────────────────── shared bits */
const BLUE = 'hsl(215 75% 55%)';
const RED = 'hsl(0 70% 52%)';
const GREEN = 'hsl(150 60% 40%)';
const AMBER = 'hsl(38 92% 50%)';
const VIOLET = 'hsl(265 60% 58%)';
const TEAL = 'hsl(185 70% 40%)';
const n0 = (v: number) => String(Math.round(Number.isFinite(v) ? v : 0));
const n1 = (v: number) => (Number.isFinite(v) ? v : 0).toFixed(1);
const n2 = (v: number) => (Number.isFinite(v) ? v : 0).toFixed(2);
const pct = (v: number) => `${n0(v * 100)}%`;
/** Venous blue to arterial red, by saturation. */
const blood = (sat: number) => { const f = G.clamp((sat - 0.6) / 0.38, 0, 1); return `hsl(${n0(230 + f * 125)} ${n0(55 + f * 20)}% ${n0(48 + f * 4)}%)`; };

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

const toneCls: Record<Tone, string> = {
  ok: 'border-emerald-500/50 bg-emerald-500/10', warn: 'border-amber-500/50 bg-amber-500/10', stop: 'border-rose-500/50 bg-rose-500/10', info: 'border-sky-500/50 bg-sky-500/10',
};
function Note({ tone, title, children }: { tone: Tone; title: string; children?: ReactNode }) {
  return (
    <div className={cn('min-w-0 rounded-xl border p-2 text-sm', toneCls[tone])}>
      <div className="font-semibold">{title}</div>
      {children && <div className="mt-0.5 text-xs opacity-90">{children}</div>}
    </div>
  );
}

/** Number box plus slider, for typing a printed gas in. The engine only ever sees clamped, finite values. */
function Num({ label, value, min, max, step, unit = '', onChange }: { label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = step < 0.1 ? value.toFixed(2) : String(G.round(value, 1));
  return (
    <div className="min-w-0 rounded-xl border p-2">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="min-w-0 font-medium">{label}{unit && <span className="ml-1 text-xs font-normal text-muted-foreground">{unit}</span>}</span>
        <input type="number" inputMode="decimal" min={min} max={max} step={step} value={draft ?? shown} aria-label={`${label} value`}
          onChange={(e) => { setDraft(e.target.value); const v = Number(e.target.value); if (e.target.value !== '' && Number.isFinite(v) && v >= min && v <= max) onChange(v); }}
          onBlur={() => { const v = Number(draft); if (draft !== null && draft !== '' && Number.isFinite(v)) onChange(G.clamp(v, min, max)); setDraft(null); }}
          className="w-20 shrink-0 rounded-lg border bg-background px-2 py-1 text-right text-sm font-semibold tabular-nums" />
      </div>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => { setDraft(null); onChange(Number(e.target.value)); }} className="mt-1 w-full" />
    </div>
  );
}

const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Animation clock (s), about 25 updates a second: stops on unmount, waits while the tab is hidden, starts paused under reduced motion. */
function useClock(period: number) {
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
      if (d < 40) return;
      last.current = now;
      setT((x) => (x + Math.min(0.1, d / 1000)) % period);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); last.current = null; };
  }, [playing, period]);
  return { t, playing, setPlaying };
}

/* ═════════════════════════ TOPIC 1: RESPIRATORY FAILURE */

/* ───────────── alveolar gas staircase */
interface AlvState { fio2: number; alt: number; paco2: number; pao2: number; age: number; r: number }
type AlvId = 'opioid' | 'pe' | 'pneu' | 'denver' | 'ards' | 'normal';
const ALV: Record<AlvId, { l: string; s: AlvState; story: string }> = {
  normal: { l: 'Healthy, 30 y', s: { fio2: 0.21, alt: 0, paco2: 40, pao2: 92, age: 30, r: 0.8 }, story: 'A normal gas on room air at sea level.' },
  opioid: { l: 'Opioid overdose', s: { fio2: 0.21, alt: 0, paco2: 78, pao2: 44, age: 26, r: 0.8 }, story: 'Pinpoint pupils, 5 breaths a minute, clear lungs.' },
  pe: { l: 'Pulmonary embolism', s: { fio2: 0.21, alt: 0, paco2: 29, pao2: 63, age: 52, r: 0.8 }, story: 'Sudden breathlessness 9 days after knee surgery, clear chest film.' },
  pneu: { l: 'Pneumonia', s: { fio2: 0.4, alt: 0, paco2: 33, pao2: 68, age: 66, r: 0.8 }, story: 'Fever and right lower lobe consolidation, on a 40% Venturi mask.' },
  denver: { l: 'Healthy in Denver', s: { fio2: 0.21, alt: 1609, paco2: 36, pao2: 70, age: 34, r: 0.8 }, story: 'A well adult who lives at 1,609 m.' },
  ards: { l: 'ARDS', s: { fio2: 0.8, alt: 0, paco2: 46, pao2: 68, age: 48, r: 0.8 }, story: 'Bilateral opacities, ventilated on 80% oxygen.' },
};
const MECH: Record<G.HypoxMech, { tone: Tone; title: string; why: string; next: string }> = {
  none: { tone: 'ok', title: 'No oxygenation defect', why: 'The gradient fits the age and the PaO2 is where the alveolus puts it.', next: 'If the patient is still breathless, look at pH, hemoglobin, carboxyhemoglobin and cardiac output.' },
  'low-pio2': { tone: 'info', title: 'Low inspired PO2', why: 'The lung passes on all the oxygen it receives. There is simply less to receive.', next: 'Oxygen or descent corrects it. No lung disease to look for on these numbers.' },
  hypovent: { tone: 'warn', title: 'Pure hypoventilation', why: 'PaCO2 has pushed oxygen out of the alveolus, and the gradient is normal, so the lung itself works.', next: 'Fix ventilation: airway, naloxone if opioid, support with a bag-mask or ventilator. Oxygen alone hides the problem while CO2 climbs.' },
  'hypovent-plus': { tone: 'stop', title: 'Hypoventilation plus a lung problem', why: 'PaCO2 is high, but the gradient is wider than hypoventilation can explain. Two mechanisms are at work.', next: 'Support ventilation and look for the second cause: aspiration, pneumonia, edema, atelectasis, COPD.' },
  shunt: { tone: 'stop', title: 'Shunt physiology', why: 'High FiO2 and still a P/F below 200: blood is crossing the lung without meeting gas.', next: 'More FiO2 adds little. Recruit and add positive pressure, treat what fills the alveoli, consider an intracardiac shunt.' },
  mismatch: { tone: 'warn', title: 'V/Q mismatch (or diffusion limitation)', why: 'The gradient is wide and PaCO2 is not raised: some units get blood but too little gas.', next: 'Oxygen should correct most of it. Give a high FiO2 as a test: if PaO2 stays low, the mechanism is shunt.' },
  impossible: { tone: 'stop', title: 'These numbers cannot coexist', why: 'PaO2 is higher than the alveolus can hold, so the gradient is negative.', next: 'Check the recorded FiO2, look for an air bubble in the syringe, and repeat the sample.' },
};

function AlveolarGas() {
  const [s, setS] = useState<AlvState>(ALV.opioid.s);
  const [pre, setPre] = useState<AlvId | null>('opioid');
  const set = (p: Partial<AlvState>) => { setS((o) => ({ ...o, ...p })); setPre(null); };
  const patm = G.patmAt(s.alt);
  const o = G.alveolar({ fio2: s.fio2, patm, paco2: s.paco2, pao2: s.pao2, age: s.age, r: s.r });
  const dry = s.fio2 * patm;
  const m = MECH[o.mech];
  const steps = [
    { l: 'Dry gas', v: dry, c: 'hsl(205 80% 58%)' }, { l: 'Humidified', v: o.PI, c: TEAL }, { l: 'Alveolus', v: o.PA, c: GREEN }, { l: 'Artery', v: s.pao2, c: RED },
  ];
  const top = Math.max(60, dry, s.pao2) * 1.12;
  const W = 380, H = 230, base = 196, bw = 54, x0 = 22, dx = 93;
  const y = (v: number) => base - (G.clamp(v, 0, top) / top) * 168;
  const losses = [`- ${n0(dry - o.PI)}`, `- ${n0(o.PI - o.PA)}`, `${o.grad >= 0 ? '-' : '+'} ${n0(Math.abs(o.grad))}`];
  const lossName = ['water vapor', 'PaCO2 / R', 'A-a gradient'];
  const rows: { n: string; on: boolean; t: string }[] = [
    { n: 'Low inspired PO2', on: o.lowPi && s.fio2 <= 0.215, t: `Inspired PO2 ${n0(o.PI)} mmHg (150 on air at sea level).` },
    { n: 'Hypoventilation', on: o.hypercapnia, t: `PaCO2 ${s.paco2} mmHg takes ${n0(s.paco2 / s.r)} mmHg from the alveolus (50 when PaCO2 is 40).` },
    { n: 'V/Q mismatch', on: o.wide && o.mech !== 'shunt', t: o.roomAir ? `Gradient ${n0(o.grad)} against an upper limit of ${n0(o.expected)} mmHg.` : `P/F ${n0(o.pf)}; the age rule does not hold on added oxygen.` },
    { n: 'Shunt', on: o.mech === 'shunt', t: s.fio2 >= 0.5 ? `FiO2 ${pct(s.fio2)} yields only ${s.pao2} mmHg if this is shunt.` : 'Needs a high-FiO2 test to separate it from mismatch.' },
    { n: 'Diffusion limitation', on: false, t: 'Rare at rest. Suspect it when saturation falls on exercise in interstitial disease.' },
  ];
  return (
    <Frame id="alveolar-gas" title="Oxygen staircase: from air to artery" sub="Each step costs pressure. The size of the last step tells you whether the lung is at fault." src={['gx-sarkar2017', 'gx-litfl-aa']}>
      <Chips label="Patients" active={pre} onPick={(k) => { setS(ALV[k].s); setPre(k); }} items={(Object.keys(ALV) as AlvId[]).map((k) => ({ v: k, l: ALV[k].l }))} />
      {pre && <p className="mt-2 text-sm text-muted-foreground">{ALV[pre].story}</p>}
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`PO2 falls from ${n0(dry)} in dry gas to ${n0(o.PI)} humidified, ${n0(o.PA)} in the alveolus and ${s.pao2} mmHg in the artery`}>
            <line x1={10} x2={W - 6} y1={base} y2={base} stroke="currentColor" strokeOpacity={0.4} />
            {steps.map((b, k) => {
              const x = x0 + k * dx;
              return (
                <g key={b.l}>
                  <rect x={x} y={y(b.v)} width={bw} height={Math.max(1, base - y(b.v))} rx={5} fill={b.c} fillOpacity={0.8} />
                  <text x={x + bw / 2} y={y(b.v) - 5} textAnchor="middle" fontSize={13} fontWeight={700} fill="currentColor">{n0(b.v)}</text>
                  <text x={x + bw / 2} y={base + 14} textAnchor="middle" fontSize={11} fill="currentColor">{b.l}</text>
                  {k < 3 && (
                    <g>
                      <line x1={x + bw} x2={x + dx} y1={y(b.v)} y2={y(b.v)} stroke="currentColor" strokeOpacity={0.5} strokeDasharray="3 3" />
                      <text x={x + bw + (dx - bw) / 2} y={base - 14} textAnchor="middle" fontSize={11} fontWeight={700} fill={k === 2 && o.wide ? AMBER : 'currentColor'}>{losses[k]}</text>
                    </g>
                  )}
                </g>
              );
            })}
            <g className="text-muted-foreground" fontSize={9}>
              {lossName.map((l, k) => <text key={l} x={x0 + k * dx + bw + (dx - bw) / 2} y={base + 28} textAnchor="middle" fill="currentColor">{l}</text>)}
              <text x={6} y={10} fill="currentColor">PO2, mmHg</text>
            </g>
          </svg>
          <div className="overflow-x-auto rounded-xl bg-muted/60 p-3 font-mono text-xs leading-relaxed">
            <div>Patm at {s.alt} m = {n0(patm)} mmHg</div>
            <div>PAO2 = {n2(s.fio2)} x ({n0(patm)} - 47) - {s.paco2}/{s.r} = <b>{n0(o.PA)} mmHg</b></div>
            <div>A-a = {n0(o.PA)} - {s.pao2} = <b>{n0(o.grad)} mmHg</b></div>
            <div>{o.roomAir ? `Upper limit at ${s.age} y = ${s.age}/4 + 4 = ${n0(o.expected)} mmHg` : `On added oxygen use P/F = ${s.pao2}/${n2(s.fio2)} = ${n0(o.pf)}`}</div>
          </div>
          <div className="mt-3"><Verdict tone={m.tone} title={m.title}>{m.why} <b>Next:</b> {m.next}</Verdict></div>
          <p className="mt-2 text-xs text-muted-foreground">
            {o.type === 'both' ? 'Gas type: hypoxemic and hypercapnic failure together.' : o.type === 'type1' ? 'Gas type: type 1, PaO2 below 60 mmHg.' : o.type === 'type2' ? 'Gas type: type 2 range, PaCO2 above 45 mmHg. Check pH for acuity.' : 'Gas type: neither failure threshold is crossed.'}
          </p>
        </div>
        <div className="min-w-0 space-y-3">
          <Slider label="FiO2" value={s.fio2} min={0.21} max={1} step={0.01} onChange={(v) => set({ fio2: v })} hint={pct(s.fio2)} />
          <Slider label="Altitude" value={s.alt} min={0} max={5500} step={50} unit=" m" onChange={(v) => set({ alt: v })} />
          <Slider label="PaCO2" value={s.paco2} min={15} max={110} unit=" mmHg" onChange={(v) => set({ paco2: v })} />
          <Slider label="PaO2 measured" value={s.pao2} min={20} max={600} unit=" mmHg" onChange={(v) => set({ pao2: v })} />
          <Slider label="Age" value={s.age} min={1} max={95} unit=" y" onChange={(v) => set({ age: v })} />
          <Slider label="Respiratory quotient R" value={s.r} min={0.7} max={1} step={0.05} onChange={(v) => set({ r: v })} />
          <ul className="space-y-1.5" aria-label="The five mechanisms">
            {rows.map((r) => (
              <li key={r.n} className={cn('flex gap-2 rounded-xl border p-2 text-sm', r.on ? 'border-amber-500/60 bg-amber-500/10' : 'opacity-70')}>
                <span aria-hidden className={cn('mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border', r.on && 'border-amber-500 bg-amber-500 text-white')}>{r.on && <Check className="h-3 w-3" />}</span>
                <span className="min-w-0"><b>{r.n}</b><span className="block text-xs text-muted-foreground">{r.t}</span></span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── V/Q lab */
type VqId = 'healthy' | 'shunt' | 'low' | 'dead' | 'copd';
const VQ_PRE: Record<VqId, { l: string; u: G.VqUnit[]; t: string }> = {
  healthy: { l: 'Healthy', u: [{ v: 1, q: 1 }, { v: 1, q: 1 }, { v: 1, q: 1 }], t: 'Gas and blood are matched in all three units.' },
  shunt: { l: 'Shunt (consolidation)', u: [{ v: 0, q: 1 }, { v: 1, q: 1 }, { v: 1, q: 1 }], t: 'Unit A is full of pus: perfused, never ventilated.' },
  low: { l: 'Low V/Q (mucus plug)', u: [{ v: 0.15, q: 1 }, { v: 1, q: 1 }, { v: 1, q: 1 }], t: 'Unit A gets a trickle of gas for a full share of blood.' },
  dead: { l: 'Dead space (embolus)', u: [{ v: 1, q: 1 }, { v: 1, q: 1 }, { v: 1, q: 0 }], t: 'An embolus blocks the capillary of unit C: ventilated, not perfused.' },
  copd: { l: 'COPD mix', u: [{ v: 0.2, q: 1 }, { v: 1, q: 1 }, { v: 1.8, q: 0.4 }], t: 'Bronchitis starves unit A of gas; emphysema starves unit C of blood.' },
};
const UNIT = ['A', 'B', 'C'];

function Lung({ units, src, t, pao2, sao2 }: { units: G.VqUnitOut[]; src: G.VqUnit[]; t: number; pao2: number; sao2: number }) {
  const n = units.length;
  const W = 420, H = 262;
  const cx = (k: number) => (W / n) * (k + 0.5);
  const breath = 0.5 - 0.5 * Math.cos((t / 4) * 2 * Math.PI);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img"
      aria-label={units.map((u, k) => `Unit ${UNIT[k]}: ${src[k].v <= 0 ? 'no ventilation, shunted blood' : src[k].q <= 0 ? 'no perfusion, dead space, V/Q infinite' : `V/Q ${n1(u.vq)}, alveolar PO2 ${n0(u.po2)}`}`).join('. ') + `. Mixed arterial PO2 ${n0(pao2)} mmHg.`}>
      <line x1={W / 2} x2={W / 2} y1={4} y2={26} stroke="currentColor" strokeOpacity={0.35} strokeWidth={12} strokeLinecap="round" />
      {units.map((u, k) => {
        const v = src[k].v, q = src[k].q;
        const x = cx(k), r = 27 + 9 * Math.min(2, v) + 4 * breath * Math.min(1.5, v);
        const aw = v <= 0 ? 0 : 2 + 4 * Math.min(2, v);
        const cw = q <= 0 ? 0 : 3 + 7 * Math.min(2, q);
        const flooded = v <= 0;
        return (
          <g key={UNIT[k]}>
            {aw > 0 && <path d={`M${W / 2},26 Q${x},30 ${x},${98 - r}`} fill="none" stroke="hsl(205 70% 60%)" strokeOpacity={0.6} strokeWidth={aw} />}
            {aw === 0 && <path d={`M${W / 2},26 Q${x},30 ${x},${98 - r}`} fill="none" stroke="currentColor" strokeOpacity={0.3} strokeWidth={3} strokeDasharray="3 4" />}
            <circle cx={x} cy={98} r={r} fill={flooded ? 'hsl(45 60% 50%)' : 'hsl(205 80% 60%)'} fillOpacity={flooded ? 0.55 : 0.16 + 0.34 * G.clamp(u.po2 / 150, 0, 1)} stroke={flooded ? AMBER : BLUE} strokeWidth={2} />
            <g textAnchor="middle" fill="currentColor">
              <text x={x} y={91} fontSize={11} fontWeight={700}>{UNIT[k]}</text>
              <text x={x} y={104} fontSize={11}>{flooded ? 'no gas' : `O2 ${n0(u.po2)}`}</text>
              {!flooded && <text x={x} y={117} fontSize={10}>CO2 {n0(u.pco2)}</text>}
            </g>
            {cw > 0 ? (
              <g>
                <defs>
                  <linearGradient id={`gx-cap-${k}-${n}`} x1="0" x2="1"><stop offset="0.15" stopColor={blood(0.7)} /><stop offset="0.7" stopColor={blood(u.sat)} /></linearGradient>
                </defs>
                <rect x={x - 48} y={152 - cw / 2} width={96} height={cw} rx={cw / 2} fill={`url(#gx-cap-${k}-${n})`} />
                {Array.from({ length: Math.max(1, Math.round(3 * Math.min(2, q))) }, (_, j, a = Math.max(1, Math.round(3 * Math.min(2, q)))) => {
                  const f = (t / 4 + j / a) % 1;
                  return <circle key={j} cx={x - 46 + 92 * f} cy={152} r={2.6} fill="hsl(0 0% 100%)" fillOpacity={0.75} />;
                })}
                <path d={`M${x + 46},152 Q${x + 50},200 ${W / 2},214`} fill="none" stroke={blood(u.sat)} strokeWidth={Math.max(1.5, cw / 2.2)} strokeOpacity={0.85} />
              </g>
            ) : (
              <g><line x1={x - 48} x2={x + 48} y1={152} y2={152} stroke="currentColor" strokeOpacity={0.3} strokeDasharray="3 4" strokeWidth={3} /><text x={x} y={168} textAnchor="middle" fontSize={10} fill="currentColor">no blood</text></g>
            )}
            <text x={x} y={186} textAnchor="middle" fontSize={11} fontWeight={700} fill={u.vq > 1e3 || u.vq < 0.4 || u.vq > 2.5 ? AMBER : 'currentColor'}>V/Q {u.vq > 1e3 ? '∞' : n1(u.vq)}</text>
          </g>
        );
      })}
      <rect x={W / 2 - 92} y={214} width={184} height={36} rx={18} fill={blood(sao2)} />
      <text x={W / 2} y={230} textAnchor="middle" fontSize={11} fill="#fff">Mixed arterial blood</text>
      <text x={W / 2} y={244} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff">PaO2 {n0(pao2)} / SaO2 {pct(sao2)}</text>
    </svg>
  );
}

const ISO = [0, 0.1, 0.2, 0.3, 0.4, 0.5];
function VqLab() {
  const [units, setUnits] = useState<G.VqUnit[]>(VQ_PRE.shunt.u);
  const [pre, setPre] = useState<VqId | null>('shunt');
  const [fio2, setFio2] = useState(0.21);
  const [hb, setHb] = useState(14);
  const [co, setCo] = useState(5);
  const [auto, setAuto] = useState(true);
  const [va, setVa] = useState(4.3);
  const [view, setView] = useState<'iso' | 'line'>('iso');
  const { t, playing, setPlaying } = useClock(4);
  const calc = useMemo(() => {
    const inp: G.VqIn = { units, fio2, hb, co, va, vo2: 250, vco2: 200 };
    const useVa = auto ? G.vaForNormalCO2(inp) : va;
    const now = G.vqLab({ ...inp, va: useVa });
    return { useVa, now, air: G.vqLab({ ...inp, va: useVa, fio2: 0.21 }), full: G.vqLab({ ...inp, va: useVa, fio2: 1 }), line: G.vqLine(now, fio2, hb) };
  }, [units, fio2, hb, co, va, auto]);
  const iso = useMemo(() => ISO.map((s) => ({ s, p: Array.from({ length: 40 }, (_, k): [number, number] => { const f = 0.21 + (k / 39) * 0.79; return [f, G.isoShunt(s, f, hb)]; }) })), [hb]);
  const { now, air, full } = calc;
  const setU = (k: number, p: Partial<G.VqUnit>) => { setUnits((o) => o.map((u, j) => (j === k ? { ...u, ...p } : u))); setPre(null); };
  const gain = full.pao2 - air.pao2;
  const hypox = air.pao2 < 80;
  const v: { tone: Tone; t: string; b: string } = now.failed || air.failed
    ? { tone: 'stop', t: 'This lung cannot supply resting metabolism', b: 'Mixed venous oxygen runs out or CO2 climbs without limit. Restore gas or blood flow to a unit.' }
    : !hypox ? (now.deadFrac > 0.12
      ? { tone: 'warn', t: 'Dead space: the cost is ventilation, not oxygen', b: `${pct(now.deadFrac)} of alveolar ventilation meets no blood. Total alveolar ventilation of ${n1(calc.useVa)} L/min is needed to hold PaCO2 near 40; at a normal 4.3 L/min CO2 would climb.` }
      : { tone: 'ok', t: 'Matched lung', b: 'Blood leaves every unit with nearly the same oxygen content, so mixing costs almost nothing.' })
      : full.pao2 > 300 ? { tone: 'warn', t: `V/Q mismatch: 100% oxygen takes PaO2 from ${n0(air.pao2)} to ${n0(full.pao2)} mmHg`, b: 'Even a trickle of pure oxygen fills the slow alveolus once nitrogen has gone, so its blood leaves saturated.' }
        : { tone: 'stop', t: `Shunt: 100% oxygen takes PaO2 only from ${n0(air.pao2)} to ${n0(full.pao2)} mmHg`, b: `Gain ${n0(gain)} mmHg. Blood from the airless unit keeps its venous content, and the good units were already almost saturated, so they cannot make up the deficit.` };
  const lineMax = fio2 > 0.5 ? 720 : fio2 > 0.3 ? 360 : 160;
  return (
    <Frame id="vq-lab" title="V/Q lab: build a lung, then give it oxygen" sub="Slide gas and blood into each unit. Oxygen contents, not pressures, are mixed." src={['gx-vq2014', 'gx-sarkar2017', 'gx-capno2016']}>
      <Chips label="Lungs" active={pre} onPick={(k) => { setUnits(VQ_PRE[k].u); setPre(k); }} items={(Object.keys(VQ_PRE) as VqId[]).map((k) => ({ v: k, l: VQ_PRE[k].l }))} />
      {pre && <p className="mt-2 text-sm text-muted-foreground">{VQ_PRE[pre].t}</p>}
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <Lung units={now.units} src={units} t={t} pao2={now.pao2} sao2={now.sao2} />
          <div className="mt-1 flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause animation' : 'Play animation'}>{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {playing ? 'Pause' : 'Play'}</Button>
            <Button variant={fio2 >= 0.995 ? 'primary' : 'outline'} aria-pressed={fio2 >= 0.995} onClick={() => setFio2((f) => (f >= 0.995 ? 0.21 : 1))}>{fio2 >= 0.995 ? 'Back to air' : 'Give 100% oxygen'}</Button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Stat label="PaO2, mmHg" value={n0(now.pao2)} tone={now.pao2 < 60 ? RED : undefined} />
            <Stat label="SaO2" value={pct(now.sao2)} tone={now.sao2 < 0.9 ? RED : undefined} />
            <Stat label="PaCO2, mmHg" value={n0(now.paco2)} tone={now.paco2 > 45 ? AMBER : undefined} />
            <Stat label="Venous admixture" value={pct(now.admix)} />
            <Stat label="Alveolar dead space" value={pct(now.deadFrac)} />
            <Stat label="Mixed venous sat" value={pct(now.svo2)} tone={now.svo2 < 0.6 ? AMBER : undefined} />
          </div>
          <div className="mt-3"><Verdict tone={v.tone} title={v.t}>{v.b}</Verdict></div>
        </div>
        <div className="min-w-0 space-y-3">
          <div className="grid gap-2 sm:grid-cols-3">
            {units.map((u, k) => (
              <div key={UNIT[k]} className="min-w-0 rounded-xl border p-2">
                <div className="text-sm font-semibold">Unit {UNIT[k]}</div>
                <Slider label="Gas" value={u.v} min={0} max={2} step={0.05} accent={BLUE} onChange={(x) => setU(k, { v: x })} />
                <Slider label="Blood" value={u.q} min={0} max={2} step={0.05} accent={RED} onChange={(x) => setU(k, { q: x })} />
              </div>
            ))}
          </div>
          <Slider label="FiO2" value={fio2} min={0.21} max={1} step={0.01} onChange={setFio2} hint={pct(fio2)} />
          <Toggle label="Breathing adjusts to hold PaCO2 near 40" on={auto} onChange={setAuto} hint={`Alveolar ventilation now ${n1(calc.useVa)} L/min`} />
          {!auto && <Slider label="Alveolar ventilation" value={va} min={2} max={15} step={0.1} unit=" L/min" onChange={setVa} />}
          <div className="grid grid-cols-2 gap-3">
            <Slider label="Hemoglobin" value={hb} min={6} max={18} step={0.5} unit=" g/dL" onChange={setHb} />
            <Slider label="Cardiac output" value={co} min={2.5} max={12} step={0.5} unit=" L/min" onChange={setCo} />
          </div>
          <Segmented label="Figure" value={view} onChange={setView} options={[{ v: 'iso', l: 'Iso-shunt lines' }, { v: 'line', l: 'O2-CO2 diagram' }]} />
          {view === 'iso' ? (
            <Plot x={[0.2, 1]} y={[0, 600]} xTicks={[0.2, 0.4, 0.6, 0.8, 1]} yTicks={[0, 100, 200, 300, 400, 500, 600]} xLabel="FiO2" yLabel="PaO2, mmHg" title="Iso-shunt lines: PaO2 against FiO2 for shunt fractions of 0 to 50%">
              {(sx, sy) => (
                <>
                  {iso.map((c, k) => (
                    <g key={c.s}>
                      <path d={pathOf(c.p.map(([a, b]) => [a, Math.min(600, b)]), sx, sy)} fill="none" stroke={`hsl(${n0(200 - k * 38)} 70% 48%)`} strokeWidth={2} />
                      <text x={sx(k === 0 ? 0.8 : 0.985)} y={k === 0 ? sy(530) : sy(Math.min(590, c.p[38][1])) - 4} textAnchor="end" fontSize={10} fill="currentColor">{pct(c.s)}</text>
                    </g>
                  ))}
                  <circle cx={sx(fio2)} cy={sy(G.clamp(now.pao2, 0, 600))} r={6} fill={RED} stroke="hsl(var(--background))" strokeWidth={2} />
                </>
              )}
            </Plot>
          ) : (
            <Plot x={[0, lineMax]} y={[0, 60]} xTicks={[0, 0.25, 0.5, 0.75, 1].map((k) => k * lineMax)} yTicks={[0, 20, 40, 60]} xLabel="PO2, mmHg" yLabel="PCO2, mmHg" title="O2-CO2 diagram: the V/Q line from mixed venous blood to inspired gas">
              {(sx, sy) => (
                <>
                  <path d={pathOf(calc.line.map(([a, b]) => [G.clamp(a, 0, lineMax), G.clamp(b, 0, 60)]), sx, sy)} fill="none" stroke={VIOLET} strokeWidth={2} />
                  <text x={sx(G.clamp(now.pvo2, 0, lineMax)) - 2} y={sy(G.clamp(now.pvco2, 0, 60)) - 8} fontSize={10} fill="currentColor">V/Q 0: venous</text>
                  <text x={sx(Math.min(lineMax, G.pio2(fio2, 760))) - 4} y={sy(3)} textAnchor="end" fontSize={10} fill="currentColor">V/Q ∞: inspired</text>
                  {now.units.map((u, k) => <g key={UNIT[k]}><circle cx={sx(G.clamp(u.po2, 0, lineMax))} cy={sy(G.clamp(u.pco2, 0, 60))} r={6} fill={BLUE} /><text x={sx(G.clamp(u.po2, 0, lineMax)) + 8} y={sy(G.clamp(u.pco2, 0, 60)) + 4 + (k - 1) * 9} fontSize={10} fill="currentColor">{UNIT[k]}</text></g>)}
                  <circle cx={sx(G.clamp(now.pao2, 0, lineMax))} cy={sy(G.clamp(now.paco2, 0, 60))} r={6} fill={RED} stroke="hsl(var(--background))" strokeWidth={2} />
                </>
              )}
            </Plot>
          )}
          <p className="text-xs text-muted-foreground">{view === 'iso' ? 'Red: this lung. Lines assume PaCO2 40 and an arteriovenous difference of 5 mL/dL. Above 30% shunt, FiO2 hardly matters.' : 'Blue: the units. Red: mixed arterial blood, pulled towards the venous end because low units give most of the blood.'}</p>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── oxyhemoglobin curve */
interface OdcState { pH: number; pco2: number; temp: number; dpg: number; cohb: number; methb: number; hb: number; po2: number; co: number }
const ODC0: OdcState = { pH: 7.4, pco2: 40, temp: 37, dpg: 4.6, cohb: 0, methb: 0, hb: 15, po2: 95, co: 5 };
type OdcId = 'normal' | 'sepsis' | 'stored' | 'co' | 'met' | 'anemia' | 'cold';
const ODC: Record<OdcId, { l: string; p: Partial<OdcState>; t: string }> = {
  normal: { l: 'Normal', p: {}, t: 'P50 26.8 mmHg. Learn three points: 40 mmHg is 75%, 60 is 90%, 95 is 97%.' },
  sepsis: { l: 'Fever and acidosis', p: { pH: 7.2, temp: 39.5, pco2: 48 }, t: 'Right shift. The arterial point barely changes, the tissue point falls, and more oxygen is released.' },
  cold: { l: 'Hypothermia', p: { temp: 31, pH: 7.45 }, t: 'Left shift. Saturation looks excellent because hemoglobin will not let go.' },
  stored: { l: 'Stored blood', p: { dpg: 1 }, t: 'Low 2,3-DPG after massive transfusion shifts the curve left.' },
  co: { l: 'Carbon monoxide', p: { cohb: 30 }, t: 'A third of the sites are lost and the rest hold on tighter. PaO2 is normal and so is the pulse oximeter.' },
  met: { l: 'Methemoglobin', p: { methb: 35 }, t: 'Oximeter near 85% whatever the oxygen, chocolate-colored blood, normal PaO2.' },
  anemia: { l: 'Anemia', p: { hb: 7 }, t: 'Same saturation, half the content. Only the content view shows it.' },
};
function OdcTool() {
  const [s, setS] = useState<OdcState>(ODC0);
  const [pre, setPre] = useState<OdcId | null>('normal');
  const [view, setView] = useState<'sat' | 'content'>('sat');
  const set = (p: Partial<OdcState>) => { setS((o) => ({ ...o, ...p })); setPre(null); };
  const co = s.cohb / 100, me = s.methb / 100;
  const free = Math.max(0.05, 1 - co - me);
  const shift = G.p50({ pH: s.pH, pco2: s.pco2, temp: s.temp, dpg: s.dpg });
  const P = G.p50WithCO(shift, co, me);
  const hbEff = s.hb * free;
  const sat = G.so2(s.po2, P);
  const ca = G.cao2(hbEff, sat, s.po2);
  const cv = Math.max(0.2, ca - 250 / (s.co * 10));
  const pv = G.po2OfContent(cv, hbEff, P);
  const short = ca - 250 / (s.co * 10) < 0.2;
  const spo2 = G.spo2Shown(sat, co, me);
  const DO2 = G.do2(s.co, ca);
  const er = G.clamp(250 / Math.max(1, DO2), 0, 1);
  const curve = (p: number, hb: number, f: number) => Array.from({ length: 81 }, (_, k): [number, number] => { const x = k * 1.5; const q = G.so2(x, p); return [x, view === 'sat' ? q * f * 100 : G.cao2(hb * f, q, x)]; });
  const yMax = view === 'sat' ? 100 : 26;
  const yOf = (x: number) => (view === 'sat' ? G.so2(x, P) * free * 100 : G.cao2(hbEff, G.so2(x, P), x));
  const at40 = G.so2(40, P);
  const dir = P > 27.8 ? 'right' : P < 25.8 ? 'left' : 'none';
  const gap = Math.abs(spo2 - sat * free) > 0.05;
  return (
    <Frame id="odc" title="Oxyhemoglobin curve: shift it, poison it, dilute it" sub="Saturation says how full hemoglobin is. Content says how much oxygen you carry." src={['gx-dash2016', 'gx-breathe2015', 'gx-methb']}>
      <Chips label="States" active={pre} onPick={(k) => { setS({ ...ODC0, ...ODC[k].p }); setPre(k); }} items={(Object.keys(ODC) as OdcId[]).map((k) => ({ v: k, l: ODC[k].l }))} />
      {pre && <p className="mt-2 text-sm text-muted-foreground">{ODC[pre].t}</p>}
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <Segmented value={view} onChange={setView} label="Vertical axis" options={[{ v: 'sat', l: 'Oxygenated Hb, %' }, { v: 'content', l: 'O2 content, mL/dL' }]} />
          <div className="mt-2">
            <Plot h={270} x={[0, 120]} y={[0, yMax]} xTicks={[0, 20, 40, 60, 80, 100, 120]} yTicks={view === 'sat' ? [0, 25, 50, 75, 100] : [0, 5, 10, 15, 20, 25]} xLabel="PO2, mmHg" yLabel={view === 'sat' ? 'Oxygenated Hb, %' : 'O2 content, mL/dL'} title="Oxyhemoglobin dissociation curve">
              {(sx, sy) => (
                <>
                  <path d={pathOf(curve(26.8, 15, 1), sx, sy)} fill="none" stroke="currentColor" strokeOpacity={0.35} strokeWidth={2} strokeDasharray="5 4" />
                  <path d={pathOf(curve(P, s.hb, free).map(([a, b]) => [a, Math.min(yMax, b)]), sx, sy)} fill="none" stroke={RED} strokeWidth={2.5} />
                  <line x1={sx(P)} x2={sx(P)} y1={sy(0)} y2={sy(Math.min(yMax, yOf(P)))} stroke={VIOLET} strokeDasharray="3 3" />
                  <text x={sx(P) + 3} y={sy(0) - 5} fontSize={10} fill={VIOLET}>P50 {n1(P)}</text>
                  <circle cx={sx(Math.min(120, pv))} cy={sy(Math.min(yMax, yOf(pv)))} r={6} fill={BLUE} stroke="hsl(var(--background))" strokeWidth={2} />
                  <text x={sx(Math.min(120, pv)) + 9} y={sy(Math.min(yMax, yOf(pv))) + 12} fontSize={10} fill="currentColor">mixed venous {n0(pv)}</text>
                  <circle cx={sx(Math.min(120, s.po2))} cy={sy(Math.min(yMax, yOf(s.po2)))} r={6} fill={RED} stroke="hsl(var(--background))" strokeWidth={2} />
                  <text x={sx(Math.min(120, s.po2)) - 4} y={sy(Math.min(yMax, yOf(s.po2))) + 18} textAnchor="end" fontSize={10} fill="currentColor">arterial</text>
                </>
              )}
            </Plot>
          </div>
          <p className="text-xs text-muted-foreground">Dashed: normal blood, Hb 15. The gap between red and blue points is the oxygen the tissues took.</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Stat label="P50, mmHg" value={n1(P)} tone={dir === 'none' ? undefined : VIOLET} />
            <Stat label="True O2Hb" value={pct(sat * free)} tone={sat * free < 0.9 ? RED : undefined} />
            <Stat label="Oximeter shows" value={pct(spo2)} tone={gap ? AMBER : undefined} />
            <Stat label="CaO2, mL/dL" value={n1(ca)} tone={ca < 14 ? RED : undefined} />
            <Stat label="DO2, mL/min" value={n0(DO2)} tone={DO2 < 500 ? RED : undefined} />
            <Stat label="O2 extracted" value={pct(er)} tone={er > 0.4 ? AMBER : undefined} />
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Slider label="pH" value={s.pH} min={6.9} max={7.7} step={0.01} onChange={(v) => set({ pH: v })} />
            <Slider label="PCO2" value={s.pco2} min={15} max={100} unit=" mmHg" onChange={(v) => set({ pco2: v })} />
            <Slider label="Temperature" value={s.temp} min={28} max={42} step={0.5} unit=" °C" onChange={(v) => set({ temp: v })} />
            <Slider label="2,3-DPG" value={s.dpg} min={0.5} max={9} step={0.1} unit=" mmol/L" onChange={(v) => set({ dpg: v })} />
            <Slider label="Carboxyhemoglobin" value={s.cohb} min={0} max={60} unit="%" onChange={(v) => set({ cohb: v, methb: Math.min(s.methb, 90 - v) })} />
            <Slider label="Methemoglobin" value={s.methb} min={0} max={60} unit="%" onChange={(v) => set({ methb: v, cohb: Math.min(s.cohb, 90 - v) })} />
            <Slider label="Hemoglobin" value={s.hb} min={3} max={20} step={0.5} unit=" g/dL" onChange={(v) => set({ hb: v })} />
            <Slider label="Arterial PO2" value={s.po2} min={20} max={600} step={5} unit=" mmHg" onChange={(v) => set({ po2: v })} />
            <Slider label="Cardiac output" value={s.co} min={1.5} max={12} step={0.5} unit=" L/min" onChange={(v) => set({ co: v })} />
          </div>
          <div className="overflow-x-auto rounded-xl bg-muted/60 p-3 font-mono text-xs leading-relaxed">
            <div>CaO2 = 1.34 x {s.hb} x {n2(sat * free)} + 0.003 x {s.po2} = <b>{n1(ca)} mL/dL</b></div>
            <div>DO2 = {s.co} x {n1(ca)} x 10 = <b>{n0(DO2)} mL/min</b> against a use of 250</div>
          </div>
          {short ? <Verdict tone="stop" title="Delivery is below resting use">Tissues need 250 mL/min and this blood cannot supply it. Raise hemoglobin or flow; more PaO2 adds only 0.003 mL/dL per mmHg.</Verdict>
            : gap ? <Verdict tone="stop" title={`The oximeter is wrong: it shows ${pct(spo2)}, true oxygenated hemoglobin is ${pct(sat * free)}`}>{s.cohb >= s.methb ? 'Two-wavelength oximeters read carboxyhemoglobin as oxygenated. Send co-oximetry and give 15 L/min by reservoir mask whatever the display says.' : 'Methemoglobin absorbs both wavelengths and drags the display to about 85%. Send co-oximetry; treat if symptomatic or above 30%.'}</Verdict>
              : dir === 'right' ? <Verdict tone="info" title="Right shift: easier unloading">At a tissue PO2 of 40 mmHg saturation is {pct(at40)} instead of 75%, so each gram of hemoglobin gives up more. The price is slightly lower loading if PaO2 is already low.</Verdict>
                : dir === 'left' ? <Verdict tone="warn" title="Left shift: tighter grip">At a tissue PO2 of 40 mmHg saturation is still {pct(at40)}. Venous PO2 has to fall to {n0(pv)} mmHg to release the same oxygen.</Verdict>
                  : <Verdict tone="ok" title="Standard position">{s.hb < 10 ? 'The curve is in the normal place, but content is low. Switch the axis to content to see the loss.' : 'Loading sits on the flat part, unloading on the steep part. That is why SaO2 holds until PaO2 drops below about 60 mmHg, then collapses.'}</Verdict>}
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════════════════ TOPIC 2: BLOOD GASES */

/* ───────────── acid-base map */
const bandPoly = (kind: 'metac' | 'metalk' | 'respac-a' | 'respac-c' | 'respalk-a' | 'respalk-c'): [number, number][] => {
  const lo: [number, number][] = [], hi: [number, number][] = [];
  for (let k = 0; k <= 24; k++) {
    const f = k / 24;
    if (kind === 'metac' || kind === 'metalk') {
      const h = kind === 'metac' ? 3 + f * 19 : 26 + f * 26;
      const e = kind === 'metac' ? G.winters(h) : 0.7 * h + 20;
      const w = kind === 'metac' ? 2 : 5;
      lo.push([G.phOf(e - w, h), h]); hi.push([G.phOf(e + w, h), h]);
    } else {
      const p = kind.startsWith('respac') ? 45 + f * 60 : 35 - f * 20;
      const h = kind.endsWith('a') ? G.acuteHco3(p) : G.chronicHco3(p);
      lo.push([G.phOf(p, h - 2), h - 2]); hi.push([G.phOf(p, h + 2), h + 2]);
    }
  }
  return [...lo, ...hi.reverse()];
};
const BANDS: { k: Parameters<typeof bandPoly>[0]; l: string; c: string; at: [number, number] }[] = [
  { k: 'metac', l: 'Metabolic acidosis', c: 'hsl(0 70% 52%)', at: [7.13, 5.5] },
  { k: 'metalk', l: 'Metabolic alkalosis', c: 'hsl(265 60% 58%)', at: [7.6, 47] },
  { k: 'respac-a', l: 'Acute resp. acidosis', c: 'hsl(38 92% 50%)', at: [7.04, 25] },
  { k: 'respac-c', l: 'Chronic resp. acidosis', c: 'hsl(20 80% 50%)', at: [7.2, 42] },
  { k: 'respalk-a', l: 'Acute resp. alkalosis', c: 'hsl(205 80% 50%)', at: [7.62, 23] },
  { k: 'respalk-c', l: 'Chronic resp. alkalosis', c: 'hsl(170 65% 38%)', at: [7.56, 11.5] },
];
const POLY = BANDS.map((b) => ({ ...b, p: bandPoly(b.k) }));
const ISOBAR = [15, 25, 40, 60, 80, 110];
function AcidMap({ pH, hco3, onPick }: { pH: number; hco3: number; onPick?: (pH: number, hco3: number) => void }) {
  const clip = useId().replace(/:/g, '');
  const W = 400, H = 320, X: [number, number] = [6.9, 7.7], Y: [number, number] = [0, 55];
  const pad = { l: 40, r: 10, t: 12, b: 34 };
  const click = (e: MouseEvent<SVGRectElement>) => {
    const svg = e.currentTarget.ownerSVGElement;
    const box = svg?.getBoundingClientRect();
    if (!onPick || !box || box.width <= 0 || box.height <= 0) return;
    const px = ((e.clientX - box.left) / box.width) * W, py = ((e.clientY - box.top) / box.height) * H;
    const nx = X[0] + ((px - pad.l) / (W - pad.l - pad.r)) * (X[1] - X[0]);
    const ny = Y[1] - ((py - pad.t) / (H - pad.t - pad.b)) * (Y[1] - Y[0]);
    onPick(G.clamp(nx, X[0], X[1]), G.clamp(ny, 2, Y[1]));
  };
  return (
    <Plot w={W} h={H} pad={pad} x={X} y={Y} xTicks={[7, 7.2, 7.4, 7.6]} yTicks={[0, 10, 20, 30, 40, 50]} xLabel="pH" yLabel="HCO3, mmol/L" title={`Acid-base map. The gas sits at pH ${n2(pH)} and HCO3 ${n0(hco3)}.`}>
      {(sx, sy) => (
        <>
          <clipPath id={clip}><rect x={pad.l} y={pad.t} width={W - pad.l - pad.r} height={H - pad.t - pad.b} /></clipPath>
          <g clipPath={`url(#${clip})`}>
            {POLY.map((b) => <path key={b.k} d={`${pathOf(b.p, sx, sy)}Z`} fill={b.c} fillOpacity={0.28} stroke={b.c} strokeOpacity={0.7} />)}
            {ISOBAR.map((p) => (
              <path key={p} d={pathOf(Array.from({ length: 41 }, (_, k): [number, number] => { const q = 6.9 + k * 0.02; return [q, Math.min(70, G.hco3Of(q, p))]; }), sx, sy)} fill="none" stroke="currentColor" strokeOpacity={0.3} strokeDasharray="3 3" />
            ))}
          </g>
          <g fontSize={9} fill="currentColor">
            {ISOBAR.map((p) => { const top = G.phOf(p, 53); return top < 7.67 ? <text key={p} x={sx(top) - 2} y={sy(53) + 2} textAnchor="end" opacity={0.7}>{p}</text> : <text key={p} x={sx(7.7) - 2} y={sy(G.hco3Of(7.7, p)) - 3} textAnchor="end" opacity={0.7}>{p === 15 ? 'PaCO2 15' : p}</text>; })}
            {POLY.map((b) => <text key={b.k} x={sx(b.at[0])} y={sy(b.at[1])} textAnchor="middle" fontWeight={600}>{b.l}</text>)}
          </g>
          <circle cx={sx(7.4)} cy={sy(24)} r={5} fill="none" stroke={GREEN} strokeWidth={2} />
          <circle cx={sx(G.clamp(pH, X[0], X[1]))} cy={sy(G.clamp(hco3, 0, 55))} r={7} fill={RED} stroke="hsl(var(--background))" strokeWidth={2.5} />
          {onPick && <rect x={pad.l} y={pad.t} width={W - pad.l - pad.r} height={H - pad.t - pad.b} fill="transparent" className="cursor-crosshair" onClick={click} />}
        </>
      )}
    </Plot>
  );
}

/** Horizontal scale with an expected band and the measured marker. */
function RangeBar({ min, max, lo, hi, at, atLabel, normal, digits = 0, label }: { min: number; max: number; lo: number; hi: number; at: number; atLabel: string; normal?: [number, number]; digits?: number; label: string }) {
  const W = 340;
  const x = (v: number) => 10 + ((G.clamp(v, min, max) - min) / (max - min)) * (W - 20);
  const f = (v: number) => v.toFixed(digits);
  const inside = at >= lo - 0.5 * 10 ** -digits && at <= hi + 0.5 * 10 ** -digits;
  return (
    <svg viewBox={`0 0 ${W} 58`} className="h-auto w-full" role="img" aria-label={`${label}: band ${f(lo)} to ${f(hi)}, ${atLabel} ${f(at)}`}>
      <rect x={10} y={24} width={W - 20} height={8} rx={4} fill="currentColor" fillOpacity={0.12} />
      {normal && <rect x={x(normal[0])} y={35} width={Math.max(1, x(normal[1]) - x(normal[0]))} height={3} fill={GREEN} />}
      <rect x={x(lo)} y={20} width={Math.max(2, x(hi) - x(lo))} height={16} rx={4} fill={BLUE} fillOpacity={0.45} />
      <text x={(x(lo) + x(hi)) / 2} y={54} textAnchor="middle" fontSize={11} fill="currentColor">{f(lo)} to {f(hi)}</text>
      <line x1={x(at)} x2={x(at)} y1={15} y2={41} stroke={inside ? GREEN : RED} strokeWidth={3} />
      <text x={G.clamp(x(at), 40, W - 40)} y={11} textAnchor="middle" fontSize={11} fontWeight={700} fill="currentColor">{atLabel} {f(at)}</text>
    </svg>
  );
}

/* ───────────── the six-step engine */
interface GasState { pH: number; pco2: number; hco3: number; na: number; cl: number; alb: number; pao2: number; fio2: number; age: number; up: number }
type GasId = 'normal' | 'dka' | 'salicylate' | 'aecopd' | 'vomit' | 'hidden' | 'lowalb' | 'misfit';
const GAS: Record<GasId, { l: string; s: GasState; t: string; lock?: boolean }> = {
  aecopd: { l: 'Drowsy with COPD', t: '68-year-old, 3 days of worse breathlessness, on 28% oxygen.', s: { pH: 7.24, pco2: 80, hco3: 33, na: 139, cl: 97, alb: 4, pao2: 58, fio2: 0.28, age: 68, up: 12 } },
  dka: { l: 'Child with ketones', t: '9-year-old with thirst, weight loss and deep breathing.', s: { pH: 7.13, pco2: 21, hco3: 7, na: 136, cl: 102, alb: 4, pao2: 104, fio2: 0.21, age: 9, up: 12 } },
  salicylate: { l: 'Tinnitus and tachypnea', t: '16-year-old, 8 hours after a tablet overdose.', s: { pH: 7.38, pco2: 21, hco3: 12, na: 140, cl: 104, alb: 4, pao2: 102, fio2: 0.21, age: 16, up: 12 } },
  vomit: { l: 'Projectile vomiting', t: '5-week-old boy, a week of nonbilious vomiting.', s: { pH: 7.53, pco2: 47, hco3: 38, na: 135, cl: 87, alb: 4, pao2: 84, fio2: 0.21, age: 1, up: 12 } },
  hidden: { l: 'Normal pH, sick patient', t: 'Type 1 diabetes, 2 days of vomiting, ketones 6 mmol/L.', s: { pH: 7.4, pco2: 37, hco3: 22, na: 138, cl: 88, alb: 4, pao2: 94, fio2: 0.21, age: 31, up: 12 } },
  lowalb: { l: 'Septic, albumin 1.8', t: 'ICU patient whose gap looks unremarkable.', s: { pH: 7.31, pco2: 32, hco3: 16, na: 138, cl: 109, alb: 1.8, pao2: 82, fio2: 0.4, age: 63, up: 12 } },
  misfit: { l: 'Numbers that do not fit', t: 'Printed as pH 7.28, PaCO2 68, HCO3 28. Look at the check.', lock: false, s: { pH: 7.28, pco2: 68, hco3: 28, na: 140, cl: 100, alb: 4, pao2: 58, fio2: 0.28, age: 65, up: 12 } },
  normal: { l: 'Normal', t: 'A healthy adult on room air.', s: { pH: 7.4, pco2: 40, hco3: 24, na: 140, cl: 105, alb: 4, pao2: 95, fio2: 0.21, age: 35, up: 12 } },
};
const CAUSES: Record<G.Disorder | 'gap' | 'nongap', { l: string; c: string; next: string }> = {
  metac: { l: 'Metabolic acidosis', c: '', next: '' },
  gap: { l: 'High-gap metabolic acidosis', c: 'Ketoacidosis (diabetes, alcohol, fasting); lactate (shock, seizures, carbon monoxide, cyanide, metformin, propofol); kidney failure; methanol, ethylene glycol, salicylate; rhabdomyolysis.', next: 'Ketones, lactate, creatinine and glucose now; salicylate level and osmolal gap if the story allows.' },
  nongap: { l: 'Normal-gap metabolic acidosis', c: 'Diarrhea, ileostomy or fistula; renal tubular acidosis types 1, 2 and 4; acetazolamide; rapid saline infusion; ureteral diversion.', next: 'Stool history, potassium and urine pH; look at how much 0.9% saline went in.' },
  metalk: { l: 'Metabolic alkalosis', c: 'Vomiting or gastric suction, diuretics, mineralocorticoid excess, bicarbonate retained after chronic hypercapnia.', next: 'Volume status, potassium and urine chloride.' },
  respac: { l: 'Respiratory acidosis', c: 'Opioids and sedatives, neuromuscular weakness, COPD, tiring in severe asthma, obesity hypoventilation, airway obstruction.', next: 'Look at the patient: rate, effort, consciousness. Support ventilation; do not give bicarbonate.' },
  respalk: { l: 'Respiratory alkalosis', c: 'Hypoxemia, embolism, pneumonia, sepsis, salicylate, pregnancy, liver failure, altitude, fever, pain or anxiety.', next: 'Exclude hypoxemia, embolism, sepsis and salicylate before calling it anxiety.' },
};

function AbgEngine() {
  const [s, setS] = useState<GasState>(GAS.aecopd.s);
  const [pre, setPre] = useState<GasId | null>('aecopd');
  const [lock, setLock] = useState(true);
  const [shown, setShown] = useState(6);
  const set = (p: Partial<GasState>) => {
    setS((o) => { const n = { ...o, ...p }; if (lock && (p.pH !== undefined || p.pco2 !== undefined)) n.hco3 = G.clamp(G.round(G.hco3Of(n.pH, n.pco2)), 2, 60); return n; });
    setPre(null);
  };
  const pick = (k: GasId) => { setS(GAS[k].s); setLock(GAS[k].lock ?? true); setPre(k); setShown(1); };
  const a = G.readAbg({ ...s, agUpper: s.up });
  const ox = G.alveolar({ fio2: s.fio2, patm: 760, paco2: s.pco2, pao2: s.pao2, age: s.age, r: 0.8 });
  const keys: (G.Disorder | 'gap' | 'nongap')[] = a.all.flatMap((d) => (d === 'metac' ? [...(a.gapAcidosis ? ['gap' as const] : []), ...(a.nonGap ? ['nongap' as const] : [])] : [d]));
  const measured = a.expVar === 'PaCO2' ? s.pco2 : s.hco3;
  const steps: { t: string; tone: Tone; head: string; body: ReactNode }[] = [
    {
      t: 'Oxygenation', tone: ox.mech === 'impossible' || s.pao2 < 60 ? 'stop' : ox.wide ? 'warn' : 'ok',
      head: ox.mech === 'impossible' ? 'PaO2 is higher than this FiO2 allows' : s.pao2 < 60 ? 'Hypoxemia, PaO2 below 60 mmHg' : ox.wide ? 'Oxygen exchange is impaired' : 'Oxygen exchange fits',
      body: <>PAO2 {n0(ox.PA)}, A-a gradient {n0(ox.grad)} mmHg{ox.roomAir ? ` (limit ${n0(ox.expected)} at ${s.age} y)` : ''}, P/F {n0(ox.pf)}.</>,
    },
    {
      t: 'pH', tone: a.state === 'normal' ? 'ok' : 'warn', head: a.state === 'normal' ? 'pH within 7.35-7.45' : a.state === 'acidemia' ? 'Acidemia' : 'Alkalemia',
      body: <>[H+] {n0(a.hCalc)} nmol/L (40 is normal). {a.state === 'normal' && a.all.length > 0 ? 'A normal pH with abnormal partners means two processes, or one near-complete compensation.' : a.state === 'normal' ? 'Go on: a normal pH does not end the reading.' : 'One process at least pushes this way.'}</>,
    },
    {
      t: 'Primary disorder', tone: a.primary ? 'warn' : 'ok', head: a.primary ? G.DIS_NAME[a.primary].replace(/^./, (c) => c.toUpperCase()) : 'No primary disorder',
      body: a.primary ? <>PaCO2 {n0(s.pco2)} and HCO3 {n0(s.hco3)}: {a.primary === 'metac' ? 'the low HCO3 explains the pH.' : a.primary === 'metalk' ? 'the high HCO3 explains the pH.' : a.primary === 'respac' ? 'the high PaCO2 explains the pH.' : 'the low PaCO2 explains the pH.'}</> : <>PaCO2 {n0(s.pco2)} and HCO3 {n0(s.hco3)} are not both displaced.</>,
    },
    {
      t: 'Compensation', tone: !a.primary ? 'ok' : a.second ? 'stop' : 'ok', head: !a.primary ? 'Nothing to compensate' : a.second ? `Second disorder: ${G.DIS_NAME[a.second]}` : a.timing ? `Fits: ${a.timing}` : 'Fits the expected band',
      body: a.primary && Number.isFinite(a.expLo) ? (
        <>
          <div>Expected {a.expVar}: {a.expRule}.</div>
          <RangeBar label={`Expected ${a.expVar}`} min={a.expVar === 'PaCO2' ? 5 : 0} max={a.expVar === 'PaCO2' ? 120 : 65} lo={a.expLo} hi={a.expHi} at={measured} atLabel="measured" />
          <div>{a.compText}</div>
        </>
      ) : 'Both values lie in or near their normal range.',
    },
    {
      t: 'Gaps', tone: a.agHigh ? 'stop' : 'ok', head: a.agHigh ? `Raised gap: ${n1(a.agc)} mmol/L` : `Gap not raised: ${n1(a.agc)} mmol/L`,
      body: (
        <>
          <div>AG = {s.na} - {s.cl} - {n0(s.hco3)} = {n0(a.ag)}. Albumin {n1(s.alb)}: {n0(a.ag)} + 2.5 x ({n1(4 - s.alb)}) = <b>{n1(a.agc)}</b>, limit {s.up}.</div>
          {a.agHigh && a.delta !== null && <div className="mt-1">Delta ratio = ({n1(a.agc)} - {s.up}) / (24 - {n0(s.hco3)}) = <b>{n1(a.delta)}</b>.</div>}
          {a.deltaText && <div className="mt-1">{a.deltaText}</div>}
          {!a.agHigh && a.ag > s.up && <div className="mt-1">The raw gap is high only because albumin is high.</div>}
          {a.agHigh && a.ag <= s.up && <div className="mt-1 font-semibold">Low albumin was hiding this gap.</div>}
        </>
      ),
    },
    {
      t: 'Name it, find the cause', tone: a.all.length > 1 ? 'stop' : a.all.length ? 'warn' : 'ok', head: a.label.replace(/^./, (c) => c.toUpperCase()),
      body: keys.length ? <ul className="space-y-1.5">{keys.map((k) => <li key={k}><b>{CAUSES[k].l}:</b> {CAUSES[k].c} <b>Next:</b> {CAUSES[k].next}</li>)}</ul> : 'If the patient looks ill, the gas has not explained why.',
    },
  ];
  return (
    <Frame id="abg-engine" title="Blood gas engine: six steps, every line of arithmetic" sub="Type a gas in, tap the map, or pick a patient and walk through it." src={['gx-kid2022', 'gx-ag2025', 'gx-ccjm2023', 'gx-msd-metac']}>
      <Chips label="Gases" active={pre} onPick={pick} items={(Object.keys(GAS) as GasId[]).map((k) => ({ v: k, l: GAS[k].l }))} />
      {pre && <p className="mt-2 text-sm text-muted-foreground">{GAS[pre].t}</p>}
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <Num label="pH" value={s.pH} min={6.8} max={7.8} step={0.01} onChange={(v) => set({ pH: G.round(v, 2) })} />
            <Num label="PaCO2" unit="mmHg" value={s.pco2} min={8} max={130} step={1} onChange={(v) => set({ pco2: v })} />
            <Num label="HCO3" unit="mmol/L" value={s.hco3} min={2} max={60} step={1} onChange={(v) => { setLock(false); setS((o) => ({ ...o, hco3: v })); setPre(null); }} />
            <Num label="PaO2" unit="mmHg" value={s.pao2} min={20} max={600} step={1} onChange={(v) => set({ pao2: v })} />
            <Num label="Na" unit="mmol/L" value={s.na} min={110} max={175} step={1} onChange={(v) => set({ na: v })} />
            <Num label="Cl" unit="mmol/L" value={s.cl} min={65} max={135} step={1} onChange={(v) => set({ cl: v })} />
            <Num label="Albumin" unit="g/dL" value={s.alb} min={1} max={5.5} step={0.1} onChange={(v) => set({ alb: v })} />
            <Num label="FiO2" value={s.fio2} min={0.21} max={1} step={0.01} onChange={(v) => set({ fio2: v })} />
          </div>
          <Toggle label="HCO3 follows pH and PaCO2" on={lock} onChange={(v) => { setLock(v); if (v) { setS((o) => ({ ...o, hco3: G.clamp(G.round(G.hco3Of(o.pH, o.pco2)), 2, 60) })); setPre(null); } }} hint="Off: enter the printed HCO3 and test whether it fits" />
          <Segmented label="Upper normal anion gap in your laboratory" value={String(s.up)} onChange={(v) => set({ up: Number(v) })} options={[{ v: '9', l: '9 (newer assays)' }, { v: '12', l: '12' }, { v: '16', l: '16 (older assays)' }]} />
          <AcidMap pH={s.pH} hco3={s.hco3} onPick={(p, h) => { const pH = G.round(p, 2); setLock(true); setS((o) => { const pco2 = G.clamp(G.round(G.pco2FromPh(pH, h)), 8, 130); return { ...o, pH, pco2, hco3: G.clamp(G.round(G.hco3Of(pH, pco2)), 2, 60) }; }); setPre(null); }} />
          <p className="text-xs text-muted-foreground">Tap the map to place a gas. Shaded bands: simple disorders with full compensation. Dashed lines: equal PaCO2. A point between bands is usually a mixed disorder.</p>
        </div>
        <div className="min-w-0 space-y-2">
          <Note tone={a.consistent === 'yes' ? 'ok' : a.consistent === 'near' ? 'warn' : 'stop'} title={a.consistent === 'yes' ? 'Check first: the three numbers agree' : a.consistent === 'near' ? 'Check first: a small mismatch' : 'Check first: these numbers cannot come from one sample'}>
            [H+] = 10^(9 - {n2(s.pH)}) = {n1(a.hCalc)}; HCO3 = 24 x {n0(s.pco2)} / {n1(a.hCalc)} = <b>{n1(a.hco3Calc)}</b>, entered {n0(s.hco3)}.{a.consistent !== 'yes' && ' Repeat or re-read the sample; the steps below use the entered values.'}
          </Note>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Steps">
            {steps.map((st, k) => (
              <button key={st.t} type="button" onClick={() => setShown(k + 1)} aria-label={`Show up to step ${k + 1}: ${st.t}`} aria-pressed={shown === k + 1}
                className={cn('flex h-8 w-8 items-center justify-center rounded-full border text-sm font-bold transition', k < shown ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted')}>{k + 1}</button>
            ))}
            {shown < 6 ? <Button onClick={() => setShown((v) => Math.min(6, v + 1))}>Next step</Button> : <Button variant="outline" onClick={() => setShown(1)}><RotateCcw className="h-4 w-4" /> Walk through it</Button>}
          </div>
          <ol className="space-y-2" aria-live="polite">
            {steps.slice(0, shown).map((st, k) => (
              <li key={st.t} className={cn('fade-in min-w-0 rounded-xl border p-3 text-sm', toneCls[st.tone])}>
                <div className="flex items-baseline gap-2"><span className="text-xs font-semibold uppercase tracking-wide opacity-70">{k + 1}. {st.t}</span></div>
                <div className="font-semibold">{st.head}</div>
                <div className="mt-1 text-xs leading-relaxed sm:text-sm">{st.body}</div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── drill */
function AbgDrill() {
  const [seed, setSeed] = useState(5);
  const [pick, setPick] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const [sc, setSc] = useState({ n: 0, right: 0, streak: 0, best: 0 });
  const c = useMemo(() => G.drill(seed), [seed]);
  const opts = useMemo(() => G.drillOptions(c, seed), [c, seed]);
  const a = useMemo(() => G.readAbg(c), [c]);
  const answer = (o: string) => {
    if (pick) return;
    const ok = o === c.answer;
    setPick(o);
    setSc((s) => { const streak = ok ? s.streak + 1 : 0; return { n: s.n + 1, right: s.right + (ok ? 1 : 0), streak, best: Math.max(s.best, streak) }; });
  };
  const next = () => { setSeed((s) => s + 1); setPick(null); setHint(false); };
  const cells: [string, string, boolean][] = [
    ['pH', n2(c.pH), c.pH < 7.35 || c.pH > 7.45], ['PaCO2', `${c.pco2} mmHg`, c.pco2 < 35 || c.pco2 > 45], ['HCO3', `${c.hco3} mmol/L`, c.hco3 < 22 || c.hco3 > 26],
    ['Na', String(c.na), false], ['Cl', String(c.cl), c.cl < 98 || c.cl > 107], ['Albumin', `${n1(c.alb)} g/dL`, c.alb < 3.5],
  ];
  return (
    <Frame id="abg-drill" title="Gas drill: endless patients, scored" sub="Every gas obeys Henderson-Hasselbalch. Name the whole disorder, not half of it." src={['gx-kid2022', 'gx-ag2025']}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">Patient {sc.n + (pick ? 0 : 1)}</span>
        <span className="flex gap-3 tabular-nums"><span>{sc.right}/{sc.n} right</span><span className="font-semibold">Streak {sc.streak}</span><span className="text-muted-foreground">Best {sc.best}</span></span>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <p className="rounded-xl border-2 border-dashed p-3 font-medium">{c.stem}</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {cells.map(([l, v, ab]) => <Stat key={l} label={l} value={<span className="text-base">{v}</span>} tone={ab && pick ? AMBER : undefined} />)}
          </div>
          {!pick && (
            <div className="mt-2">
              <Button variant="soft" onClick={() => setHint((h) => !h)} aria-expanded={hint}>{hint ? 'Hide rules' : 'Show rules'}</Button>
              {hint && (
                <ul className="fade-in mt-2 space-y-1 rounded-xl bg-muted/60 p-3 text-xs">
                  <li><b>Metabolic acidosis:</b> PaCO2 = 1.5 x HCO3 + 8, +/- 2</li>
                  <li><b>Metabolic alkalosis:</b> PaCO2 = 0.7 x HCO3 + 20, +/- 5</li>
                  <li><b>Respiratory acidosis:</b> HCO3 up 1 (acute) or 3.5 (chronic) per 10 mmHg</li>
                  <li><b>Respiratory alkalosis:</b> HCO3 down 2 (acute) or 4 (chronic) per 10 mmHg</li>
                  <li><b>Gap:</b> Na - Cl - HCO3, plus 2.5 per g/dL of albumin below 4; compare with 12</li>
                </ul>
              )}
            </div>
          )}
          <div className="mt-3 grid gap-2">
            {opts.map((o) => {
              const right = pick && o === c.answer, wrong = pick === o && o !== c.answer;
              return (
                <button key={o} type="button" disabled={!!pick} onClick={() => answer(o)}
                  className={cn('rounded-xl border p-2.5 text-left text-sm transition', !pick && 'hover:border-primary hover:bg-primary/5', right && 'border-emerald-500 bg-emerald-500/10 font-semibold', wrong && 'border-rose-500 bg-rose-500/10')}>{o}</button>
              );
            })}
          </div>
        </div>
        <div className="min-w-0" aria-live="polite">
          {pick ? (
            <div className="fade-in space-y-2">
              <Note tone={pick === c.answer ? 'ok' : 'stop'} title={pick === c.answer ? 'Right' : `It is: ${c.answer}`} />
              <ol className="list-decimal space-y-1 pl-5 text-sm">
                <li>pH {n2(c.pH)}: {a.state === 'normal' ? 'in range, so look at the partners' : a.state}.</li>
                <li>{a.primary ? `Primary: ${G.DIS_NAME[a.primary]}.` : 'No primary disorder by pH; the gap decides.'}</li>
                {a.primary && <li>Expected {a.expVar}: {a.expRule}. {a.compText}</li>}
                <li>Gap {c.na} - {c.cl} - {c.hco3} = {n0(a.ag)}{c.alb < 4 ? `, corrected ${n1(a.agc)}` : ''}. {a.agHigh ? a.deltaText : 'Not raised.'}</li>
              </ol>
              <AcidMap pH={c.pH} hco3={c.hco3} />
              <Button onClick={next}>Next patient</Button>
            </div>
          ) : <p className="rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">Order of work: pH, primary disorder, expected compensation, then the gap even when the pH looks innocent. The worked reading and the map appear after you answer.</p>}
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── venous gas converter */
type VbId = 'copd' | 'clear' | 'dka' | 'infant';
const VB: Record<VbId, { l: string; pH: number; p: number; h: number; t: string }> = {
  copd: { l: 'COPD, drowsy', pH: 7.27, p: 72, h: 32, t: 'Venous sample from the drip site, on nasal oxygen.' },
  clear: { l: 'COPD, talking', pH: 7.38, p: 43, h: 25, t: 'Mild exacerbation; does this patient need an arterial stab?' },
  dka: { l: 'Ketoacidosis follow-up', pH: 7.18, p: 28, h: 10, t: 'Hour 4 of insulin. You want pH and bicarbonate.' },
  infant: { l: 'Tired infant', pH: 7.24, p: 63, h: 26, t: '3-month-old with bronchiolitis, now less vigorous.' },
};
function VbgConvert() {
  const [s, setS] = useState({ pH: VB.copd.pH, p: VB.copd.p, h: VB.copd.h });
  const [pre, setPre] = useState<VbId | null>('copd');
  const set = (p: Partial<typeof s>) => { setS((o) => ({ ...o, ...p })); setPre(null); };
  const o = G.vbg(s.pH, s.p, s.h);
  const sureAcid = o.pH.hi < 7.35, maybe = !sureAcid && o.pH.mid < 7.35;
  const calc = G.hco3Of(s.pH, s.p);
  const misfit = Math.abs(calc - s.h) > 4;
  return (
    <Frame id="vbg-convert" title="Venous gas: what it can and cannot tell you" sub="Blue bands: where the arterial value lies in 95 of 100 comparisons." src={['gx-byrne2014', 'gx-mckeever2016', 'gx-bet-vbg']}>
      <Chips label="Samples" active={pre} onPick={(k) => { setS({ pH: VB[k].pH, p: VB[k].p, h: VB[k].h }); setPre(k); }} items={(Object.keys(VB) as VbId[]).map((k) => ({ v: k, l: VB[k].l }))} />
      {pre && <p className="mt-2 text-sm text-muted-foreground">{VB[pre].t}</p>}
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Num label="Venous pH" value={s.pH} min={6.8} max={7.7} step={0.01} onChange={(v) => set({ pH: G.round(v, 2) })} />
          <Num label="Venous PCO2" unit="mmHg" value={s.p} min={15} max={130} step={1} onChange={(v) => set({ p: v })} />
          <Num label="Venous HCO3" unit="mmol/L" value={s.h} min={3} max={50} step={1} onChange={(v) => set({ h: v })} />
          {misfit && <Note tone="warn" title="These three do not fit together">pH {n2(s.pH)} with PCO2 {s.p} gives HCO3 {n0(calc)} mmol/L. Re-read the printout.</Note>}
          <Verdict tone={o.excluded ? 'ok' : 'warn'} title={o.excluded ? 'PvCO2 45 or below: arterial hypercapnia is excluded' : 'PvCO2 above 45: the screen is positive'}>
            {o.excluded ? 'The screen missed no hypercapnic patient in the pooled studies (sensitivity 100%). No arterial puncture is needed for CO2.' : `Specificity is only 47-86%, so this is not yet hypercapnia. Take an arterial or capillary gas if the exact PaCO2 changes what you do${sureAcid ? '; with a pH this low, start treating while you wait' : ''}.`}
          </Verdict>
        </div>
        <div className="min-w-0 space-y-2">
          <div className="text-sm font-semibold">Arterial pH, best estimate {n2(o.pH.mid)}</div>
          <RangeBar label="Arterial pH" min={6.75} max={7.85} lo={o.pH.lo} hi={o.pH.hi} at={s.pH} atLabel="venous" normal={[7.35, 7.45]} digits={2} />
          <div className="text-sm font-semibold">Arterial PCO2: only a wide range</div>
          <RangeBar label="Arterial PCO2" min={5} max={135} lo={o.pco2.lo} hi={o.pco2.hi} at={s.p} atLabel="venous" normal={[35, 45]} />
          <div className="text-sm font-semibold">Arterial HCO3, about the same</div>
          <RangeBar label="Arterial HCO3" min={0} max={55} lo={o.hco3.lo} hi={o.hco3.hi} at={s.h} atLabel="venous" normal={[22, 26]} />
          <p className="text-xs text-muted-foreground">Green line: normal arterial range.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Note tone="ok" title="You may conclude">
              <ul className="list-disc space-y-0.5 pl-4"><li>{sureAcid ? 'Acidemia: even the top of the band is below 7.35.' : maybe ? 'Probable acidemia; the band crosses 7.35.' : 'No acidemia on the best estimate.'}</li><li>Metabolic trend: pH, HCO3 and gap are safe to follow.</li><li>Lactate: a normal venous value is normal in the artery.</li></ul>
            </Note>
            <Note tone="stop" title="You may not conclude">
              <ul className="list-disc space-y-0.5 pl-4"><li>PaO2: arterial PO2 averages 37 mmHg higher, range 27 to 47. Use SpO2.</li><li>An exact PaCO2 for titrating ventilation.</li></ul>
            </Note>
          </div>
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════════════════ TOPIC 3: OXYGEN, HFNC, NIV */

/* ───────────── device mixer */
const DEV: Record<G.Device, { l: string; min: number; max: number; step: number; def: number; note: string }> = {
  nasal: { l: 'Nasal cannula', min: 0.5, max: 6, step: 0.5, def: 2, note: 'Low flow: most of every breath is room air.' },
  simple: { l: 'Simple mask', min: 5, max: 10, step: 0.5, def: 6, note: 'Never below 5 L/min: exhaled CO2 collects in the mask.' },
  venturi: { l: 'Venturi', min: 2, max: 15, step: 1, def: 4, note: 'Each valve entrains a fixed ratio of air, so the mix is set and only total flow can fall short.' },
  nrb: { l: 'Reservoir mask', min: 5, max: 15, step: 1, def: 15, note: 'Works only while the bag stays inflated: 15 L/min.' },
  hfnc: { l: 'High flow', min: 10, max: 60, step: 5, def: 50, note: 'Heated, humidified gas that tries to exceed the peak inspiratory flow.' },
};
type BreId = 'calm' | 'pneu' | 'copd' | 'child';
const BRE: Record<BreId, { l: string; rr: number; vt: number }> = {
  calm: { l: 'Calm adult', rr: 14, vt: 500 }, pneu: { l: 'Pneumonia, air hunger', rr: 34, vt: 600 }, copd: { l: 'COPD exacerbation', rr: 27, vt: 400 }, child: { l: 'Child, 20 kg', rr: 32, vt: 150 },
};
type Who = 'std' | 'co2' | 'co' | 'picu';
const WHO: Record<Who, { l: string; t: string; f: [number, number] }> = {
  std: { l: 'Most acutely ill adults', t: 'SpO2 94-98%', f: [0.21, 1] },
  co2: { l: 'Hypercapnia risk', t: 'SpO2 88-92%', f: [0.24, 0.3] },
  co: { l: 'CO poisoning', t: 'Maximum FiO2; ignore SpO2', f: [0.7, 1] },
  picu: { l: 'Ventilated child', t: 'SpO2 88-92% (Oxy-PICU)', f: [0.21, 1] },
};
function O2Device() {
  const [dev, setDev] = useState<G.Device>('venturi');
  const [flow, setFlow] = useState(10);
  const [setF, setSetF] = useState(0.4);
  const [rr, setRr] = useState(34);
  const [vt, setVt] = useState(600);
  const [bre, setBre] = useState<BreId | null>('pneu');
  const [who, setWho] = useState<Who>('std');
  const clipId = useId().replace(/:/g, '');
  const D = DEV[dev];
  const o = G.deliver({ device: dev, flow, setF, rr, vt });
  const ti = 60 / rr / 3;
  const capped = dev === 'nasal' || dev === 'venturi' || dev === 'hfnc';
  const pts = Array.from({ length: 61 }, (_, k): [number, number] => [(k / 60) * ti, o.peak * Math.sin((k / 60) * Math.PI)]);
  const devPts = pts.map(([a, b]): [number, number] => [a, capped ? Math.min(b, o.supply) : b * (1 - o.roomShare)]);
  const yMax = Math.max(20, Math.ceil((Math.max(o.peak, capped ? Math.min(o.supply, o.peak * 1.5) : 0) * 1.15) / 10) * 10);
  const change = (d: G.Device) => { setDev(d); setFlow(d === 'venturi' ? 10 : DEV[d].def); setSetF(d === 'venturi' ? 0.4 : d === 'hfnc' ? 0.6 : 1); };
  const promised = dev === 'venturi' || dev === 'hfnc' ? setF : null;
  const short = promised !== null && promised - o.fio2 > 0.02;
  const rows: { l: string; i: Omit<G.DevIn, 'rr' | 'vt'> }[] = [
    { l: 'Nasal 2 L/min', i: { device: 'nasal', flow: 2, setF: 1 } }, { l: 'Nasal 6 L/min', i: { device: 'nasal', flow: 6, setF: 1 } }, { l: 'Venturi 28%, 4 L/min', i: { device: 'venturi', flow: 4, setF: 0.28 } },
    { l: 'Venturi 60%, 15 L/min', i: { device: 'venturi', flow: 15, setF: 0.6 } }, { l: 'Simple mask 8 L/min', i: { device: 'simple', flow: 8, setF: 1 } }, { l: 'Reservoir 15 L/min', i: { device: 'nrb', flow: 15, setF: 1 } }, { l: 'High flow 60 L/min, 60%', i: { device: 'hfnc', flow: 60, setF: 0.6 } },
  ];
  const v: { tone: Tone; t: string; b: string } = who === 'co' && dev !== 'nrb' ? { tone: 'stop', t: 'Carbon monoxide: use a reservoir mask at 15 L/min', b: 'The oximeter reads carboxyhemoglobin as oxygenated, so a normal SpO2 means nothing here.' }
    : who === 'co2' && o.fio2 > 0.32 ? { tone: 'stop', t: `${pct(o.fio2)} is too much for a patient at risk of hypercapnia`, b: 'Start with a 24% Venturi at 2-3 L/min or a 28% Venturi at 4 L/min, aim for 88-92%, and repeat the gas in 30-60 minutes. If the patient is critically hypoxemic, give high oxygen first and titrate down.' }
      : short ? { tone: 'warn', t: `Set to ${pct(promised)}, delivers about ${pct(o.fio2)}`, b: `Peak inspiratory demand is ${n0(o.peak)} L/min and the device supplies ${n0(o.supply)}. The missing gas is room air. ${dev === 'venturi' ? 'Raise the oxygen flow by up to 50% when the rate is above 30, or change to high flow.' : 'Raise the flow towards 60 L/min.'}` }
        : promised !== null ? { tone: 'ok', t: `Delivers the ${pct(promised)} it claims`, b: `Supply of ${n0(o.supply)} L/min covers most of a peak demand of ${n0(o.peak)} L/min.` }
          : { tone: 'info', t: `About ${pct(o.fio2)} in this patient`, b: `${D.note} The same setting gives a different FiO2 when the breathing changes: slide the rate and watch.` };
  return (
    <Frame id="o2-device" title="Device mixer: where the room air gets in" sub="Blue is device gas, amber is room air pulled in to fill the breath." src={['gx-bts2017', 'gx-statpearls-o2', 'gx-ccc2024', 'gx-hfnc2016']}>
      <Segmented label="Device" value={dev} onChange={change} options={(Object.keys(DEV) as G.Device[]).map((k) => ({ v: k, l: DEV[k].l }))} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <Plot x={[0, ti]} y={[0, yMax]} xTicks={[0, 0.25, 0.5, 0.75, 1].map((k) => G.round(k * ti, 2))} yTicks={[0, 0.25, 0.5, 0.75, 1].map((k) => k * yMax)} xLabel="Inspiration, s" yLabel="Flow, L/min" title={`One breath: peak inspiratory flow ${n0(o.peak)} L/min, delivered FiO2 ${pct(o.fio2)}`}>
            {(sx, sy) => (
              <>
                <clipPath id={clipId}><rect x={sx(0)} y={sy(yMax)} width={sx(ti) - sx(0)} height={sy(0) - sy(yMax)} /></clipPath>
                <g clipPath={`url(#${clipId})`}>
                  <path d={`${pathOf(pts, sx, sy)}Z`} fill={AMBER} fillOpacity={0.45} />
                  <path d={`${pathOf(devPts, sx, sy)} L${sx(ti)},${sy(0)} L${sx(0)},${sy(0)}Z`} fill={BLUE} fillOpacity={0.75} />
                  <path d={pathOf(pts, sx, sy)} fill="none" stroke="currentColor" strokeWidth={2} />
                  {capped && <line x1={sx(0)} x2={sx(ti)} y1={sy(o.supply)} y2={sy(o.supply)} stroke={BLUE} strokeWidth={2} strokeDasharray="6 4" />}
                </g>
                <text x={sx(ti / 2)} y={sy(o.peak) - 5} textAnchor="middle" fontSize={10} fill="currentColor">peak demand {n0(o.peak)}</text>
                {capped && <text x={sx(ti) - 2} y={Math.max(24, sy(Math.min(yMax, o.supply)) + 12)} textAnchor="end" fontSize={10} fontWeight={700} fill="currentColor">{o.supply > yMax ? `device ${n0(o.supply)} (off scale)` : `device ${n0(o.supply)}`}</text>}
              </>
            )}
          </Plot>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Stat label="Delivered FiO2" value={pct(o.fio2)} tone={BLUE} />
            <Stat label="Room air drawn in" value={pct(o.roomShare)} tone={o.roomShare > 0.2 ? AMBER : undefined} />
            <Stat label="Minute volume" value={`${n1(o.ve)} L`} />
          </div>
          <div className="mt-3"><Verdict tone={v.tone} title={v.t}>{v.b}</Verdict></div>
        </div>
        <div className="min-w-0 space-y-3">
          <Chips label="Breathing" active={bre} onPick={(k) => { setBre(k); setRr(BRE[k].rr); setVt(BRE[k].vt); }} items={(Object.keys(BRE) as BreId[]).map((k) => ({ v: k, l: BRE[k].l }))} />
          <Slider label={dev === 'hfnc' ? 'Total gas flow' : 'Oxygen flow'} value={flow} min={D.min} max={D.max} step={D.step} unit=" L/min" onChange={setFlow} hint={D.note} />
          {dev === 'hfnc' && <Slider label="Set FiO2" value={setF} min={0.21} max={1} step={0.01} onChange={setSetF} />}
          {dev === 'venturi' && (
            <div>
              <div className="mb-1 text-sm font-medium">Valve</div>
              <div className="grid grid-cols-5 gap-1">
                {G.VENTURI.map((x) => (
                  <button key={x.f} type="button" aria-pressed={setF === x.f} onClick={() => { setSetF(x.f); setFlow(x.o2); }} className={cn('min-w-0 rounded-lg border-2 px-1 py-1.5 text-center text-xs font-bold', setF === x.f ? 'border-primary' : 'border-transparent')}
                    style={{ background: x.color === 'White' ? 'hsl(0 0% 96%)' : `hsl(${x.hue} 75% ${x.color === 'Yellow' ? 55 : 45}%)`, color: x.color === 'White' || x.color === 'Yellow' ? '#111' : '#fff' }}>
                    {n0(x.f * 100)}%<span className="block text-[10px] font-medium">{x.color}</span>
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Oxygen {flow} L/min + entrained air {n0(Math.max(0, o.supply - flow))} = {n0(o.supply)} L/min in total.</p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Slider label="Respiratory rate" value={rr} min={8} max={60} unit="/min" onChange={(x) => { setRr(x); setBre(null); }} />
            <Slider label="Tidal volume" value={vt} min={50} max={900} step={10} unit=" mL" onChange={(x) => { setVt(x); setBre(null); }} />
          </div>
          <Segmented label="Who is the patient?" value={who} onChange={setWho} options={(Object.keys(WHO) as Who[]).map((k) => ({ v: k, l: WHO[k].l }))} />
          <p className="text-sm">Target: <b>{WHO[who].t}</b></p>
          <div>
            <div className="mb-1 text-sm font-medium">Same patient, every device</div>
            <ul className="space-y-1">
              {rows.map((r) => {
                const f = G.deliver({ ...r.i, rr, vt }).fio2;
                return (
                  <li key={r.l} className="flex items-center gap-2 text-xs">
                    <span className="w-36 shrink-0">{r.l}</span>
                    <span className="relative h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"><span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${n0(f * 100)}%`, background: BLUE }} /></span>
                    <span className="w-9 shrink-0 text-right font-semibold tabular-nums">{pct(f)}</span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-1 text-xs text-muted-foreground">Mixing model: sine-wave inspiration over one third of the cycle. Published ranges: nasal 24-44%, simple mask 35-55%, reservoir 60-90%.</p>
          </div>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── support picker */
type CauseId = 'copd' | 'edema' | 'denovo' | 'immuno' | 'asthma' | 'exthigh' | 'extlow' | 'extfail' | 'postop' | 'preox' | 'pall' | 'bronch';
type Rec = 3 | 2 | 0 | -1 | -2;
const REC: Record<Rec, { l: string; hue: string }> = { 3: { l: 'Strong, for', hue: GREEN }, 2: { l: 'Conditional, for', hue: TEAL }, 0: { l: 'No recommendation', hue: 'hsl(220 10% 55%)' }, [-1]: { l: 'Conditional, against', hue: AMBER }, [-2]: { l: 'Advised against', hue: RED } };
interface CauseRow { l: string; hf: Rec; cp: Rec; ni: Rec; first: string; say: string; start: string; ids: string[] }
const CAUSE: Record<CauseId, CauseRow> = {
  copd: { l: 'COPD, hypercapnic', hf: 2, cp: 0, ni: 3, first: 'Bilevel NIV by facemask', say: 'ATS 2026: NIV over standard oxygen, strong recommendation, moderate certainty. High flow is only an alternative with mild acidemia (for example pH above 7.25) and prompt escalation at hand.', start: 'Start IPAP 10-15 over EPAP 4-5 and reach IPAP 20-30 within 10-30 minutes if tolerated. Oxygen to SpO2 88-92%.', ids: ['gx-ats2026', 'gx-btsics2016', 'gx-ersats2017'] },
  edema: { l: 'Cardiogenic pulmonary edema', hf: 0, cp: 3, ni: 3, first: 'CPAP or bilevel NIV', say: 'ERS/ATS 2017: either one, strong recommendation, moderate certainty. ATS 2026 did not re-examine this question. The trials excluded shock and acute coronary syndrome needing urgent revascularization.', start: 'Sit the patient up, start pressure at once with nitrates and diuretics, and keep SpO2 94-98%.', ids: ['gx-ersats2017', 'gx-ats2026'] },
  denovo: { l: 'Pneumonia or ARDS (de novo)', hf: 3, cp: 2, ni: 2, first: 'High-flow nasal cannula', say: 'ATS 2026: high flow over standard oxygen, strong recommendation, moderate certainty. NIV or CPAP over standard oxygen is conditional, low certainty, and none is recommended over the others.', start: 'Start at 45-50 L/min, 37 C, and set FiO2 for SpO2 94-98%. Record ROX at 2, 6 and 12 hours.', ids: ['gx-ats2026', 'gx-florali2015', 'gx-soho2026', 'gx-rox2019'] },
  immuno: { l: 'Immunocompromised', hf: 3, cp: 2, ni: 2, first: 'High flow, or an early NIV trial', say: 'ERS/ATS 2017 suggests early NIV (conditional, moderate). ATS 2026 recommends high flow for de novo failure. RENOVATE could not show that high flow is as good as NIV in this group.', start: 'Choose the one your unit runs best, look for the infection in parallel, and set an intubation trigger now.', ids: ['gx-ersats2017', 'gx-ats2026', 'gx-renovate2024'] },
  asthma: { l: 'Acute severe asthma', hf: 0, cp: 0, ni: -2, first: 'Bronchodilators and oxygen; intubate if tiring', say: 'BTS/ICS: NIV should not be used in acute asthma with hypercapnic failure. ERS/ATS makes no recommendation. A normal or rising PaCO2 means exhaustion.', start: 'Treat the airway first and call for ICU review as soon as PaCO2 is no longer low.', ids: ['gx-btsics2016', 'gx-ersats2017'] },
  exthigh: { l: 'Just extubated, high risk', hf: 2, cp: 0, ni: 2, first: 'Prophylactic NIV by facemask', say: 'ATS 2026: NIV over standard oxygen or high flow when the risk is high (age over 65, obesity, hypercapnia, 7 days or more of ventilation, severe illness). Conditional, moderate certainty.', start: 'Apply it right after the tube comes out, before failure shows. High flow in the breaks.', ids: ['gx-ats2026'] },
  extlow: { l: 'Just extubated, usual risk', hf: 2, cp: 0, ni: 2, first: 'High flow (or NIV)', say: 'ATS 2026: high flow or NIV over standard oxygen after extubation in the ICU. Conditional, moderate certainty.', start: 'High flow is the simpler choice for comfort and secretions.', ids: ['gx-ats2026'] },
  extfail: { l: 'Failing after extubation', hf: 0, cp: 0, ni: -1, first: 'Prepare to reintubate', say: 'ERS/ATS 2017 suggests against NIV for established respiratory failure after extubation: it delays the tube.', start: 'Find the cause (edema, stridor, secretions, weakness) while you set up for intubation.', ids: ['gx-ersats2017'] },
  postop: { l: 'After surgery', hf: 0, cp: 2, ni: 2, first: 'CPAP or bilevel NIV', say: 'ERS/ATS 2017 suggests NIV for postoperative respiratory failure (conditional, moderate). Collapse and low lung volumes are the target, so pressure matters.', start: 'Ask the surgeon first after esophageal or gastric surgery: recent upper GI surgery is a relative contraindication.', ids: ['gx-ersats2017', 'gx-s2k2023'] },
  preox: { l: 'Preoxygenation to intubate', hf: 3, cp: 0, ni: 3, first: 'High flow or facemask NIV', say: 'ATS 2026: either one over standard oxygen, strong recommendation, moderate certainty, with no preference between them.', start: 'High flow can stay on during laryngoscopy; NIV recruits more in obesity or shunt.', ids: ['gx-ats2026'] },
  pall: { l: 'Palliative, not for intubation', hf: 0, cp: 0, ni: 2, first: 'Offer NIV for breathlessness', say: 'ERS/ATS 2017 suggests NIV for dyspnea in end-stage disease (conditional, moderate). Comfort is the outcome, not the gas.', start: 'Agree the goal with the patient. Stop if the mask is worse than the breathlessness.', ids: ['gx-ersats2017'] },
  bronch: { l: 'Infant with bronchiolitis', hf: 2, cp: 2, ni: 0, first: 'Low-flow oxygen first, then high flow', say: 'PARIS: high flow cut escalation from 23% to 12% but not ICU admission or intubation, so it is rescue after low-flow oxygen. FIRST-ABC: high flow was non-inferior to CPAP for time to liberation. These are trial results, not graded recommendations.', start: '', ids: ['gx-paris2018', 'gx-firstabc2022'] },
};
type StopId = 'gasp' | 'obst' | 'gi' | 'shock' | 'secr';
const STOPS: Record<StopId, { l: string; hard: boolean }> = {
  gasp: { l: 'Gasping, apnea or arrest', hard: true }, obst: { l: 'Fixed upper airway obstruction', hard: true }, gi: { l: 'GI bleeding or ileus', hard: true },
  shock: { l: 'Hemodynamic instability', hard: false }, secr: { l: 'Agitation or copious secretions', hard: false },
};
const FRESH: Record<StopId, boolean> = { gasp: false, obst: false, gi: false, shock: false, secr: false };

function Lane({ l, r }: { l: string; r: Rec }) {
  const x = 50 + r * (50 / 3.2);
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-16 shrink-0 font-medium">{l}</span>
      <span className="relative h-4 min-w-0 flex-1 rounded-full bg-muted" aria-hidden>
        <span className="absolute inset-y-0 left-1/2 w-px bg-foreground/40" />
        <span className="absolute inset-y-0.5 rounded-full" style={{ left: `${Math.min(50, x)}%`, width: `${Math.max(1.5, Math.abs(x - 50))}%`, background: REC[r].hue }} />
      </span>
      <span className="w-32 shrink-0 text-right">{REC[r].l}</span>
    </div>
  );
}

function SupportPicker() {
  const [cause, setCause] = useState<CauseId>('copd');
  const [pH, setPh] = useState(7.27);
  const [pco2, setPco2] = useState(72);
  const [mind, setMind] = useState<'alert' | 'drowsy' | 'coma'>('drowsy');
  const [stops, setStops] = useState(FRESH);
  const [kg, setKg] = useState(6);
  const C = CAUSE[cause];
  const hyper = pco2 > 45, acid = pH <= 7.35;
  const hard = (Object.keys(STOPS) as StopId[]).filter((k) => stops[k] && STOPS[k].hard);
  const soft = (Object.keys(STOPS) as StopId[]).filter((k) => stops[k] && !STOPS[k].hard).map((k) => STOPS[k].l.toLowerCase());
  if (mind === 'coma' && hyper) soft.push('hypercapnic coma');
  if (pH < 7.1) soft.push('pH below 7.10');
  const comaHard = mind === 'coma' && !hyper;
  const infant = cause === 'bronch';
  const pump = cause === 'copd';
  /** Recommendation lanes for this patient, not just for the diagnosis. */
  const hf: Rec = pump && (!acid || pH <= 7.25) ? 0 : C.hf;
  const ni: Rec = pump && hyper && !acid ? -1 : pump && !hyper ? 0 : C.ni;
  const rate = G.round(2 * kg, 1);
  let tone: Tone = 'ok', title = C.first, why = C.say, start = infant ? `High flow at 2 L/kg/min: ${rate} L/min for ${kg} kg (up to 12 kg). CPAP starts at 7-8 cmH2O.` : C.start, ids = C.ids;
  if (hard.length || comaHard) {
    ids = ['gx-s2k2023', 'gx-btsics2016'];
    const reason = [...hard.map((k) => STOPS[k].l.toLowerCase()), ...(comaHard ? ['coma that is not explained by CO2'] : [])].join(', ');
    if (cause === 'pall') { tone = 'stop'; title = 'No mask: treat breathlessness another way'; why = `Absolute contraindication: ${reason}. The ceiling of care excludes a tube, so the plan is comfort.`; start = 'Tell the patient and family what is happening and stay with symptom control.'; }
    else { tone = 'stop'; title = 'Intubate: a mask is contraindicated'; why = `Absolute contraindication: ${reason}. Pressure through a mask will not work or will harm.`; start = 'Preoxygenate, call the most experienced operator, and secure the airway now.'; }
  } else if (pump && !hyper) { tone = 'info'; title = 'Not hypercapnic: controlled oxygen'; why = acid ? 'PaCO2 is not raised, so this acidemia is metabolic. A ventilator does not treat it.' : 'There is no hypercapnia to ventilate away. Treat the exacerbation.'; start = 'Oxygen to SpO2 88-92% by 24% or 28% Venturi and a repeat gas in 30-60 minutes.'; }
  else if (pump && !acid) { tone = 'info'; title = 'Hypercapnia without acidemia: no NIV yet'; why = 'ERS/ATS 2017 suggests against NIV here (conditional, low certainty). The kidney has compensated.'; start = 'Oxygen to 88-92%, treat the cause, and repeat the gas in 30-60 minutes: start NIV if pH reaches 7.35 or below.'; ids = ['gx-ersats2017', 'gx-bts2017']; }
  else if (cause === 'denovo' && hyper && acid) { tone = 'warn'; title = 'Hypercapnia in a lung failure: NIV trial or tube'; why = 'High flow does not reliably clear CO2. A rising PaCO2 in de novo failure means the patient is tiring.'; start = 'A supervised NIV trial in the ICU, judged at 1 hour by gas and HACOR, with the tube ready.'; }
  else if (infant && ((hyper && pH < 7.25) || mind !== 'alert')) { tone = 'stop'; title = 'Failing infant: CPAP now, senior help, airway plan'; why = 'Falling alertness or a rising CO2 with acidemia is respiratory failure, not distress.'; start = `CPAP 7-8 cmH2O, or high flow at ${rate} L/min while it is set up. Prepare to intubate if there is apnea or no response.`; ids = ['gx-firstabc2022', 'gx-pals2025']; }
  else if (cause === 'asthma' || cause === 'extfail') tone = 'stop';
  else if (pump && pH <= 7.25) { tone = 'warn'; title = 'NIV in a high-dependency or ICU bed, tube ready'; why = `${C.say} BTS suggests 7.25 as the level below which to consider invasive ventilation; it is not a contraindication to NIV.`; }
  if (soft.length && tone !== 'stop') { tone = 'warn'; }
  const check = infant ? 'Heart rate, respiratory rate and effort should fall within the first hour. If not, escalate.' : hard.length || comaHard ? 'After the tube: capnography, then a gas.' : hf === 3 || cause === 'extlow' ? 'ROX at 2, 6 and 12 hours: 4.88 or more is reassuring; below 2.85, 3.47 and 3.85 predicts failure.' : ni > 0 ? 'Gas and HACOR at 1 hour. A rising pH and a falling rate mean continue; HACOR above 5 means plan the tube now.' : 'Repeat the gas in 30-60 minutes and after every change.';
  const pick = (c: CauseId) => { setCause(c); setStops(FRESH); const d: Partial<Record<CauseId, [number, number, 'alert' | 'drowsy']>> = { copd: [7.27, 72, 'drowsy'], asthma: [7.31, 48, 'drowsy'], pall: [7.31, 62, 'alert'], bronch: [7.33, 48, 'alert'], exthigh: [7.38, 44, 'alert'] }; const x = d[c] ?? [7.44, 34, 'alert']; setPh(x[0]); setPco2(x[1]); setMind(x[2]); };
  return (
    <Frame id="support-picker" title="Which support? Cause, gas, mind, mask" sub="Current recommendations with their strength, and the reasons to bypass them." src={['gx-ats2026', 'gx-ersats2017', 'gx-btsics2016', 'gx-s2k2023']}>
      <div className="mb-1 text-sm font-medium">What is failing?</div>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
        {(Object.keys(CAUSE) as CauseId[]).map((k) => (
          <button key={k} type="button" aria-pressed={cause === k} onClick={() => pick(k)} className={cn('rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition sm:text-sm', cause === k ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>{CAUSE[k].l}</button>
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Slider label="pH" value={pH} min={6.95} max={7.55} step={0.01} onChange={setPh} hint={pH < 7.35 ? 'Acidemia' : pH > 7.45 ? 'Alkalemia' : 'Normal range'} />
          <Slider label="PaCO2" value={pco2} min={20} max={120} unit=" mmHg" onChange={setPco2} hint={hyper ? 'Hypercapnia' : 'Not raised'} />
          <Segmented label="Consciousness" value={mind} onChange={setMind} options={[{ v: 'alert', l: 'Alert' }, { v: 'drowsy', l: 'Drowsy, rousable' }, { v: 'coma', l: 'Coma' }]} />
          {infant && <Slider label="Weight" value={kg} min={2} max={12} step={0.5} unit=" kg" onChange={setKg} />}
          <div>
            <div className="mb-1 text-sm font-medium">Reasons a mask may fail</div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {(Object.keys(STOPS) as StopId[]).map((k) => <Toggle key={k} label={STOPS[k].l} hint={STOPS[k].hard ? 'absolute' : 'relative'} on={stops[k]} onChange={(v) => setStops((s) => ({ ...s, [k]: v }))} />)}
            </div>
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <Verdict tone={tone} title={title}>
            <p>{why}</p>
            <p className="mt-1"><b>How:</b> {start}</p>
            {soft.length > 0 && !hard.length && !comaHard && <p className="mt-1"><b>Relative contraindication:</b> {soft.join(', ')}. Only where intubation is immediately available.</p>}
          </Verdict>
          <Cite ids={ids} />
          <div className="space-y-1.5 rounded-xl border p-3">
            <div className="text-sm font-semibold">Recommendation for this patient</div>
            <Lane l="High flow" r={hf} /><Lane l="CPAP" r={C.cp} /><Lane l="Bilevel" r={ni} />
            <div className="flex justify-between text-[10px] text-muted-foreground"><span>against</span><span>for</span></div>
          </div>
          <Note tone="info" title="When to judge it">{check}</Note>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── ROX tracker */
type Hr = 2 | 6 | 12;
const HRS: Hr[] = [2, 6, 12];
interface RoxPt { s: number; f: number; r: number }
type RoxId = 'win' | 'grey' | 'fail' | 'trick';
const ROXP: Record<RoxId, { l: string; t: string; v: Record<Hr, RoxPt> }> = {
  win: { l: 'Settling', t: 'Pneumonia on 50 L/min: rate and FiO2 both falling.', v: { 2: { s: 93, f: 0.6, r: 30 }, 6: { s: 94, f: 0.5, r: 27 }, 12: { s: 95, f: 0.4, r: 24 } } },
  grey: { l: 'Grey zone', t: 'Holding, not improving.', v: { 2: { s: 92, f: 0.7, r: 31 }, 6: { s: 92, f: 0.7, r: 31 }, 12: { s: 93, f: 0.7, r: 30 } } },
  fail: { l: 'Failing', t: 'The saturation is held only by turning up the oxygen.', v: { 2: { s: 92, f: 0.7, r: 32 }, 6: { s: 92, f: 0.85, r: 34 }, 12: { s: 91, f: 1, r: 36 } } },
  trick: { l: 'Tiring', t: 'ROX rises at 12 h because the rate falls. Look at the patient before you believe it.', v: { 2: { s: 91, f: 0.8, r: 36 }, 6: { s: 91, f: 0.9, r: 38 }, 12: { s: 90, f: 0.9, r: 20 } } },
};
function RoxTracker() {
  const [v, setV] = useState(ROXP.fail.v);
  const [pre, setPre] = useState<RoxId | null>('fail');
  const [upto, setUpto] = useState<'2' | '6' | '12'>('12');
  const last = Number(upto) as Hr;
  const set = (h: Hr, p: Partial<RoxPt>) => { setV((o) => ({ ...o, [h]: { ...o[h], ...p } })); setPre(null); };
  const hrs = HRS.filter((h) => h <= last);
  const val = (h: Hr) => G.rox(v[h].s, v[h].f, v[h].r);
  const cur = val(last), band = G.roxBand(cur, last);
  const prev = hrs.length > 1 ? val(hrs[hrs.length - 2]) : null;
  const falling = prev !== null && cur < prev - 0.15;
  const rateDrop = hrs.length > 1 && v[hrs[hrs.length - 2]].r - v[last].r >= 10 && v[last].f >= v[hrs[hrs.length - 2]].f - 0.05;
  const Y = 12;
  const col = { ok: GREEN, grey: AMBER, fail: RED };
  const res: { tone: Tone; t: string; b: string } = rateDrop ? { tone: 'stop', t: `ROX ${n2(cur)}, but the rate fell by ${v[hrs[hrs.length - 2]].r - v[last].r} with no less oxygen`, b: 'That pattern is fatigue until proven otherwise. Check consciousness, chest movement and PaCO2 now.' }
    : band === 'ok' ? { tone: 'ok', t: `ROX ${n2(cur)} at ${last} h: low risk of intubation`, b: `At or above 4.88. ${last < 12 ? 'Measure again at the next time point.' : 'Wean FiO2 first, then flow.'}${falling ? ' It is falling, so shorten the interval.' : ''}` }
      : band === 'grey' ? { tone: 'warn', t: `ROX ${n2(cur)} at ${last} h: undecided`, b: `Between ${G.ROX_FAIL[last]} and 4.88 the index does not settle it. Repeat it, and look at effort and trend${falling ? '; it is falling, so get ready to intubate' : ''}.` }
        : { tone: 'stop', t: `ROX ${n2(cur)} at ${last} h: predicts failure`, b: `Below ${G.ROX_FAIL[last]}. Bring the intubation decision forward: late intubation after failed high flow is the harm to avoid.` };
  return (
    <Frame id="rox-tracker" title="ROX tracker: is high flow working?" sub="(SpO2 / FiO2) divided by respiratory rate, read against thresholds that rise with time." src={['gx-rox2019', 'gx-ats2026']}>
      <Chips label="Courses" active={pre} onPick={(k) => { setV(ROXP[k].v); setPre(k); setUpto('12'); }} items={(Object.keys(ROXP) as RoxId[]).map((k) => ({ v: k, l: ROXP[k].l }))} />
      {pre && <p className="mt-2 text-sm text-muted-foreground">{ROXP[pre].t}</p>}
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <Plot x={[0, 13]} y={[0, Y]} xTicks={[0, 2, 6, 12]} yTicks={[0, 2, 4, 6, 8, 10, 12]} xLabel="Hours on high flow" yLabel="ROX index" title={`ROX trend: ${hrs.map((h) => `${n2(val(h))} at ${h} h`).join(', ')}`}>
            {(sx, sy) => {
              const f: [number, number][] = [[0, 2.85], [2, 2.85], [6, 3.47], [12, 3.85], [13, 3.85]];
              return (
                <>
                  <rect x={sx(0)} y={sy(Y)} width={sx(13) - sx(0)} height={sy(4.88) - sy(Y)} fill={GREEN} fillOpacity={0.13} />
                  <path d={`${pathOf(f, sx, sy)} L${sx(13)},${sy(4.88)} L${sx(0)},${sy(4.88)}Z`} fill={AMBER} fillOpacity={0.16} />
                  <path d={`${pathOf(f, sx, sy)} L${sx(13)},${sy(0)} L${sx(0)},${sy(0)}Z`} fill={RED} fillOpacity={0.16} />
                  <text x={sx(0.2)} y={sy(4.88) - 4} fontSize={10} fill="currentColor">4.88</text>
                  {HRS.map((h) => <text key={h} x={sx(h)} y={sy(G.ROX_FAIL[h]) + 13} textAnchor="middle" fontSize={10} fill="currentColor">{G.ROX_FAIL[h]}</text>)}
                  <path d={pathOf(hrs.map((h): [number, number] => [h, Math.min(Y, val(h))]), sx, sy)} fill="none" stroke="currentColor" strokeWidth={2} />
                  {hrs.map((h) => (
                    <g key={h}>
                      <circle cx={sx(h)} cy={sy(Math.min(Y, val(h)))} r={7} fill={col[G.roxBand(val(h), h)]} stroke="hsl(var(--background))" strokeWidth={2} />
                      <text x={sx(h)} y={Math.max(14, sy(Math.min(Y, val(h))) - 11)} textAnchor="middle" fontSize={12} fontWeight={700} fill="currentColor">{n1(val(h))}</text>
                    </g>
                  ))}
                </>
              );
            }}
          </Plot>
          <div className="mt-2 rounded-xl bg-muted/60 p-3 font-mono text-xs">({v[last].s} / {n2(v[last].f)}) / {v[last].r} = {n0(v[last].s / v[last].f)} / {v[last].r} = <b>{n2(cur)}</b></div>
          <div className="mt-3"><Verdict tone={res.tone} title={res.t}>{res.b}</Verdict></div>
        </div>
        <div className="min-w-0 space-y-3">
          <Segmented label="Time reached" value={upto} onChange={setUpto} options={[{ v: '2', l: '2 h' }, { v: '6', l: '6 h' }, { v: '12', l: '12 h' }]} />
          {hrs.map((h) => (
            <div key={h} className="rounded-xl border p-3">
              <div className="mb-1 flex items-center justify-between text-sm font-semibold"><span>{h} hours</span><span className="tabular-nums" style={{ color: col[G.roxBand(val(h), h)] }}>ROX {n2(val(h))}</span></div>
              <div className="grid gap-2 sm:grid-cols-3">
                <Slider label="SpO2" value={v[h].s} min={75} max={100} unit="%" onChange={(x) => set(h, { s: x })} />
                <Slider label="FiO2" value={v[h].f} min={0.21} max={1} step={0.01} onChange={(x) => set(h, { f: x })} />
                <Slider label="Rate" value={v[h].r} min={8} max={60} onChange={(x) => set(h, { r: x })} />
              </div>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">Derived in adults with pneumonia. SpO2 cannot pass 100%, so excess FiO2 makes the index look worse than the lung: titrate FiO2 to the target before you score.</p>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── bilevel titrator */
interface NivState { lung: G.NivLung; ipap: number; epap: number; rr: number; leak: number; fio2: number; kg: number; hr: number; gcs: number }
const NIV0: Record<G.NivLung, NivState> = {
  copd: { lung: 'copd', ipap: 10, epap: 4, rr: 26, leak: 15, fio2: 0.28, kg: 65, hr: 112, gcs: 14 },
  ohs: { lung: 'ohs', ipap: 12, epap: 5, rr: 22, leak: 15, fio2: 0.35, kg: 70, hr: 98, gcs: 14 },
  edema: { lung: 'edema', ipap: 10, epap: 5, rr: 32, leak: 10, fio2: 0.5, kg: 70, hr: 124, gcs: 15 },
  nmd: { lung: 'nmd', ipap: 8, epap: 4, rr: 26, leak: 20, fio2: 0.25, kg: 55, hr: 104, gcs: 15 },
};
type Trouble = 'co2' | 'o2' | 'leak' | 'sync';
const FIX: Record<Trouble, { l: string; steps: string[]; act: string }> = {
  co2: { l: 'CO2 stays high', steps: ['Check leak and synchrony first: lost pressure ventilates nobody.', 'Raise IPAP by 2-4 cmH2O every 5-10 minutes (EPAP unchanged) towards 6-8 mL/kg, peak 30 or less.', 'Lower FiO2 if SpO2 is above 92%.', 'Add a backup rate.'], act: 'Raise IPAP by 4' },
  o2: { l: 'Oxygen stays low', steps: ['Raise EPAP by 2 and IPAP by 2, so pressure support stays the same and lung is recruited.', 'Then raise FiO2.', 'Look for the reason: secretions, pneumothorax, wrong diagnosis.'], act: 'Raise EPAP and IPAP by 2' },
  leak: { l: 'Large leak', steps: ['Refit, then change the size or type of mask. Do not only tighten the straps.', 'Lower the peak pressure if the mask lifts off.', 'Leak causes auto-triggering and predicts failure.'], act: 'Refit the mask' },
  sync: { l: 'Fighting the ventilator', steps: ['Look for leak first.', 'In COPD, efforts that do not trigger mean intrinsic PEEP: bring EPAP up towards it.', 'Shorten inspiratory time if the patient is exhaling against pressure.', 'Treat pain and fear; coach the breathing.'], act: 'Raise EPAP by 2' },
};
function NivTitrator() {
  const [s, setS] = useState<NivState>(NIV0.copd);
  const [tr, setTr] = useState<Trouble>('co2');
  const set = (p: Partial<NivState>) => setS((o) => { const n = { ...o, ...p }; if (p.epap !== undefined && n.ipap < n.epap) n.ipap = n.epap; if (p.ipap !== undefined && n.epap > n.ipap) n.epap = n.ipap; return n; });
  const L = G.NIV_LUNG[s.lung];
  const now = G.niv(s);
  const start = G.niv({ ...s, ipap: 4, epap: 4, leak: 0 });
  const at = (m: number) => now.paco2 + (start.paco2 - now.paco2) * Math.exp(-m / 45);
  const p1 = at(60), pH1 = G.clamp(G.phOf(p1, L.hco3), 6.9, 7.7), pH0 = start.pH;
  const pf = now.pao2 / s.fio2;
  const h = G.hacor({ hr: s.hr, pH: pH1, gcs: s.gcs, pf, rr: s.rr });
  const tgt: [number, number] = s.lung === 'edema' ? [94, 98] : [88, 92];
  const sp = now.sat * 100;
  const wave = G.nivWave(s.ipap, s.epap, s.rr);
  const T2 = 120 / G.clamp(s.rr, 6, 40);
  const co2max = Math.max(80, Math.ceil(Math.max(start.paco2, now.paco2) / 20) * 20);
  const hyperc = L.hco3 > 26;
  const goals: { ok: boolean; t: string }[] = [
    { ok: now.vtKg >= 6 && now.vtKg <= 8.05, t: `Tidal volume 6-8 mL/kg: now ${n1(now.vtKg)}` },
    { ok: s.ipap <= 30, t: `Peak pressure 30 cmH2O or less: ${s.ipap}` },
    hyperc ? { ok: pH1 > pH0 + 0.02, t: `pH rising at 1 hour: ${n2(pH0)} to ${n2(pH1)}` } : { ok: s.epap >= 5, t: `EPAP does the work in edema: ${s.epap} cmH2O` },
    { ok: sp >= tgt[0] - 0.5 && sp <= tgt[1] + 0.5, t: `SpO2 ${tgt[0]}-${tgt[1]}%: now ${n0(sp)}%${sp > tgt[1] + 0.5 ? ', turn FiO2 down' : ''}` },
    { ok: s.leak <= 25, t: `Leak controlled: ${s.leak}% lost` },
  ];
  const met = goals.filter((g) => g.ok).length;
  const act = () => {
    if (tr === 'co2') set({ ipap: Math.min(30, s.ipap + 4) });
    else if (tr === 'o2') setS((o) => ({ ...o, epap: Math.min(15, o.epap + 2), ipap: Math.min(30, Math.max(o.ipap + 2, Math.min(15, o.epap + 2))) }));
    else if (tr === 'leak') set({ leak: Math.max(5, s.leak - 20) });
    else set({ epap: Math.min(15, s.epap + 2) });
  };
  const alarms = [
    ...(now.wasted > 2 ? [`EPAP ${s.epap} is below an intrinsic PEEP of ${L.autopeep}: effort is wasted before the ventilator triggers.`] : []),
    ...(s.leak > 25 ? [`${s.leak}% of the support escapes at the mask.`] : []),
    ...(now.vtKg > 8.05 ? [`Tidal volume ${n1(now.vtKg)} mL/kg: more support than needed.`] : []),
    ...(now.pH > 7.45 && L.hco3 > 28 ? [`Heading for pH ${n2(now.pH)}: chronic CO2 is being cleared too fast and the retained bicarbonate is left behind.`] : []),
    ...(now.ps < 4 && hyperc ? ['Pressure support under 4 cmH2O is close to plain CPAP: it moves little CO2.'] : []),
  ];
  return (
    <Frame id="niv-titrator" title="Bilevel titrator: turn the knobs, read the gas" sub="IPAP minus EPAP moves CO2. EPAP opens lung and offsets intrinsic PEEP." src={['gx-niv2024', 'gx-btsics2016', 'gx-nhsniv', 'gx-hacor2017', 'gx-hacor2022']}>
      <Segmented label="Patient" value={s.lung} onChange={(k) => setS(NIV0[k])} options={(Object.keys(G.NIV_LUNG) as G.NivLung[]).map((k) => ({ v: k, l: G.NIV_LUNG[k].name }))} />
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <Plot h={200} x={[0, T2]} y={[0, 35]} xTicks={[0, 0.25, 0.5, 0.75, 1].map((k) => G.round(k * T2, 1))} yTicks={[0, 10, 20, 30]} xLabel="Time, s" yLabel="Mask pressure, cmH2O" title={`Two breaths at IPAP ${s.ipap} over EPAP ${s.epap}`}>
            {(sx, sy) => (
              <>
                <rect x={sx(0)} y={sy(s.ipap)} width={sx(T2) - sx(0)} height={Math.max(0, sy(s.epap) - sy(s.ipap))} fill={VIOLET} fillOpacity={0.1} />
                <path d={`${pathOf(wave, sx, sy)} L${sx(T2)},${sy(0)} L${sx(0)},${sy(0)}Z`} fill={BLUE} fillOpacity={0.15} />
                <path d={pathOf(wave, sx, sy)} fill="none" stroke={BLUE} strokeWidth={2.5} />
                {L.autopeep > 0 && <g><line x1={sx(0)} x2={sx(T2)} y1={sy(L.autopeep)} y2={sy(L.autopeep)} stroke={AMBER} strokeDasharray="5 4" /><text x={sx(T2) - 2} y={sy(L.autopeep) - 3} textAnchor="end" fontSize={9} fill="currentColor">intrinsic PEEP {L.autopeep}</text></g>}
                <text x={sx(T2 * 0.35)} y={sy(s.ipap) - 5} textAnchor="middle" fontSize={11} fontWeight={700} fill="currentColor">IPAP {s.ipap}, EPAP {s.epap}, support {now.ps}</text>
              </>
            )}
          </Plot>
          <Plot h={190} x={[0, 240]} y={[20, co2max]} xTicks={[0, 60, 120, 180, 240]} yTicks={[20, 40, 60, 80, 100, 120].filter((y) => y <= co2max)} xLabel="Minutes at these settings" yLabel="PaCO2, mmHg" title={`PaCO2 trend from ${n0(start.paco2)} to ${n0(at(240))} mmHg`}>
            {(sx, sy) => (
              <>
                <rect x={sx(0)} y={sy(45)} width={sx(240) - sx(0)} height={sy(35) - sy(45)} fill={GREEN} fillOpacity={0.12} />
                <path d={pathOf(Array.from({ length: 49 }, (_, k): [number, number] => [k * 5, G.clamp(at(k * 5), 20, co2max)]), sx, sy)} fill="none" stroke={RED} strokeWidth={2.5} />
                <line x1={sx(60)} x2={sx(60)} y1={sy(20)} y2={sy(co2max)} stroke="currentColor" strokeOpacity={0.5} strokeDasharray="4 3" />
                <circle cx={sx(60)} cy={sy(G.clamp(p1, 20, co2max))} r={5} fill={RED} />
                <text x={sx(64)} y={sy(G.clamp(p1, 20, co2max)) - 7} fontSize={11} fontWeight={700} fill="currentColor">1 h gas: PaCO2 {n0(p1)}, pH {n2(pH1)}</text>
              </>
            )}
          </Plot>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Stat label="Tidal volume" value={`${n0(now.vt)} mL`} tone={now.vtKg > 8.05 || now.vtKg < 6 ? AMBER : GREEN} />
            <Stat label="SpO2" value={`${n0(sp)}%`} tone={sp < tgt[0] - 0.5 ? RED : sp > tgt[1] + 0.5 ? AMBER : GREEN} />
            <Stat label="PaO2/FiO2" value={n0(pf)} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Single-compartment teaching model: it shows direction and rough size, not a forecast.</p>
        </div>
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Slider label="IPAP" value={s.ipap} min={4} max={35} unit=" cmH2O" onChange={(v) => set({ ipap: v })} />
            <Slider label="EPAP" value={s.epap} min={3} max={15} unit=" cmH2O" onChange={(v) => set({ epap: v })} />
            <Slider label="Respiratory rate" value={s.rr} min={8} max={40} unit="/min" onChange={(v) => set({ rr: v })} />
            <Slider label="FiO2" value={s.fio2} min={0.21} max={1} step={0.01} onChange={(v) => set({ fio2: v })} />
            <Slider label="Mask leak" value={s.leak} min={0} max={60} step={5} unit="%" onChange={(v) => set({ leak: v })} />
            <Slider label="Ideal body weight" value={s.kg} min={40} max={95} unit=" kg" onChange={(v) => set({ kg: v })} />
          </div>
          <Verdict tone={met === goals.length ? 'ok' : met >= 3 ? 'warn' : 'stop'} title={met === goals.length ? 'All targets met: hold and recheck the gas' : `${met} of ${goals.length} targets met`}>
            <ul className="space-y-0.5">{goals.map((g) => <li key={g.t} className="flex gap-1.5"><span aria-hidden>{g.ok ? '✓' : '○'}</span><span>{g.t}<span className="sr-only">{g.ok ? ' (met)' : ' (not met)'}</span></span></li>)}</ul>
          </Verdict>
          {alarms.length > 0 && <Note tone="warn" title="What the model sees"><ul className="list-disc pl-4">{alarms.map((x) => <li key={x}>{x}</li>)}</ul></Note>}
          <div className="rounded-xl border p-3">
            <Segmented label="Trouble" value={tr} onChange={setTr} options={(Object.keys(FIX) as Trouble[]).map((k) => ({ v: k, l: FIX[k].l }))} />
            <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-sm">{FIX[tr].steps.map((x) => <li key={x}>{x}</li>)}</ol>
            <div className="mt-2"><Button variant="outline" onClick={act}>{FIX[tr].act}</Button></div>
          </div>
          <div className="rounded-xl border p-3">
            <div className="flex items-baseline justify-between text-sm font-semibold"><span>HACOR at 1 hour</span><span className="text-xl tabular-nums" style={{ color: h.total > 5 ? RED : GREEN }}>{h.total} / 25</span></div>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <Slider label="Heart rate" value={s.hr} min={50} max={180} onChange={(v) => set({ hr: v })} />
              <Slider label="GCS" value={s.gcs} min={3} max={15} onChange={(v) => set({ gcs: v })} />
            </div>
            <ul className="mt-2 grid gap-x-4 text-xs sm:grid-cols-2">{h.parts.map((p) => <li key={p.k} className="flex justify-between border-b py-0.5"><span>{p.k}</span><b className="tabular-nums">{p.v}</b></li>)}</ul>
            <p className="mt-2 text-sm">{h.total > 5 ? 'Above 5: over 80% failed in the hypoxemic patients it was derived in. Plan intubation now; those tubed within 12 hours did better than those tubed later.' : '5 or below: continue, and score again after each change.'}{hyperc && ' The score was derived in hypoxemic failure; in hypercapnic patients let the pH trend lead.'}</p>
          </div>
        </div>
      </div>
    </Frame>
  );
}

export const TOOLS_GAS: Record<string, () => ReactElement> = {
  'alveolar-gas': () => <AlveolarGas />,
  'vq-lab': () => <VqLab />,
  'odc': () => <OdcTool />,
  'abg-engine': () => <AbgEngine />,
  'abg-drill': () => <AbgDrill />,
  'vbg-convert': () => <VbgConvert />,
  'o2-device': () => <O2Device />,
  'support-picker': () => <SupportPicker />,
  'rox-tracker': () => <RoxTracker />,
  'niv-titrator': () => <NivTitrator />,
};
