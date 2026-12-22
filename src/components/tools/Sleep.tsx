/* eslint-disable react-refresh/only-export-components */
import type { ReactElement, ReactNode } from 'react';
import { Tree, type TreeNode } from './Kit';

/** Why this result, and what to do next. */
function Out({ why, next, children }: { why: string; next: string[]; children?: ReactNode }) {
  return (
    <div className="space-y-2">
      <p><b>Why:</b> {why}</p>
      <div>
        <b>Next:</b>
        <ul className="mt-1 list-disc space-y-1 pl-5">{next.map((n) => <li key={n}>{n}</li>)}</ul>
      </div>
      {children}
    </div>
  );
}

/** Horizontal bars of events per hour, before and after a treatment. */
function AhiBars({ rows, max }: { rows: { l: string; v: number; hue: number }[]; max: number }) {
  return (
    <div className="space-y-1.5 rounded-lg border bg-background/60 p-2" role="img" aria-label={`Events per hour: ${rows.map((r) => `${r.l} ${r.v}`).join(', ')}`}>
      <div className="text-xs text-muted-foreground">Events per hour</div>
      {rows.map((r) => (
        <div key={r.l} className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-2 text-xs">
          <span className="min-w-0">{r.l}</span>
          <span className="h-3 overflow-hidden rounded bg-muted"><span className="block h-full rounded" style={{ width: `${Math.min(100, (r.v / max) * 100)}%`, background: `hsl(${r.hue} 65% 50%)` }} /></span>
          <span className="text-right font-semibold tabular-nums">{r.v}</span>
        </div>
      ))}
    </div>
  );
}

/* ───────────── OSA: which treatment */
const OSA_NODES: Record<string, TreeNode> = {
  age: { q: 'Who is the patient?', options: [
    { label: 'Child or adolescent', next: 'child' },
    { label: 'Adult, 15 or more events an hour', next: 'central' },
    { label: 'Adult, 5 to 14 events an hour', next: 'mild' },
    { label: 'Adult, under 5 events an hour', result: { tone: 'info', title: 'Not obstructive sleep apnea on this study', src: ['sl-icsd', 'sl-dx2017'], body: <Out why="The diagnosis needs at least 5 obstructive events an hour." next={['If this was a home test and the story is convincing, go on to polysomnography.', 'Check which hypopnea rule was used: a 4% rule can hide events that end in an arousal.', 'For snoring alone, an oral appliance is an option.']} /> } },
  ] },
  mild: { q: 'Any symptoms?', help: 'Sleepiness, fatigue, insomnia, waking up gasping, witnessed snoring or pauses', options: [
    { label: 'Yes', next: 'central' },
    { label: 'No', result: { tone: 'info', title: 'No diagnosis and no device', src: ['sl-icsd', 'sl-peppard'], body: <Out why="Between 5 and 14 events an hour, the diagnosis needs a symptom." next={['Advise on weight, sleeping position and evening alcohol.', 'Test again if symptoms appear or weight rises: a 10% gain predicts a 32% higher AHI.']} /> } },
  ] },
  central: { q: 'Are more than half of the events central?', options: [
    { label: 'Yes', result: { tone: 'warn', title: 'This is central sleep apnea', src: ['sl-csa2025'], body: <Out why="Central events make up more than half of the total, so opening the throat will not be enough." next={['Look for heart failure, opioids, stroke and altitude.', 'Use the central apnea sorter on the next topic.']} /> } },
    { label: 'No', next: 'pap' },
  ] },
  pap: { q: 'Has the patient tried CPAP?', options: [
    { label: 'Not yet', next: 'sleepy' },
    { label: 'Tried, still tired or using it little', next: 'hours' },
    { label: 'Cannot or will not use it', next: 'bmi' },
  ] },
  sleepy: { q: 'Is the patient sleepy by day?', options: [
    { label: 'Yes', result: { tone: 'ok', title: 'CPAP: strong recommendation', src: ['sl-pap2019', 'sl-ers2026', 'sl-drive'], body: <Out why="Sleepiness is the symptom that CPAP treats best. The AASM and the ERS/ESRS both recommend it strongly." next={['Start an auto-adjusting device at home if there is no major comorbidity.', 'Ask about driving and near misses. Treatment lowers crash risk; stimulants are not a substitute.', 'Review hours, leak and residual events in the first weeks.']} /> } },
    { label: 'No', result: { tone: 'info', title: 'CPAP or no treatment: decide together', src: ['sl-ers2026', 'sl-pap2019', 'sl-save', 'sl-isaacc'], body: <Out why="Without sleepiness the 2026 European guideline accepts either choice. Trials did not show fewer cardiovascular events." next={['Hypertension or poor sleep-related quality of life tips the balance towards CPAP.', 'Offer weight loss in either case.']} /> } },
  ] },
  hours: { q: 'What does the device report show?', options: [
    { label: 'Under 4 hours a night, or high leak', result: { tone: 'warn', title: 'Fix the use before anything else', src: ['sl-cmsadh', 'sl-pap2019', 'sl-surg2021'], body: <Out why="The pressure can only work while the mask is on." next={['Refit the mask, treat nasal blockage and dryness, and teach again.', 'Aim for more than 4 hours on at least 70% of nights, the Medicare standard.', 'If pressure side effects keep use low, discuss a surgical opinion (BMI under 40).']} /> } },
    { label: 'Good hours, residual events 5 or more', result: { tone: 'warn', title: 'Treatment is incomplete', src: ['sl-titr', 'sl-csa2025', 'sl-csarev'], body: <Out why="A good pressure brings events below 5 an hour." next={['Check whether the remaining events are obstructive or central.', 'Obstructive: raise the pressure or titrate in the laboratory.', 'Central and new: wait and recheck, because many clear after about 8 weeks.']} /> } },
    { label: 'Good hours, events under 5, still sleepy', result: { tone: 'info', title: 'Residual sleepiness', src: ['sl-sunosi'], body: <Out why="The airway is treated, so look elsewhere." next={['Check sleep time, sedating drugs, depression and other sleep disorders.', 'Solriamfetol is approved for this: 37.5 mg once a day, up to 150 mg. Check blood pressure first, and never combine it with an MAO inhibitor.', 'Keep CPAP going. The drug does not open the airway.']} /> } },
  ] },
  bmi: { q: 'What is the BMI?', options: [
    { label: 'Under 30', next: 'mad' },
    { label: '30 to 39', result: { tone: 'info', title: 'Tirzepatide, oral appliance or nerve stimulation', src: ['sl-surmount', 'sl-zepbound', 'sl-mad2013', 'sl-inspire', 'sl-surg2021'], body: <Out why="Obesity opens the drug route (moderate to severe OSA), and a BMI under 40 keeps device surgery possible." next={['Tirzepatide: about 20 to 24 fewer events an hour than placebo at 52 weeks. The effect takes months.', 'Mandibular device meanwhile, with a repeat sleep test in place.', 'Hypoglossal stimulation: AHI 15 to 100 and at most 25% central and mixed apneas on the Inspire label.', 'BMI of 35 or more: discuss a bariatric surgeon.']}><AhiBars max={52} rows={[{ l: 'Before (trial 1)', v: 51.5, hue: 0 }, { l: 'Tirzepatide', v: 26.2, hue: 150 }, { l: 'Placebo', v: 46.2, hue: 38 }]} /></Out> } },
    { label: '40 or more', result: { tone: 'info', title: 'Weight treatment first, and look for hypoventilation', src: ['sl-surg2021', 'sl-zepbound', 'sl-ohs2019', 'sl-inspire'], body: <Out why="Nerve stimulation is labeled up to a BMI of 40, and at this weight hypoventilation is common." next={['Discuss a bariatric surgeon.', 'Tirzepatide is approved for moderate to severe OSA with obesity.', 'Check serum bicarbonate. At 27 mmol/L or more, measure an arterial gas.']} /> } },
  ] },
  mad: { q: 'What does the patient prefer?', options: [
    { label: 'A removable device', result: { tone: 'ok', title: 'Mandibular advancement device', src: ['sl-mad2013', 'sl-mad2015'], body: <Out why="It lowers the AHI less than CPAP but is worn longer, and sleepiness improves about as much." next={['Refer to a qualified dentist for a custom, adjustable device.', 'Repeat the sleep test with the device in place.', 'Follow up for tooth and bite changes.']}><AhiBars max={26} rows={[{ l: 'Before', v: 25.6, hue: 0 }, { l: 'Oral device', v: 11.1, hue: 38 }, { l: 'CPAP', v: 4.5, hue: 150 }]} /></Out> } },
    { label: 'An implant or surgery', result: { tone: 'info', title: 'Hypoglossal nerve stimulation or sleep surgery', src: ['sl-star', 'sl-inspire', 'sl-genio', 'sl-surg2021'], body: <Out why="It moves the tongue forward with each breath, which suits patients who cannot use CPAP." next={['Inspire: AHI 15 to 100, at most 25% central and mixed apneas. Genio: AHI 15 to 65, age 22 or over.', 'A complete blockage of the upper airway rules out stimulation on the Inspire label.']}><AhiBars max={30} rows={[{ l: 'Before (median)', v: 29.3, hue: 0 }, { l: '12 months', v: 9, hue: 150 }]} /></Out> } },
  ] },
  child: { q: 'What is the situation?', options: [
    { label: 'Snores, no sleep study yet', result: { tone: 'info', title: 'Confirm before you operate', src: ['sl-aap2012', 'sl-tons2019', 'sl-down'], body: <Out why="Snoring with symptoms needs a sleep study, or a specialist if none is available." next={['Get the study before surgery if the child is under 2 or has obesity, Down syndrome, a craniofacial or neuromuscular disorder, sickle cell disease or mucopolysaccharidosis.', 'Children with Down syndrome get a study by age 4 even without symptoms.']} /> } },
    { label: 'OSA confirmed, large tonsils or adenoids', next: 'childsev' },
    { label: 'OSA persists after surgery', result: { tone: 'warn', title: 'Persistent OSA: find the level of obstruction', src: ['sl-persist', 'sl-aap2012'], body: <Out why="Up to 40% still have an AHI of 5 or more, most often with obesity, a high starting AHI or a genetic disorder." next={['CPAP, and weight loss if the child is obese.', 'Drug-induced sleep endoscopy to look for large lingual tonsils or sleep-dependent laryngomalacia.', 'Rapid maxillary expansion for a posterior crossbite.']} /> } },
  ] },
  childsev: { q: 'How severe is it?', options: [
    { label: 'Snoring or fewer than 3 events an hour', result: { tone: 'info', title: 'Surgery or watchful waiting', src: ['sl-pats', 'sl-mist'], body: <Out why="In PATS surgery did not improve attention, but symptoms, behavior and blood pressure did better, and fewer children got worse (1.3% against 13.2%)." next={['Decide with the family by symptoms.', 'A 6-week trial of nasal saline is reasonable: symptoms resolved in 41%, and a nasal steroid did no better (44%).']} /> } },
    { label: '3 to 9 events an hour', result: { tone: 'ok', title: 'Adenotonsillectomy', src: ['sl-aap2012', 'sl-chat', 'sl-tons2019'], body: <Out why="It is first line when tonsils and adenoids are large. In CHAT 79% of studies became normal, against 46% with waiting." next={['Keep the child overnight if under 3 years.', 'No codeine under 12 years. Use ibuprofen, acetaminophen or both.', 'Review symptoms afterwards, and repeat the study if they persist.']} /> } },
    { label: '10 or more, or a nadir below 80%', result: { tone: 'warn', title: 'Adenotonsillectomy with a night in hospital', src: ['sl-tons2019', 'sl-at2010', 'sl-persist'], body: <Out why="This is severe OSA in a child, with a higher risk of breathing trouble on the first night and of disease that persists." next={['Plan monitored overnight care.', 'No codeine under 12 years.', 'Repeat polysomnography after recovery.']} /> } },
  ] },
};
const OsaTreatment = () => <Tree id="osa-treatment" title="Which treatment for this patient?" sub="Answer by age, severity, symptoms, CPAP history and weight. Each result gives the reason and the size of the effect." src={['sl-pap2019', 'sl-ers2026']} start="age" nodes={OSA_NODES} />;

/* ───────────── central apnea sorter */
const CSA_NODES: Record<string, TreeNode> = {
  belts: { q: 'What do the chest and abdominal belts show during the events?', options: [
    { label: 'Effort continues', result: { tone: 'info', title: 'Obstructive events', src: ['sl-rules2012'], body: <Out why="Effort against a closed throat is obstruction, whatever the flow signal looks like." next={['Go to the treatment tool on the sleep apnea topic.']} /> } },
    { label: 'No effort, in more than half of the events', next: 'co2' },
    { label: 'Flat at first, then effort returns', result: { tone: 'info', title: 'Mixed apneas', src: ['sl-rules2012', 'sl-inspire'], body: <Out why="A mixed apnea starts without effort and ends as an obstruction." next={['Start with treatment of the obstruction, usually CPAP.', 'Count them before nerve stimulation: central plus mixed must stay at or below 25%.']} /> } },
  ] },
  co2: { q: 'Is the awake PaCO2 above 45 mmHg?', options: [
    { label: 'Yes', next: 'hyper' },
    { label: 'No', next: 'context' },
  ] },
  hyper: { q: 'Which background fits?', help: 'High PaCO2 means too little drive or too little muscle', options: [
    { label: 'Long-term opioids', result: { tone: 'warn', title: 'Opioid-related central apnea with hypoventilation', src: ['sl-icsd', 'sl-csa2025'], body: <Out why="The drug lowers the drive to breathe and disturbs its rhythm." next={['Work with the prescriber to lower the dose and to stop other sedatives.', 'If events persist: CPAP, bilevel pressure with a backup rate, or adaptive servo-ventilation.', 'Do not use bilevel pressure without a backup rate.']} /> } },
    { label: 'Muscle or nerve disease', result: { tone: 'warn', title: 'Respiratory muscle weakness', src: ['sl-nmd2023'], body: <Out why="The drive is there, but the muscles cannot deliver the breath." next={['Measure vital capacity sitting and lying, inspiratory pressure and cough flow.', 'An awake PaCO2 above 45 mmHg is already a reason for night ventilation.', 'Assist the cough if the flow is below 270 L/min.']} /> } },
    { label: 'Newborn or child, normal lungs and heart', result: { tone: 'stop', title: 'Think of congenital central hypoventilation', src: ['sl-cchs'], body: <Out why="Hypoventilation in sleep with no distress and no lung, heart or muscle disease points to a PHOX2B variant." next={['Ventilate in sleep at once, aiming for PCO2 35 to 45 mmHg and SpO2 of 95% or more.', 'Send PHOX2B testing.', 'Look for Hirschsprung disease, neural crest tumors and sinus pauses.']} /> } },
    { label: 'BMI of 30 or more', result: { tone: 'warn', title: 'Think of obesity hypoventilation', src: ['sl-ohs2019'], body: <Out why="Awake hypercapnia with obesity and sleep-disordered breathing defines the syndrome once other causes are excluded." next={['Use the obesity hypoventilation pathway below.']} /> } },
  ] },
  context: { q: 'Which background fits?', help: 'Normal or low PaCO2 means an unstable control loop', options: [
    { label: 'Heart failure', next: 'ef' },
    { label: 'New on CPAP for obstructive apnea', result: { tone: 'ok', title: 'Treatment-emergent central apnea', src: ['sl-csarev', 'sl-csa2025'], body: <Out why="CPAP removed the obstruction and uncovered an unstable control loop. It often settles after about 8 weeks." next={['Continue CPAP if the patient is comfortable, and fix leaks.', 'Recheck the device data or the study in 2 to 3 months.', 'If it persists with symptoms: adaptive servo-ventilation or bilevel pressure with a backup rate. Check the ejection fraction first.']} /> } },
    { label: 'High altitude', result: { tone: 'info', title: 'High-altitude periodic breathing', src: ['sl-icsd', 'sl-csa2025', 'sl-cdcalt'], body: <Out why="Low oxygen drives overbreathing, PaCO2 falls below the apneic threshold, and breathing cycles every 20 to 30 seconds. It is nearly universal above about 2,700 m." next={['Mild and brief: no treatment is needed.', 'Troublesome: acetazolamide 125 mg twice a day for adults, or low-flow oxygen.', 'Children: 1.25 mg/kg every 12 hours, up to 125 mg.']} /> } },
    { label: 'Opioid or ticagrelor', result: { tone: 'info', title: 'Medication-related central apnea', src: ['sl-icsd', 'sl-csarev'], body: <Out why="Both drugs are named causes. In one series 30% of patients on ticagrelor had central apnea with 15 or more events an hour." next={['Review the need for the drug with the prescriber. Never stop ticagrelor on your own after a stent.', 'If the drug must stay and symptoms continue, use the options in the AASM 2025 guideline.']} /> } },
    { label: 'None of these', result: { tone: 'info', title: 'Primary central sleep apnea', src: ['sl-icsd', 'sl-csa2025', 'sl-phrenic'], body: <Out why="At least 5 central events an hour, no Cheyne-Stokes pattern, no hypoventilation and no other cause." next={['First ask again about atrial fibrillation, stroke and medicines.', 'Options with conditional support: CPAP, bilevel pressure with a backup rate, adaptive servo-ventilation, acetazolamide.', 'Phrenic nerve stimulation when the others fail: events halved in 51% against 11% of controls.']} /> } },
  ] },
  ef: { q: 'What is the ejection fraction?', help: 'Typical pattern: crescendo-decrescendo breathing in cycles of 45 to 90 seconds', options: [
    { label: '45% or less', result: { tone: 'stop', title: 'Cheyne-Stokes breathing: no routine adaptive servo-ventilation', src: ['sl-serve', 'sl-advent', 'sl-csa2025'], body: <Out why="In SERVE-HF the device raised all-cause mortality (hazard ratio 1.28) and cardiovascular mortality (1.34). ADVENT-HF, with another device, showed neither harm nor benefit." next={['Optimize the heart failure treatment first.', 'Then consider CPAP, night-time oxygen or acetazolamide.', 'Adaptive servo-ventilation only for symptoms, in an experienced center, after a shared decision.']} /> } },
    { label: 'Above 45%', result: { tone: 'warn', title: 'Cheyne-Stokes breathing with preserved ejection fraction', src: ['sl-csa2025', 'sl-csarev'], body: <Out why="The long circulation time makes the controller react late and overshoot. The SERVE-HF warning came from patients with 45% or less." next={['Treat the heart failure and look for atrial fibrillation.', 'CPAP, oxygen, acetazolamide and adaptive servo-ventilation all have conditional support.']} /> } },
  ] },
};
const CsaSorter = () => <Tree id="csa-sorter" title="Central apnea sorter" sub="From the belts to the cause to the treatment, with the heart failure warning in place." src={['sl-icsd', 'sl-csa2025']} start="belts" nodes={CSA_NODES} />;

/* ───────────── obesity hypoventilation pathway */
const OHS_NODES: Record<string, TreeNode> = {
  acute: { q: 'A patient with a BMI of 30 or more. Which setting?', options: [
    { label: 'Acutely unwell or drowsy', next: 'ph' },
    { label: 'Stable in clinic', next: 'susp' },
    { label: 'Ready to leave hospital after respiratory failure', result: { tone: 'warn', title: 'Discharge on noninvasive ventilation', src: ['sl-ohs2019'], body: <Out why="In observational data, 3-month mortality was 2.3% in patients sent home with positive pressure and 16.8% without." next={['Set it up before discharge, even without a sleep study.', 'Titrate in the sleep laboratory within 2 to 3 months, then decide between CPAP and noninvasive ventilation.']} /> } },
  ] },
  ph: { q: 'What does the arterial gas show?', options: [
    { label: 'pH below 7.35 and PaCO2 above 49 mmHg', result: { tone: 'stop', title: 'Acute on chronic failure: noninvasive ventilation now', src: ['sl-bts2016'], body: <Out why="This is the threshold for starting ventilation, and oxygen alone would raise PaCO2 further." next={['Aim for an SaO2 of 88 to 92%.', 'Expect high pressures: inspiratory above 30 and expiratory above 8 cm H2O are often needed.', 'Repeat the gas early. If it does not improve, call intensive care.']} /> } },
    { label: 'PaCO2 above 45 mmHg, pH normal', result: { tone: 'warn', title: 'Chronic hypercapnia in a sick patient', src: ['sl-bts2016', 'sl-ohs2019'], body: <Out why="Ventilation can be indicated without acidosis when there is sleepiness, sleep-disordered breathing or right heart failure." next={['Use controlled oxygen, 88 to 92%.', 'Start noninvasive ventilation at night during the stay.', 'Plan discharge on the device.']} /> } },
    { label: 'PaCO2 normal', result: { tone: 'info', title: 'Not hypoventilation at present', src: ['sl-ohs2019'], body: <Out why="The syndrome needs an awake PaCO2 above 45 mmHg." next={['Look for another cause of the drowsiness or hypoxemia.', 'Test for sleep apnea after recovery.']} /> } },
  ] },
  susp: { q: 'How strong is your suspicion?', help: 'Strong: severe obesity with sleepiness, low awake saturation, ankle swelling or morning headache', options: [
    { label: 'Strong', next: 'gas' },
    { label: 'Low to moderate', next: 'bic' },
  ] },
  bic: { q: 'Serum bicarbonate?', options: [
    { label: 'Below 27 mmol/L', result: { tone: 'ok', title: 'Obesity hypoventilation very unlikely', src: ['sl-ohs2019'], body: <Out why="When suspicion is under 20%, a bicarbonate below 27 mmol/L has a negative predictive value of 99%." next={['Go on with ordinary testing for sleep apnea.', 'Repeat the check if weight or symptoms increase.']} /> } },
    { label: '27 mmol/L or more', next: 'gas' },
  ] },
  gas: { q: 'Awake PaCO2 on room air?', options: [
    { label: '45 mmHg or less', result: { tone: 'info', title: 'No awake hypercapnia', src: ['sl-ohs2019', 'sl-rules2012'], body: <Out why="The definition needs an awake PaCO2 above 45 mmHg. Hypoventilation can still be present in sleep." next={['Ask for CO2 monitoring during the sleep study.', 'Treat any sleep apnea and support weight loss.']} /> } },
    { label: 'Above 45 mmHg', next: 'ahi' },
  ] },
  ahi: { q: 'Other causes are excluded. What does polysomnography show?', options: [
    { label: 'AHI of 30 or more', result: { tone: 'ok', title: 'CPAP first', src: ['sl-ohs2019', 'sl-pickwick'], body: <Out why="With severe OSA, CPAP matched noninvasive ventilation for hospital days over more than 5 years, and it is simpler." next={['Recheck PaCO2 after a few months of good use.', 'Change to noninvasive ventilation if PaCO2 stays high.', 'Aim for a weight loss of 25 to 30%, usually with bariatric surgery.']} /> } },
    { label: 'AHI below 30', result: { tone: 'info', title: 'Noninvasive ventilation is the main option', src: ['sl-ohs2019'], body: <Out why="The CPAP-first advice applies to severe OSA. Here the problem is mostly small breaths, not a closed throat." next={['Titrate in the laboratory with CO2 monitoring.', 'Aim for a weight loss of 25 to 30%.']} /> } },
  ] },
};
const OhsPath = () => <Tree id="ohs-path" title="Obesity hypoventilation pathway" sub="Bicarbonate, arterial gas, sleep study, device: in that order, unless the patient is sick today." src={['sl-ohs2019']} start="acute" nodes={OHS_NODES} />;

export const TOOLS_SLEEP: Record<string, () => ReactElement> = {
  'osa-treatment': () => <OsaTreatment />,
  'csa-sorter': () => <CsaSorter />,
  'ohs-path': () => <OhsPath />,
};
