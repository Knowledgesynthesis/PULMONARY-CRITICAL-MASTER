import type { CaseFile, Domain, Flashcard, Question, Source, Topic } from '../types';

/* Domain `ards`: definition and mechanism; protective ventilation and rescue; ECMO.
   Checked facts: /mnt/project-files/pulmonary-critical-work/verified-ards.md */

const sources: Source[] = [
  /* definition and mechanism */
  { id: 'ar-berlin', label: 'ARDS Definition Task Force. Acute respiratory distress syndrome: the Berlin Definition. JAMA 2012;307:2526-33', year: 2012, url: 'https://doi.org/10.1001/jama.2012.5669', note: 'abstract, with the criteria read in the 2024 Global Definition paper' },
  { id: 'ar-global', label: 'Matthay MA et al. A new global definition of acute respiratory distress syndrome. Am J Respir Crit Care Med 2024;209:37-47', year: 2024, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10870872/' },
  { id: 'ar-lungsafe', label: 'Bellani G et al. Epidemiology, patterns of care, and mortality for patients with ARDS in ICUs in 50 countries (LUNG SAFE). JAMA 2016;315:788-800', year: 2016, url: 'https://doi.org/10.1001/jama.2016.0291', note: 'abstract only' },
  { id: 'ar-nrdp', label: 'Matthay MA et al. Acute respiratory distress syndrome. Nat Rev Dis Primers 2019;5:18', year: 2019, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6709677/' },
  { id: 'ar-subph', label: 'Clinical phenotyping in ARDS: steps towards personalized medicine (review of the hyper- and hypoinflammatory subphenotypes)', year: 2025, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12565541/' },
  { id: 'ar-edema', label: 'Systematic review of diagnostic methods to differentiate ALI/ARDS from cardiogenic pulmonary edema', year: 2017, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6389074/' },
  { id: 'ar-lips', label: 'Performance of the Lung Injury Prediction Score in hospitalized patients', year: 2017, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5431079/' },
  { id: 'ar-herridge', label: 'Herridge MS et al. Functional disability 5 years after acute respiratory distress syndrome. N Engl J Med 2011;364:1293-304', year: 2011, url: 'https://pubmed.ncbi.nlm.nih.gov/21470008/', note: 'abstract only' },
  { id: 'ar-palicc2', label: 'Emeriaud G et al. Second international guidelines for pediatric ARDS (PALICC-2). Pediatr Crit Care Med 2023;24:143-68', year: 2023, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9848214/' },
  { id: 'ar-aep', label: 'Acute eosinophilic pneumonia. MSD Manual, professional version', year: 2026, url: 'https://www.merckmanuals.com/professional/pulmonary-disorders/interstitial-lung-diseases/acute-eosinophilic-pneumonia', note: 'secondary reference' },
  { id: 'ar-dah', label: 'Krause ML et al. Update on diffuse alveolar hemorrhage and pulmonary vasculitis. Immunol Allergy Clin North Am 2012', year: 2012, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3483562/' },
  /* ventilation and rescue */
  { id: 'ar-arma', label: 'ARDS Network. Ventilation with lower tidal volumes as compared with traditional tidal volumes. N Engl J Med 2000;342:1301-8', year: 2000, url: 'https://doi.org/10.1056/NEJM200005043421801', note: 'abstract, and the oxygenation table in a hosted copy' },
  { id: 'ar-ardsnet', label: 'NIH NHLBI ARDS Clinical Network. Mechanical ventilation protocol summary (2008 card)', year: 2008, url: 'https://www.adventhealth.com/sites/default/files/assets/ventilator_protocol_2008-07ardsnet-table.pdf', note: 'hospital-hosted copy of the ARDSNet card' },
  { id: 'ar-ats2024', label: 'Qadir N et al. An update on management of adult patients with ARDS: an official ATS clinical practice guideline. Am J Respir Crit Care Med 2024;209:24-36', year: 2024, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10870893/' },
  { id: 'ar-esicm', label: 'Grasselli G et al. ESICM guidelines on ARDS: definition, phenotyping and respiratory support strategies. Intensive Care Med 2023;49:727-59', year: 2023, url: 'https://doi.org/10.1007/s00134-023-07050-7' },
  { id: 'ar-sccm', label: 'Chaudhuri D et al. SCCM 2024 focused update: corticosteroids in sepsis, ARDS, and community-acquired pneumonia. Crit Care Med 2024;52:e219-33', year: 2024, url: 'https://sccm.org/clinical-resources/guidelines/guidelines/use-of-corticosteroids-in-sepsis-ards-cap', note: 'official recommendation page' },
  { id: 'ar-amato', label: 'Amato MBP et al. Driving pressure and survival in the acute respiratory distress syndrome. N Engl J Med 2015;372:747-55', year: 2015, url: 'https://doi.org/10.1056/NEJMsa1410639', note: 'abstract only' },
  { id: 'ar-alveoli', label: 'Brower RG et al. Higher versus lower PEEP in patients with ARDS (ALVEOLI). N Engl J Med 2004;351:327-36', year: 2004, url: 'https://doi.org/10.1056/NEJMoa032193', note: 'abstract only' },
  { id: 'ar-lovs', label: 'Meade MO et al. Low tidal volumes, recruitment maneuvers, and high PEEP for ALI and ARDS (LOVS). JAMA 2008;299:637-45', year: 2008, url: 'https://doi.org/10.1001/jama.299.6.637', note: 'abstract only' },
  { id: 'ar-express', label: 'Mercat A et al. PEEP setting in adults with ALI and ARDS (ExPress). JAMA 2008;299:646-55', year: 2008, url: 'https://pubmed.ncbi.nlm.nih.gov/18270353/', note: 'abstract only' },
  { id: 'ar-art', label: 'Cavalcanti AB et al. Effect of lung recruitment and titrated PEEP vs low PEEP on mortality in ARDS (ART). JAMA 2017;318:1335-45', year: 2017, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5710484/' },
  { id: 'ar-eit', label: 'EITVent trial: PEEP guided by electrical impedance tomography in moderate to severe ARDS. Am J Respir Crit Care Med, January 2026', year: 2026, url: 'https://reachmd.com/news/eit-guided-peep-did-not-lower-mortality-in-ards-trial/2486990/', note: 'read in a news summary' },
  { id: 'ar-babylung', label: 'Gattinoni L, Pesenti A. The concept of "baby lung". Intensive Care Med 2005;31:776-84', year: 2005, url: 'https://doi.org/10.1007/s00134-005-2627-z', note: 'abstract only' },
  { id: 'ar-pvcurve', label: 'Lu Q, Rouby JJ. Measurement of pressure-volume curves in patients on mechanical ventilation. Crit Care 2000;4:91-100', year: 2000, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC137332/' },
  { id: 'ar-proseva', label: 'Guerin C et al. Prone positioning in severe acute respiratory distress syndrome (PROSEVA). N Engl J Med 2013;368:2159-68', year: 2013, url: 'https://doi.org/10.1056/NEJMoa1214103' },
  { id: 'ar-guerin', label: 'Guerin C et al. Prone position in ARDS patients: why, when, how and for whom. Intensive Care Med 2020;46:2385-96', year: 2020, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7652705/' },
  { id: 'ar-pronecare', label: 'Prone position and mechanical ventilation. LITFL Critical Care Compendium', year: 2024, url: 'https://litfl.com/ccc/prone-position-and-mechanical-ventilation/', note: 'secondary reference for pressure points' },
  { id: 'ar-awake', label: 'Ehrmann S et al. Awake prone positioning for COVID-19 acute hypoxaemic respiratory failure: a meta-trial. Lancet Respir Med 2021;9:1387-95', year: 2021, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8378833/' },
  { id: 'ar-acurasys', label: 'Papazian L et al. Neuromuscular blockers in early ARDS (ACURASYS). N Engl J Med 2010;363:1107-16', year: 2010, url: 'https://doi.org/10.1056/NEJMoa1005372', note: 'abstract only' },
  { id: 'ar-rose', label: 'NHLBI PETAL Network. Early neuromuscular blockade in ARDS (ROSE). N Engl J Med 2019;380:1997-2008', year: 2019, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6741345/', note: 'abstract only' },
  { id: 'ar-dexaards', label: 'Villar J et al. Dexamethasone treatment for ARDS (DEXA-ARDS). Lancet Respir Med 2020;8:267-76', year: 2020, url: 'https://pubmed.ncbi.nlm.nih.gov/32043986/', note: 'abstract only' },
  { id: 'ar-capecod', label: 'Dequin PF et al. Hydrocortisone in severe community-acquired pneumonia (CAPE COD). N Engl J Med 2023;388:1931-41', year: 2023, url: 'https://doi.org/10.1056/NEJMoa2215145' },
  { id: 'ar-covid', label: 'RECOVERY Collaborative Group. Dexamethasone in hospitalized patients with Covid-19. N Engl J Med 2021;384:693-704', year: 2021, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7383595/', note: 'abstract only' },
  { id: 'ar-pjp', label: 'HHS adult and adolescent opportunistic infection guidelines: Pneumocystis pneumonia (27 May 2026)', year: 2026, url: 'https://clinicalinfo.hiv.gov/sites/g/files/mnhszr391/files/guidelines/documents/adult-adolescent-oi/pneumocystis-pneumonia-adult-adolescent-oi.pdf' },
  { id: 'ar-flu', label: 'Uyeki TM et al. IDSA 2018 update on diagnosis, treatment, chemoprophylaxis, and outbreak management of seasonal influenza. Clin Infect Dis 2019;68:e1-47', year: 2019, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6653685/' },
  { id: 'ar-steroidconv', label: 'Steroid conversion. LITFL Critical Care Compendium', year: 2020, url: 'https://litfl.com/ccc/steroid-conversion/', note: 'secondary reference' },
  { id: 'ar-factt', label: 'Grissom CK et al. Fluid management with a simplified conservative protocol for ARDS (FACTT Lite). Crit Care Med 2015;43:288-95', year: 2015, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4675623/', note: 'also reports the original FACTT results' },
  { id: 'ar-ino', label: 'Gebistorf F et al. Inhaled nitric oxide for ARDS in children and adults. Cochrane Database Syst Rev 2016;CD002787', year: 2016, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6464789/' },
  { id: 'ar-eden', label: 'NHLBI ARDS Network. Initial trophic vs full enteral feeding in acute lung injury (EDEN). JAMA 2012;307:795-803', year: 2012, url: 'https://pubmed.ncbi.nlm.nih.gov/22307571/', note: 'abstract only' },
  /* ECMO */
  { id: 'ar-eolia', label: 'Combes A et al. Extracorporeal membrane oxygenation for severe ARDS (EOLIA). N Engl J Med 2018;378:1965-75', year: 2018, url: 'https://doi.org/10.1056/NEJMoa1800385' },
  { id: 'ar-combes', label: 'Combes A et al. ECMO for severe ARDS: systematic review and individual patient data meta-analysis. Intensive Care Med 2020;46:2048-57', year: 2020, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7537368/', note: 'also the source for CESAR' },
  { id: 'ar-elsovv', label: 'Tonna JE et al. Management of adult patients supported with venovenous ECMO: ELSO guideline. ASAIO J 2021;67:601-10', year: 2021, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8315725/' },
  { id: 'ar-elsova', label: 'Lorusso R et al. ELSO interim guidelines for venoarterial ECMO in adult cardiac patients. ASAIO J 2021;67:827-44', year: 2021, url: 'https://elso.org/Portals/0/files/pdf/ELSO_Interim_Guidelines_for_Venoarterial.2.pdf' },
  { id: 'ar-elsogen', label: 'ELSO general guidelines for all extracorporeal life support cases, version 1.4', year: 2017, url: 'https://www.elso.org/Portals/0/ELSO%20Guidelines%20General%20All%20ECLS%20Version%201_4.pdf' },
  { id: 'ar-elsocirc', label: 'ELSO guidelines for adult and pediatric membrane oxygenation circuits. ASAIO J 2022', year: 2022, url: 'https://elso.org/Portals/0/files/pdf/ELSO_Guidelines_for_Adult_and_Pediatric_Membrane_Oxygenation_Circuits.pdf' },
  { id: 'ar-elsoac', label: 'McMichael ABV et al. 2021 ELSO adult and pediatric anticoagulation guidelines. ASAIO J 2022;68:303-10', year: 2022, url: 'https://doi.org/10.1097/MAT.0000000000001652' },
  { id: 'ar-lowhep', label: 'Reduced-intensity or no heparin versus standard heparin on ECMO: systematic review and meta-analysis', year: 2026, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12894395/' },
  { id: 'ar-neoecmo', label: 'Wild KT et al. ELSO guideline for neonatal respiratory failure. ASAIO J 2020;66:463-70', year: 2020, url: 'https://doi.org/10.1097/MAT.0000000000001153' },
  { id: 'ar-peds-ecmo', label: 'Neonatal and pediatric ECMO: indications and contraindications (review with tables)', year: 2021, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7864623/' },
  { id: 'ar-schmidt', label: 'Schmidt M et al. Blood oxygenation and decarboxylation determinants during venovenous ECMO for respiratory failure in adults. Intensive Care Med 2013;39:838-46', year: 2013, url: 'https://doi.org/10.1007/s00134-012-2785-8', note: 'abstract only' },
  { id: 'ar-cavayas', label: 'Cavayas YA et al. The early change in PaCO2 after ECMO initiation is associated with neurological complications. Am J Respir Crit Care Med 2020;201:1525-35', year: 2020, url: 'https://pubmed.ncbi.nlm.nih.gov/32251606/', note: 'abstract only' },
  { id: 'ar-ibcc', label: 'Farkas J. ECMO. Internet Book of Critical Care (EMCrit)', year: 2025, url: 'https://emcrit.org/ibcc/ecmo/', note: 'secondary reference for circuit pressures and troubleshooting' },
  { id: 'ar-resp', label: 'Schmidt M et al. Predicting survival after ECMO for severe acute respiratory failure: the RESP score. Am J Respir Crit Care Med 2014;189:1374-82', year: 2014, url: 'https://doi.org/10.1164/rccm.201311-2023OC', note: 'abstract only' },
  { id: 'ar-respitems', label: 'RESP score items and points (MDCalc)', year: 2026, url: 'https://www.mdcalc.com/calc/10143', note: 'class survival table read on a second page (rccc.eu)' },
  { id: 'ar-save', label: 'SAVE score for venoarterial ECMO (Schmidt 2015): constant and class survival, table in J Extra Corpor Technol 2026', year: 2026, url: 'https://ject.edpsciences.org/articles/ject/full_html/2026/02/ject250085/T6.html', note: 'secondary table; items read on MDCalc' },
  { id: 'ar-registry', label: 'ELSO Registry report on international practice and outcomes, runs 2009-2022. ASAIO J 2024', year: 2024, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10962646/' },
  { id: 'ar-ecpr', label: 'Review of extracorporeal CPR trials: ARREST, Prague OHCA, INCEPTION', year: 2024, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10904351/', note: 'the three trials read via this review' },
  { id: 'ar-eclsshock', label: 'Thiele H et al. Extracorporeal life support in infarct-related cardiogenic shock (ECLS-SHOCK). N Engl J Med 2023', year: 2023, url: 'https://www.acc.org/Latest-in-Cardiology/Clinical-Trials/2023/08/24/00/03/ecls-shock', note: 'read in the ACC trial summary' },
];

const topics: Topic[] = [];
const questions: Question[] = [];
const flashcards: Flashcard[] = [];
const cases: CaseFile[] = [];

/* ═════════ TOPIC 1: definition and mechanism */
topics.push({
  id: 'ards-dx', name: 'ARDS: definition and mechanism', short: 'ARDS', pillar: 'ards', hue: 265, icon: 'ScanSearch',
  oneLiner: 'A leaky alveolar wall, wet heavy lungs on both sides, and hypoxemia that oxygen alone does not fix, within a week of an insult.',
  bigIdeas: [
    'ARDS is a syndrome with a cause. Pneumonia, sepsis, aspiration and trauma do most of it. Name the cause, because you treat the cause.',
    'The barrier breaks at normal hydrostatic pressure. Protein-rich fluid floods alveoli, surfactant fails, dependent lung collapses.',
    'Shunt explains the hypoxemia and the small open lung explains the stiffness. Those two facts drive every ventilator rule.',
    'Berlin 2012 needs a ventilator and a blood gas. The 2024 Global Definition also counts high-flow oxygen, pulse oximetry and ultrasound.',
    'It gets missed. In 50 countries clinicians recognized half of mild cases and four in five severe ones.',
  ],
  tools: ['ards-phases', 'ards-criteria', 'edema-sorter', 'oxygenation-index'],
  facts: [
    { title: 'Words you need', body: '- ARDS: acute inflammatory lung injury with leaky alveolar capillaries, bilateral opacities and hypoxemia.\n- P/F: PaO2 divided by FiO2. S/F: SpO2 divided by FiO2.\n- DAD, diffuse alveolar damage: the tissue pattern of edema, hyaline membranes and lost type 1 cells.\n- Shunt: blood that passes the lung without meeting gas.\n- HFNO: high-flow nasal oxygen. PEEP: pressure left in the airway at end expiration.\n- Acute lung injury (ALI): the pre-2012 name for P/F 200 to 300; now mild ARDS.', src: ['ar-nrdp', 'ar-berlin'] },
    { title: 'Berlin Definition (2012)', body: 'All four:\n- Timing: within 1 week of an insult or new respiratory symptoms.\n- Imaging: bilateral opacities on film or CT, not explained by effusion, collapse or nodules.\n- Origin: not fully explained by heart failure or fluid overload; echo if no risk factor.\n- Oxygenation on PEEP or CPAP of 5 cm H2O or more: mild P/F over 200 to 300, moderate over 100 to 200, severe 100 or less.', src: ['ar-berlin', 'ar-global'] },
    { title: 'What severity predicts', body: 'Mortality in the Berlin cohorts: mild 27%, moderate 32%, severe 45%. Survivors were ventilated for a median of 5, 7 and 9 days. LUNG SAFE hospital mortality: 35, 40 and 46%. The bands separate groups, not patients: the area under the curve is 0.58.', src: ['ar-berlin', 'ar-lungsafe'] },
    { title: 'Global Definition: nonintubated ARDS', body: 'P/F 300 or less, or S/F 315 or less with SpO2 97% or less, on HFNO at 30 L/min or more, or on NIV/CPAP with 5 cm H2O or more. No severity bands. Timing stays at 1 week.', src: ['ar-global'], updated: 'Published 2024' },
    { title: 'Global Definition: intubated ARDS', body: 'PEEP 5 cm H2O or more.\n- Mild: P/F over 200 to 300, or S/F over 235 to 315.\n- Moderate: P/F over 100 to 200, or S/F over 148 to 235.\n- Severe: P/F 100 or less, or S/F 148 or less.\nS/F counts only while SpO2 is 97% or less.', src: ['ar-global'], updated: 'Published 2024' },
    { title: 'Global Definition: resource-limited settings', body: 'S/F 315 or less is enough. No minimum PEEP, oxygen flow or device. Bilateral B-lines or consolidation on ultrasound by a trained operator replace the film. On low-flow oxygen estimate FiO2 as 0.21 + 0.03 x flow in L/min. Above 1,000 m multiply the ratio by barometric pressure/760.', src: ['ar-global'], varies: true },
    { title: 'Causes', body: '- Direct: pneumonia (first), aspiration, contusion, inhalation, drowning.\n- Indirect: nonpulmonary sepsis, major trauma, shock, transfusion (TRALI), pancreatitis, burns, drug overdose.', src: ['ar-nrdp', 'ar-global'] },
    { title: 'Mechanism in four steps', body: '- Injury to endothelium and epithelium opens the barrier.\n- Protein-rich edema and neutrophils fill alveoli and inactivate surfactant.\n- Dependent lung collapses under its own weight, so blood shunts.\n- The ventilator adds a second injury by stretching what is still open.', src: ['ar-nrdp', 'ar-babylung'] },
    { title: 'Three phases that overlap', body: '- Exudative, about days 0 to 7: edema, hyaline membranes, neutrophils, microthrombi.\n- Proliferative, from about day 7, sometimes past 3 weeks: type 2 cells multiply, clear fluid and rebuild the lining.\n- Fibrotic, only in some: collagen, dead space, long ventilation.\nOf patients who met Berlin and came to autopsy, 45% had DAD; the rest had mostly pneumonia.', src: ['ar-nrdp'] },
    { title: 'Why oxygen alone fails', body: 'Shunted blood never sees the inspired oxygen. With a large shunt, raising FiO2 barely moves PaO2; opening lung with PEEP or prone does. Dead space also rises, from microthrombi and overdistension, and predicts death.', src: ['ar-nrdp'] },
    { title: 'ARDS or cardiogenic edema', body: '- Ultrasound: spared areas, ragged pleura and reduced sliding favour ARDS; even B-lines with a smooth pleura favour the heart.\n- BNP under 100 pg/mL: 95% specific for ARDS, only 27% sensitive.\n- BNP over 500 pg/mL: 83% specific for cardiogenic edema.\n- Edema to plasma protein ratio over 0.65: ARDS.\nEcho gives the most useful answer. The two can coexist.', src: ['ar-edema', 'ar-nrdp'] },
    { title: 'Mimics that need another treatment', body: 'No clear trigger after a careful search? Think of:\n- Acute eosinophilic pneumonia: often a new smoker, lavage eosinophils over 25%, better within 1 to 2 days of steroids.\n- Diffuse alveolar hemorrhage: falling hemoglobin, each lavage aliquot bloodier; high-dose methylprednisolone if immune.\n- Organizing pneumonia, heart failure.\nBronchoscopy with lavage and echo answer most of these.', src: ['ar-nrdp', 'ar-aep', 'ar-dah'] },
    { title: 'Workup in the first hours', body: '- Blood gas on known settings, plateau pressure, film or CT.\n- Echo, BNP.\n- Cultures, respiratory viral PCR, urinary antigens; look for an abdominal or line source.\n- Ask about aspiration, recent transfusion, new drugs, vaping, travel, immune status.', src: ['ar-nrdp'] },
    { title: 'Two inflammatory subphenotypes', body: 'Hyperinflammatory: high IL-6, IL-8 and PAI-1, more shock and organ failure. 90-day mortality 44 vs 23% in ARMA and 51 vs 19% in ALVEOLI. Looking back, the groups responded differently to fluids and simvastatin. No trial has yet assigned treatment by subphenotype, so it does not change care today.', src: ['ar-subph'] },
    { title: 'Finding it early, preventing it, and living after it', body: '- Lung Injury Prediction Score 4 or more: sensitivity 90%, but only 17% of those flagged developed ARDS.\n- Preventive aspirin and steroids failed. What helps: early treatment of infection, small breaths from the first hour, aspiration precautions, and plasma without female donors (it cut TRALI).\n- Five years on, survivors walked 436 m in 6 minutes, 76% of predicted, although lung function was near normal.', src: ['ar-lips', 'ar-nrdp', 'ar-herridge'] },
  ],
  traps: [
    'Reading S/F at SpO2 99%. The curve is flat there. Lower FiO2 until SpO2 is 97% or less, then calculate.',
    'Waiting for the ventilator to say "ARDS". High flow at 30 L/min with S/F 315 or less already counts under the Global Definition.',
    'Calling a P/F of 150 "severe". Berlin severe is 100 or less. The 150 line is the prone threshold.',
    'Ruling out ARDS because the wedge is high. Both can be present; ask whether overload fully explains the picture.',
    'Giving Berlin moderate or severe to someone on NIV. Berlin allows only mild outside the ventilator.',
    'Stopping at the label. ARDS without a named cause is an unfinished diagnosis.',
    'Using the adult label in children. Pediatric ARDS has its own rules: one-sided opacity counts, and severity uses the oxygenation index.',
  ],
});

questions.push(
  { id: 'ards-dx-1', topic: 'ards-dx', stem: 'A 44-year-old with influenza has bilateral opacities on day 3. He breathes high-flow oxygen at 50 L/min, FiO2 0.60. SpO2 is 90%. Echo is normal. No blood gas is available yet. Which statement is right?', choices: ['He meets Berlin, moderate', 'He meets neither definition until a gas is drawn', 'He meets the Global Definition, nonintubated', 'He has ARDS only once PEEP is applied'], answer: 2, why: 'S/F is 90/0.60 = 150, SpO2 is 97% or less and flow is at least 30 L/min, so he meets the 2024 nonintubated category. Berlin needs PEEP or CPAP of 5 cm H2O and a PaO2, so it does not apply. A gas is useful but not required.', src: ['ar-global'] },
  { id: 'ards-dx-2', topic: 'ards-dx', stem: 'A ventilated woman has PaO2 72 mmHg on FiO2 0.60 and PEEP 10 cm H2O, bilateral opacities and septic shock from pyelonephritis that began 2 days ago. What is the Berlin category?', choices: ['Moderate', 'Mild', 'Severe', 'Not ARDS, because the infection is not in the lung'], answer: 0, why: 'P/F = 72/0.60 = 120, which lies between 100 and 200. Severe starts at 100 or less, and mild needs more than 200. Nonpulmonary sepsis is one of the commonest triggers.', src: ['ar-berlin'] },
  { id: 'ards-dx-3', topic: 'ards-dx', stem: 'On day 2 of ARDS, FiO2 is raised from 0.6 to 1.0. PaO2 goes from 58 to 63 mmHg. Which mechanism best explains the poor response?', choices: ['Hypoventilation from sedation', 'Diffusion limitation across membranes', 'Low mixed venous saturation alone', 'Shunt through flooded alveoli'], answer: 3, why: 'Shunted blood never meets alveolar gas, so extra FiO2 changes little. Hypoventilation and diffusion limitation both correct with high FiO2. Low venous saturation worsens the effect of a shunt but needs a shunt to matter.', src: ['ar-nrdp'] },
  { id: 'ards-dx-4', topic: 'ards-dx', stem: 'Autopsy of a man who died on day 5 of ARDS shows eosinophilic material lining the alveolar ducts, edema and few type 1 cells. What is the material?', choices: ['Collagen laid down by fibroblasts', 'Hyaline membranes', 'Surfactant from multiplying type 2 cells', 'Amyloid'], answer: 1, why: 'Hyaline membranes, made of fibrin and cell debris, are the signature of the exudative phase, about the first 7 days. Collagen belongs to the later fibrotic path. Type 2 cells multiply from the second week and do not form eosinophilic membranes.', src: ['ar-nrdp'] },
  { id: 'ards-dx-5', topic: 'ards-dx', stem: 'A 70-year-old is breathless with bilateral opacities. Which finding points most to ARDS rather than cardiogenic edema?', choices: ['Spared areas and reduced sliding on ultrasound', 'BNP 900 pg/mL', 'Ground glass around both hila with a right effusion', 'PaO2/FiO2 of 110'], answer: 0, why: 'Patchy B-lines, spared areas and reduced pleural sliding reflect inflammation of lung and pleura. A BNP over 500 pg/mL and central ground glass favour the heart. The P/F ratio measures severity in both and separates neither.', src: ['ar-edema'] },
  { id: 'ards-dx-6', topic: 'ards-dx', stem: 'A clinician in a clinic at 2,400 m calculates a P/F of 285 mmHg. Barometric pressure is 570 mmHg. How should the ratio be handled?', choices: ['Use it unchanged; ratios cancel altitude', 'Divide by 0.75, giving 380', 'Multiply by 0.75, giving 214', 'Switch to S/F, which needs no correction'], answer: 2, why: 'Above 1,000 m the ratio is multiplied by barometric pressure/760: 285 x 0.75 = 214. FiO2 does not cancel altitude because the inspired PO2 also depends on pressure. The same correction applies to S/F.', src: ['ar-global'] },
  { id: 'ards-dx-7', topic: 'ards-dx', stem: 'In LUNG SAFE, how was ARDS managed across 50 countries?', choices: ['Most severe cases were proned', 'It was recognized in only half of mild cases', 'Plateau pressure was measured in nearly everyone', 'ARDS made up about 2% of ICU admissions'], answer: 1, why: 'Recognition ran from 51% in mild to 79% in severe ARDS. Only 16% of severe cases were proned, plateau pressure was recorded in 40%, and ARDS made up 10.4% of ICU admissions.', src: ['ar-lungsafe'] },
  { id: 'ards-dx-8', topic: 'ards-dx', stem: 'A 23-year-old who started smoking 2 weeks ago has 3 days of fever, dyspnea and bilateral opacities with P/F 160. No infection, aspiration or other trigger is found. Echo is normal. What is the best next test?', choices: ['Right heart catheter', 'Repeat blood cultures and wait two more days', 'Open lung biopsy today', 'Bronchoscopy with lavage and cell count'], answer: 3, why: 'No trigger means you should look for a mimic. New smoking suggests acute eosinophilic pneumonia, which lavage shows (eosinophils over 25%) and steroids turn around in 1 to 2 days. A normal echo makes catheterization low yield, and biopsy comes only if lavage does not answer.', src: ['ar-aep', 'ar-nrdp'] },
  { id: 'ards-dx-9', topic: 'ards-dx', stem: 'A trainee wants to choose fluids by inflammatory subphenotype because the hyperinflammatory group has higher mortality. What is the best answer?', choices: ['Do it: the FACTT trial assigned fluids by subphenotype', 'Do it if IL-6 is raised', 'Not yet: the differences come from looking back at old trials', 'Never: subphenotypes have the same mortality'], answer: 2, why: 'Mortality does differ (44 vs 23% in ARMA), but the treatment differences are retrospective. No trial has assigned therapy by subphenotype. A single raised IL-6 does not define the class.', src: ['ar-subph'] },
);

flashcards.push(
  { id: 'fc-ards-dx-1', topic: 'ards-dx', front: 'Berlin severity bands (P/F on PEEP 5 or more)', back: 'Mild over 200 to 300. Moderate over 100 to 200. Severe 100 or less.' },
  { id: 'fc-ards-dx-2', topic: 'ards-dx', front: 'Berlin mortality: mild, moderate, severe', back: '27%, 32%, 45%.' },
  { id: 'fc-ards-dx-3', topic: 'ards-dx', front: 'Global Definition: who counts without a tube?', back: 'HFNO 30 L/min or more, or NIV/CPAP 5 cm H2O or more, with P/F 300 or less or S/F 315 or less.' },
  { id: 'fc-ards-dx-4', topic: 'ards-dx', front: 'S/F cutoffs that match P/F 300, 200 and 100', back: '315, 235 and 148. Valid only at SpO2 97% or less.' },
  { id: 'fc-ards-dx-5', topic: 'ards-dx', front: 'Diffuse alveolar damage', back: 'Edema, hyaline membranes, loss of type 1 cells. Found in about 45% of Berlin ARDS at autopsy.' },
  { id: 'fc-ards-dx-6', topic: 'ards-dx', front: 'Type 2 cells: three jobs', back: 'Make surfactant, clear alveolar fluid, replace dead type 1 cells.' },
  { id: 'fc-ards-dx-7', topic: 'ards-dx', front: 'Timing of the exudative and proliferative phases', back: 'Exudative about days 0 to 7. Proliferative after that, sometimes beyond 3 weeks.' },
  { id: 'fc-ards-dx-8', topic: 'ards-dx', front: 'Edema fluid to plasma protein ratio', back: 'Over 0.65: permeability edema (ARDS). Under 0.65: hydrostatic.' },
  { id: 'fc-ards-dx-9', topic: 'ards-dx', front: 'Four leading triggers of ARDS', back: 'Pneumonia, nonpulmonary sepsis, aspiration, major trauma.' },
  { id: 'fc-ards-dx-10', topic: 'ards-dx', front: 'ARDS share of ICU admissions (LUNG SAFE)', back: '10.4% of admissions, 23.4% of ventilated patients.' },
  { id: 'fc-ards-dx-11', topic: 'ards-dx', front: 'Oxygenation index', back: 'Mean airway pressure x FiO2 x 100 / PaO2. Example: 15 x 0.6 x 100 / 60 = 15.' },
  { id: 'fc-ards-dx-12', topic: 'ards-dx', front: 'Estimated FiO2 on low-flow oxygen', back: '0.21 + 0.03 x flow in L/min. At 10 L/min: 0.51.' },
);

cases.push(
  {
    id: 'case-ards-dx-1', topic: 'ards-dx', title: 'Bilateral white lungs, two possible stories', setting: 'Emergency department. A 58-year-old woman, 2 days after a urinary infection was treated with tablets. History of hypertension. Temperature 39.1 C, BP 84/48, breathing 36/min.',
    steps: [
      { prompt: 'She is on high-flow oxygen. Is this ARDS already?', data: [{ label: 'HFNO', value: '50 L/min, FiO2 0.70' }, { label: 'SpO2', value: '91%', flag: 'low' }, { label: 'Film', value: 'Bilateral opacities' }, { label: 'Lactate', value: '4.6 mmol/L', flag: 'high' }], choices: [
        { text: 'No, because ARDS cannot be diagnosed without a ventilator and PEEP', feedback: 'That is the Berlin rule. The Global Definition accepts HFNO at 30 L/min or more.' },
        { text: 'Yes by the Global Definition, if the heart is not the cause', correct: true, feedback: 'S/F is 91/0.70 = 130, well under 315, with a risk factor inside 7 days. The remaining question is the heart.' },
        { text: 'Yes, and severe', feedback: 'The nonintubated category has no severity bands.' } ] },
      { prompt: 'What separates the two stories fastest?', choices: [
        { text: 'Bedside echo and lung ultrasound', correct: true, feedback: 'LV function is normal and the valves are quiet. The lungs show patchy B-lines, spared areas and a ragged pleural line.' },
        { text: 'A trial of furosemide and a repeat film in six hours', feedback: 'In septic shock with BP 84/48 that could do harm, and a slow answer is no answer.' },
        { text: 'Wedge pressure', feedback: 'Invasive, slow, and a raised wedge would not exclude ARDS.' } ] },
      { prompt: 'She tires and is intubated. First gas on FiO2 0.80 and PEEP 10:', data: [{ label: 'PaO2', value: '76 mmHg', flag: 'low' }, { label: 'PaCO2', value: '48 mmHg', flag: 'high' }, { label: 'Plateau', value: '29 cm H2O' }], choices: [
        { text: 'Moderate ARDS', feedback: 'P/F is 76/0.80 = 95. Moderate needs more than 100.' },
        { text: 'Mild ARDS', feedback: 'Mild is over 200 to 300.' },
        { text: 'Severe ARDS', correct: true, feedback: 'P/F 95 is 100 or less. It also sits under the prone line of 150.' } ] },
      { prompt: 'Which action treats the ARDS itself?', choices: [
        { text: 'Culture, broad antibiotics and imaging of the urinary tract', correct: true, feedback: 'CT shows an obstructed infected kidney. Draining it stops the insult that drives the lung.' },
        { text: 'FiO2 1.0 until PaO2 passes 100 mmHg', feedback: 'The target is 55 to 80 mmHg. High FiO2 does not close a shunt.' },
        { text: 'Surfactant', feedback: 'Surfactant replacement failed in adult trials.' } ] },
    ],
    takeaway: 'Define it early, exclude the heart with ultrasound, grade it on the ventilator, then find the source: ARDS heals only when its cause does.', src: ['ar-global', 'ar-edema', 'ar-berlin'],
  },
  {
    id: 'case-ards-dx-2', topic: 'ards-dx', title: 'A ratio that does not fit the film', setting: 'High-altitude district hospital, 2,000 m, barometric pressure 600 mmHg. A 16-year-old boy, 60 kg, had vomited and lost consciousness 20 hours ago after a seizure. No blood gas machine.',
    steps: [
      { prompt: 'He wears a mask at 8 L/min. SpO2 is 89%. What FiO2 will you use for the ratio?', data: [{ label: 'SpO2', value: '89%', flag: 'low' }, { label: 'Oxygen', value: '8 L/min' }, { label: 'Breathing', value: '34/min', flag: 'high' }], choices: [
        { text: '0.80', feedback: 'Ten percent per liter overestimates.' },
        { text: '0.45', correct: true, feedback: '0.21 + 0.03 x 8 = 0.45, the estimate printed with the Global Definition.' },
        { text: 'It cannot be estimated', feedback: 'The definition gives a formula for exactly this setting.' } ] },
      { prompt: 'S/F is 89/0.45 = 198. What about the altitude?', choices: [
        { text: 'Multiply by 600/760, giving 156', correct: true, feedback: 'Above 1,000 m the ratio is corrected by barometric pressure/760.' },
        { text: 'Ignore it, because S/F already adjusts for pressure', feedback: 'Above 1,000 m the correction matters.' },
        { text: 'Add 100', feedback: 'There is no such rule.' } ] },
      { prompt: 'The X-ray unit is down. What imaging is acceptable?', choices: [
        { text: 'None, so ARDS cannot be diagnosed in this hospital', feedback: 'The 2024 definition added ultrasound for this reason.' },
        { text: 'Transfer first, image later', feedback: 'A bedside answer changes how you move him.' },
        { text: 'Lung ultrasound by a trained operator', correct: true, feedback: 'It shows bilateral B-lines with consolidation at both bases, worse on the right.' } ] },
      { prompt: 'He is 16. Which rules grade him?', choices: [
        { text: 'Pediatric (PALICC-2) rules, with the oxygenation index once ventilated', correct: true, feedback: 'Under 18, PALICC-2 applies: one-sided opacity is enough and severity uses OI or OSI, severe from OI 16.' },
        { text: 'Berlin only', feedback: 'Berlin can be applied to adolescents but misses the pressure cost and needs PEEP and a gas.' },
        { text: 'None under 18', feedback: 'Children have their own definition.' } ] },
    ],
    takeaway: 'A pulse oximeter, a flow meter and an ultrasound probe can diagnose ARDS. Estimate FiO2, correct for altitude, and switch to pediatric rules under 18.', src: ['ar-global', 'ar-palicc2'],
  },
);

/* ═════════ TOPIC 2: protective ventilation and rescue */
topics.push({
  id: 'ards-vent', name: 'Lung-protective ventilation and rescue', short: 'ARDS vent', pillar: 'ards', hue: 270, icon: 'Gauge',
  oneLiner: 'Small breaths sized to height, a plateau of 30 or less, enough PEEP, early prone, dry lungs, and a phone call to the ECMO center before the last hour.',
  bigIdeas: [
    'Ventilate the baby lung. Only 300 to 500 g of aerated tissue is left, about the lung of a 5- to 6-year-old, and it takes the whole breath.',
    '6 mL/kg of predicted body weight saved lives: 31.0 vs 39.8% died with 12 mL/kg. Height sets the volume, never actual weight.',
    'Plateau, driving pressure, pH and SpO2 are limits, not normal values. A pH of 7.25 is cheaper than a stretched lung.',
    'P/F under 150 after optimization means prone, for 16 hours or more, today. It halved 28-day mortality.',
    'Some things that raise PaO2 kill patients. Big breaths did, and so did prolonged high-pressure recruitment.',
  ],
  tools: ['baby-lung', 'ardsnet', 'prone-check', 'rescue-ladder', 'steroid-ards'],
  facts: [
    { title: 'Words you need', body: '- PBW: predicted body weight, from sex and height.\n- Plateau pressure: airway pressure during an inspiratory hold.\n- Driving pressure: plateau minus PEEP, which equals tidal volume divided by compliance.\n- VILI: ventilator-induced lung injury, by overstretch (volutrauma), tidal opening and closing (atelectrauma) and the inflammation both cause (biotrauma).\n- LRM: lung recruitment maneuver.\n- Permissive hypercapnia: accepting a high PaCO2 to keep the breath small.', src: ['ar-nrdp', 'ar-amato'] },
    { title: 'Low tidal volume, sized to height', body: '- PBW, men: 50 + 0.91 x (height in cm - 152.4). Women: 45.5 + the same.\n- A woman of 160 cm: 52.4 kg, so 6 mL/kg is 314 mL whether she weighs 50 or 120 kg.\nARMA 2000, 861 patients: 6 mL/kg with plateau 30 or less against 12 mL/kg with plateau 50 or less. Deaths 31.0 vs 39.8%. On day 1 the small-breath group had the lower P/F (158 vs 176) and still lived longer. ATS and ESICM: 4 to 8 mL/kg PBW (strong).', src: ['ar-arma', 'ar-ardsnet', 'ar-ats2024', 'ar-esicm'] },
    { title: 'ARDSNet: volume and plateau', body: '- Start at 8 mL/kg PBW; step down 1 mL/kg every 2 hours or sooner to 6.\n- Plateau over 30: down 1 mL/kg at a time, floor 4.\n- Plateau under 25 with less than 6 mL/kg: go up 1 until plateau passes 25 or volume is 6.\n- Breath stacking with plateau under 30: 7 or 8 mL/kg is allowed.\n- Check plateau every 4 hours and after each change of volume or PEEP.', src: ['ar-ardsnet'] },
    { title: 'ARDSNet: pH', body: 'Goal 7.30 to 7.45.\n- 7.15 to 7.30: raise the rate until pH passes 7.30 or PaCO2 is under 25; maximum 35.\n- Under 7.15: rate 35. Still under 7.15: tidal volume up 1 mL/kg at a time; the plateau may exceed 30.\n- Over 7.45: lower the rate.\nInspiration stays shorter than expiration.', src: ['ar-ardsnet'] },
    { title: 'ARDSNet: oxygen and PEEP', body: 'Goal PaO2 55 to 80 mmHg or SpO2 88 to 95%, minimum PEEP 5. Move FiO2 and PEEP together along a table.\n- Lower PEEP table: FiO2 0.5 with PEEP 8 to 10; 0.7 with 10 to 14; 1.0 with 18 to 24.\n- Higher PEEP table: FiO2 0.3 with 5 to 14; 0.5 with 16 to 20; 1.0 with 22 to 24.\nPEEP follows FiO2, not the severity label.', src: ['ar-ardsnet'] },
    { title: 'Driving pressure', body: 'In 3,562 trial patients each rise of about 7 cm H2O carried a relative risk of death of 1.41, even when plateau and volume looked protective. Aim for 15 or less. It is an association; no trial has randomized to a driving pressure target. Use it to judge a PEEP change: if it falls, lung opened; if it rises, lung overstretched.', src: ['ar-amato'] },
    { title: 'How much PEEP', body: 'Three trials of higher against lower PEEP were each neutral: ALVEOLI 27.5 vs 24.9% died, LOVS 36.4 vs 40.4%, ExPress 27.8 vs 31.2%. Pooled, higher PEEP helps moderate to severe ARDS. ATS 2024 suggests it there, without recruitment maneuvers; ESICM 2023 makes no recommendation. PEEP guided by impedance tomography did not lower mortality in 2026 (55.9 vs 52.6%).', src: ['ar-alveoli', 'ar-lovs', 'ar-express', 'ar-ats2024', 'ar-esicm', 'ar-eit'], varies: true, updated: 'Updated 2026' },
    { title: 'Recruitment maneuvers can kill', body: 'ART 2017: PEEP up to 45 cm H2O, then titrated PEEP. 28-day mortality 55.3 vs 49.3%, barotrauma 5.6 vs 1.6%. ATS and ESICM recommend against pressures of 35 or more held for a minute or longer (strong). ESICM also advises against routine brief maneuvers.', src: ['ar-art', 'ar-ats2024', 'ar-esicm'] },
    { title: 'Prone positioning', body: 'PROSEVA 2013: P/F under 150, FiO2 0.6 or more, PEEP 5 or more, after 12 to 24 hours of optimization. Sessions of 16 hours or more. 28-day mortality 16.0 vs 32.8%. It spreads stress evenly and unloads the dorsal lung; the benefit does not depend on the PaO2 response.\nStop when supine for 4 hours with P/F 150 or more, PEEP 10 or less and FiO2 0.6 or less.', src: ['ar-proseva', 'ar-guerin', 'ar-esicm'] },
    { title: 'Prone: who cannot, what goes wrong', body: '- Absolute: unstable spinal fracture.\n- Relative: hemodynamic instability, unstable pelvic or long bone fracture, open abdomen, raised intracranial pressure. Obesity is not a reason.\n- Watch for tube obstruction, pressure sores (face, chest, pelvis, knees), lost lines, facial edema. Turn the head and swap arms every 2 to 4 hours.', src: ['ar-guerin', 'ar-pronecare'] },
    { title: 'Neuromuscular blockers', body: 'ACURASYS 2010 found lower adjusted 90-day mortality with 48 hours of cisatracurium; ROSE 2019 did not (42.5 vs 42.8%) when controls had light sedation. ATS 2024 suggests a blocker in early severe ARDS (P/F 100 or less, within 48 hours, 48 hours at most). ESICM recommends against routine infusions. Deep sedation comes first, always.', src: ['ar-acurasys', 'ar-rose', 'ar-ats2024', 'ar-esicm'], varies: true },
    { title: 'Corticosteroids', body: 'ATS and SCCM 2024 suggest them for ARDS (pooled RR of death 0.84) and name no drug or dose.\n- General: dexamethasone 20 mg IV daily days 1 to 5, 10 mg days 6 to 10 (DEXA-ARDS: 60-day mortality 21 vs 36%).\n- Severe bacterial CAP: hydrocortisone 200 mg/day within 24 hours.\n- COVID-19 on oxygen: dexamethasone 6 mg for up to 10 days.\n- Influenza: avoid unless there is another reason.\nDo not start more than 14 days after onset.', src: ['ar-ats2024', 'ar-sccm', 'ar-dexaards', 'ar-capecod', 'ar-covid', 'ar-flu'], updated: 'Updated 2024' },
    { title: 'Dry lungs once shock is over', body: 'FACTT: conservative fluids gave 14.6 vs 12.1 ventilator-free days, with the same 60-day mortality. Seven-day balance -136 vs +6,992 mL. Start when MAP is 60 or more and vasopressors have been off for 12 hours. Central venous pressure over 8: furosemide. Under 4 with low urine output: a bolus.', src: ['ar-factt'] },
    { title: 'Little or no benefit', body: '- Inhaled nitric oxide: PaO2 rises for about a day, mortality RR 1.04, renal failure RR 1.59. A bridge only.\n- High-frequency oscillation: no routine role in adults (strong against).\n- Extracorporeal CO2 removal: ESICM recommends against.\n- Surfactant, beta-2 agonists, statins and GM-CSF: failed in adult trials.\n- Full instead of trophic feeding in the first 6 days: same mortality (22.2 vs 23.2%), more vomiting.', src: ['ar-ino', 'ar-ats2024', 'ar-esicm', 'ar-eden', 'ar-nrdp'] },
    { title: 'Before the tube: high flow and awake prone', body: 'ESICM recommends HFNO over standard oxygen to avoid intubation. Awake prone in COVID-19 cut intubation from 40 to 33% without a mortality difference; patients who managed 8 hours a day did best. For other causes there is no recommendation. If work of breathing stays high after an hour or two, intubate rather than let the trial drag on.', src: ['ar-esicm', 'ar-awake'] },
  ],
  traps: [
    'Setting volume by actual weight. A 165 cm woman of 110 kg needs about 340 mL, not 660.',
    'Raising tidal volume for a pH of 7.22. The protocol uses the rate first, up to 35, and volume only when pH is under 7.15.',
    'Trusting a plateau of 28 on PEEP 8. The driving pressure is 20: the breath is still too big.',
    'Stopping prone after one session because PaO2 did not improve. The survival benefit did not need an oxygen response.',
    'Calling the ECMO center first and proning later. Prone has the better evidence and can start in the room you are in.',
    'Ordering a neuromuscular blocker without deep sedation. Paralysis hides awareness.',
    'Giving steroids for influenza ARDS, or starting them in week three.',
    'Chasing SpO2 99% with FiO2 1.0. The target is 88 to 95%.',
  ],
});

questions.push(
  { id: 'ards-vent-1', topic: 'ards-vent', stem: 'A woman, 165 cm and 104 kg, has ARDS. PBW is 57 kg. Current volume is 550 mL and plateau is 33 cm H2O. What tidal volume are you aiming for?', choices: ['About 620 mL', 'About 510 mL', 'About 340 mL', 'About 230 mL at once'], answer: 2, why: '6 mL/kg x 57 kg = 342 mL. 620 mL would be 6 mL/kg of actual weight, which ignores that lungs scale with height. 230 mL is 4 mL/kg, the floor used only if plateau stays over 30 at 6 mL/kg.', src: ['ar-ardsnet', 'ar-arma'] },
  { id: 'ards-vent-2', topic: 'ards-vent', stem: 'ARDS on 6 mL/kg, rate 24, PEEP 12. Plateau 27, pH 7.21, PaCO2 62 mmHg. What does the ARDSNet protocol tell you to do?', choices: ['Raise the rate', 'Raise tidal volume to 8 mL/kg', 'Give bicarbonate', 'Accept it; no change'], answer: 0, why: 'With pH 7.15 to 7.30 the rate goes up, to 35 at most, until pH passes 7.30. Volume rises only if pH is under 7.15 at a rate of 35. Accepting this pH is reasonable only once the rate is used up.', src: ['ar-ardsnet'] },
  { id: 'ards-vent-3', topic: 'ards-vent', stem: 'After 18 hours of protective ventilation, a man with pneumonia has P/F 118 on FiO2 0.70 and PEEP 12. He is on a low dose of norepinephrine. What is the next best step?', choices: ['Inhaled nitric oxide', 'Recruitment at 40 cm H2O for 2 minutes', 'Cannulate for ECMO', 'Prone for at least 16 hours'], answer: 3, why: 'P/F under 150 on FiO2 0.6 or more after optimization is the PROSEVA population: 16.0 vs 32.8% died. Nitric oxide does not change mortality, prolonged recruitment raised it in ART, and ECMO follows prone unless P/F is far lower.', src: ['ar-proseva', 'ar-esicm', 'ar-art'] },
  { id: 'ards-vent-4', topic: 'ards-vent', stem: 'PEEP is raised from 10 to 14 at a constant 360 mL. Plateau goes from 25 to 33 cm H2O. What happened?', choices: ['Lung was recruited', 'Lung was overdistended', 'Airway resistance rose', 'Nothing, plateau always follows PEEP'], answer: 1, why: 'Driving pressure rose from 15 to 19, so compliance fell: the added pressure stretched open lung. With recruitment, plateau would rise by less than the PEEP step and driving pressure would fall. Resistance changes peak, not plateau.', src: ['ar-amato', 'ar-pvcurve'] },
  { id: 'ards-vent-5', topic: 'ards-vent', stem: 'Which statement about ART (2017) is right?', choices: ['Recruitment with titrated PEEP raised 28-day mortality', 'It proved that any PEEP above 10 cm H2O is harmful in ARDS', 'It showed no difference in barotrauma', 'It tested prone positioning'], answer: 0, why: 'Mortality was 55.3 vs 49.3% and barotrauma 5.6 vs 1.6%. The harm came from a package with pressures up to 45 cm H2O, so it does not condemn moderate PEEP; higher PEEP without such maneuvers is still suggested in moderate to severe ARDS.', src: ['ar-art', 'ar-ats2024'] },
  { id: 'ards-vent-6', topic: 'ards-vent', stem: 'A patient with ARDS from influenza A is ventilated on day 2. The team wants dexamethasone 20 mg because DEXA-ARDS was positive. What do you advise?', choices: ['Give it; ARDS is ARDS', 'Give hydrocortisone 200 mg/day as for severe CAP instead', 'Avoid steroids unless there is another indication', 'Wait and start on day 16'], answer: 2, why: 'IDSA advises against corticosteroids in influenza unless another reason exists, and influenza was excluded from CAPE COD. Day 16 is worse still: starting more than 2 weeks after onset may cause harm.', src: ['ar-flu', 'ar-ats2024', 'ar-capecod'] },
  { id: 'ards-vent-7', topic: 'ards-vent', stem: 'Day 4 of ARDS. MAP 78 without vasopressors for 20 hours, CVP 11 mmHg, urine 0.9 mL/kg/h, 7 L positive. What do you do with fluids?', choices: ['Maintenance 125 mL/h', 'A 500 mL bolus to protect the kidneys', 'Albumin 25%', 'Furosemide toward a negative balance'], answer: 3, why: 'Shock is over, and CVP over 8 calls for furosemide in the FACTT Lite protocol. Conservative fluids gained about 2.5 ventilator-free days without more deaths. Boluses and maintenance feed lung water.', src: ['ar-factt'] },
  { id: 'ards-vent-8', topic: 'ards-vent', stem: 'A woman proned yesterday for 17 hours has been supine for 5 hours. P/F is 170 on FiO2 0.50 and PEEP 10. What now?', choices: ['Prone again; the course is four sessions', 'Stop proning', 'Extubate', 'Raise PEEP to 16'], answer: 1, why: 'She meets the PROSEVA stopping rule: at least 4 hours supine with P/F 150 or more, PEEP 10 or less and FiO2 0.6 or less. Four sessions was the average, not a target. FiO2 0.5 is still above usual readiness criteria for a breathing trial.', src: ['ar-proseva'] },
  { id: 'ards-vent-9', topic: 'ards-vent', stem: 'ATS 2024 and ESICM 2023 differ most on which of these?', choices: ['Tidal volume 4 to 8 mL/kg', 'Prone when P/F is under 150', 'Neuromuscular blocker infusion', 'Avoiding prolonged recruitment maneuvers'], answer: 2, why: 'ATS suggests a blocker in early severe ARDS; ESICM recommends against routine infusions, reading the same two trials differently. Both support low volume and prone, and both recommend against prolonged recruitment.', src: ['ar-ats2024', 'ar-esicm'] },
);

flashcards.push(
  { id: 'fc-ards-vent-1', topic: 'ards-vent', front: 'PBW formula', back: 'Men 50, women 45.5, plus 0.91 x (cm - 152.4).' },
  { id: 'fc-ards-vent-2', topic: 'ards-vent', front: 'ARMA: 6 vs 12 mL/kg, mortality', back: '31.0 vs 39.8%.' },
  { id: 'fc-ards-vent-3', topic: 'ards-vent', front: 'ARDSNet goals: plateau, pH, oxygen', back: 'Plateau 30 or less. pH 7.30 to 7.45. PaO2 55 to 80 or SpO2 88 to 95%.' },
  { id: 'fc-ards-vent-4', topic: 'ards-vent', front: 'pH under 7.15 at a rate of 35: next step', back: 'Tidal volume up 1 mL/kg at a time until pH passes 7.15. Plateau may exceed 30.' },
  { id: 'fc-ards-vent-5', topic: 'ards-vent', front: 'Driving pressure', back: 'Plateau - PEEP = tidal volume / compliance. Keep it 15 or less.' },
  { id: 'fc-ards-vent-6', topic: 'ards-vent', front: 'PROSEVA entry and result', back: 'P/F under 150, FiO2 0.6 or more, PEEP 5 or more. 16 h sessions. 28-day mortality 16.0 vs 32.8%.' },
  { id: 'fc-ards-vent-7', topic: 'ards-vent', front: 'When to stop proning', back: 'Supine 4 h with P/F 150 or more, PEEP 10 or less, FiO2 0.6 or less.' },
  { id: 'fc-ards-vent-8', topic: 'ards-vent', front: 'Only absolute contraindication to prone', back: 'Unstable spinal fracture.' },
  { id: 'fc-ards-vent-9', topic: 'ards-vent', front: 'DEXA-ARDS regimen', back: 'Dexamethasone 20 mg daily days 1 to 5, 10 mg days 6 to 10. 60-day mortality 21 vs 36%.' },
  { id: 'fc-ards-vent-10', topic: 'ards-vent', front: 'FACTT: what conservative fluids gained', back: 'Ventilator-free days 14.6 vs 12.1. No mortality difference.' },
  { id: 'fc-ards-vent-11', topic: 'ards-vent', front: 'Baby lung', back: 'The aerated 300 to 500 g left in ARDS, the size of a 5- to 6-year-old\'s lung. Compliance measures its size, not its stiffness.' },
  { id: 'fc-ards-vent-12', topic: 'ards-vent', front: 'Prolonged recruitment maneuver: definition and verdict', back: '35 cm H2O or more for about a minute or longer. Strong recommendation against.' },
);

cases.push(
  {
    id: 'case-ards-vent-1', topic: 'ards-vent', title: 'Eighteen hours to a decision', setting: 'ICU. A 49-year-old man, 175 cm and 98 kg, intubated for pneumococcal pneumonia. PBW 70.6 kg.',
    steps: [
      { prompt: 'The transport ventilator is set at 600 mL, rate 16, PEEP 5, FiO2 1.0. What do you change first?', data: [{ label: 'Plateau', value: '34 cm H2O', flag: 'high' }, { label: 'PaO2', value: '88 mmHg' }, { label: 'pH / PaCO2', value: '7.34 / 44' }], choices: [
        { text: 'Volume toward 420 mL, with a faster rate', correct: true, feedback: '600 mL is 8.5 mL/kg PBW. Six is 424 mL. The rate rises so minute volume does not collapse.' },
        { text: 'Volume to 590 mL, which is 6 mL/kg of his 98 kg', feedback: 'Actual weight overshoots by 40%.' },
        { text: 'Nothing, the gas is good', feedback: 'The gas looked better in the 12 mL/kg arm of ARMA too, and more of them died.' } ] },
      { prompt: 'Twelve hours later: 420 mL, rate 28, PEEP 10, FiO2 0.70.', data: [{ label: 'Plateau', value: '28 cm H2O' }, { label: 'Driving pressure', value: '18 cm H2O', flag: 'high' }, { label: 'PaO2', value: '64 mmHg' }, { label: 'pH / PaCO2', value: '7.26 / 57', flag: 'low' }], choices: [
        { text: 'Go up to 500 mL for the pH', feedback: 'pH is over 7.15 and the rate still has room.' },
        { text: 'Rate to 32 and test PEEP 12 against driving pressure', correct: true, feedback: 'The rate treats pH. PEEP 12 gives a plateau of 28: driving pressure falls to 16, so lung opened.' },
        { text: 'Recruit at 40 cm H2O for 60 seconds', feedback: 'That is the maneuver both societies recommend against.' } ] },
      { prompt: 'At 18 hours P/F is 92 on FiO2 0.70 and PEEP 12. Norepinephrine 0.08 mcg/kg/min.', choices: [
        { text: 'Wait another day', feedback: 'He has had his stabilization period. Benefit in PROSEVA came from early sessions.' },
        { text: 'Prone tonight, 16 hours or more', correct: true, feedback: 'P/F under 150 with FiO2 over 0.6 after optimization. A low, stable vasopressor dose is no reason to wait.' },
        { text: 'Start inhaled epoprostenol and stay supine', feedback: 'A better number for a day, no fewer deaths.' } ] },
      { prompt: 'He fights the ventilator while prone despite propofol and fentanyl titrated to deep sedation. Plateau alarms every minute. What do you add?', choices: [
        { text: 'Cisatracurium, for 48 hours at most', correct: true, feedback: 'Early, severe, deeply sedated and still dyssynchronous: the narrow group where ATS suggests a blocker and ESICM does not object.' },
        { text: 'Haloperidol for agitation, repeated every hour', feedback: 'It does not stop breathing effort.' },
        { text: 'Pressure support', feedback: 'Strong efforts on a severe ARDS lung make large, uncontrolled breaths.' } ] },
      { prompt: 'Which drug for the pneumonia itself should already be running, besides antibiotics?', choices: [
        { text: 'Hydrocortisone 200 mg/day', correct: true, feedback: 'Severe bacterial CAP, influenza negative: 28-day mortality fell from 11.9 to 6.2% in CAPE COD.' },
        { text: 'Nothing until day 3', feedback: 'The trial started within 24 hours of severity.' },
        { text: 'Dexamethasone and hydrocortisone together', feedback: 'Pick one regimen by cause. Stacking adds glucose and infection risk only.' } ] },
    ],
    takeaway: 'Height sets the breath, rate buys the pH, driving pressure judges the PEEP, and P/F under 150 after optimization turns the patient over.', src: ['ar-ardsnet', 'ar-proseva', 'ar-ats2024', 'ar-capecod', 'ar-arma'],
  },
  {
    id: 'case-ards-vent-2', topic: 'ards-vent', title: 'The second week', setting: 'ICU, day 9 of ARDS after aspiration. A 33-year-old woman, PBW 57 kg, 9 L positive. Off vasopressors for 2 days.',
    steps: [
      { prompt: 'What is the best next lever?', data: [{ label: 'P/F', value: '165', flag: 'low' }, { label: 'MAP / CVP', value: '80 / 12 mmHg', flag: 'high' }, { label: 'Urine', value: '0.8 mL/kg/h' }, { label: 'Creatinine', value: '0.9 mg/dL' }], choices: [
        { text: 'Maintenance fluids at 100 mL/h to protect the kidneys', feedback: 'Her kidneys are perfused. In FACTT the liberal arm gained 7 L and lost ventilator-free days.' },
        { text: 'Furosemide, aiming for a negative balance', correct: true, feedback: 'Off vasopressors over 12 hours, CVP over 8: diurese. Within 3 days she is 5 L down.' },
        { text: 'Albumin and saline', feedback: 'Volume leaks into the lung while the barrier is still healing.' } ] },
      { prompt: 'PaO2 is now 104 mmHg, SpO2 98% on FiO2 0.60 and PEEP 14.', choices: [
        { text: 'Leave it for now, she deserves a safety margin', feedback: 'The margin costs pressure and oxygen without benefit.' },
        { text: 'FiO2 to 0.21 at once', feedback: 'Go down a row at a time.' },
        { text: 'Step FiO2 and PEEP down along the table', correct: true, feedback: 'Above PaO2 80 and SpO2 95% the protocol steps down.' } ] },
      { prompt: 'On day 16 fever returns and P/F falls to 130. A colleague suggests starting methylprednisolone for "fibroproliferative ARDS".', choices: [
        { text: 'Start it today', feedback: 'Starting more than 14 days after onset may raise mortality.' },
        { text: 'No steroid; look for a new infection or clot first', correct: true, feedback: 'Lavage grows Pseudomonas. A new fall in week three is a new event until proven otherwise.' },
        { text: 'Start it at half dose', feedback: 'The problem is timing, not dose.' } ] },
      { prompt: 'Day 24: she is awake on pressure support but cannot lift her arms. What do you tell her family about recovery?', choices: [
        { text: 'Lungs usually recover well; strength, mood and memory take longer', correct: true, feedback: 'At 5 years survivors walked 76% of the predicted distance. Early mobility and follow-up matter.' },
        { text: 'She will need oxygen for life', feedback: 'Lung function is near normal in most within 6 to 12 months.' },
        { text: 'She will be back to normal in a month', feedback: 'Physical limits often last years.' } ] },
    ],
    takeaway: 'Week two is for drying the lung and stepping down. A setback in week three is a new diagnosis to find, not a reason to start steroids.', src: ['ar-factt', 'ar-ardsnet', 'ar-ats2024', 'ar-herridge'],
  },
);

/* ═════════ TOPIC 3: ECMO */
topics.push({
  id: 'ecmo', name: 'ECMO', short: 'ECMO', pillar: 'ards', hue: 280, icon: 'HeartPulse',
  oneLiner: 'A pump and an artificial lung that buy time. VV replaces the lungs; VA replaces the heart and lungs. Neither cures anything.',
  bigIdeas: [
    'ECMO is a bridge. Know the far side (recovery, transplant, device) before you cannulate.',
    'On VV, pump flow sets oxygenation and sweep gas sets PaCO2. Compare flow with cardiac output: over 60% usually keeps SaO2 over 90%.',
    'On femoral VA, two streams meet in the aorta. As the heart recovers, blood from sick lungs reaches the brain first, so sample the right arm.',
    'VA flow pushes backward against the left ventricle. If the aortic valve stops opening, the lung floods and clot forms.',
    'Refer on the numbers: P/F under 50 for 3 hours, under 80 for 6, or pH under 7.25 with PaCO2 60 or more for 6, after prone.',
  ],
  tools: ['ecmo-circuit', 'ecmo-criteria', 'resp-score', 'ecmo-alarm'],
  facts: [
    { title: 'Words you need', body: '- VV: blood leaves and returns to the venous side. Lung support only.\n- VA: blood returns to an artery. Heart and lung support.\n- ECPR: VA ECMO started during cardiac arrest.\n- Sweep: gas flow through the membrane. FdO2: its oxygen fraction.\n- Recirculation: returned blood sucked straight back into the drainage cannula.\n- Chatter: shaking tubing when drainage outruns venous return.\n- Rest settings: gentle ventilation while the circuit works.', src: ['ar-elsovv', 'ar-elsogen'] },
    { title: 'Oxygenation on VV', body: 'SaO2 is a mix of blood that went through the membrane and blood that did not. With flow over 60% of cardiac output, SaO2 stayed over 90%. An SaO2 of 80 to 90% is usual and tolerated if delivery is adequate: aim for delivery 3 or more times consumption.\nTo raise it: more flow, less recirculation, more hemoglobin, less oxygen use, lower cardiac output.', src: ['ar-schmidt', 'ar-elsovv'] },
    { title: 'CO2 on ECMO', body: 'Sweep sets PaCO2; blood flow hardly matters. Start near 1:1 with blood flow (ELSO adult: about 2 L/min each, then step up). New sweep = sweep x PaCO2 / target. A PaCO2 fall of more than 50% in 24 hours went with more neurological complications: 9.8 vs 6.4%.', src: ['ar-schmidt', 'ar-elsovv', 'ar-cavayas', 'ar-ibcc'] },
    { title: 'When to refer for VV ECMO', body: 'EOLIA limits, on FiO2 0.80 or more, 6 mL/kg and PEEP 10 or more:\n- P/F under 50 for over 3 hours.\n- P/F under 80 for over 6 hours.\n- pH under 7.25 with PaCO2 60 or more for over 6 hours at a rate of 35.\nELSO: P/F under 80 after optimal care that includes a prone trial. ATS suggests it in selected patients; ESICM recommends it for EOLIA-type patients in an ECMO center.', src: ['ar-eolia', 'ar-elsovv', 'ar-ats2024', 'ar-esicm'] },
    { title: 'What the trials showed', body: '- EOLIA 2018 (249 patients): 60-day mortality 35 vs 46%, RR 0.76 (0.55-1.04), P = .09. Stopped early; 28% of controls crossed over and 57% of those died.\n- CESAR: death or severe disability at 6 months 37 vs 53%; only 76% of the ECMO arm received it.\n- Pooled patient data: 90-day mortality 36 vs 48%, RR 0.75 (0.60-0.94).', src: ['ar-eolia', 'ar-combes'] },
    { title: 'Who should not go on', body: 'Absolute (ELSO, adults on VV): no expected recovery and no exit plan. Relative: brain hemorrhage or major injury, uncontrolled bleeding, immunosuppression, older age, more than 7 days of ventilation at plateau over 30 and FiO2 over 0.9. EOLIA also excluded BMI over 45.\nFor VA add severe aortic regurgitation and aortic dissection.', src: ['ar-elsovv', 'ar-elsova', 'ar-eolia'] },
    { title: 'The circuit and its settings', body: 'Order: drainage cannula, centrifugal pump, membrane lung, return cannula (right atrium in VV, femoral artery in VA). The pump needs preload and slows against afterload, so rpm does not fix flow.\n- Flow: VV adults 60 to 80 mL/kg/min; VA adults about 60, children 80, newborns 100.\n- FdO2 1.0 on VV at the start.\n- Drainage pressure: not more negative than about -100 mmHg (never beyond -300). Return under 300.\n- Rest lungs: plateau under 25, PEEP 10 or more, rate 4 to 15, FiO2 0.3 to 0.5.', src: ['ar-elsogen', 'ar-elsovv', 'ar-elsocirc', 'ar-ibcc'], varies: true },
    { title: 'Anticoagulation', body: 'Heparin is the usual drug. ELSO 2021: anti-Xa 0.3 to 0.7 IU/mL or aPTT 1.5 to 2.5 times baseline; no fixed ACT. EOLIA used less: aPTT 40 to 55 s or anti-Xa 0.2 to 0.3. A 2026 meta-analysis of 11 mostly observational studies found less bleeding with low or no heparin (OR 0.49) and no more clots (OR 1.00).\nTargets: platelets over 50, fibrinogen over 1 g/L, both higher when bleeding.', src: ['ar-elsoac', 'ar-eolia', 'ar-lowhep'], varies: true, updated: 'Updated 2026' },
    { title: 'VA: differential hypoxemia', body: 'Also called Harlequin or north-south syndrome. Femoral return, a recovering heart and lungs that still fail: the heart fills the arch with dark blood while the legs stay pink. Put the arterial line and oximeter on the right arm. Improve the lungs first, then add a venous return limb (V-AV) or change to VV if the heart is ready.', src: ['ar-elsova', 'ar-ibcc'] },
    { title: 'VA: the overloaded left ventricle', body: 'Signs: pulse pressure under 10 mmHg, an aortic valve that opens less than every third beat, spontaneous contrast, pulmonary edema. Steps: lowest flow that perfuses, lower MAP, inotrope, more PEEP; then a vent (balloon pump, microaxial pump, septostomy or surgical).', src: ['ar-elsova', 'ar-ibcc'] },
    { title: 'Complications', body: '- Bleeding: most common; transfused bleeding 46 vs 28% in EOLIA. Severe thrombocytopenia 27 vs 16%.\n- Clot: membrane gradient over 60 mmHg, post-membrane PO2 under 200 on 100% oxygen.\n- Hemolysis: plasma hemoglobin over 50 mg/dL needs a cause.\n- Leg ischemia with femoral arterial cannulas: a 6 to 8 Fr distal perfusion cannula cut it from 25.4 to 9.7%.\n- Stroke, infection, cannula loss.', src: ['ar-eolia', 'ar-elsogen', 'ar-elsova', 'ar-ibcc'] },
    { title: 'Coming off', body: '- VV: FiO2 0.6 or less, PEEP 10 or less, plateau 28 or less, rate 28 or less, PaO2 70 or more. Wean FdO2 and sweep; keep blood flowing. Sweep off for 2 to 3 hours with a good gas, then decannulate.\n- VA: flow down to about 1 L/min. MAP over 60, LVEF 25% or more, aortic VTI 10 to 12 cm or more, lateral S\' 6 cm/s or more, on low drug doses.', src: ['ar-elsovv', 'ar-elsova', 'ar-ibcc'] },
    { title: 'Newborns and children', body: 'Newborn: oxygenation index over 40 for more than 4 hours, PaO2 under 40 with acute collapse, or pulmonary hypertension with a failing right ventricle. Contraindicated: lethal anomaly, irreversible brain damage, grade III or higher intraventricular hemorrhage. Relative: under 2 kg or under 34 weeks.\nSurvival by cause: meconium aspiration 92%, PPHN 73%, diaphragmatic hernia about 50%.\nChildren: refer when protective ventilation fails and the cause is reversible.', src: ['ar-peds-ecmo', 'ar-neoecmo', 'ar-palicc2'] },
    { title: 'Survival, by the numbers', body: 'ELSO Registry 2009-2022, survival to discharge:\n- Adults: respiratory 57%, cardiac 44%, ECPR 30%.\n- Children: 64, 58, 41%.\n- Newborns: 69, 48, 44%.\nRESP score (VV adults): class I 92%, II 76%, III 57%, IV 33%, V 18%. SAVE score does the same for VA.', src: ['ar-registry', 'ar-resp', 'ar-respitems', 'ar-save'] },
    { title: 'Shock and cardiac arrest', body: '- Infarct shock (ECLS-SHOCK 2023): routine early VA ECMO did not lower 30-day mortality (47.8 vs 49.0%) and more than doubled bleeding (23.4 vs 9.6%).\n- Refractory shockable arrest: ARREST 43 vs 7% survived; INCEPTION 20 vs 16% with good outcome; Prague 31.5 vs 22%. Results follow the speed and experience of the system.', src: ['ar-eclsshock', 'ar-ecpr'], updated: 'Updated 2023' },
  ],
  traps: [
    'Raising sweep to fix SaO2. Sweep moves CO2. Flow, recirculation, hemoglobin and cardiac output move oxygen.',
    'Raising flow for bright drainage blood. That is recirculation, and more flow makes it worse.',
    'Answering chatter with more rpm. Turn it down, then find out why the vein is empty.',
    'Drawing the blood gas from the femoral or left radial line on VA. The right radial warns you first.',
    'Turning blood flow to zero to wean VV. The circuit clots; turn the sweep off instead.',
    'Dropping PaCO2 from 90 to 40 in an hour because the circuit can.',
    'Reading EOLIA as "ECMO does not work". P was .09 with 28% crossover; the pooled data favour ECMO.',
    'Leaving injurious ventilator settings in place. Protecting the lung is what ECMO buys.',
  ],
});

questions.push(
  { id: 'ecmo-1', topic: 'ecmo', stem: 'A 70 kg man on VV ECMO at 4 L/min becomes febrile. Cardiac output rises from 6 to 10 L/min. SaO2 falls from 93 to 82%. Post-membrane blood is bright red, and drainage saturation is unchanged at 66%. Why?', choices: ['The membrane lung is clotted and failing', 'Recirculation has started', 'More blood now bypasses the circuit', 'The sweep is too low'], answer: 2, why: 'Flow over cardiac output fell from 67 to 40%, so more unoxygenated blood reaches the aorta. Bright post-membrane blood rules out membrane failure. Recirculation would raise drainage saturation. Sweep changes PaCO2, not SaO2.', src: ['ar-schmidt', 'ar-elsovv'] },
  { id: 'ecmo-2', topic: 'ecmo', stem: 'On VV ECMO, drainage saturation has risen to 86% while SaO2 fell to 78%. Raising flow from 4.5 to 5.5 L/min made it worse. What is the next step?', choices: ['Image and separate the cannula tips', 'Raise flow to 6.5 L/min and recheck the gas', 'Change the oxygenator', 'Transfuse two units'], answer: 0, why: 'High drainage saturation with a falling SaO2 that worsens with flow is recirculation: returned blood is sucked straight back. Lower the flow a little and separate the tips. A failing membrane gives dark return blood, and blood products do not fix the short circuit.', src: ['ar-ibcc', 'ar-elsovv'] },
  { id: 'ecmo-3', topic: 'ecmo', stem: 'Day 3 of femoral VA ECMO for myocarditis. Pulse pressure has grown from 8 to 38 mmHg. Left femoral PaO2 is 310 mmHg. The patient is newly confused and the right hand is dusky. Which test confirms the problem?', choices: ['Post-membrane gas', 'Right radial blood gas', 'Repeat femoral gas', 'CT pulmonary angiography'], answer: 1, why: 'The heart now ejects blood from poorly working lungs into the arch, while pump blood feeds the lower body. Only right arm sampling shows what the brain receives. The femoral and post-membrane gases will look perfect.', src: ['ar-elsova'] },
  { id: 'ecmo-4', topic: 'ecmo', stem: 'A woman with ARDS for 2 days has P/F 74 for 7 hours on FiO2 0.90, 6 mL/kg, PEEP 14, plateau 29. She has not been proned. The ECMO center is 90 minutes away. What is best?', choices: ['Call the center tomorrow if no better', 'Transfer supine without a prone trial', 'Start nitric oxide and wait 24 hours', 'Prone now and phone the center now'], answer: 3, why: 'She has crossed the P/F under 80 for 6 hours line, so the call is due. ELSO expects a prone trial within optimal care, and proning can start while the team mobilizes. Waiting a day risks missing the window; nitric oxide does not change mortality.', src: ['ar-eolia', 'ar-elsovv'] },
  { id: 'ecmo-5', topic: 'ecmo', stem: 'A man with severe asthma has a PaCO2 of 118 mmHg and pH 7.04. VV ECMO starts at 3 L/min of flow. How do you set the sweep?', choices: ['Start low and step it up over hours', 'Start at 10 L/min for a normal PaCO2 within an hour', 'Leave it at zero', 'Match it to the ventilator rate'], answer: 0, why: 'A PaCO2 fall over 50% in the first 24 hours was tied to more brain injury (odds ratio 1.7). Start about 2 L/min and step up with frequent gases. Zero sweep removes no CO2 and adds no oxygen.', src: ['ar-cavayas', 'ar-elsovv'] },
  { id: 'ecmo-6', topic: 'ecmo', stem: 'Which reading of EOLIA is most accurate?', choices: ['ECMO raised mortality', 'ECMO clearly lowered mortality, P under .01', 'Mortality was 35 vs 46%, not significant, with 28% crossover', 'It enrolled patients with P/F under 150'], answer: 2, why: 'The relative risk was 0.76 with a confidence interval of 0.55 to 1.04. Crossover pulls the arms together, and early stopping cut power. Entry needed P/F under 50 or 80 or severe hypercapnic acidosis, not under 150, which is the prone line.', src: ['ar-eolia', 'ar-combes'] },
  { id: 'ecmo-7', topic: 'ecmo', stem: 'VA ECMO at 5 L/min. The arterial trace is almost flat, pulse pressure 4 mmHg. Pink froth comes up the tube. Echo: dilated LV with swirling contrast, aortic valve closed. What should you do first?', choices: ['Raise flow to 6 L/min', 'Lower flow if perfusion allows, add an inotrope and plan a vent', 'Give 500 mL of albumin', 'Change to VV ECMO'], answer: 1, why: 'The LV is distended by retrograde flow. Less afterload and more contraction may open the valve; if not, vent it. More flow or volume makes distension worse. VV gives no cardiac support to a heart that cannot open its valve.', src: ['ar-elsova', 'ar-ibcc'] },
  { id: 'ecmo-8', topic: 'ecmo', stem: 'A term newborn with meconium aspiration has mean airway pressure 18 cm H2O, FiO2 1.0 and PaO2 38 mmHg for 5 hours despite inhaled nitric oxide. What is the oxygenation index, and what does it mean?', choices: ['21; continue', '38; add surfactant and wait a day', '47; ECMO criteria met', '68; ECMO is contraindicated'], answer: 2, why: 'OI = 18 x 1.0 x 100/38 = 47. Over 40 for more than 4 hours is the usual newborn threshold. Meconium aspiration has the best ECMO survival, about 92%, so waiting is the wrong risk to take.', src: ['ar-peds-ecmo', 'ar-neoecmo'] },
  { id: 'ecmo-9', topic: 'ecmo', stem: 'Lungs are recovering on VV ECMO: FiO2 0.45, PEEP 8, plateau 24. How do you test readiness to come off?', choices: ['Stop the pump for 30 minutes', 'Turn the sweep off and keep blood flowing', 'Halve blood flow every hour until the pump stops', 'Decannulate and watch'], answer: 1, why: 'With no sweep the membrane exchanges no gas, so the native lungs are tested while blood keeps moving. Hold for 2 to 3 hours and check a gas. Stopping the pump or running flow to zero invites clot.', src: ['ar-elsovv'] },
);

flashcards.push(
  { id: 'fc-ecmo-1', topic: 'ecmo', front: 'VV or VA: what does each support?', back: 'VV: lungs only. VA: heart and lungs.' },
  { id: 'fc-ecmo-2', topic: 'ecmo', front: 'Which knob sets oxygen, which sets CO2?', back: 'Blood flow sets oxygenation. Sweep gas sets PaCO2.' },
  { id: 'fc-ecmo-3', topic: 'ecmo', front: 'EOLIA entry limits', back: 'P/F under 50 for over 3 h, under 80 for over 6 h, or pH under 7.25 with PaCO2 60 or more for over 6 h.' },
  { id: 'fc-ecmo-4', topic: 'ecmo', front: 'EOLIA 60-day mortality', back: '35 vs 46%, RR 0.76, P = .09, 28% crossover.' },
  { id: 'fc-ecmo-5', topic: 'ecmo', front: 'Recirculation: three clues', back: 'Bright drainage blood (over 75 to 80%), falling SaO2, worse with more flow.' },
  { id: 'fc-ecmo-6', topic: 'ecmo', front: 'Differential hypoxemia', back: 'On femoral VA, a recovering heart sends blood from failing lungs to the brain. Monitor the right arm.' },
  { id: 'fc-ecmo-7', topic: 'ecmo', front: 'Flow to cardiac output ratio that kept SaO2 over 90%', back: 'Over 60%.' },
  { id: 'fc-ecmo-8', topic: 'ecmo', front: 'Rest ventilator settings on VV', back: 'Plateau under 25, PEEP 10 or more, rate 4 to 15, FiO2 0.3 to 0.5.' },
  { id: 'fc-ecmo-9', topic: 'ecmo', front: 'Anti-Xa range (ELSO 2021)', back: '0.3 to 0.7 IU/mL. Lower targets are used when bleeding.' },
  { id: 'fc-ecmo-10', topic: 'ecmo', front: 'Newborn ECMO threshold', back: 'Oxygenation index over 40 for more than 4 hours.' },
  { id: 'fc-ecmo-11', topic: 'ecmo', front: 'Registry survival: adult respiratory, cardiac, ECPR', back: '57%, 44%, 30%.' },
  { id: 'fc-ecmo-12', topic: 'ecmo', front: 'Chatter: first act', back: 'Lower the rpm in small steps, then find why venous return fell.' },
);

cases.push(
  {
    id: 'case-ecmo-1', topic: 'ecmo', title: 'The referral, and the first night', setting: 'ICU of a regional hospital. A 38-year-old woman, 70 kg, with influenza A ARDS, ventilated for 40 hours.',
    steps: [
      { prompt: 'She is prone for the second time, with cisatracurium.', data: [{ label: 'P/F', value: '61 for 7 h', flag: 'low' }, { label: 'FiO2 / PEEP', value: '1.0 / 14' }, { label: 'Plateau', value: '31 cm H2O', flag: 'high' }, { label: 'pH / PaCO2', value: '7.23 / 68', flag: 'low' }], choices: [
        { text: 'Keep proning and review in the morning', feedback: 'She has met P/F under 80 for over 6 hours after optimization. Hours matter now.' },
        { text: 'Call the ECMO center now', correct: true, feedback: 'All rungs below have been used, the cause is reversible, and she is under 7 days.' },
        { text: 'Raise tidal volume to 8 mL/kg', feedback: 'A plateau already over 30 would climb further.' } ] },
      { prompt: 'The center asks for a RESP score: age 38, ventilated 40 h, viral pneumonia, NMBA used, nothing else positive.', choices: [
        { text: '+7, class I', correct: true, feedback: '0 for age, +3 for under 48 h, +3 for viral pneumonia, +1 for NMBA. Class I: 92% survived.' },
        { text: '+1, class III', feedback: 'You left out the points for short ventilation and diagnosis.' },
        { text: '-3, class IV', feedback: 'None of the minus items apply.' } ] },
      { prompt: 'VV ECMO is running at 4.5 L/min. Pre-ECMO PaCO2 was 68. Where do you start the sweep?', choices: [
        { text: '10 L/min, to normalize PaCO2 within the hour', feedback: 'PaCO2 could halve within the hour.' },
        { text: 'About 2 L/min, stepping up with gases', correct: true, feedback: 'PaCO2 reaches 50 over the next hours.' },
        { text: 'Off until the morning', feedback: 'No sweep means no gas exchange at all.' } ] },
      { prompt: 'At 03:00 the drainage line shakes and flow swings from 4.5 to 3 L/min.', data: [{ label: 'Drainage pressure', value: '-140 mmHg', flag: 'low' }, { label: 'MAP', value: '58 mmHg', flag: 'low' }, { label: 'Hemoglobin', value: '6.9 g/dL, was 9.4', flag: 'low' }], choices: [
        { text: 'Raise rpm until flow is back at 4.5 L/min', feedback: 'More suction on an empty vein: more chatter, more hemolysis.' },
        { text: 'Raise the sweep', feedback: 'Sweep has nothing to do with chatter.' },
        { text: 'Lower rpm, look for bleeding, give blood', correct: true, feedback: 'Hemoglobin fell by 2.5. A thigh hematoma at the cannula site is compressed and heparin is paused.' } ] },
      { prompt: 'What should the ventilator do now?', choices: [
        { text: 'Keep the same settings, in case the circuit fails overnight', feedback: 'The lung keeps being injured for no gain.' },
        { text: 'Rest: plateau under 25, PEEP 10, rate 10, FiO2 0.4', correct: true, feedback: 'The circuit does the gas exchange. Protection is what ECMO buys.' },
        { text: 'Extubate at once', feedback: 'Possible later in selected patients, not on the night of a bleed.' } ] },
    ],
    takeaway: 'Refer on the clock, start the sweep low, answer chatter by turning down and looking for blood, and rest the lungs.', src: ['ar-eolia', 'ar-elsovv', 'ar-ibcc', 'ar-respitems', 'ar-cavayas'],
  },
  {
    id: 'case-ecmo-2', topic: 'ecmo', title: 'Pink legs, blue lips', setting: 'Cardiac ICU. A 14-year-old girl, 50 kg, with fulminant myocarditis on femoral VA ECMO, day 4.',
    steps: [
      { prompt: 'Overnight the arterial trace became pulsatile. This morning she is agitated.', data: [{ label: 'SpO2 left foot', value: '100%' }, { label: 'SpO2 right hand', value: '79%', flag: 'low' }, { label: 'Pulse pressure', value: '36 mmHg, was 9' }, { label: 'Film', value: 'Bilateral edema' }], choices: [
        { text: 'Oximeter fault: move it to the foot', feedback: 'The foot sits on the pump side of the mixing point. The right hand is telling you about the brain.' },
        { text: 'Differential hypoxemia: the heart has recovered ahead of the lungs', correct: true, feedback: 'Pulse pressure proves ejection. Its blood comes from flooded lungs.' },
        { text: 'Membrane failure', feedback: 'The foot at 100% shows that the membrane works.' } ] },
      { prompt: 'First move?', choices: [
        { text: 'Raise ventilator FiO2 and PEEP, diurese', correct: true, feedback: 'Fix the lungs that feed the arch. Right-hand SpO2 climbs to 88%.' },
        { text: 'Raise the sweep gas to 8 L/min and recheck the foot', feedback: 'That changes CO2 in blood that never reaches the arch.' },
        { text: 'Stop ECMO', feedback: 'Heart function is untested and the lungs are failing.' } ] },
      { prompt: 'Two hours later it is still 86%. Echo: LVEF 50%, aortic VTI 15 cm on low-dose milrinone.', choices: [
        { text: 'Raise pump flow to the maximum the cannulas will allow', feedback: 'It may push the mixing point back, at the cost of loading a healing ventricle.' },
        { text: 'Change to VV: the heart is ready, the lungs are not', correct: true, feedback: 'She no longer needs arterial support. V-AV is the alternative when the heart is in between.' },
        { text: 'Add a balloon pump', feedback: 'It unloads the LV; her problem is oxygen.' } ] },
      { prompt: 'Before the arterial cannula comes out, the left calf is cold with no Doppler signal. She has no distal perfusion cannula.', choices: [
        { text: 'Warm the leg and recheck tomorrow', feedback: 'Hours without flow cost muscle.' },
        { text: 'Heparin bolus only', feedback: 'The cannula is blocking inflow; a drug will not open it.' },
        { text: 'Call vascular surgery now, restore flow, watch the compartments', correct: true, feedback: 'Remove the cannula with arterial repair and check for compartment syndrome after reperfusion.' } ] },
    ],
    takeaway: 'On femoral VA the right hand speaks for the brain. When the heart wakes before the lungs, ventilate better, then move the return.', src: ['ar-elsova', 'ar-ibcc'],
  },
);

const notConfirmed: string[] = [
  'Several landmark trials (ALVEOLI, LOVS, ExPress, ACURASYS, DEXA-ARDS, Amato 2015, LUNG SAFE, EDEN) were read as abstracts, not in full text.',
  'The ELSO pediatric respiratory guideline could not be opened; pediatric statements come from PALICC-2, a review with ELSO-type tables and the ELSO neonatal guideline.',
  'RESP and SAVE class survival were read in secondary tables that quote the original papers; item points were read on MDCalc.',
  'The EITVent trial (January 2026) and ECLS-SHOCK were read in published summaries.',
  'Chatter, circuit pressure limits, membrane gradient limits and part of the VA weaning values come from the Internet Book of Critical Care, a secondary reference.',
  'The CAPE COD taper steps after day 4 or 7 are in a supplement that was not opened; the steroid tool draws the taper as one block.',
  'ELSO survival figures cover 2009-2022, the newest published registry report found; the live registry table could not be read.',
  'The dexamethasone trial GuARDS (UK) had no published result by 22 December 2026.',
  'The alveolus, baby lung, ARDSNet patient and ECMO simulators are simplified physiological models. Their rules and limits are sourced; their patient responses are not measured data.',
];

export const DOMAIN: Domain = { sources, topics, questions, flashcards, cases, notConfirmed };
