import type { CaseFile, Domain, Flashcard, Question, Source, Topic } from '../types';

/* Domain `gas`: respiratory failure, blood gases and acid-base, oxygen/HFNC/NIV.
   Checked facts: /mnt/project-files/pulmonary-critical-work/verified-gas.md */

const sources: Source[] = [
  /* guidelines */
  { id: 'gx-ats2026', label: 'Goel NN et al. Noninvasive respiratory support for adult patients with acute respiratory failure: an official American Thoracic Society clinical practice guideline. Am J Respir Crit Care Med 2026;212:2135', year: 2026, url: 'https://doi.org/10.1093/ajrccm/aamag302', note: 'recommendations and remarks read on the publisher page; pooled relative risks read in a guideline news summary' },
  { id: 'gx-ersats2017', label: 'Rochwerg B et al. Official ERS/ATS clinical practice guidelines: noninvasive ventilation for acute respiratory failure. Eur Respir J 2017;50:1602426', year: 2017, url: 'https://member.thoracic.org/statements/resources/cc/niv-guidelines.pdf' },
  { id: 'gx-btsics2016', label: 'Davidson AC et al. BTS/ICS guideline for the ventilatory management of acute hypercapnic respiratory failure in adults. Thorax 2016;71(Suppl 2):ii1-35', year: 2016, url: 'https://thorax.bmj.com/content/71/Suppl_2/ii1' },
  { id: 'gx-bts2017', label: "O'Driscoll BR et al. BTS guideline for oxygen use in adults in healthcare and emergency settings. BMJ Open Respir Res 2017;4:e000170 (Thorax 2017;72:ii1)", year: 2017, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5531304/' },
  { id: 'gx-bmj2018', label: 'Siemieniuk RAC et al. Oxygen therapy for acutely ill medical patients: a clinical practice guideline (BMJ Rapid Recommendations). BMJ 2018;363:k4169', year: 2018, url: 'https://doi.org/10.1136/bmj.k4169', note: 'recommendation wording read in the journal press summary' },
  { id: 'gx-s2k2023', label: 'Westhoff M et al. Ten key messages of the S2k guideline on noninvasive mechanical ventilation in acute respiratory failure. Pneumologie / summary in Med Klin Intensivmed Notfmed 2023', year: 2023, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10624735/' },
  { id: 'gx-pals2025', label: 'American Red Cross. Pediatric Advanced Life Support: pediatric respiratory distress or failure (focused update 2025)', year: 2025, url: 'https://guidelines.redcross.org/wp-content/uploads/2025/12/PALS-Pediatric-Respiratory-Distress-or-Failure.pdf' },
  { id: 'gx-fda2025', label: 'FDA. Pulse oximeters for medical purposes: non-clinical and clinical performance testing, labeling and premarket submission recommendations. Draft guidance, January 2025 (still draft December 2026)', year: 2025, url: 'https://www.fda.gov/regulatory-information/search-fda-guidance-documents/pulse-oximeters-medical-purposes-non-clinical-and-clinical-performance-testing-labeling-and' },
  /* physiology */
  { id: 'gx-sarkar2017', label: 'Sarkar M, Niranjan N, Banyal PK. Mechanisms of hypoxemia. Lung India 2017;34:47-60', year: 2017, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5234199/' },
  { id: 'gx-dash2016', label: 'Dash RK, Korman B, Bassingthwaighte JB. Simple accurate mathematical models of blood HbO2 and HbCO2 dissociation curves at varied physiological conditions. Eur J Appl Physiol 2016;116:97-113', year: 2016, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4699875/' },
  { id: 'gx-breathe2015', label: 'Collins JA et al. Relating oxygen partial pressure, saturation and content: the haemoglobin-oxygen dissociation curve. Breathe 2015;11:194-201', year: 2015, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4666443' },
  { id: 'gx-litfl-aa', label: 'Life in the Fast Lane. A-a gradient (expected gradient by age, effect of FiO2)', year: 2024, url: 'https://litfl.com/a-a-gradient/', note: 'teaching reference, not a primary study' },
  { id: 'gx-capno2016', label: 'Verscheure S et al. Volumetric capnography: lessons from the past and current clinical applications. Crit Care 2016;20:184', year: 2016, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4918076' },
  { id: 'gx-vq2014', label: 'Petersson J, Glenny RW. Gas exchange and ventilation-perfusion relationships in the lung. Eur Respir J 2014;44:1023-41', year: 2014, url: 'https://pubmed.ncbi.nlm.nih.gov/25063240/', note: 'abstract and figure text only' },
  { id: 'gx-abdo2012', label: 'Abdo WF, Heunks LMA. Oxygen-induced hypercapnia in COPD: myths and facts. Crit Care 2012;16:323', year: 2012, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3682248/' },
  { id: 'gx-pir', label: 'Respiratory failure. Pediatrics in Review (definitions, pediatric risk factors and signs)', year: 2018, url: 'https://papers.ucalgary.ca/paediatrics//assets/respiratory-failure-pir.pdf', note: 'copy hosted by the University of Calgary' },
  { id: 'gx-ucsf', label: 'UCSF Hospital Handbook. Classification of respiratory failure; oxygen therapy devices', year: 2024, url: 'https://hospitalhandbook.ucsf.edu/12-oxygen-therapy/12-oxygen-therapy', note: 'teaching reference' },
  { id: 'gx-umem', label: 'University of Maryland Emergency Medicine educational pearl: the four types of respiratory failure', year: 2017, url: 'https://www.medschool.umaryland.edu/em/cme/umem-educational-pearls/?id=3038', note: 'teaching reference' },
  /* acid-base */
  { id: 'gx-kid2022', label: 'Rastegar A, Rastegar M. Linear compensation formulas and a disciplined approach to acid-base disorders. Kidney360 2022;3:1458-66', year: 2022, url: 'https://doi.org/10.34067/KID.0008102021' },
  { id: 'gx-msd-ab', label: 'Primary changes and compensations in simple acid-base disorders. MSD Manual Professional Edition (table)', year: 2026, url: 'https://www.msdmanuals.com/professional/multimedia/table/primary-changes-and-compensations-in-simple-acid-base-disorders', note: 'secondary reference' },
  { id: 'gx-msd-respac', label: 'Respiratory acidosis. MSD Manual Professional Edition', year: 2026, url: 'https://www.msdmanuals.com/professional/nephrology/acid-base-regulation-and-disorders/respiratory-acidosis', note: 'secondary reference' },
  { id: 'gx-ccjm2023', label: 'Kraut JA, Nagami GT. The low anion gap: anion gap reference ranges with current assays. Cleve Clin J Med 2023;90:619-27', year: 2023, url: 'https://www.ccjm.org/content/90/10/619' },
  { id: 'gx-ag2025', label: 'MDCalc evidence review: updated review of the serum anion gap (albumin correction, delta ratio bands), 2025', year: 2025, url: 'https://mdcalc.scholasticahq.com/article/154676-updated-review-of-serum-anion-gap', note: 'teaching reference' },
  { id: 'gx-osm2019', label: 'Stepwise approach to the poisoned patient with metabolic acidosis: calculated osmolality and osmol gap. Adv J Emerg Med 2019;3:e28 (table 1)', year: 2019, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6683589/table/T1' },
  { id: 'gx-lactate2013', label: 'Andersen LW et al. Etiology and therapeutic approach to elevated lactate levels. Mayo Clin Proc 2013;88:1127-40', year: 2013, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3975915' },
  { id: 'gx-be', label: 'Base excess: the basics. Acute Care Testing (Radiometer), definition, reference range and behaviour in respiratory disorders', year: 2020, url: 'https://acutecaretesting.org/en/articles/base-excess-the-basics', note: 'teaching reference' },
  { id: 'gx-byrne2014', label: 'Byrne AL et al. Peripheral venous and arterial blood gas analysis in adults: are they comparable? A systematic review and meta-analysis. Respirology 2014;19:168-75', year: 2014, url: 'https://doi.org/10.1111/resp.12225', note: 'abstract only' },
  { id: 'gx-mckeever2016', label: 'McKeever TM et al. Using venous blood gas analysis in the assessment of COPD exacerbations: a prospective cohort study. Thorax 2016;71:210-5', year: 2016, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4789825' },
  { id: 'gx-bet-vbg', label: 'Best Evidence Topic report: venous pCO2 as a screen for arterial hypercarbia (summarising Kelly 2002, 2005, 2013; Ak 2006; McCanny 2012)', year: 2015, url: 'https://bestbets.org/bets/bet.php?id=2596', note: 'secondary summary of the primary studies' },
  /* oxygen and support trials */
  { id: 'gx-austin2010', label: 'Austin MA et al. Effect of high flow oxygen on mortality in chronic obstructive pulmonary disease patients in prehospital setting: randomised controlled trial. BMJ 2010;341:c5462', year: 2010, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2957540/' },
  { id: 'gx-iota2018', label: 'Chu DK et al. Mortality and morbidity in acutely ill adults treated with liberal versus conservative oxygen therapy (IOTA): a systematic review and meta-analysis. Lancet 2018;391:1693-705', year: 2018, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6946178', note: 'numbers read in an evidence summary of the meta-analysis' },
  { id: 'gx-ukrox2025', label: 'UK-ROX Investigators. Conservative oxygen therapy in mechanically ventilated critically ill adults: a randomized clinical trial. JAMA 2025', year: 2025, url: 'https://eprints.soton.ac.uk/505510', note: 'accepted manuscript in a university repository' },
  { id: 'gx-cotmeta2024', label: 'Conservative versus liberal oxygen therapy for intensive care unit patients: meta-analysis of randomized controlled trials (13 trials, 10,632 patients)', year: 2024, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11052962/' },
  { id: 'gx-pilot2022', label: 'Semler MW et al. Oxygen-saturation targets for critically ill adults receiving mechanical ventilation (PILOT). N Engl J Med 2022;387:1759-69', year: 2022, url: 'https://pubmed.ncbi.nlm.nih.gov/36278971/', note: 'abstract; arm-by-arm numbers via a review table' },
  { id: 'gx-oxypicu2023', label: 'Peters MJ et al. Conservative versus liberal oxygenation targets in critically ill children (Oxy-PICU). Lancet 2024;403:355-64; 1-year follow-up Lancet Child Adolesc Health 2025;9:16-24', year: 2023, url: 'https://evidence.nihr.ac.uk/alert/children-in-intensive-care-have-better-outcomes-with-lower-oxygen-targets', note: 'read via the NIHR evidence alert and the repository copy of the follow-up' },
  { id: 'gx-florali2015', label: 'Frat JP et al. High-flow oxygen through nasal cannula in acute hypoxemic respiratory failure (FLORALI). N Engl J Med 2015;372:2185-96', year: 2015, url: 'https://doi.org/10.1056/NEJMoa1503326', note: 'abstract only' },
  { id: 'gx-soho2026', label: 'Frat JP et al. High-flow or standard oxygen in acute hypoxemic respiratory failure (SOHO). N Engl J Med 2026 (doi 10.1056/NEJMoa2516087)', year: 2026, url: 'https://pubmed.ncbi.nlm.nih.gov/41841715/', note: 'results read in a conference and news summary' },
  { id: 'gx-renovate2024', label: 'Maia IS et al. Effect of high-flow nasal oxygen vs noninvasive ventilation on 7-day intubation or death in acute respiratory failure (RENOVATE). JAMA 2024', year: 2024, url: 'https://www.thebottomline.org.uk/summaries/renovate/', note: 'design and results read in a trial appraisal' },
  { id: 'gx-rox2019', label: 'Roca O et al. An index combining respiratory rate and oxygenation to predict outcome of nasal high-flow therapy (ROX). Am J Respir Crit Care Med 2019;199:1368-76', year: 2019, url: 'https://doi.org/10.1164/rccm.201803-0589OC' },
  { id: 'gx-hacor2017', label: 'Duan J et al. Assessment of heart rate, acidosis, consciousness, oxygenation and respiratory rate to predict noninvasive ventilation failure in hypoxemic patients (HACOR). Intensive Care Med 2017;43:192-9', year: 2017, url: 'https://doi.org/10.1007/s00134-016-4601-3', note: 'item points read on MDCalc and in a society summary of the paper' },
  { id: 'gx-hacor2022', label: 'Duan J et al. An updated HACOR score for predicting the failure of noninvasive ventilation: a multicenter prospective observational study. Crit Care 2022;26:196', year: 2022, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9250742' },
  { id: 'gx-hfnc2016', label: 'Chen L, Li HL, Brochard L. High-flow nasal cannula in postextubation management. J Thorac Dis 2016;8:E1013-16 (collects the pharyngeal pressure, washout and humidification data)', year: 2016, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5059348', note: 'reports measurements from the original physiology studies' },
  { id: 'gx-niv2024', label: 'Criner GJ et al. Noninvasive ventilation: a state of the art review. Eur Respir J 2024;64:2400396', year: 2024, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11540995/' },
  { id: 'gx-nhsniv', label: 'NHS Lanarkshire. Non-invasive ventilation in adults with acute hypercapnic respiratory failure (titration steps and blood gas timing)', year: 2021, url: 'https://rightdecisions.scot.nhs.uk/nhsl-guidelines/respiratory/non-invasive-ventilation-in-adults-with-acute-hypercapnic-respiratory-failure', note: 'local NHS protocol, used only for titration practice' },
  { id: 'gx-paris2018', label: 'Franklin D et al. A randomized trial of high-flow oxygen therapy in infants with bronchiolitis (PARIS). N Engl J Med 2018;378:1121-31', year: 2018, url: 'https://pubmed.ncbi.nlm.nih.gov/29562151/', note: 'numbers read in the NIHR evidence summary' },
  { id: 'gx-firstabc2022', label: 'Ramnarayan P et al. Effect of high-flow nasal cannula therapy vs continuous positive airway pressure on time to liberation from respiratory support in acutely ill children (FIRST-ABC step-up). JAMA 2022;328:162-72', year: 2022, url: 'https://pmc.ncbi.nlm.nih.gov/articles/pmid/35707984', note: 'weight-based flow table is in the online supplement, not read' },
  { id: 'gx-sjoding2020', label: 'Sjoding MW et al. Racial bias in pulse oximetry measurement. N Engl J Med 2020;383:2477-8', year: 2020, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7808260/' },
  { id: 'gx-methb', label: 'Methemoglobinemia. OpenAnesthesia (saturation gap, methylene blue dosing, G6PD caution)', year: 2024, url: 'https://www.openanesthesia.org/methemoglobinemia/', note: 'teaching reference' },
  { id: 'gx-statpearls-o2', label: 'Oxygen administration: device flow rates and delivered FiO2. StatPearls', year: 2024, url: 'https://www.statpearls.com/sp/md/93/21944/', note: 'teaching reference' },
  { id: 'gx-ccc2024', label: 'Oxygen delivery devices (table 2). Crit Care Clin 2024;40:235-53', year: 2024, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10910131/table/T2' },
];

/* ═════════════════════════ 1. Respiratory failure */

const tRespFailure: Topic = {
  id: 'resp-failure',
  name: 'Respiratory failure',
  short: 'Resp failure',
  pillar: 'foundations',
  hue: 200,
  icon: 'Wind',
  oneLiner: 'Two numbers define it, five mechanisms explain it, and one equation tells them apart.',
  bigIdeas: [
    'Respiratory failure is a gas number, not a diagnosis: PaO2 under 60 mmHg (type 1) or PaCO2 over 45 mmHg with acidemia (type 2).',
    'The alveolar gas equation turns FiO2, barometric pressure and PaCO2 into the oxygen the alveolus should hold; the A-a gradient says whether the lung or the pump is at fault.',
    'Only two mechanisms keep the A-a gradient normal: a low inspired PO2 and hypoventilation. The other three widen it.',
    'Shunt is the mechanism that does not answer oxygen, because blood leaving unventilated alveoli never sees the extra FiO2.',
    'Oxygen is carried by hemoglobin, not by plasma: content, not PaO2, decides delivery, so anemia and carbon monoxide can starve tissue at a normal PaO2.',
    'Children fail faster and earlier: small airways, a soft chest wall, a tiring diaphragm, and bradypnea as the final sign.',
  ],
  tools: ['alveolar-gas', 'vq-lab', 'odc'],
  facts: [
    {
      title: 'Definitions you need before anything else',
      body: '- Hypoxemia: a low PaO2 in arterial blood. Hypoxia: not enough oxygen reaching tissue, which can happen at a normal PaO2 (anemia, carbon monoxide, low cardiac output).\n- Type 1 (hypoxemic) failure: PaO2 below 60 mmHg with a normal or low PaCO2.\n- Type 2 (hypercapnic) failure: PaCO2 above 45 mmHg; acute when pH is below 7.35.\n- Type 3 is the perioperative form (atelectasis and a low functional residual capacity), type 4 the shock form (a pump that cannot feed tired respiratory muscles). Types 3 and 4 are teaching labels, not gas definitions.',
      src: ['gx-ucsf', 'gx-umem', 'gx-pir'],
    },
    {
      title: 'The alveolar gas equation',
      body: 'PAO2 = FiO2 x (Patm - 47) - PaCO2/R. Water vapour takes 47 mmHg at 37 C; R (the respiratory quotient) is about 0.8.\nOn room air at sea level with PaCO2 40: 0.21 x 713 - 50 = 100 mmHg. Every 1 mmHg of extra PaCO2 costs about 1.25 mmHg of alveolar oxygen.',
      src: ['gx-sarkar2017'],
    },
    {
      title: 'A-a gradient and its expected value',
      body: 'A-a gradient = PAO2 - PaO2. In young adults on air it is 5-10 mmHg and the usual upper limit is age/4 + 4 (19 mmHg at 60 years).\nThe gradient widens with FiO2 by itself: roughly 7 mmHg on air and 31 mmHg on 100% oxygen in a young adult, more in the elderly, so the age rule only applies on room air. On supplemental oxygen, judge oxygenation by PaO2/FiO2 instead.',
      src: ['gx-litfl-aa', 'gx-sarkar2017'],
    },
    {
      title: 'Five mechanisms of hypoxemia',
      body: '- Low inspired PO2 (altitude, a hypoxic gas mixture): normal gradient.\n- Hypoventilation: normal gradient, raised PaCO2; PAO2 falls only because PaCO2 rises.\n- V/Q mismatch: widened gradient, corrects substantially with oxygen. The commonest mechanism in disease.\n- Shunt: widened gradient, barely answers oxygen. Normal physiological shunt is 2-3% of cardiac output (bronchial and thebesian veins).\n- Diffusion limitation: widened gradient, normal or low PaCO2, shows up on exercise. Capillary transit takes 0.75 s and equilibration needs only 0.25 s, so this is rare at rest.',
      src: ['gx-sarkar2017', 'gx-ucsf'],
    },
    {
      title: 'Why shunt does not answer oxygen',
      body: 'Oxygen raises PAO2 only in alveoli that are ventilated. Shunted blood bypasses them and keeps mixed venous content, so the two streams mix and arterial content barely moves. A PaO2/FiO2 below 200 suggests a shunt fraction above 20%. In acute lung injury, 100% oxygen can even increase shunt through reabsorption atelectasis.',
      src: ['gx-sarkar2017'],
    },
    {
      title: 'Dead space: Bohr and Enghoff',
      body: 'Dead space is ventilation that meets no perfusion. Bohr: VD/VT = (PACO2 - mixed expired PCO2)/PACO2, normally about 0.3 in a spontaneously breathing adult.\nEnghoff substitutes arterial for alveolar PCO2, which is only valid when V/Q matching is perfect, so shunt inflates the Enghoff value. A raised Enghoff dead space in early ARDS predicts death.',
      src: ['gx-capno2016'],
    },
    {
      title: 'Oxygen content and delivery',
      body: 'CaO2 (mL/dL) = 1.34 x Hb (g/dL) x SaO2 + 0.003 x PaO2. At Hb 15 and SaO2 98% that is 19.7 mL/dL from hemoglobin and 0.3 mL/dL dissolved.\nDO2 (mL/min) = cardiac output (L/min) x CaO2 x 10, about 1,000 mL/min at rest against a VO2 of 250 mL/min. Halving hemoglobin halves content at an unchanged PaO2.',
      src: ['gx-breathe2015', 'gx-pir'],
    },
    {
      title: 'The oxyhemoglobin dissociation curve',
      body: 'Sigmoid, because each bound oxygen makes the next easier (cooperativity). P50, the PO2 at 50% saturation, is about 26.8 mmHg at pH 7.4, PCO2 40 mmHg, 37 C and normal 2,3-DPG. SaO2 is about 75% at 40 mmHg (mixed venous) and 90% at 60 mmHg.\nRight shift (lower affinity, easier unloading): acidemia, hypercapnia, fever, raised 2,3-DPG. Left shift: alkalemia, hypothermia, stored blood, carboxyhemoglobin, fetal hemoglobin.',
      src: ['gx-dash2016', 'gx-breathe2015'],
    },
    {
      title: 'What pulse oximetry cannot see',
      body: '- Carboxyhemoglobin reads as oxyhemoglobin, so SpO2 looks normal in carbon monoxide poisoning: use co-oximetry and a reservoir mask at 15 L/min whatever the oximeter shows.\n- Methemoglobin pulls the reading towards 85% in either direction. Treat if symptomatic or above 30%: methylene blue 1-2 mg/kg IV over 5 min, repeatable once; avoid it in G6PD deficiency.\n- Skin pigmentation: an SaO2 below 88% while SpO2 reads 92-96% was found in 11.7% of readings in Black patients against 3.6% in White patients at one centre, and 17.0% against 6.2% across 178 ICUs.',
      src: ['gx-bts2017', 'gx-methb', 'gx-sjoding2020'],
    },
    {
      title: 'Pulse oximeter regulation',
      body: 'FDA issued draft guidance in January 2025 on non-clinical and clinical performance testing and labeling of pulse oximeters, including performance across skin pigmentation. It was still a draft, and so not binding, in December 2026.',
      src: ['gx-fda2025'],
      updated: 'Draft 2025, still draft',
    },
    {
      title: 'Acute versus chronic hypercapnia',
      body: 'Blood buffers raise HCO3 by about 1 mmol/L per 10 mmHg of acute PaCO2 rise; the kidney takes it to 3.5-4 mmol/L per 10 mmHg over 3-5 days. So a PaCO2 of 80 mmHg with an HCO3 of 28 is acute, and the same PaCO2 with an HCO3 of 38 is chronic.\nAcute: headache, confusion, drowsiness, stupor. Chronic: well tolerated, with asterixis, tremor, papilledema and daytime sleepiness.',
      src: ['gx-kid2022', 'gx-msd-respac'],
    },
    {
      title: 'Oxygen-induced hypercapnia is not loss of drive',
      body: 'Loosened hypoxic pulmonary vasoconstriction sends blood back to poorly ventilated alveoli, so dead space grows (77% to 82% in the classic study). The Haldane effect adds about 25%: oxygenated hemoglobin holds less CO2. Minute ventilation fell only about 14%, and that drop explained 0.65 of a 3.0 kPa rise.\nSo give oxygen, but titrate it: hypoxemia kills faster than hypercapnia.',
      src: ['gx-abdo2012'],
    },
    {
      title: 'Signs of impending failure in adults',
      body: '- Rising respiratory rate, accessory muscles, inability to speak in sentences, paradoxical abdominal movement.\n- Then the dangerous turn: a falling respiratory rate, a quiet chest, drowsiness, bradycardia and a rising PaCO2 in a patient who looked tachypneic an hour ago.\n- A normal or rising PaCO2 in acute severe asthma means exhaustion, not improvement.',
      src: ['gx-btsics2016', 'gx-pals2025'],
    },
    {
      title: 'Children fail differently',
      body: 'Definitions: PaO2 below 60 mmHg, or PaCO2 above 50 mmHg with pH below 7.35; in chronic failure, a rise of 20 mmHg above baseline. Two thirds of pediatric cases occur in the first year.\nWhy: narrowest point at the subglottis, soft horizontal ribs, few energy stores so the diaphragm tires, and an immature drive that answers with apnea.\nDistress: tachypnea, flaring, retractions, head bobbing, grunting, tripod posture; cyanosis that oxygen corrects. Failure: slowing respirations, poor air movement, quiet chest, bradycardia, altered mental status, cyanosis that oxygen does not correct.',
      src: ['gx-pir', 'gx-pals2025'],
    },
    {
      title: 'Numbers worth carrying',
      body: '- PAO2 on room air at sea level with PaCO2 40: 100 mmHg.\n- Barometric pressure: 760 mmHg at sea level, about 626 mmHg in Denver (1,609 m), about 560 mmHg at 2,500 m.\n- SaO2 90% is PaO2 60 mmHg; SaO2 75% is PaO2 40 mmHg.\n- Normal mixed venous: PO2 40 mmHg, saturation 75%, a-v content difference about 5 mL/dL.\n- Normal VD/VT about 0.3; normal shunt 2-3%; normal V/Q ratio 0.8.',
      src: ['gx-breathe2015', 'gx-sarkar2017', 'gx-capno2016'],
    },
  ],
  traps: [
    'Calling a normal A-a gradient reassuring in a patient on 60% oxygen: the gradient widens with FiO2, and the age rule only holds on room air.',
    'Treating a normal SpO2 as proof of adequate oxygen: carbon monoxide, methemoglobin, anemia and low cardiac output all starve tissue at a normal reading.',
    'Expecting oxygen to fix a shunt. If PaO2 hardly moves as FiO2 rises, look for alveoli full of pus, water or blood, or a right-to-left shunt, and plan recruitment or positive pressure.',
    'Withholding oxygen from a hypoxemic COPD patient for fear of CO2. Titrate to 88-92%; never stop oxygen abruptly, because rebound hypoxemia is worse.',
    'Reading a PaO2 of 70 mmHg as fine in acute severe asthma while PaCO2 climbs from 30 to 42 mmHg: that is a tiring patient.',
    'Using the Enghoff dead space fraction to judge dead space in a patient with a large shunt: the shunt inflates the number.',
    'Forgetting that a child who stops retracting may be improving or may be about to arrest; check air entry, rate trend and mental status, not effort alone.',
  ],
};

/* ═════════════════════════ 2. Blood gases and acid-base */

const tAbg: Topic = {
  id: 'abg',
  name: 'Blood gases and acid-base',
  short: 'ABG',
  pillar: 'foundations',
  hue: 215,
  icon: 'FlaskConical',
  oneLiner: 'Six steps, three compensation rules and two gaps turn any gas into a named diagnosis.',
  bigIdeas: [
    'Read every gas the same way, in the same order: oxygenation, then pH, then the primary disorder, then compensation, then the gaps, then the cause.',
    'pH, PaCO2 and HCO3 are tied by one equation, so a gas that breaks it was mislabelled, clotted or air-contaminated before it tells you anything clinical.',
    'Compensation is predicted, not assumed: if the measured value sits outside the predicted band, a second disorder is present.',
    'An anion gap is only high relative to the right baseline: correct it for albumin, since each 1 g/dL below 4 hides 2.5 mmol/L of gap.',
    'The delta ratio finds the disorder that the pH hides, because bicarbonate that did not fall as far as the gap rose means an alkalosis sitting underneath.',
    'A venous gas answers the pH and screens for hypercapnia; it does not give you a PaCO2 or a PaO2.',
  ],
  tools: ['abg-engine', 'abg-drill', 'vbg-convert'],
  facts: [
    {
      title: 'Normal values and the terms',
      body: '- Arterial pH 7.35-7.45, PaCO2 35-45 mmHg, HCO3 22-26 mmol/L, base excess -3 to +3 mmol/L, PaO2 80-100 mmHg on air.\n- Acidemia and alkalemia describe the blood pH. Acidosis and alkalosis describe the processes, of which there may be two or three at once.\n- Respiratory disorders are changes in PaCO2; metabolic disorders are changes in HCO3 and other acids.',
      src: ['gx-kid2022', 'gx-be'],
    },
    {
      title: 'The six-step read',
      body: '1. Oxygenation: PaO2, SaO2, FiO2, PaO2/FiO2 and the A-a gradient.\n2. pH: acidemia, alkalemia or normal.\n3. Primary disorder: which of PaCO2 and HCO3 moves in the direction that explains the pH.\n4. Compensation: compare the other value with its predicted band.\n5. Gaps: anion gap corrected for albumin, delta ratio, osmolal gap when a toxic alcohol is possible.\n6. Cause: fit the disorder to the history; name every disorder found.',
      src: ['gx-kid2022'],
    },
    {
      title: 'Internal consistency check',
      body: '[H+] in nmol/L = 10^(9 - pH); HCO3 = 24 x PaCO2 / [H+]. The calculated HCO3 should sit within about 2 mmol/L of the reported value, since the analyser measures pH and PaCO2 and calculates HCO3 from the same equation.\nExample: pH 7.28 with PaCO2 68 gives [H+] 52.5 nmol/L and HCO3 31 mmol/L, not 28. A reported 28 would mean the gas and the chemistry do not come from the same blood.',
      src: ['gx-kid2022'],
    },
    {
      title: 'Compensation: metabolic disorders',
      body: '- Metabolic acidosis (Winter): expected PaCO2 = 1.5 x HCO3 + 8 +/- 2. The published regression is 1.54 x HCO3 + 8.36 +/- 2.2.\n- Metabolic alkalosis: expected PaCO2 = 0.7 x HCO3 + 20 +/- 5, equivalently a rise of 0.6-0.75 mmHg per mmol/L of HCO3; compensation rarely pushes PaCO2 above 55 mmHg.\n- Compensation never fully corrects pH and never overshoots: a "compensated" pH on the wrong side of 7.40 tells you which disorder is primary.',
      src: ['gx-kid2022', 'gx-msd-ab'],
    },
    {
      title: 'Compensation: respiratory disorders',
      body: 'Per 10 mmHg change in PaCO2, HCO3 moves by:\n- Respiratory acidosis: +1 mmol/L acute, +3.5 mmol/L chronic (regression slopes 0.1 and 0.35 per mmHg; MSD gives 1-2 and 3-4).\n- Respiratory alkalosis: -2 mmol/L acute, -4 mmol/L chronic (slopes 0.2 and 0.41; MSD gives 1-2 and 4-5).\nWhere HCO3 sits between the acute and chronic lines is how you date the disorder: acute, chronic or acute-on-chronic.',
      src: ['gx-kid2022', 'gx-msd-ab'],
      varies: true,
    },
    {
      title: 'Anion gap and its baseline',
      body: 'AG = Na - Cl - HCO3. With older assays the reference range was 8-16 mmol/L; with current ion-selective electrodes many laboratories report 3-9, so know your laboratory before calling 14 normal.\nCorrected AG = AG + 2.5 x (4 - albumin in g/dL). Albumin is the main unmeasured anion, so hypoalbuminemia hides a gap acidosis: an AG of 13 with albumin 2 g/dL is really 18.',
      src: ['gx-ccjm2023', 'gx-ag2025'],
      varies: true,
    },
    {
      title: 'Delta ratio',
      body: 'Delta ratio = (corrected AG - upper normal) / (24 - HCO3).\n- Below 0.4: bicarbonate fell much further than the gap rose, so most of the acidosis is non-gap.\n- 0.4-0.8: gap plus non-gap acidosis together.\n- 0.8-2.0: a pure high-gap acidosis.\n- Above 2.0: bicarbonate is higher than the gap predicts, so a metabolic alkalosis or a chronically raised HCO3 is hidden.',
      src: ['gx-ag2025'],
    },
    {
      title: 'Osmolal gap',
      body: 'Calculated osmolality = 2 x Na + BUN/2.8 + glucose/18 (+ ethanol/3.7 when ethanol is measured, all in mg/dL). The gap is measured minus calculated.\nA gap above 10-20 mmol/kg with a high-gap acidosis points to methanol or ethylene glycol; a normal gap does not exclude a late presentation, because the parent alcohol has already become acid.',
      src: ['gx-osm2019'],
      varies: true,
    },
    {
      title: 'Lactate',
      body: 'Raised above about 2 mmol/L, high above 4 mmol/L; call it lactic acidosis only when pH is below 7.35. Type A is hypoperfusion or hypoxia; type B is everything else: liver failure, thiamine deficiency, malignancy, and drugs (metformin accumulation, linezolid, antiretrovirals, propofol, epinephrine and beta2 agonists, which raise lactate through aerobic glycolysis).\nD-lactate from colonic bacteria in short bowel syndrome is missed by the standard assay. Peripheral venous lactate tracks arterial closely.',
      src: ['gx-lactate2013'],
    },
    {
      title: 'Base excess',
      body: 'The strong acid or base needed to return 1 L of fully oxygenated blood to pH 7.40 at PaCO2 40 mmHg and 37 C; standard base excess uses a standardised hemoglobin for extracellular fluid. Reference about -3 to +3 mmol/L.\nIt is unchanged by an acute respiratory disorder, so a negative base excess with a low PaCO2 means a real metabolic acidosis, and a positive base excess with a high PaCO2 means renal compensation has had days to work.',
      src: ['gx-be'],
    },
    {
      title: 'Venous versus arterial gas',
      body: 'Peripheral venous pH runs about 0.03 lower than arterial (95% CI 0.029-0.038) and bicarbonate agrees within about 3 mmol/L. Venous PCO2 is higher, but too variably to substitute: the 95% prediction interval of the bias runs from -10.7 to +2.4 mmHg. Venous PO2 is about 37 mmHg lower and says nothing about arterial oxygenation.\nUse: a venous PCO2 at or below 45 mmHg (6 kPa) had 100% sensitivity for excluding arterial hypercapnia across studies; specificity was only 47-86%, so a high venous value earns an arterial sample.',
      src: ['gx-byrne2014', 'gx-mckeever2016', 'gx-bet-vbg'],
    },
    {
      title: 'Acute-on-chronic hypercapnia at the bedside',
      body: 'A COPD patient at steady state with PaCO2 60 mmHg has HCO3 about 31 and a near-normal pH. The same patient with pH 7.22, PaCO2 80 and HCO3 32 has an acute rise on top of that chronic base, which is what acute NIV treats.\nWork the compensation before deciding, because an HCO3 that matches the chronic line with a normal pH needs no acute ventilation at all.',
      src: ['gx-kid2022', 'gx-btsics2016'],
    },
    {
      title: 'Permissive hypercapnia',
      body: 'Accepting a high PaCO2 to keep tidal volumes and plateau pressures low. The cost is acidemia: hypercapnia raises cerebral blood flow and pulmonary vascular resistance and depresses myocardial contractility, which matters in raised intracranial pressure and right ventricular failure.\nCorrect chronic hypercapnia slowly: a fast drop leaves the retained bicarbonate behind as a posthypercapnic metabolic alkalosis, with alkalemia, seizures and arrhythmia. Bicarbonate is almost always the wrong answer to a respiratory acidosis.',
      src: ['gx-msd-respac'],
    },
    {
      title: 'Sampling errors that fake a disorder',
      body: '- Air bubbles raise PO2 towards 150 mmHg and lower PCO2.\n- Delay at room temperature lets cells consume oxygen and make CO2 and lactate; ice the sample or run it within 15-30 minutes.\n- Excess liquid heparin dilutes PCO2 and bicarbonate.\n- Venous sampling labelled arterial: a PaO2 of 40 mmHg with a saturation of 75% on 40% oxygen is venous blood until proven otherwise.',
      src: ['gx-lactate2013', 'gx-kid2022'],
    },
  ],
  traps: [
    'Accepting the analyser HCO3 without the consistency check: a gas that fails Henderson-Hasselbalch is a laboratory problem, not a triple disorder.',
    'Calling a compensated acidosis "fully compensated" when the pH has crossed 7.40: overcorrection does not happen, so the second disorder is real.',
    'Reading the anion gap against 12 when the laboratory reference range is 3-9, or against an unmeasured albumin of 2 g/dL.',
    'Using a venous PCO2 as a PaCO2. It screens, it does not measure, and the prediction interval is over 13 mmHg wide.',
    'Giving bicarbonate for a respiratory acidosis: CO2 crosses into cells and the intracellular pH falls further. Ventilate instead.',
    'Dropping a chronic retainer PaCO2 to 40 mmHg overnight and then being surprised by a pH of 7.58 and a seizure.',
    'Treating a lactate of 3 mmol/L after salbutamol as sepsis without looking for the drug cause, and ignoring a lactate of 3 mmol/L in a patient who looks well but has a surgical abdomen.',
  ],
};

/* ═════════════════════════ 3. Oxygen, high flow and NIV */

const tOxygen: Topic = {
  id: 'oxygen',
  name: 'Oxygen, high flow and NIV',
  short: 'O2 and NIV',
  pillar: 'foundations',
  hue: 190,
  icon: 'Gauge',
  oneLiner: 'Pick the target, pick the device that can meet the patient flow, then decide at one hour whether it is working.',
  bigIdeas: [
    'Oxygen is a drug with a target range: 94-98% for most acutely ill adults, 88-92% where hypercapnia is a risk, and both ends do harm.',
    'A device delivers the FiO2 it claims only while its flow matches the patient inspiratory flow, which is 30-60 L/min in distress.',
    'High-flow nasal cannula works by meeting that flow, washing out nasopharyngeal dead space, giving a small PEEP and humidifying; it is now the first choice in de novo hypoxemic failure.',
    'Bilevel NIV is the one modality with a mortality benefit, and it belongs to hypercapnic acidemia: pH at or below 7.35 with PaCO2 above 45 mmHg despite treatment.',
    'NIV without acidemia, and NIV in acute asthma, are not supported; the modality is not a substitute for intubation.',
    'The decision point is the first hour: pH, respiratory rate, consciousness, ROX and HACOR tell you to continue or to intubate.',
  ],
  tools: ['o2-device', 'support-picker', 'rox-tracker', 'niv-titrator'],
  facts: [
    {
      title: 'Definitions',
      body: '- FiO2: the fraction of inspired oxygen, 0.21 on air.\n- Low-flow device: supplies less than the patient inspiratory flow, so the delivered FiO2 varies with breathing (nasal cannula, simple mask, reservoir mask).\n- Fixed-performance device: delivers a set FiO2 by entraining a fixed ratio of room air (Venturi) or by exceeding patient flow (HFNC).\n- CPAP: one continuous pressure, which recruits and unloads but does not ventilate. Bilevel NIV (IPAP over EPAP): the difference is pressure support, which moves tidal volume and so CO2.',
      src: ['gx-bts2017', 'gx-niv2024', 'gx-statpearls-o2'],
    },
    {
      title: 'Oxygen targets',
      body: '- BTS: 94-98% for acutely ill adults; 88-92% for COPD and others at risk of hypercapnia (morbid obesity, cystic fibrosis, chest wall deformity, neuromuscular disease, bronchiectasis with fixed obstruction) until gases are back.\n- BMJ Rapid Recommendation: stop oxygen at an SpO2 of 96% or above (strong); in myocardial infarction and stroke, do not start it at 93% or above (strong) and probably not at 90-92%.\n- Carbon monoxide poisoning is the exception: 15 L/min by reservoir mask whatever the oximeter reads.',
      src: ['gx-bts2017', 'gx-bmj2018'],
      varies: true,
    },
    {
      title: 'Evidence behind the targets',
      body: '- IOTA (25 trials, 16,037 patients): liberal oxygen above an SpO2 of 94-96% raised in-hospital mortality, RR 1.21 (1.03-1.43), number needed to harm 71.\n- Prehospital COPD, titrated 88-92% against high-flow oxygen: mortality 2% against 9%, RR 0.22 (0.05-0.91), number needed to harm 14.\n- In ICU, how low to go is settled as "no difference": ICU-ROX, HOT-ICU, PILOT (28-day mortality 34.8/34.0/33.2% for SpO2 90/94/98%) and UK-ROX (16,500 patients; 90-day mortality 35.4% against 34.9%) were all neutral, and a 13-trial meta-analysis gave RR 1.00 (0.95-1.06).\n- Children are the exception with a signal: Oxy-PICU found a better 30-day outcome with 88-92% than with over 94%, though 1-year survival and cost were no different.',
      src: ['gx-iota2018', 'gx-austin2010', 'gx-pilot2022', 'gx-ukrox2025', 'gx-cotmeta2024', 'gx-oxypicu2023'],
      updated: 'UK-ROX 2025',
    },
    {
      title: 'Devices and their real FiO2',
      body: '- Nasal cannula 1-6 L/min: about 24% at 1 L/min, rising roughly 4% per L/min as a rule of thumb; measured rises are nearer 2.5% per L/min and fall as inspiratory flow rises.\n- Simple mask 5-10 L/min: 35-55%; never below 5 L/min, because exhaled CO2 is rebreathed.\n- Reservoir (non-rebreather) mask 10-15 L/min: 60-90%, and only while the bag stays inflated.\n- Venturi: blue 24% at 2-4 L/min, white 28% at 4-6, yellow 35% at 8-10, red 40% at 10-12, green 60% at 12-15. Raise the flow by up to 50% if the respiratory rate is above 30, which keeps the FiO2 and only raises total flow.\n- HFNC: up to 60 L/min, FiO2 21-100%, accurate above about 30 L/min.',
      src: ['gx-statpearls-o2', 'gx-ccc2024', 'gx-bts2017'],
      varies: true,
    },
    {
      title: 'Entrainment, in one sentence',
      body: 'Any gap between device flow and patient inspiratory flow is filled with room air, so the delivered FiO2 is a weighted average of device gas and air.\nA Venturi valve uses this deliberately: a 24% valve at 2 L/min of oxygen entrains about 50 L/min of air for roughly 53 L/min of total flow, which is why the 24% is stable at any respiratory rate while the 60% valve is not.',
      src: ['gx-statpearls-o2', 'gx-bts2017'],
    },
    {
      title: 'How HFNC works',
      body: '- Meets inspiratory demand, so the set FiO2 is the delivered FiO2.\n- Washes CO2 out of the nasopharyngeal dead space.\n- Generates about 1 cmH2O of pharyngeal pressure per 10 L/min with the mouth closed (measured means 2.7 cmH2O closed against 1.2 cmH2O open), so the PEEP is small and leaks away when the patient talks.\n- Delivers gas at 37 C and 44 mg/L of water, which is what makes 60 L/min tolerable and keeps secretions mobile.',
      src: ['gx-hfnc2016'],
    },
    {
      title: 'ATS 2026 noninvasive respiratory support',
      body: '- De novo acute hypoxemic failure: HFNC over conventional oxygen (strong, moderate certainty; intubation RR 0.76, 0.64-0.89). NIV or CPAP by facemask or helmet over conventional oxygen (conditional, low). No recommendation between HFNC and NIV or CPAP.\n- Acute hypercapnic failure: facemask NIV over conventional oxygen (strong, moderate; mortality RR 0.47, 0.34-0.65). HFNC only as an alternative in milder disease with mild acidemia, for example pH above 7.25, and only where monitoring and prompt escalation to NIV exist, because about a third of such patients need NIV.\n- Preoxygenation before intubation: HFNC or facemask NIV over conventional oxygen (strong, moderate); neither is preferred.\n- After extubation in ICU: HFNC or facemask NIV over conventional oxygen (conditional, moderate); where the risk of extubation failure is high, facemask NIV over both (age over 65, obesity, hypercapnia, ventilation for 7 days or more, severe illness).',
      src: ['gx-ats2026'],
      updated: 'New 2026',
    },
    {
      title: 'What the older NIV guideline still decides',
      body: 'ERS/ATS 2017, unchanged by the 2026 document: bilevel NIV for COPD exacerbation with pH at or below 7.35 (strong, high certainty) and a trial before intubation (strong); bilevel or CPAP for cardiogenic pulmonary edema (strong, moderate), which the 2026 guideline did not re-examine; early NIV in the immunocompromised (conditional); NIV after surgery, for chest trauma and for palliation of dyspnea (conditional); NIV to help wean hypercapnic patients (conditional).\nAgainst: NIV for hypercapnia without acidemia (conditional against), and NIV for established post-extubation respiratory failure (conditional against). For acute asthma, ERS/ATS made no recommendation and BTS advises against it.',
      src: ['gx-ersats2017', 'gx-btsics2016', 'gx-ats2026'],
      varies: true,
    },
    {
      title: 'Trials that frame the choice',
      body: '- FLORALI (310 patients, P/F 300 or less, no hypercapnia): intubation 38% with HFNC, 47% standard, 50% NIV (not significant); 90-day death favoured HFNC (HR 2.50 for NIV against HFNC).\n- RENOVATE (1,800 patients): HFNC was non-inferior to NIV for intubation or death at 7 days (39.0% against 38.1%) in 4 of 5 groups; the immunocompromised group was stopped for futility and the COPD group was small with 23% crossover to rescue NIV.\n- SOHO (1,110 patients, P/F 200 or less): HFNC gave fewer intubations than a reservoir mask (42.4% against 48.4%) with the same 28-day mortality, 14.6% in both arms.',
      src: ['gx-florali2015', 'gx-renovate2024', 'gx-soho2026'],
      updated: 'SOHO 2026',
    },
    {
      title: 'Starting and titrating bilevel NIV',
      body: '- Start EPAP at 4-6 cmH2O and IPAP at 8-12, or BTS practice of IPAP 15 raised to 20-30 within 10-30 minutes; EPAP of at least 3-4 cmH2O is needed to flush CO2 out of the mask.\n- Raise pressure support in 2-4 cmH2O steps every 5-10 minutes to a tidal volume of 6-8 mL/kg ideal body weight and a falling respiratory rate; keep peak pressure at or below 30 cmH2O.\n- In COPD, set EPAP against intrinsic PEEP so the patient does not have to generate it before the ventilator triggers.\n- Add a backup rate when hypercapnia or apnea is the problem. Titrate oxygen into the circuit to 88-92%.\n- Gas at 1 hour and after each change, then every 4-6 hours. A rising pH within the first 4 hours is the single best sign it is working.',
      src: ['gx-niv2024', 'gx-btsics2016', 'gx-nhsniv', 'gx-s2k2023'],
      varies: true,
    },
    {
      title: 'Contraindications and troubleshooting',
      body: 'Absolute: respiratory arrest or agonal breathing, fixed upper airway obstruction, facial burns or trauma that prevent an interface, gastrointestinal bleeding or ileus, non-hypercapnic coma. Relative, needing ICU-level monitoring: agitation, copious secretions, vomiting, hemodynamic instability, undrained pneumothorax, severe hypoxemia.\n- Leak: refit or change the interface first; leak causes lost pressure, auto-triggering and asynchrony, and predicts intubation.\n- Persistent hypercapnia: raise pressure support, check leak and asynchrony, add a backup rate.\n- Persistent hypoxemia: raise EPAP to recruit before raising FiO2.\n- Asynchrony: suspect it when timing mismatches exceed about 20% of breaths; check leak, trigger, inspiratory time and intrinsic PEEP.',
      src: ['gx-s2k2023', 'gx-btsics2016', 'gx-niv2024'],
    },
    {
      title: 'ROX index',
      body: 'ROX = (SpO2/FiO2)/respiratory rate, measured on HFNC. At 2, 6 and 12 hours, a value of 4.88 or more means a low risk of intubation. Failure is predicted by below 2.85 at 2 hours, below 3.47 at 6 hours and below 3.85 at 12 hours. Values in between call for a repeat measurement.\nDerived in pneumonia with acute hypoxemic failure; the trend matters as much as the number, and a static or falling ROX over 12 hours is the warning.',
      src: ['gx-rox2019'],
    },
    {
      title: 'HACOR score',
      body: 'Measured 1 hour into NIV: heart rate 121 or more (1); pH 7.30-7.34 (2), 7.25-7.29 (3), below 7.25 (4); GCS 13-14 (2), 11-12 (5), 10 or less (10); PaO2/FiO2 176-200 (2), 151-175 (3), 126-150 (4), 101-125 (5), 100 or less (6); respiratory rate 31-35 (1), 36-40 (2), 41-45 (3), 46 or more (4). Maximum 25.\nAbove 5 means a risk of NIV failure over 80%, and among those who failed, intubation within 12 hours carried lower mortality than later intubation. The 2022 update adds 0.5 x SOFA, +2.5 pneumonia, +3 pulmonary ARDS, +1.5 immunosuppression, +2.5 septic shock and -4 cardiogenic edema, giving failure rates of 12.4% at 7 or less, 38.2% at 7.5-10.5, 67.1% at 11-14 and 83.7% above 14.',
      src: ['gx-hacor2017', 'gx-hacor2022'],
    },
    {
      title: 'Children',
      body: '- HFNC flow 2 L/kg/min up to 12 kg, then by a weight table; CPAP is usually started at 7-8 cmH2O.\n- PARIS (1,472 infants under 12 months with bronchiolitis): high flow at 2 L/kg/min reduced escalation of care from 23% to 12%, with no change in ICU admission or intubation. Starting every wheezy infant on high flow is therefore not supported; it rescues those who fail low-flow oxygen.\n- FIRST-ABC step-up: HFNC was non-inferior to CPAP for time to liberation from support (52.9 against 47.9 hours).\n- Oxy-PICU supports a target of 88-92% in ventilated children.',
      src: ['gx-firstabc2022', 'gx-paris2018', 'gx-oxypicu2023'],
    },
    {
      title: 'When to stop and intubate',
      body: 'Intubate for persistent or worsening acidemia on optimised NIV, a falling conscious level, exhaustion, an interface that cannot be fitted or tolerated, or arrest. BTS notes a pH of 7.25 as a suggested level below which to consider invasive ventilation; it is not a contraindication to NIV where intubation is available.\nNIV and HFNC must not delay intubation that is already indicated. Decide in advance, and write down, what the ceiling of treatment is.',
      src: ['gx-btsics2016', 'gx-ats2026'],
    },
  ],
  traps: [
    'Giving a tachypneic patient 35% by Venturi and believing the figure: at an inspiratory flow of 60 L/min the entrained room air dominates unless the device flow keeps up.',
    'Running a reservoir mask at 6 L/min. The bag collapses, the patient entrains air around the mask, and the delivered FiO2 is nowhere near 90%.',
    'Starting NIV for a PaCO2 of 60 mmHg with a pH of 7.38: hypercapnia without acidemia is not an indication, and the 2017 guideline suggests against it.',
    'Using NIV in acute severe asthma because it worked in COPD: BTS advises against it and the evidence does not support it.',
    'Treating a one-hour HACOR above 5 or a falling ROX as a reason to turn the flow up and wait. The data point to earlier intubation, within 12 hours.',
    'Reaching for HFNC in hypercapnic acidemia below pH 7.25. The 2026 conditional recommendation stops at mild acidemia with prompt escalation available.',
    'Setting EPAP at 4 cmH2O in a COPD patient with intrinsic PEEP of 8 and then blaming the patient for failing to trigger.',
    'Stopping oxygen abruptly once the saturation looks good in a hypercapnic patient: step it down to the lowest flow that holds 88-92% instead.',
  ],
};
