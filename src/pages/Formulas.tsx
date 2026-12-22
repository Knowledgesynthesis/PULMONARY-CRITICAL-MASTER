import { useEffect } from 'react';
import { Cite } from '@/components/ui/Cite';
import { TOOLS } from '@/components/tools';
import { useProgress } from '@/store/progress';

interface F { name: string; formula: string; example: string; note?: string }
const GROUPS: { title: string; src: string[]; items: F[] }[] = [
  { title: 'Gas exchange', src: ['gx-litfl-aa', 'gx-breathe2015', 'gx-rox2019', 'ar-berlin', 'ar-global'], items: [
    { name: 'Alveolar oxygen', formula: 'PAO2 = FiO2 x (Patm - 47) - PaCO2 / 0.8', example: 'Room air at sea level, PaCO2 40: 150 - 50 = 100 mmHg' },
    { name: 'A-a gradient', formula: 'PAO2 - PaO2; expected for age = age / 4 + 4', example: 'PaO2 60 with PAO2 100: 40 mmHg; expected at 60 years: 19 mmHg', note: 'Compare with the age value on room air only; the gradient widens as FiO2 rises.' },
    { name: 'Arterial oxygen content', formula: 'CaO2 (mL/dL) = 1.34 x Hb x SaO2 + 0.003 x PaO2', example: 'Hb 15, SaO2 0.98, PaO2 95: 19.7 + 0.3 = 20.0 mL/dL' },
    { name: 'P/F and S/F ratio', formula: 'PaO2 / FiO2; SpO2 / FiO2 (only when SpO2 is 97% or less)', example: 'PaO2 80 on FiO2 0.6: 133 mmHg, moderate ARDS range' },
    { name: 'ROX index', formula: '(SpO2 / FiO2) / respiratory rate, on high flow', example: 'SpO2 92, FiO2 0.5, rate 30: 6.1', note: '4.88 or more at 2, 6 or 12 h: low risk of intubation.' },
  ] },
  { title: 'Acid-base', src: ['gx-kid2022', 'gx-msd-ab', 'gx-ag2025', 'gx-osm2019'], items: [
    { name: 'Henderson check', formula: '[H+] (nmol/L) = 24 x PaCO2 / HCO3; pH = 9 - log10[H+]', example: 'pH 7.28, PaCO2 68: [H+] 52.5, so HCO3 must be 31' },
    { name: 'Winter', formula: 'expected PaCO2 = 1.5 x HCO3 + 8 ± 2', example: 'HCO3 12: 24-28 mmHg' },
    { name: 'Metabolic alkalosis', formula: 'expected PaCO2 = 0.7 x HCO3 + 20 ± 5', example: 'HCO3 40: 43-53 mmHg' },
    { name: 'Respiratory disorders', formula: 'HCO3 per 10 mmHg PaCO2: acidosis +1 acute, +3.5 to 4 chronic; alkalosis -2 acute, -4 chronic', example: 'PaCO2 60, acute: HCO3 26 mmol/L' },
    { name: 'Corrected anion gap', formula: 'Na - Cl - HCO3 + 2.5 x (4 - albumin in g/dL)', example: 'Na 138, Cl 109, HCO3 16, albumin 1.8: 13 + 5.5 = 18.5' },
  ] },
  { title: 'Ventilator', src: ['vt-arma', 'vt-walter2018', 'vt-amato2015', 'vt-paco2', 'vt-yang1991'], items: [
    { name: 'Predicted body weight', formula: 'male 50 + 0.91 x (cm - 152.4); female 45.5 + 0.91 x (cm - 152.4)', example: 'Man, 175 cm: 70.6 kg, so 6 mL/kg = 423 mL' },
    { name: 'Driving pressure', formula: 'plateau - total PEEP', example: '25 - 10 = 15 cm H2O' },
    { name: 'Static compliance', formula: 'tidal volume / driving pressure', example: '420 mL / 15 = 28 mL/cm H2O' },
    { name: 'Airway resistance', formula: '(peak - plateau) / flow in L/s, square flow', example: '(40 - 25) / 1 L/s = 15 cm H2O/L/s' },
    { name: 'New rate for a PaCO2 goal', formula: 'rate x PaCO2 / goal PaCO2', example: '20 x 60 / 45 = 27 breaths/min', note: 'Holds when tidal volume and dead space stay the same. Check for auto-PEEP.' },
    { name: 'RSBI', formula: 'respiratory rate / tidal volume in L', example: '25 / 0.4 = 63 (below 105 favors success)' },
  ] },
  { title: 'Heart and lung vessels', src: ['ic-hemo-card', 'ic-ssc2026', 'pe-wsphdef', 'pe-adjust'], items: [
    { name: 'Mean arterial pressure', formula: 'diastolic + (systolic - diastolic) / 3', example: '90/50 mmHg: 63 mmHg' },
    { name: 'Systemic vascular resistance', formula: '(MAP - CVP) x 80 / cardiac output', example: '(75 - 10) x 80 / 5 = 1040 dyn.s/cm5' },
    { name: 'Pulmonary vascular resistance', formula: '(mean PAP - wedge) / cardiac output, Wood units', example: '(45 - 10) / 5 = 7 WU (above 2 is abnormal)' },
    { name: 'Age-adjusted D-dimer', formula: 'over 50 years: age x 10 µg/L FEU', example: '72 years: 720 µg/L', note: 'For a low or intermediate probability of PE.' },
    { name: 'Sepsis fluid', formula: 'at least 30 mL/kg crystalloid in the first 3 h', example: '70 kg: 2100 mL', note: 'BMI above 30: use adjusted or ideal weight.' },
  ] },
  { title: 'Pleural fluid', src: ['pl-light72', 'pl-porcel'], items: [
    { name: 'Light criteria', formula: 'exudate if fluid/serum protein > 0.5, or fluid/serum LDH > 0.6, or fluid LDH > 2/3 of the upper limit of normal', example: 'Protein 3.6 / 6.0 = 0.6: exudate' },
    { name: 'Albumin gradient', formula: 'serum albumin - fluid albumin', example: '3.4 - 1.9 = 1.5 g/dL: above 1.2, so a transudate that Light mislabeled' },
  ] },
  { title: 'Children', src: ['pd-palicc2', 'pd-chemm-pals', 'pd-afp-croup2026', 'pd-paris2018', 'pd-curosurf', 'pd-aafp-rsv2026'], items: [
    { name: 'Oxygenation index', formula: 'mean airway pressure x FiO2 x 100 / PaO2 (OSI uses SpO2)', example: '15 x 0.6 x 100 / 60 = 15 (16 or more is severe)' },
    { name: 'Hypotension, 1-10 years', formula: 'systolic below 70 + 2 x age', example: '4 years: below 78 mmHg' },
    { name: 'Dexamethasone for croup', formula: '0.6 mg/kg once (max 12 mg)', example: '12 kg: 7.2 mg', note: 'Some sources allow 16 mg; Australian centers use 0.15 mg/kg for mild to moderate croup.' },
    { name: 'High flow in infants', formula: '2 L/kg/min', example: '6 kg: 12 L/min' },
    { name: 'Poractant alfa', formula: 'first dose 200 mg/kg = 2.5 mL/kg', example: '1.2 kg: 240 mg = 3 mL' },
    { name: 'Nirsevimab', formula: '50 mg below 5 kg, 100 mg from 5 kg (first season)', example: '4.2 kg: 50 mg IM' },
  ] },
];

const CALCS: string[] = ['abg-engine', 'alveolar-gas', 'rox-tracker', 'vent-setup', 'gas-adjust', 'oxygenation-index', 'pressor-lab', 'lights-lab', 'westley'];

export default function Formulas() {
  const visit = useProgress((s) => s.visit);
  useEffect(() => visit('formulas'), [visit]);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Formulas</h1>
        <p className="mt-1 text-muted-foreground">The bedside formulas, each with a worked example. Calculators sit at the bottom.</p>
      </div>
      {GROUPS.map((g) => (
        <section key={g.title}>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">{g.title}</h2><Cite ids={g.src} /></div>
          <div className="overflow-hidden rounded-2xl border">
            {g.items.map((f) => (
              <div key={f.name} className="grid gap-1 border-b p-3 last:border-b-0 sm:grid-cols-[11rem_1fr]">
                <div className="text-sm font-semibold">{f.name}</div>
                <div className="space-y-0.5 text-sm">
                  <code className="block rounded bg-muted px-2 py-1 font-mono text-[13px]">{f.formula}</code>
                  <div className="text-muted-foreground">e.g. {f.example}</div>
                  {f.note && <div className="text-xs text-muted-foreground">{f.note}</div>}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Calculators</h2>
        {CALCS.map((k) => <div key={k}>{TOOLS[k]?.()}</div>)}
      </section>
    </div>
  );
}
