import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useProgress } from '@/store/progress';
import { topicMastery } from '@/lib/mastery';
import { PILLARS, PILLAR_ORDER as ORDER, TOPICS } from '@/content/topics';
import { QUESTIONS } from '@/content/questions';
import { CASES } from '@/content/cases';
import { NOTES } from '@/content/notes';
import { Card } from '@/components/ui/Card';
import { Ring } from '@/components/ui/Ring';
import { TopicIcon } from '@/components/ui/TopicIcon';

const CHANGED: string[] = [
  'ATS 2026 noninvasive support guideline: high flow over standard oxygen for new hypoxemic failure, facemask NIV for hypercapnic failure, and high flow as a stand-in for NIV only when acidemia is mild.',
  'Surviving Sepsis Campaign 2026: antimicrobials within 1 hour for shock or likely sepsis, source control ideally within 6 hours, a MAP goal of 60-65 mmHg from age 65, and SOFA-2 for organ failure.',
  'The 2024 global definition of ARDS counts patients on high flow of 30 L/min or more and accepts SpO2/FiO2; the 2024 ATS and SCCM guidelines suggest corticosteroids.',
  'GINA 2026 grades attacks in four classes with an oxygen target of 92-95%; GOLD 2026 treats one moderate COPD exacerbation as reason to step up treatment.',
  'ATS 2025 pneumonia guideline: 3 to 4 days of antibiotics when a nonsevere case is stable, steroids only in severe disease without influenza.',
  'TB 2025: 4-month regimens for adults, adolescents and children with nonsevere disease, and 26-week BPaLM for rifampin-resistant TB. TB infection starts with 3HP, 4R or 3HR.',
  'Pulmonary hypertension starts at a mean pressure above 20 mmHg; the 2026 ERS update recommends adding sotatercept when risk stays above low.',
  'Pleura: BTS 2023 treats pneumothorax by symptoms and risk, not size; 2026 IDSA/PIDS guidance uses small tubes with fibrinolytics for childhood empyema.',
  'Children: nirsevimab or clesrovimab for every infant under 8 months in season, the 2025 AAP pulse oximetry screen, the 2025 European RDS consensus, and PROSpect (2026), which found no gain from prone or oscillator ventilation in pediatric ARDS.',
];

export default function Home() {
  const p = useProgress();
  const ms = TOPICS.map((t) => ({ t, v: topicMastery(t.id, p) }));
  const overall = ms.reduce((a, m) => a + m.v, 0) / ms.length;
  const right = Object.entries(p.answers).filter(([, v]) => v).length;
  const next = ms.find((m) => m.v < 0.7)?.t ?? TOPICS[0];

  return (
    <div className="space-y-6">
      <Card className="relative overflow-hidden p-5 sm:p-7">
        <div className="absolute -right-12 -top-12 h-52 w-52 rounded-full bg-primary/10" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold tracking-tight">Pulmonary Critical Master</h1>
            <p className="mt-2 max-w-xl text-muted-foreground">Lungs and critical care, from the blood gas to the ICU bed: read gases step by step, mix ventilation and perfusion, run a ventilator and fix asynchrony, follow the ARDSNet protocol, steer an ECMO circuit, grade asthma and COPD attacks, choose antibiotics for pneumonia and TB, work up suspected PE, read a right heart catheter, scan the pleura, move a shocked patient around the Guyton curves, and treat bronchiolitis, croup and newborn lung disease. Every number links to its source.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to={`/learn/${next.id}`} className="inline-flex items-center gap-1 rounded-xl bg-primary px-4 py-2 font-medium text-primary-foreground">{overall > 0 ? 'Continue' : 'Start'}: {next.name} <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/practice" className="inline-flex items-center gap-1 rounded-xl border px-4 py-2 font-medium">Quiz me</Link>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Ring value={overall} size={96} stroke={9} label={`Mastery ${Math.round(overall * 100)}%`} />
            <div className="text-sm text-muted-foreground"><div className="font-semibold text-foreground">Mastery</div>{right}/{QUESTIONS.length} questions<br />{Object.values(p.cases).filter(Boolean).length}/{CASES.length} cases</div>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {ORDER.map((pid) => {
          const pl = PILLARS[pid];
          return (
            <Card key={pid} className="min-w-0 p-4">
              <div className="mb-3 flex items-baseline justify-between gap-4">
                <h2 className="shrink-0 font-semibold" style={{ color: `hsl(${pl.hue} 60% 42%)` }}>{pl.name}</h2>
                <span className="text-right text-xs text-muted-foreground">{pl.blurb}</span>
              </div>
              <div className="grid grid-cols-1 gap-1">
                {ms.filter((m) => m.t.pillar === pid).map(({ t, v }) => (
                  <Link key={t.id} to={`/learn/${t.id}`} className="flex min-w-0 items-center gap-3 rounded-xl p-1.5 hover:bg-muted">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `hsl(${t.hue} 70% 50% / .15)` }}><TopicIcon name={t.icon} className="h-5 w-5" style={{ color: `hsl(${t.hue} 65% 40%)` }} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{t.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{t.oneLiner}</span>
                    </span>
                    <Ring value={v} size={34} stroke={4} color={`hsl(${t.hue} 65% 45%)`} label={`${t.name} ${Math.round(v * 100)}%`} />
                  </Link>
                ))}
                {pid === 'ventilator' && NOTES.map((n) => (
                  <Link key={n.id} to={`/learn/${n.id}`} className="flex min-w-0 items-center gap-3 rounded-xl p-1.5 hover:bg-muted">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `hsl(${n.hue} 70% 50% / .15)` }}><TopicIcon name={n.icon} className="h-5 w-5" style={{ color: `hsl(${n.hue} 65% 40%)` }} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{n.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">Guideline links and the author's notes</span>
                    </span>
                  </Link>
                ))}
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="p-4">
        <h2 className="mb-3 font-semibold">What changed lately</h2>
        <ul className="grid gap-2 text-sm md:grid-cols-2">{CHANGED.map((c) => <li key={c} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{c}</li>)}</ul>
        <Link to="/sources" className="mt-3 inline-flex items-center gap-1 text-sm text-primary">Sources and what was checked <ArrowRight className="h-3 w-3" /></Link>
      </Card>
    </div>
  );
}
