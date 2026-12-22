import type { CaseFile, Domain, Flashcard, Question, Source, Topic } from '../types';

/* Domain `pe`: PE diagnosis, PE risk and treatment, pulmonary hypertension.
   Checked facts: /mnt/project-files/pulmonary-critical-work/verified-pe.md */

const sources: Source[] = [
  { id: 'pe-wells2000', label: 'Wells PS et al. Derivation of a simple clinical model to categorize patients probability of pulmonary embolism. Thromb Haemost 2000;83:416-20', year: 2000, url: 'https://pubmed.ncbi.nlm.nih.gov/10744147/', note: 'abstract only' },
  { id: 'pe-wells2001', label: 'Wells PS et al. Excluding pulmonary embolism at the bedside without diagnostic imaging. Ann Intern Med 2001;135:98-107', year: 2001, url: 'https://pubmed.ncbi.nlm.nih.gov/11453709/', note: 'abstract only' },
  { id: 'pe-geneva', label: 'Le Gal G et al. Prediction of pulmonary embolism in the emergency department: the revised Geneva score. Ann Intern Med 2006;144:165-71', year: 2006, url: 'https://pubmed.ncbi.nlm.nih.gov/16461960/', note: 'abstract only' },
  { id: 'pe-perc', label: 'Kline JA et al. Prospective multicenter evaluation of the pulmonary embolism rule-out criteria. J Thromb Haemost 2008;6:772-80', year: 2008, url: 'https://pubmed.ncbi.nlm.nih.gov/18318689/', note: 'abstract only' },
  { id: 'pe-years', label: 'van der Hulle T et al. Simplified diagnostic management of suspected pulmonary embolism (the YEARS study). Lancet 2017;390:289-97', year: 2017, url: 'https://pubmed.ncbi.nlm.nih.gov/28549662/', note: 'abstract only' },
  { id: 'pe-artemis', label: 'van der Pol LM et al. Pregnancy-adapted YEARS algorithm for diagnosis of suspected pulmonary embolism (Artemis). N Engl J Med 2019;380:1139-49', year: 2019, url: 'https://pubmed.ncbi.nlm.nih.gov/30893534/', note: 'abstract only' },
  { id: 'pe-adjust', label: 'Righini M et al. Age-adjusted D-dimer cutoff levels to rule out pulmonary embolism: the ADJUST-PE study. JAMA 2014;311:1117-24', year: 2014, url: 'https://pubmed.ncbi.nlm.nih.gov/24643601/', note: 'abstract only' },
  { id: 'pe-peged', label: 'Kearon C et al. Diagnosis of pulmonary embolism with D-dimer adjusted to clinical probability (PEGeD). N Engl J Med 2019;381:2125-34', year: 2019, url: 'https://pubmed.ncbi.nlm.nih.gov/31774957/', note: 'abstract only' },
  { id: 'pe-ash2018', label: 'Lim W et al. ASH 2018 guidelines for management of venous thromboembolism: diagnosis. Blood Adv 2018;2:3226-56', year: 2018, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6258916/' },
  { id: 'pe-pioped2', label: 'Stein PD et al. Multidetector computed tomography for acute pulmonary embolism (PIOPED II). N Engl J Med 2006;354:2317-27', year: 2006, url: 'https://pubmed.ncbi.nlm.nih.gov/16738268/', note: 'abstract only' },
  { id: 'pe-esc2019', label: 'Konstantinides SV et al. 2019 ESC guidelines for the diagnosis and management of acute pulmonary embolism. Eur Heart J 2020;41:543-603', year: 2019, url: 'https://doi.org/10.1093/eurheartj/ehz405', note: 'read in part; later tables not available in the text opened' },
  { id: 'pe-aha2026', label: 'Creager MA et al. 2026 AHA/ACC multisociety guideline for the evaluation and management of acute pulmonary embolism in adults. Circulation 2026;153:e977-e1051', year: 2026, url: 'https://pubmed.ncbi.nlm.nih.gov/41712677/', note: 'abstract, AHA key points and author summaries' },
  { id: 'pe-snmmi2026', label: 'SNMMI/EANM/ACNM/ANZSNM procedure standard for ventilation-perfusion pulmonary scintigraphy: executive summary. J Nucl Med 2026;67(12)', year: 2026, url: 'https://doi.org/10.2967/jnumed.126.273689', note: 'executive summary' },
  { id: 'pe-ecgmeta', label: 'Shopp JD et al. Findings from 12-lead electrocardiography that predict circulatory shock from pulmonary embolism: systematic review. Acad Emerg Med 2015', year: 2015, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5306533/' },
  { id: 'pe-arrigo', label: 'Arrigo M, Huber LC. Pulmonary embolism and heart failure: a reappraisal. Card Fail Rev 2021', year: 2021, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7926477/' },
  { id: 'pe-ccjm', label: 'Managing right ventricular failure in the setting of pulmonary embolism. Cleve Clin J Med 2025;92:301', year: 2025, url: 'https://www.ccjm.org/content/92/5/301' },
  { id: 'pe-ddu', label: 'American Society of Hematology. D-dimer units: FEU and DDU', year: 2020, url: 'https://www.hematology.org/covid-19/covid-19-and-d-dimer' },
  { id: 'pe-kidswells', label: 'Biss TT et al. Clinical probability score and D-dimer estimation lack utility in the diagnosis of childhood pulmonary embolism. J Thromb Haemost 2009', year: 2009, url: 'https://pubmed.ncbi.nlm.nih.gov/19682234/', note: 'abstract only' },
  { id: 'pe-chest2021', label: 'Stevens SM et al. Antithrombotic therapy for VTE disease: second update of the CHEST guideline. Chest 2021;160:e545-608', year: 2021, url: 'https://pubmed.ncbi.nlm.nih.gov/34352278/', note: 'abstract and secondary summary' },
  { id: 'pe-ashpreg', label: 'Bates SM et al. ASH 2018 guidelines: venous thromboembolism in the context of pregnancy. Blood Adv 2018;2:3317-59', year: 2018, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6258928/' },
  /* pulmonary hypertension */
  { id: 'pe-wsphdef', label: 'Kovacs G et al. Definition, classification and diagnosis of pulmonary hypertension (7th World Symposium). Eur Respir J 2024;64:2401324', year: 2024, url: 'https://doi.org/10.1183/13993003.01324-2024' },
  { id: 'pe-wsphlhd', label: 'Maron BA et al. Pulmonary hypertension associated with left heart disease (7th World Symposium). Eur Respir J 2024;64:2401344', year: 2024, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11525340/' },
  { id: 'pe-chin2024', label: 'Chin KM et al. Treatment algorithm for pulmonary arterial hypertension (7th World Symposium). Eur Respir J 2024;64:2401325', year: 2024, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11525349/' },
  { id: 'pe-ers2026', label: 'Kovacs G et al. ERS clinical practice guidelines update for the treatment of pulmonary arterial hypertension. Eur Respir J 2026;68(5)', year: 2026, url: 'https://doi.org/10.1183/13993003.01178-2026', note: 'abstract only' },
  { id: 'pe-fourstrata', label: 'Boucly A et al. External validation of a refined four-stratum risk assessment score from the French pulmonary hypertension registry. Eur Respir J 2022;59:2102419', year: 2022, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9245192/' },
  { id: 'pe-threestrata', label: '2022 ESC/ERS three-strata risk table, reproduced by the Spanish Society of Cardiology working group', year: 2022, url: 'https://secardiologia.es/images/grupos-trabajo/hap/documentos/Riesgo.pdf', note: 'reproduction of the guideline table' },
  { id: 'pe-ctepd', label: 'Kim NH et al. Chronic thromboembolic pulmonary disease (7th World Symposium). Eur Respir J 2024;64:2401294', year: 2024, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11525345/' },
  { id: 'pe-group3', label: 'Pulmonary hypertension associated with lung disease: 7th World Symposium changes. Eur Respir J 2024', year: 2024, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11525344/' },
  { id: 'pe-peds2024', label: 'Ivy D et al. Embracing the challenges of neonatal and paediatric pulmonary hypertension (7th World Symposium). Eur Respir J 2024;64:2401345', year: 2024, url: 'https://doi.org/10.1183/13993003.01345-2024' },
  { id: 'pe-stellar', label: 'Phase 3 trial of sotatercept for treatment of pulmonary arterial hypertension (STELLAR). N Engl J Med 2023;388:1478-90', year: 2023, url: 'https://doi.org/10.1056/NEJMoa2213558', note: 'abstract only' },
  { id: 'pe-zenith', label: 'Sotatercept in patients with pulmonary arterial hypertension at high risk for death (ZENITH). N Engl J Med 2025;392:1987-2000', year: 2025, url: 'https://doi.org/10.1056/NEJMoa2415160', note: 'abstract only' },
  { id: 'pe-hyperion', label: 'Sotatercept for pulmonary arterial hypertension within the first year after diagnosis (HYPERION). N Engl J Med 2025;393:1599-611', year: 2025, url: 'https://doi.org/10.1056/NEJMoa2508170', note: 'abstract only' },
  { id: 'pe-winrevair', label: 'WINREVAIR (sotatercept-csrk) US prescribing information, revised 9/2026', year: 2026, url: 'https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/761363s012s016s017lbl.pdf' },
  { id: 'pe-ambition', label: 'Initial use of ambrisentan plus tadalafil in pulmonary arterial hypertension (AMBITION). N Engl J Med 2015;373:834-44', year: 2015, url: 'https://doi.org/10.1056/NEJMoa1413687', note: 'abstract only' },
  { id: 'pe-increase', label: 'Inhaled treprostinil in pulmonary hypertension due to interstitial lung disease (INCREASE). N Engl J Med 2021;384:325-34', year: 2021, url: 'https://doi.org/10.1056/NEJMoa2008470', note: 'abstract only' },
  { id: 'pe-adempas', label: 'ADEMPAS (riociguat) US prescribing information, revised 8/2026', year: 2026, url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7b57509a-3d5d-41d4-8fed-1471e26372a3' },
  { id: 'pe-rems', label: 'FDA. Embryofetal toxicity REMS removed for endothelin receptor antagonists, July 2025', year: 2025, url: 'https://content.govdelivery.com/accounts/USFDA/bulletins/3e877bf' },
  { id: 'pe-phpreg', label: 'Pulmonary arterial hypertension in pregnancy: a systematic review of outcomes in the modern era. Pulm Circ 2021', year: 2021, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8172332/' },
  { id: 'pe-hoeper2019', label: 'Hoeper MM et al. Intensive care, right ventricular support and lung transplantation in patients with pulmonary hypertension. Eur Respir J 2019;53:1801906', year: 2019, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6351385/' },
  { id: 'pe-epuhd', label: 'European Paediatric Pulmonary Vascular Disease Network. Acute severe pulmonary hypertension in the paediatric intensive care unit. Heart 2016;102 Suppl 2:ii57', year: 2016, url: 'https://heart.bmj.com/content/102/Suppl_2/ii57.full' },
  { id: 'pe-crisissurvey', label: 'Bernier ML et al. Spectrum of current management of pediatric pulmonary hypertensive crisis. Crit Care Explor 2019;1:e0037', year: 2019, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7063944/' },
  { id: 'pe-ilcor', label: 'ILCOR. Management of pulmonary hypertension with cardiac arrest in infants and children in the hospital setting: scoping review', year: 2024, url: 'https://costr.ilcor.org/document/management-of-pulmonary-hypertension-with-cardiac-arrest-in-infants-and-children-in-the-hospital-setting-pls-scr', note: 'good practice statements; page undated' },
];

/* ═══════════════ pe-dx */
const tDx: Topic = {
  id: 'pe-dx', name: 'PE: suspicion and diagnosis', short: 'PE diagnosis', pillar: 'vascular', hue: 350, icon: 'ScanSearch',
  oneLiner: 'Write down the probability first, pick one validated pathway, and let imaging answer only the question that is left.',
  bigIdeas: [
    'Every test for PE is read against the pretest probability. The same negative D-dimer closes one case and misleads in another.',
    'D-dimer excludes PE. It never diagnoses it: specificity is 39%.',
    'The cut-off now moves with age (ADJUST-PE), with three clinical items (YEARS) or with probability (PEGeD). Choose one pathway and finish it.',
    'PERC is a gate for people you already think do not have PE (gestalt under 15%). It is not a scoring system for everyone.',
    'PE kills through the right ventricle. ECG, echo and biomarkers show how hard it is working, not whether a clot is there.',
  ],
  tools: ['pe-workup', 'pe-bayes', 'rv-strain'],
  facts: [
    { title: 'Definitions', body: '- Acute PE: clot lodged in the pulmonary arteries, usually from a leg or pelvic vein.\n- VTE: DVT and PE together.\n- Pretest probability: your estimate of disease before the test.\n- Gestalt: that estimate made from experience, without a score.\n- FEU: fibrinogen-equivalent units, the D-dimer unit behind every cut-off on this page.\n- Mismatched defect: lung that is ventilated but not perfused.\n- Subsegmental PE: clot no more central than the subsegmental branches.', src: ['pe-esc2019', 'pe-ddu', 'pe-snmmi2026'] },
    { title: 'Why PE causes hypoxemia', body: 'Blocked vessels create dead space: ventilation without blood. Blood diverted to the open vessels overperfuses them (low V/Q), and low mixed venous oxygen from a falling output worsens it. Raised right atrial pressure can open a foramen ovale and shunt. Up to 40% of patients still have a normal SaO2 and about 20% a normal alveolar-arterial gradient.', src: ['pe-esc2019'] },
    { title: 'Why PE causes shock', body: 'PA pressure rises once more than half of the bed is blocked, helped by thromboxane and serotonin. An untrained RV fails at a mean PA pressure of about 40 mmHg: it dilates, the septum bows left, the LV underfills and output falls.', src: ['pe-arrigo', 'pe-ccjm'] },
    { title: 'Risk factors by strength', body: '- Strong (odds ratio over 10): lower-limb fracture, hip or knee replacement, major trauma, spinal cord injury, previous VTE, hospital stay for heart failure or AF, or myocardial infarction, within 3 months.\n- Moderate (2 to 9): cancer, chemotherapy, estrogen contraception, central venous line.\n- Weak (under 2): bed rest over 3 days, sitting still (long travel), age, obesity, pregnancy, varicose veins.', src: ['pe-esc2019'] },
    { title: 'Wells score', body: '- 3: clinical signs of DVT\n- 3: PE the most likely diagnosis\n- 1.5: heart rate over 100\n- 1.5: immobilisation or surgery in the last 4 weeks\n- 1.5: previous DVT or PE\n- 1: hemoptysis\n- 1: malignancy\nTwo-tier: 4 or less = unlikely, over 4 = likely. Three-tier: under 2 low, 2 to 6 moderate, over 6 high. In the 2001 cohort those bands held PE in 1.3%, 16.2% and 37.5%.', src: ['pe-wells2000', 'pe-wells2001'] },
    { title: 'Revised Geneva score', body: 'All items are objective: age over 65 (1), previous VTE (3), surgery or fracture within 1 month (2), active cancer (2), one-sided leg pain (3), hemoptysis (2), heart rate 75 to 94 (3) or 95 and above (5), pain on deep-vein palpation with one-sided edema (4). Low 0 to 3 (8% had PE), intermediate 4 to 10 (28%), high 11 or more (74%).', src: ['pe-geneva'] },
    { title: 'PERC', body: 'Use it only when gestalt is under 15%. All eight must hold: age under 50, pulse under 100, SpO2 95% or more, no hemoptysis, no estrogen, no surgery or trauma with admission in 4 weeks, no previous VTE, no one-sided leg swelling. All met: stop, no D-dimer. It applied to 20% of patients and missed 1.0%.', src: ['pe-perc'] },
    { title: 'D-dimer cut-offs', body: '- Fixed: 500 ng/mL FEU.\n- Age-adjusted: age x 10 over 50 years, if probability is not high. In people of 75 and over it raised exclusions from 6.4% to 29.7%.\n- YEARS: 1000 with no item, 500 with one or more (signs of DVT, hemoptysis, PE most likely). CTPA avoided in 48% against 34%.\n- PEGeD: 1000 at low probability, 500 at moderate.', src: ['pe-adjust', 'pe-years', 'pe-peged'], varies: true },
    { title: 'Imaging: CTPA or V/Q', body: 'CTPA is the usual first test: pooled sensitivity 93%, specificity 98%. V/Q is preferred when radiation to the breast, contrast or renal function matters, in pregnancy, and whenever chronic thromboembolic disease is the question. SPECT is positive with one segmental or two subsegmental mismatched defects. A normal perfusion scan excludes PE.', src: ['pe-ash2018', 'pe-snmmi2026', 'pe-esc2019'], updated: 'Updated 2026' },
    { title: 'When CT and suspicion disagree', body: 'In PIOPED II, CT sensitivity was 83% and specificity 96%. Predictive value was 96% when CT agreed with a high clinical probability, but the result was nondiagnostic when the two were discordant. High suspicion with a negative CT needs a second test; low suspicion with one small defect needs a second reading.', src: ['pe-pioped2'] },
    { title: 'ECG', body: 'Pooled frequency in PE: tachycardia 38%, T inversion V1-V4 29%, S1Q3T3 24%, AF 15%, incomplete RBBB 12%, complete RBBB 10%. These are signs of RV strain, not of clot. A normal ECG excludes nothing.', src: ['pe-ecgmeta', 'pe-esc2019'] },
    { title: 'Echo signs of RV overload', body: '- RV:LV basal ratio over 1.0\n- McConnell sign: free wall akinetic, apex moving\n- 60/60 sign: pulmonary acceleration time under 60 ms with a TR gradient under 60 mmHg\n- TAPSE under 16 mm\n- Mobile thrombus in the right heart\nIn shock with CT not feasible, unequivocal RV overload is enough to act on.', src: ['pe-esc2019', 'pe-ccjm'] },
    { title: 'Pregnancy', body: 'Start with leg ultrasound if there are DVT signs: a clot there means treat without chest imaging. Otherwise use pregnancy-adapted YEARS (same three items, 1000 and 500). It avoided CTPA in 65% of women seen in the first trimester and 32% in the third, with a 3-month VTE rate of 0.21%. If imaging is needed, ASH prefers V/Q.', src: ['pe-artemis', 'pe-ashpreg'], varies: true },
    { title: 'Children', body: 'No adult rule is validated under 18. In 75 children with suspected PE, Wells scores differed little (median 4.5 with PE, 4 without) and 15% of those with PE had a normal D-dimer. Ask about a central line, heart disease, cancer, estrogen, nephrotic syndrome and recent surgery, and image on clinical suspicion.', src: ['pe-kidswells'] },
    { title: 'Isolated subsegmental and incidental PE', body: 'Confirm it with an experienced reader, then scan both legs. With no proximal DVT and a low risk of recurrence, CHEST suggests surveillance over anticoagulation. The 2026 AHA/ACC scheme files asymptomatic incidental PE as category A and symptomatic subsegmental PE with a low score as B1.', src: ['pe-chest2021', 'pe-aha2026'], updated: 'Updated 2026', varies: true },
  ],
  traps: [
    'Scoring a long flight as Wells immobilisation. The item is bed immobilisation or surgery in the last 4 weeks.',
    'Using PERC without the under-15% gestalt gate, or in pregnancy.',
    'Sending a D-dimer when probability is high. A normal result does not safely exclude PE there.',
    'Applying the age x 10 rule to an assay that reports DDU. The rule is in FEU, and ASH advises against converting.',
    'Calling a nondiagnostic V/Q negative. It only shifts the odds slightly.',
    'Waiting for S1Q3T3. About three of four patients with PE do not have it.',
    'Changing pathway after the D-dimer is back because another cut-off gives the answer you hoped for.',
  ],
};

const qDx: Question[] = [
  { id: 'pe-dx-1', topic: 'pe-dx', stem: 'A 34-year-old man has one day of sharp left chest pain. HR 78, SpO2 99%, no leg swelling, no hemoptysis, no previous clot, no surgery, no hormones. You judge the chance of PE to be about 5%. What next?', choices: ['Order a D-dimer with a 500 ng/mL cut-off', 'Order CTPA because pain is pleuritic', 'Stop the PE workup without a blood test', 'Order bilateral compression ultrasound'], answer: 2, why: 'Gestalt is under 15% and all eight PERC criteria are met, so the workup ends without a D-dimer. A D-dimer here has a specificity near 39% and mostly buys false positives and CT. Pleuritic pain is not a PERC or Wells item.', src: ['pe-perc', 'pe-ash2018'] },
  { id: 'pe-dx-2', topic: 'pe-dx', stem: 'A 78-year-old woman has dyspnea. Wells score is 1.5. D-dimer is 710 ng/mL FEU. What is the best interpretation?', choices: ['PE is excluded, her cut-off is 780', 'PE is likely, the value is above 500', 'The test is void over the age of 75', 'PE is excluded only if V/Q is normal'], answer: 0, why: 'Over 50 years with a non-high probability the cut-off is age x 10, here 780 ng/mL FEU, so 710 excludes PE. In ADJUST-PE this raised exclusions in patients aged 75 or more from 6.4% to 29.7% with a failure rate of 0.3%. Using 500 sends most older patients to CT for no gain.', src: ['pe-adjust'] },
  { id: 'pe-dx-3', topic: 'pe-dx', stem: 'A 47-year-old flew for 11 hours yesterday and now has chest pain. HR 96, no leg signs, no previous clot, no cancer, no surgery. Another diagnosis is more likely. What is the Wells score?', choices: ['1.5, for immobilisation', '3, for travel and age', '4.5, PE is likely', '0, PE is unlikely'], answer: 3, why: 'The Wells item is immobilisation or surgery in the last 4 weeks, meaning bed rest, not sitting in a plane. Heart rate must exceed 100 to score. Long travel is only a weak risk factor, so the total is 0 and a D-dimer is enough.', src: ['pe-wells2000', 'pe-esc2019'] },
  { id: 'pe-dx-4', topic: 'pe-dx', stem: 'You use the YEARS pathway for a 44-year-old with no leg signs, no hemoptysis, and an alternative diagnosis that is more likely. D-dimer is 860 ng/mL FEU. What do you do?', choices: ['CTPA, the result is well above 500', 'Stop, the cut-off here is 1000', 'Repeat the D-dimer in 24 hours', 'V/Q scan to avoid radiation'], answer: 1, why: 'With no YEARS item the cut-off is 1000 ng/mL, so 860 excludes PE. The 500 threshold applies once one or more items are present. The pathway spared CTPA in 48% of patients against 34% with Wells and a fixed cut-off, with 0.61% VTE at 3 months.', src: ['pe-years'] },
  { id: 'pe-dx-5', topic: 'pe-dx', stem: 'Ten days after hip fracture surgery a 70-year-old has new hypoxemia, HR 120 and a tender swollen calf. Which test comes first?', choices: ['D-dimer with an age-adjusted cut-off', 'PERC, then D-dimer', 'CT pulmonary angiogram', 'Troponin, then decide'], answer: 2, why: 'Wells is at least 9 (DVT signs 3, PE most likely 3, heart rate 1.5, surgery 1.5), so probability is high and imaging comes first. A D-dimer would be raised after surgery and would not safely exclude PE even if normal. Troponin grades severity once PE is found; it does not find PE.', src: ['pe-wells2000', 'pe-ash2018', 'pe-esc2019'] },
  { id: 'pe-dx-6', topic: 'pe-dx', stem: 'A woman at 12 weeks of pregnancy has dyspnea and a swollen, painful left leg. She is stable. What is the best first test?', choices: ['Compression ultrasound of the leg', 'Low-dose CT pulmonary angiogram', 'Perfusion-only lung scintigraphy', 'D-dimer with an age-based cut-off'], answer: 0, why: 'In pregnancy-adapted YEARS, signs of DVT mean ultrasound first: a proximal clot is treated the same way and spares chest imaging. Perfusion scanning or CTPA follows if the leg is clear and the D-dimer is above the YEARS cut-off. Age-adjusted cut-offs were not validated in pregnancy.', src: ['pe-artemis', 'pe-ashpreg'] },
  { id: 'pe-dx-7', topic: 'pe-dx', stem: 'Clinical probability is high (about 60%), but the CTPA is reported as normal. What is the most accurate statement?', choices: ['A normal CTPA ends the workup in every patient', 'The D-dimer now decides if she needs treatment', 'The CTPA should be repeated the same afternoon', 'The results are discordant, so add another test'], answer: 3, why: 'In PIOPED II, CT was nondiagnostic when it disagreed with clinical probability; with a sensitivity of 83% a normal study at 60% leaves about a one in five chance of PE. Leg ultrasound or V/Q is the next step. A D-dimer adds nothing at high probability, and a second CT repeats the same limits.', src: ['pe-pioped2'] },
  { id: 'pe-dx-8', topic: 'pe-dx', stem: 'A 13-year-old with a central venous line for chemotherapy has sudden dyspnea and chest pain. D-dimer is normal. What is the best next step?', choices: ['Reassure, the D-dimer excludes PE', 'Image the chest for PE now', 'Calculate a Wells score first', 'Apply PERC and stop if negative'], answer: 1, why: 'Adult rules do not work in children: 15% of children with proven PE had a normal D-dimer, and the median Wells score was 4.5 with PE against 4 without. A central line and cancer are major pediatric risk factors, so suspicion alone justifies imaging. PERC was built for low-risk adults.', src: ['pe-kidswells'] },
];

const fDx: Flashcard[] = [
  { id: 'fc-pe-dx-1', topic: 'pe-dx', front: 'Wells PE items and points', back: 'DVT signs 3; PE most likely 3; HR over 100 1.5; immobilisation or surgery in 4 weeks 1.5; previous VTE 1.5; hemoptysis 1; malignancy 1. Over 4 = likely.' },
  { id: 'fc-pe-dx-2', topic: 'pe-dx', front: 'When may you use PERC?', back: 'Only when gestalt is under 15%. All 8 criteria met means no further testing.' },
  { id: 'fc-pe-dx-3', topic: 'pe-dx', front: 'Age-adjusted D-dimer', back: 'Over 50 years: age x 10 ng/mL FEU, if probability is not high.' },
  { id: 'fc-pe-dx-4', topic: 'pe-dx', front: 'YEARS items and cut-offs', back: 'Signs of DVT, hemoptysis, PE most likely. None: 1000 ng/mL. One or more: 500 ng/mL.' },
  { id: 'fc-pe-dx-5', topic: 'pe-dx', front: 'PEGeD cut-offs', back: 'Low probability: under 1000 ng/mL. Moderate: under 500 ng/mL.' },
  { id: 'fc-pe-dx-6', topic: 'pe-dx', front: 'D-dimer sensitivity and specificity for PE', back: '97% and 39% (ASH pooled). Good to exclude, useless to confirm.' },
  { id: 'fc-pe-dx-7', topic: 'pe-dx', front: 'Positive V/Q SPECT', back: 'At least one segmental or two subsegmental mismatched defects.' },
  { id: 'fc-pe-dx-8', topic: 'pe-dx', front: 'McConnell sign', back: 'Akinetic RV free wall with a moving apex.' },
  { id: 'fc-pe-dx-9', topic: 'pe-dx', front: '60/60 sign', back: 'Pulmonary acceleration time under 60 ms with a TR gradient under 60 mmHg: acute, not chronic, RV overload.' },
  { id: 'fc-pe-dx-10', topic: 'pe-dx', front: 'How often is S1Q3T3 present in PE?', back: 'About 24%. Tachycardia is commoner, at 38%.' },
  { id: 'fc-pe-dx-11', topic: 'pe-dx', front: 'First test in a pregnant patient with leg signs and suspected PE', back: 'Compression ultrasound of the leg.' },
  { id: 'fc-pe-dx-12', topic: 'pe-dx', front: 'Why not D-dimer in children?', back: '15% of children with proven PE had a normal value, and no pediatric cut-off is validated.' },
];

const cDx: CaseFile[] = [
  { id: 'case-pe-dx-1', topic: 'pe-dx', title: 'The flight that did not count', setting: 'Emergency department, evening', steps: [
    { prompt: 'A 58-year-old teacher has right-sided pleuritic pain since this morning. She landed from an 11-hour flight yesterday. No previous clot, cancer or surgery. A viral illness with cough started four days ago.', data: [{ label: 'HR', value: '94/min' }, { label: 'BP', value: '132/78 mmHg' }, { label: 'RR', value: '20/min' }, { label: 'SpO2', value: '95% on air' }, { label: 'Legs', value: 'normal' }], choices: [
      { text: 'Wells 1.5 for immobilisation on the flight', feedback: 'Sitting in a plane is not the Wells item. It means bed immobilisation or surgery in the last 4 weeks.' },
      { text: 'Wells 0, PE unlikely', correct: true, feedback: 'Heart rate is not over 100, the flight does not score, and pleurisy from a viral illness is more likely.' },
      { text: 'Wells 4.5, PE likely, order CTPA now', feedback: 'Nothing here supports that total. Overscoring sends her to CT without need.' }] },
    { prompt: 'Your gestalt is 10%. Can PERC end the workup?', choices: [
      { text: 'Yes, gestalt is under 15%', feedback: 'The gate is only half of the rule. All eight criteria must also be met.' },
      { text: 'Yes, she has no leg swelling', feedback: 'One criterion is not eight.' },
      { text: 'No, she is over 50', correct: true, feedback: 'Age under 50 is a criterion, so PERC fails and a D-dimer is needed.' }] },
    { prompt: 'The D-dimer is back.', data: [{ label: 'D-dimer', value: '560 ng/mL FEU', flag: 'high' }], choices: [
      { text: 'Stop: her cut-off is 580', correct: true, feedback: 'Age 58 x 10 = 580 ng/mL FEU and probability is not high, so PE is excluded.' },
      { text: 'CTPA: the laboratory flagged it as high', feedback: 'The flag uses 500 for everyone. Age adjustment was validated for this situation.' },
      { text: 'V/Q scan: a gentler way to be sure', feedback: 'A test that is not needed is not gentle. The pathway is complete.' }] },
    { prompt: 'She asks what she should come back for.', choices: [
      { text: 'Nothing, the test settles it for good', feedback: 'No pathway has a zero miss rate, and she still needs a diagnosis for the pain.' },
      { text: 'New leg swelling, fainting or worse breathlessness', correct: true, feedback: 'Name the signs of DVT, RV failure and progression, and treat the pleurisy.' },
      { text: 'A repeat D-dimer in one week to be safe', feedback: 'A repeat value in a well patient only creates false positives.' }] },
  ], takeaway: 'Score only what the item says, check both halves of PERC, and use the cut-off that belongs to the patient in front of you.', src: ['pe-wells2000', 'pe-perc', 'pe-adjust'] },
  { id: 'case-pe-dx-2', topic: 'pe-dx', title: 'A normal D-dimer in a teenager', setting: 'Pediatric emergency department', steps: [
    { prompt: 'A 15-year-old girl has two days of dyspnea and fainted on the stairs. She started a combined pill 10 weeks ago and has nephrotic syndrome in relapse.', data: [{ label: 'HR', value: '128/min', flag: 'high' }, { label: 'BP', value: '104/66 mmHg' }, { label: 'RR', value: '30/min', flag: 'high' }, { label: 'SpO2', value: '91% on air', flag: 'low' }], choices: [
      { text: 'Anxiety: teach slow breathing and observe', feedback: 'Anxiety does not cause hypoxemia. An SpO2 of 91% needs a cause.' },
      { text: 'PE: two strong clues and syncope', correct: true, feedback: 'Estrogen and nephrotic syndrome raise clot risk, and syncope with hypoxemia suggests a large clot.' },
      { text: 'Asthma: give salbutamol and reassess later', feedback: 'There is no wheeze or history given, and asthma does not explain the syncope.' }] },
    { prompt: 'A colleague has already sent a D-dimer: 380 ng/mL FEU, normal. What do you make of it?', choices: [
      { text: 'PE is excluded, look elsewhere', feedback: 'In children with proven PE, 15% had a normal D-dimer. Here suspicion is high as well.' },
      { text: 'Repeat it with a pediatric cut-off', feedback: 'There is no validated pediatric cut-off.' },
      { text: 'It changes nothing, go to imaging', correct: true, feedback: 'Neither Wells nor D-dimer usefully separates children with and without PE. High suspicion means imaging.' }] },
    { prompt: 'CTPA is available in 15 minutes. While you wait, which bedside test helps most?', data: [{ label: 'ECG', value: 'sinus tachycardia, T inversion V1-V4', flag: 'high' }], choices: [
      { text: 'Focused echo of the right ventricle', correct: true, feedback: 'It shows how close she is to RV failure and prepares the team if she collapses.' },
      { text: 'Spirometry, to rule out bronchospasm', feedback: 'Forced expiration in a child who fainted adds risk and no answer.' },
      { text: 'A second set of clotting tests', feedback: 'Useful before treatment, but it does not tell you what the RV is doing now.' }] },
    { prompt: 'Echo shows an RV larger than the LV with a still free wall and a moving apex.', choices: [
      { text: 'Chronic lung disease, plan outpatient tests', feedback: 'A sudden illness with this wall-motion pattern points to acute overload.' },
      { text: 'Cardiomyopathy, start a beta-blocker', feedback: 'Slowing and weakening a strained RV can precipitate arrest.' },
      { text: 'McConnell sign: acute RV overload', correct: true, feedback: 'Free-wall akinesia with apical sparing fits acute PE. Call the PE and intensive care teams before she goes to CT.' }] },
  ], takeaway: 'Adult rules and D-dimer do not exclude PE in children. Risk factors plus unexplained hypoxemia or syncope mean imaging, with the RV checked at the bedside first.', src: ['pe-kidswells', 'pe-esc2019', 'pe-ecgmeta'] },
];

/* pe-tx (PE: risk and treatment) goes here: not written, see the hand-back note */

/* ═══════════════ pulm-htn */
const tPh: Topic = {
  id: 'pulm-htn', name: 'Pulmonary hypertension and RV failure', short: 'PH', pillar: 'vascular', hue: 330, icon: 'Heart',
  oneLiner: 'A pressure is not a diagnosis: find the group, prove it with a catheter, and treat the stratum of risk.',
  bigIdeas: [
    'Pulmonary hypertension is a mean PA pressure above 20 mmHg at rest. The wedge and the resistance say where the problem sits.',
    'Left heart and lung disease cause most of it. PAH drugs do not help there and can harm.',
    'Every unexplained case gets a V/Q scan: group 4 is the one with a potential cure.',
    'PAH treatment starts with two drugs, or three if risk is high, and is stepped up by risk at 3 to 4 months.',
    'Patients die of the right ventricle. In a crisis, protect systemic pressure and remove triggers before adding vasodilators.',
  ],
  tools: ['rhc-reader', 'ph-group', 'pah-risk', 'ph-crisis'],
  facts: [
    { title: 'Definitions', body: '- mPAP: mean pulmonary artery pressure.\n- PAWP: wedge pressure, a stand-in for left atrial pressure.\n- PVR: (mPAP - PAWP) / cardiac output, in Wood units (WU).\n- TPG: mPAP - PAWP. DPG: diastolic PA pressure - PAWP.\n- PVRI: PVR x body surface area (WU·m²), used in children.\n- PAPi: PA pulse pressure / right atrial pressure, an index of RV function.\n- PAH: group 1 disease of the small arteries. PH is the wider term.', src: ['pe-wsphdef', 'pe-peds2024'] },
    { title: 'Hemodynamic classes', body: '- PH: mPAP over 20 mmHg at rest.\n- Pre-capillary: PAWP 15 or less and PVR over 2 WU.\n- Isolated post-capillary: PAWP over 15 and PVR 2 or less.\n- Combined: PAWP over 15 and PVR over 2.\n- Exercise PH: mPAP/cardiac output slope over 3 mmHg/L/min.\n- Unclassified: raised mPAP with normal wedge and PVR, usually high flow; no PH drugs.', src: ['pe-wsphdef'] },
    { title: 'The five groups', body: '1. PAH: idiopathic, heritable, drugs, connective tissue disease, HIV, portal hypertension, congenital heart disease, schistosomiasis, PVOD, newborn.\n2. Left heart disease.\n3. Lung disease or hypoxia.\n4. Pulmonary artery obstruction, mainly CTEPH.\n5. Multifactorial: sarcoidosis, blood and metabolic disease, renal failure.', src: ['pe-wsphdef'] },
    { title: 'What the 2024 symposium changed', body: 'The definition stayed. Long-term calcium channel blocker responders are a separate subgroup of idiopathic PAH again. Group 2 has new subgroups and group 3 is ordered by lung disease instead of lung function. Mitomycin C and carfilzomib joined the definite drug causes, next to dasatinib, fenfluramine and methamphetamine.', src: ['pe-wsphdef'], updated: 'Updated 2024' },
    { title: 'Echo probability', body: 'Tricuspid regurgitation velocity over 3.4 m/s: high. 2.9 to 3.4: intermediate. 2.8 or less: low, raised to intermediate by other signs (RV larger than LV, flat septum, dilated PA or right atrium). Echo estimates; only a catheter diagnoses.', src: ['pe-wsphdef'] },
    { title: 'Workup in order', body: 'Echo, then left heart, then lungs (spirometry, DLCO, CT, gas, sleep study), then V/Q, then right heart catheter. A DLCO under 40% points to parenchymal disease or PVOD: get a high-resolution CT. In systemic sclerosis, screen every year with echo, ECG and NT-proBNP. Offer genetic testing in idiopathic, familial, anorexigen and congenital heart PAH.', src: ['pe-wsphdef'] },
    { title: 'Catheter pitfalls', body: 'Read pressures at end-expiration. Measure output by direct Fick, or thermodilution if there is no shunt; the estimated-oxygen-uptake Fick is not advised. If the wedge is 13 to 15 and the story suggests the left heart, give 500 mL saline fast: a wedge over 18 points to left heart disease.', src: ['pe-wsphdef', 'pe-wsphlhd'] },
    { title: 'Vasoreactivity test', body: 'Only in idiopathic, heritable and drug-associated PAH. Inhaled nitric oxide is preferred. Positive: mPAP falls by 10 mmHg or more to about 40 mmHg or less, with output unchanged or higher. About 12% respond, and fewer than two thirds of them hold the benefit on a calcium channel blocker alone after a year.', src: ['pe-wsphdef'] },
    { title: 'PAH risk', body: 'At diagnosis use three strata (1-year mortality under 5%, 5 to 20%, over 20%), including right atrial pressure (under 8, 8 to 14, over 14 mmHg), cardiac index (2.5 or more, 2.0 to 2.4, under 2.0) and SvO2 (over 65, 60 to 65, under 60%). At follow-up use four strata: functional class, 6-minute walk (440, 320, 165 m) and NT-proBNP (300, 650, 1100 ng/L).', src: ['pe-threestrata', 'pe-fourstrata'] },
    { title: 'First treatment of PAH', body: 'Not high risk: an endothelin receptor antagonist plus a PDE5 inhibitor from the start. In AMBITION, ambrisentan 10 mg with tadalafil 40 mg cut events to 18% from 31% on one drug. High risk: add a parenteral prostacyclin at once. With major heart or lung comorbidity, one drug first may be preferred.', src: ['pe-chin2024', 'pe-ambition'] },
    { title: 'Sotatercept', body: 'It traps activins and slows vessel remodelling. ERS 2026 recommends adding it at intermediate-low, intermediate-high or high risk, and makes no recommendation at low risk. ZENITH: death, transplant or PAH admission 17.4% against 54.7%. HYPERION, in the first year: 10.6% against 36.9%.\nDose: 0.3 mg/kg, then 0.7 mg/kg under the skin every 3 weeks. Check hemoglobin and platelets before each of the first five doses. Do not start with platelets under 50 x 10⁹/L.', src: ['pe-ers2026', 'pe-zenith', 'pe-hyperion', 'pe-winrevair'], updated: 'Updated 2026' },
    { title: 'Drug safety', body: '- Riociguat never with a PDE5 inhibitor or nitrate; contraindicated in PH from idiopathic interstitial pneumonia.\n- Endothelin receptor antagonists and riociguat are teratogenic. In 2025 the FDA dropped the pregnancy REMS for endothelin antagonists; the label warning and contraception stay.\n- Never stop a prostacyclin infusion suddenly.\n- Anticoagulation is not routine in PAH, and registry data suggest harm in connective tissue disease.', src: ['pe-adempas', 'pe-rems', 'pe-chin2024'], updated: 'Updated 2025', varies: true },
    { title: 'Group 3', body: 'PH with interstitial lung disease: inhaled treprostinil, up to 12 breaths four times a day, added 31 m to the walk and cut clinical worsening to 22.7% from 33.1% (INCREASE). It has a US label for this. COPD: the same drug did harm (PERFECT stopped early). A PVR over 5 WU is severe: refer.', src: ['pe-increase', 'pe-group3'], varies: true },
    { title: 'CTEPH', body: 'Suspect it when breathlessness persists after 3 months of anticoagulation. V/Q first. Anticoagulate for life, with a VKA in antiphospholipid syndrome. Endarterectomy is first choice when operable, with about 2% mortality in expert centers. Otherwise balloon angioplasty (lung injury in about 10% of sessions) or riociguat, from 1 mg up to 2.5 mg three times a day.', src: ['pe-ctepd', 'pe-adempas'] },
    { title: 'Children', body: 'Same pressures, but resistance is indexed: pre-capillary PH needs a PVRI over 3 WU·m². For shunt lesions, a PVRI under 4 can be closed, 4 to 8 is a gray zone, over 8 is probably inoperable. Persistent PH of the newborn is covered in the neonatal topic.', src: ['pe-peds2024'] },
    { title: 'RV failure in the ICU and pregnancy', body: 'Find the trigger: infection, arrhythmia, missed drugs, PE. Aim for a negative fluid balance, SpO2 over 90%, and use norepinephrine or vasopressin with dobutamine or milrinone. Avoid intubation if you can; awake VA-ECMO bridges to transplant or recovery.\nPregnancy carries 12% maternal mortality in PAH, 20% in idiopathic disease; most deaths fall in the first days after birth.', src: ['pe-hoeper2019', 'pe-phpreg'] },
  ],
  traps: [
    'Starting a PDE5 inhibitor for a high echo pressure in a patient with a big left atrium. That is group 2 until a catheter says otherwise.',
    'Ruling out CTEPH with a normal CTPA. V/Q is the screening test.',
    'Giving a calcium channel blocker without a positive vasoreactivity test.',
    'Combining riociguat with sildenafil or tadalafil.',
    'Reading a falling PA pressure as recovery. With a falling output it means the RV is failing.',
    'Using the old 25 mmHg threshold. The definition is over 20 mmHg.',
    'Giving fluid boluses for hypotension in a dilated, failing RV.',
  ],
};

const qPh: Question[] = [
  { id: 'pulm-htn-1', topic: 'pulm-htn', stem: 'Right heart catheter: PA 75/30 (mean 45), PAWP 10 mmHg, cardiac output 5 L/min. What are the PVR and the class?', choices: ['3.5 WU, isolated post-capillary PH', '7 WU, pre-capillary PH', '9 WU, combined post- and pre-capillary PH', '7 WU, unclassified high-flow PH'], answer: 1, why: 'PVR is (45 - 10) / 5 = 7 WU. With a wedge of 15 or less and a PVR over 2 WU this is pre-capillary PH. Combined and post-capillary PH need a wedge above 15, and unclassified PH needs a PVR of 2 WU or less.', src: ['pe-wsphdef'] },
  { id: 'pulm-htn-2', topic: 'pulm-htn', stem: 'A 74-year-old with obesity, AF and a large left atrium has a TR velocity of 3.6 m/s. Catheter: mPAP 34, PAWP 24, PVR 1.9 WU. Best treatment plan?', choices: ['Sildenafil three times daily', 'Ambrisentan with tadalafil', 'Inhaled treprostinil trial', 'Treat the heart failure'], answer: 3, why: 'This is isolated post-capillary PH, group 2, so the treatment is that of the heart. PAH drugs are advised against here; trials in left heart disease failed or caused harm. Inhaled treprostinil is for PAH and PH with interstitial lung disease.', src: ['pe-wsphdef', 'pe-wsphlhd'] },
  { id: 'pulm-htn-3', topic: 'pulm-htn', stem: 'A 52-year-old is still breathless 5 months after a treated PE. Echo shows a TR velocity of 3.7 m/s. CTPA is read as normal. What next?', choices: ['Ventilation-perfusion scan', 'Vasoreactivity test', 'Stop the anticoagulant', 'Start oral selexipag'], answer: 0, why: 'V/Q is the first test for chronic thromboembolic disease and a negative scan excludes it; CTPA can miss webs and bands. Mismatched defects lead to a catheter and a CTEPH team. Anticoagulation continues for life if CTEPH is confirmed.', src: ['pe-ctepd', 'pe-wsphdef'] },
  { id: 'pulm-htn-4', topic: 'pulm-htn', stem: 'A 33-year-old with new idiopathic PAH is in functional class III. RA 9 mmHg, cardiac index 2.3, SvO2 63%. Vasoreactivity test is negative. What do you start?', choices: ['Tadalafil alone, review in a year', 'High-dose amlodipine', 'Ambrisentan plus tadalafil', 'Warfarin plus oxygen only'], answer: 2, why: 'She is at intermediate risk, so initial therapy is an endothelin receptor antagonist plus a PDE5 inhibitor. AMBITION showed half the events of single-drug therapy. Calcium channel blockers are only for positive vasoreactivity tests, and routine anticoagulation is no longer advised.', src: ['pe-chin2024', 'pe-ambition', 'pe-threestrata'] },
  { id: 'pulm-htn-5', topic: 'pulm-htn', stem: 'After 4 months on two oral PAH drugs a patient is in class III, walks 300 m and has an NT-proBNP of 900 ng/L. Which statement fits current guidance?', choices: ['Low risk: no change is needed now', 'Intermediate-high: step up and refer', 'Intermediate-low: only repeat the walk test', 'High: stop oral drugs and give iloprost alone'], answer: 1, why: 'Class III scores 3, 300 m scores 3 and 900 ng/L scores 3, a mean of 3: intermediate-high. The 2024 algorithm asks for a parenteral prostacyclin or sotatercept plus transplant referral, and ERS 2026 recommends sotatercept from intermediate-low upward. Oral therapy is continued, not stopped.', src: ['pe-fourstrata', 'pe-chin2024', 'pe-ers2026'] },
  { id: 'pulm-htn-6', topic: 'pulm-htn', stem: 'Before the third dose of sotatercept, hemoglobin has risen from 13.8 to 18.6 g/dL. What do you do?', choices: ['Give the dose and add aspirin', 'Give half of the planned dose', 'Delay the dose at least 3 weeks', 'Stop the drug permanently now'], answer: 2, why: 'The label asks for a delay of at least 3 weeks when hemoglobin rises more than 4 g/dL from baseline or more than 2 g/dL above the upper limit. The rise here is 4.8 g/dL. Permanent withdrawal is not required, and aspirin adds bleeding risk to a drug that already causes epistaxis and telangiectasia.', src: ['pe-winrevair'] },
  { id: 'pulm-htn-7', topic: 'pulm-htn', stem: 'A 4-month-old, day 1 after AV canal repair, desaturates and becomes hypotensive during tracheal suctioning. PA pressure equals systemic. First action?', choices: ['Stop suctioning and give 100% oxygen', 'Give a rapid 20 mL/kg saline bolus', 'Hyperventilate to a PaCO2 of 25', 'Start an IV sildenafil infusion first'], answer: 0, why: 'This is a pulmonary hypertensive crisis: remove the trigger and give oxygen, then deepen sedation and start inhaled nitric oxide. Volume overdistends the failing RV. Consensus advice is a PaCO2 of 35 to 40, not hyperventilation, and IV sildenafil can drop systemic pressure.', src: ['pe-epuhd', 'pe-ilcor'] },
  { id: 'pulm-htn-8', topic: 'pulm-htn', stem: 'A woman with stable idiopathic PAH in functional class II wants to conceive. What is the most accurate advice?', choices: ['Safe if she stays in class II', 'Safe with a planned cesarean', 'Safe once on ambrisentan', 'Advise against pregnancy'], answer: 3, why: 'Maternal mortality was 12% overall and 20% in idiopathic PAH in modern series, with most deaths in the first days after birth. Endothelin receptor antagonists and riociguat harm the fetus. She needs effective contraception and, if she chooses pregnancy, care at a PH center.', src: ['pe-phpreg', 'pe-chin2024'] },
];

const fPh: Flashcard[] = [
  { id: 'fc-pulm-htn-1', topic: 'pulm-htn', front: 'Definition of pulmonary hypertension', back: 'Mean PA pressure over 20 mmHg at rest, by right heart catheter.' },
  { id: 'fc-pulm-htn-2', topic: 'pulm-htn', front: 'Pre-capillary PH', back: 'mPAP over 20, PAWP 15 or less, PVR over 2 WU.' },
  { id: 'fc-pulm-htn-3', topic: 'pulm-htn', front: 'PVR formula', back: '(mPAP - PAWP) / cardiac output, in Wood units. 1 WU = 80 dyn·s·cm⁻⁵.' },
  { id: 'fc-pulm-htn-4', topic: 'pulm-htn', front: 'Exercise PH', back: 'mPAP/cardiac output slope over 3 mmHg/L/min between rest and exercise.' },
  { id: 'fc-pulm-htn-5', topic: 'pulm-htn', front: 'Positive vasoreactivity test', back: 'mPAP down by 10 mmHg or more to about 40 mmHg or less, output not reduced. Idiopathic, heritable or drug-associated PAH only.' },
  { id: 'fc-pulm-htn-6', topic: 'pulm-htn', front: 'TR velocity and probability of PH', back: 'Over 3.4 m/s high; 2.9 to 3.4 intermediate; 2.8 or less low unless other signs.' },
  { id: 'fc-pulm-htn-7', topic: 'pulm-htn', front: 'Four-strata walk distance cut-offs', back: 'Over 440, 320-440, 165-319, under 165 m (1 to 4 points).' },
  { id: 'fc-pulm-htn-8', topic: 'pulm-htn', front: 'Sotatercept dose', back: '0.3 mg/kg first, then 0.7 mg/kg, subcutaneous, every 3 weeks. Check hemoglobin and platelets.' },
  { id: 'fc-pulm-htn-9', topic: 'pulm-htn', front: 'First-line treatment of operable CTEPH', back: 'Pulmonary endarterectomy, plus lifelong anticoagulation.' },
  { id: 'fc-pulm-htn-10', topic: 'pulm-htn', front: 'Pediatric threshold for resistance', back: 'PVRI over 3 WU·m² (indexed to body surface area).' },
  { id: 'fc-pulm-htn-11', topic: 'pulm-htn', front: 'Inhaled treprostinil: which group 3 patients?', back: 'Interstitial lung disease (INCREASE). Not COPD (PERFECT stopped for harm).' },
  { id: 'fc-pulm-htn-12', topic: 'pulm-htn', front: 'PaCO2 target in a PH crisis', back: '35 to 40 mmHg. Correct acidosis; avoid hyperventilation.' },
];

const cPh: CaseFile[] = [
  { id: 'case-pulm-htn-1', topic: 'pulm-htn', title: 'Breathless for a year', setting: 'Pulmonary clinic', steps: [
    { prompt: 'A 41-year-old woman has had a year of exertional dyspnea and fainted once while climbing stairs. She has been treated for asthma without benefit.', data: [{ label: 'SpO2', value: '94% on air' }, { label: 'TR velocity', value: '4.2 m/s', flag: 'high' }, { label: 'LV and left atrium', value: 'normal' }, { label: 'Spirometry', value: 'normal' }, { label: 'DLCO', value: '61% predicted', flag: 'low' }], choices: [
      { text: 'Start tadalafil today and review in 3 months', feedback: 'Treatment before a catheter hides the diagnosis and could be wrong for groups 2, 3 and 4.' },
      { text: 'Get a V/Q scan before the catheter', correct: true, feedback: 'Left heart and lungs are clear, so chronic thromboembolic disease is the next thing to exclude.' },
      { text: 'Repeat the echo in a year if she gets worse', feedback: 'A velocity over 3.4 m/s with syncope is a high-probability, high-risk picture.' }] },
    { prompt: 'V/Q is normal. Catheter results are back.', data: [{ label: 'RA', value: '10 mmHg', flag: 'high' }, { label: 'mPAP', value: '52 mmHg', flag: 'high' }, { label: 'PAWP', value: '8 mmHg' }, { label: 'CO', value: '3.7 L/min' }, { label: 'Cardiac index', value: '2.1', flag: 'low' }, { label: 'SvO2', value: '62%', flag: 'low' }], choices: [
      { text: 'PVR about 12 WU: pre-capillary PH', correct: true, feedback: '(52 - 8) / 3.7 = 11.9 WU with a wedge of 8.' },
      { text: 'PVR about 5 WU: combined pre- and post-capillary', feedback: 'The wedge is 8, so there is no post-capillary part, and the resistance is far higher.' },
      { text: 'PVR about 14 WU: isolated post-capillary PH', feedback: 'Post-capillary PH needs a wedge over 15.' }] },
    { prompt: 'Serology, HIV and liver ultrasound are negative. mPAP falls from 52 to 47 mmHg on inhaled nitric oxide.', choices: [
      { text: 'A responder: start high-dose nifedipine', feedback: 'She needed a fall of at least 10 mmHg to about 40 or less. A calcium channel blocker here can cause collapse.' },
      { text: 'Not a responder: ERA plus PDE5 inhibitor', correct: true, feedback: 'Idiopathic PAH at intermediate risk is treated with two oral drugs from the start.' },
      { text: 'Not a responder: one drug, then add at a year', feedback: 'Single-drug starts had almost twice the events in AMBITION.' }] },
    { prompt: 'Four months later: class II, walk 400 m, NT-proBNP 480 ng/L.', choices: [
      { text: 'Low risk: extend visits to once a year', feedback: 'Scores are 1, 2 and 2: a mean of 1.67, intermediate-low.' },
      { text: 'High risk: stop tablets and list for transplant', feedback: 'No item reaches the high stratum, and oral drugs are kept.' },
      { text: 'Intermediate-low: offer add-on sotatercept', correct: true, feedback: 'ERS 2026 recommends it from intermediate-low risk upward. Check hemoglobin, platelets and contraception.' }] },
  ], takeaway: 'Group first, catheter second, vasoreactivity third. Then start two drugs and let the four-strata score decide what is added.', src: ['pe-wsphdef', 'pe-chin2024', 'pe-ers2026', 'pe-ambition', 'pe-fourstrata'] },
  { id: 'case-pulm-htn-2', topic: 'pulm-htn', title: 'Night one after surgery', setting: 'Pediatric cardiac ICU', steps: [
    { prompt: 'A 5-month-old boy with trisomy 21 is 8 hours out from repair of a large ventricular septal defect. During suctioning he turns gray.', data: [{ label: 'HR', value: '172/min', flag: 'high' }, { label: 'Arterial mean', value: '38 mmHg', flag: 'low' }, { label: 'PA mean', value: '46 mmHg', flag: 'high' }, { label: 'SpO2', value: '78%', flag: 'low' }, { label: 'Lactate', value: '3.9 mmol/L', flag: 'high' }], choices: [
      { text: 'Tamponade: open the chest at the bedside', feedback: 'Tamponade equalises filling pressures; it does not raise PA pressure above systemic during suctioning.' },
      { text: 'PH crisis: PA pressure is above systemic', correct: true, feedback: 'An abrupt rise in resistance with a fall in output, set off by suctioning.' },
      { text: 'Hypovolemia: give 20 mL/kg and watch', feedback: 'A bolus stretches a failing RV and pushes the septum further left.' }] },
    { prompt: 'Suctioning has stopped. What next?', choices: [
      { text: '100% oxygen, fentanyl, then paralysis', correct: true, feedback: 'Oxygen dilates the pulmonary bed and analgesia removes the sympathetic drive.' },
      { text: 'Hyperventilate by hand to a low PaCO2', feedback: 'High airway pressure compresses capillaries, and consensus advice is a PaCO2 of 35 to 40.' },
      { text: 'Wake him to assess his neurology', feedback: 'Agitation is a trigger.' }] },
    { prompt: 'PaCO2 is 38. PA mean is still 44, arterial mean 41.', choices: [
      { text: 'IV prostacyclin as a fast bolus', feedback: 'It dilates both beds, and systemic pressure cannot afford it.' },
      { text: 'Inhaled nitric oxide plus a vasopressor', correct: true, feedback: 'Nitric oxide lowers only pulmonary resistance; the vasopressor restores RV coronary flow and septal position.' },
      { text: 'Oral sildenafil by gastric tube and wait', feedback: 'Useful later to wean nitric oxide, far too slow now.' }] },
    { prompt: 'He improves for 20 minutes, then drifts: arterial mean 34, lactate 7.', choices: [
      { text: 'Double the nitric oxide again and recheck', feedback: 'Waiting on a drug that has stopped working loses the window.' },
      { text: 'Start CPR and call ECMO if there is no pulse', feedback: 'Cannulating during CPR has worse survival and more brain injury.' },
      { text: 'Call for VA-ECMO now, before he arrests', correct: true, feedback: 'Refractory crisis with rising lactate is the time to cannulate, before established acidosis.' }] },
  ], takeaway: 'Remove the trigger, oxygenate, sedate, normalise CO2 and pH, give inhaled nitric oxide, defend systemic pressure, and call ECMO early.', src: ['pe-epuhd', 'pe-crisissurvey', 'pe-ilcor'] },
];

export const DOMAIN: Domain = {
  sources,
  topics: [tDx, tPh],
  questions: [...qDx, ...qPh],
  flashcards: [...fDx, ...fPh],
  cases: [...cDx, ...cPh],
  notConfirmed: [
    'PE: the 2026 AHA/ACC acute PE guideline was read through its abstract, the AHA key points and summaries by guideline authors and educators; the full text refused the fetch.',
    'PE: Wells, PERC, YEARS, ADJUST-PE, PEGeD and Artemis were checked in their abstracts, not in full text.',
    'PE: the clot slider in the RV strain tool is a teaching model tuned to published limits (over half the bed blocked, mean PA pressure about 40 mmHg), not a patient predictor.',
    'PE in children: nephrotic syndrome and heart disease as risk factors are standard teaching and were not checked against a primary source.',
    'PH: the ERS 2026 PAH treatment update was read as abstract and news summary only; the full text is behind a PDF.',
    'PH: the 2022 ESC/ERS three-strata table was read in a reproduction by the Spanish Society of Cardiology, not in the guideline itself.',
    'PH: the vasoreactivity target is written as under 40 mmHg in one 7th World Symposium paper and as 40 or less in older guidance; the app says about 40 or less.',
    'PH crisis: the step order combines European consensus, an ILCOR statement and a North American survey; no trial tests the sequence, and the resistance dial uses illustrative step sizes.',
  ],
};
