import type { CaseFile, Domain, Flashcard, Question, Source, Topic } from '../types';

const sources: Source[] = [
  { id: 'pl-bts', label: 'BTS 2023: Roberts ME et al. British Thoracic Society guideline for pleural disease. Thorax 2023;78:1143', year: 2023, url: 'https://thorax.bmj.com/content/78/11/1143' },
  { id: 'pl-btsapp', label: 'BTS 2023 pathways: Guideline for pleural disease, appendix 1, clinical pathways and decision trees', year: 2023, url: 'https://brit-thoracic.org.uk/document-library/guidelines/pleural-disease/bts-guideline-for-pleural-disease-appendix-1-clinical-pathwaysdecision-trees' },
  { id: 'pl-btsproc', label: 'BTS procedures 2023: Asciak R et al. Clinical statement on pleural procedures. Thorax 2023', year: 2023, url: 'https://brit-thoracic.org.uk/document-library/clinical-statements/pleural-procedures/bts-clinical-statement-on-pleural-procedures' },
  { id: 'pl-ers2024', label: 'ERS/EACTS/ESTS 2024: Walker S et al. Clinical practice guidelines on adults with spontaneous pneumothorax. Eur Respir J 2024;63:2300797', year: 2024, url: 'https://doi.org/10.1183/13993003.00797-2023', note: 'abstract only' },
  { id: 'pl-pids2026', label: 'IDSA/PIDS 2026: Complicated pneumonia in children, parapneumonic effusion and empyema', year: 2026, url: 'https://www.idsociety.org/practice-guideline/community-acquired-pneumonia-in-infants-and-children/' },
  { id: 'pl-cps', label: 'CPS 2024: Paediatric complicated pneumonia: diagnosis and management of empyema. Canadian Paediatric Society, updated May 2024', year: 2024, url: 'https://cps.ca/en/documents/position/complicated-pneumonia-empyema' },
  { id: 'pl-indped', label: 'Indian Pediatrics 2026: Evidence-based guideline on empyema thoracis in children', year: 2026, url: 'https://doi.org/10.1007/s13312-026-00439-9', note: 'abstract only' },
  { id: 'pl-light72', label: 'Light 1972: Pleural effusions: the diagnostic separation of transudates and exudates. Ann Intern Med 1972;77:507', year: 1972, url: 'https://doi.org/10.7326/0003-4819-77-4-507', note: 'record only; criteria read in BTS 2023' },
  { id: 'pl-porcel', label: "Porcel 2013: Identifying transudates misclassified by Light's criteria. Curr Opin Pulm Med 2013", year: 2013, url: 'https://pubmed.ncbi.nlm.nih.gov/23508114/', note: 'read as summary (Washington University journal club)' },
  { id: 'pl-aafp', label: 'AFP 2006: Porcel JM, Light RW. Diagnostic approach to pleural effusion in adults. Am Fam Physician 2006;73:1211', year: 2006, url: 'https://www.aafp.org/pubs/afp/issues/2006/0401/p1211.html' },
  { id: 'pl-gp', label: 'GPnotebook: Pleural fluid analysis', year: 2026, url: 'https://gpnotebook.com/en-GB/pages/respiratory-and-chest-medicine/pleural-fluid-analysis-pleural-effusion', note: 'secondary reference' },
  { id: 'pl-msdeff', label: 'MSD Manual: Pleural effusion', year: 2026, url: 'https://www.msdmanuals.com/en-gb/professional/pulmonary-disorders/mediastinal-and-pleural-disorders/pleural-effusion', note: 'secondary reference' },
  { id: 'pl-ada', label: 'Aggarwal 2019: Adenosine deaminase for tuberculous pleural effusion, systematic review and meta-analysis. PLoS One 2019', year: 2019, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6435228' },
  { id: 'pl-cyto', label: 'Arnold 2018: Investigating unilateral pleural effusions: the role of cytology. Eur Respir J 2018;52:1801254', year: 2018, url: 'https://doi.org/10.1183/13993003.01254-2018', note: 'abstract of the accepted manuscript' },
  { id: 'pl-balik', label: 'Balik 2006: Ultrasound estimation of volume of pleural fluid in mechanically ventilated patients. Intensive Care Med 2006;32:318', year: 2006, url: 'https://pubmed.ncbi.nlm.nih.gov/16432674/', note: 'abstract only' },
  { id: 'pl-pilot', label: 'PILOT 2020: Corcoran JP et al. Prospective validation of the RAPID score in pleural infection. Eur Respir J 2020', year: 2020, url: 'https://openaccess.sgul.ac.uk/id/eprint/112175' },
  { id: 'pl-rapid', label: 'Rahman 2014: A clinical score (RAPID) to identify those at risk for poor outcome in pleural infection. Chest 2014;145:848', year: 2014, url: 'https://doi.org/10.1378/chest.13-1558', note: 'abstract only' },
  { id: 'pl-mist2', label: 'MIST2: Rahman NM et al. Intrapleural use of tissue plasminogen activator and DNase in pleural infection. N Engl J Med 2011;365:518', year: 2011, url: 'https://doi.org/10.1056/NEJMoa1012740', note: 'abstract only' },
  { id: 'pl-mist3', label: 'MIST-3: Bedawi EO et al. Early VATS or intrapleural enzyme therapy in pleural infection. Am J Respir Crit Care Med 2023;208:1305', year: 2023, url: 'https://doi.org/10.1164/rccm.202305-0854OC' },
  { id: 'pl-smith', label: 'Smith 2025: A practical approach to pleural infection. Pulm Ther 2025;11:535', year: 2025, url: 'https://doi.org/10.1007/s41030-025-00308-z' },
  { id: 'pl-cmaj', label: 'CMAJ 2025: Pleural infection. CMAJ 2025;197:E569', year: 2025, url: 'https://www.cmaj.ca/content/197/20/E569' },
  { id: 'pl-algos', label: 'Respir Investig 2026: Predicting the need for drainage in pleural infection, a comparison of guidelines', year: 2026, url: 'https://doi.org/10.1016/j.resinv.2026.101477', note: 'abstract only' },
  { id: 'pl-time2', label: 'TIME2: Davies HE et al. Indwelling pleural catheter vs talc pleurodesis. JAMA 2012;307:2383', year: 2012, url: 'https://doi.org/10.1001/jama.2012.5535', note: 'abstract only' },
  { id: 'pl-ample', label: 'AMPLE: Thomas R et al. Indwelling pleural catheter vs talc and hospitalization days. JAMA 2017;318:1903', year: 2017, url: 'https://doi.org/10.1001/jama.2017.17426' },
  { id: 'pl-lent', label: 'LENT: Clive AO et al. Predicting survival in malignant pleural effusion. Thorax 2014;69:1098', year: 2014, url: 'https://doi.org/10.1136/thoraxjnl-2014-205285' },
  { id: 'pl-triangle', label: 'Radiopaedia: Triangle of safety', year: 2026, url: 'https://radiopaedia.org/articles/triangle-of-safety?lang=gb', note: 'secondary reference' },
  { id: 'pl-sir', label: 'SIR 2019 limits: Novelli PM et al. Correcting coagulopathy for image-guided procedures. Semin Intervent Radiol 2022;39:428', year: 2022, url: 'https://doi.org/10.1055/s-0042-1758150', note: 'summary of the SIR 2019 consensus' },
  { id: 'pl-blue', label: 'BLUE protocol: Lichtenstein DA, Meziere GA. Relevance of lung ultrasound in acute respiratory failure. Chest 2008;134:117', year: 2008, url: 'https://doi.org/10.1378/chest.07-2800' },
  { id: 'pl-lus', label: 'Hew 2016: The efficacy of bedside chest ultrasound. Eur Respir Rev 2016;25:230', year: 2016, url: 'https://doi.org/10.1183/16000617.0047-2016' },
  { id: 'pl-cochrane', label: 'Cochrane 2020: Chest ultrasonography vs supine radiography for traumatic pneumothorax', year: 2020, url: 'https://www.cochrane.org/evidence/CD013031_how-accurate-chest-ultrasonography-compared-supine-chest-radiography-diagnosis-traumatic' },
  { id: 'pl-brown', label: 'Brown 2020: Conservative vs interventional treatment for spontaneous pneumothorax. N Engl J Med 2020;382:405', year: 2020, url: 'https://doi.org/10.1056/NEJMoa1910775', note: 'abstract only' },
  { id: 'pl-rampp', label: 'RAMPP: Hallifax RJ et al. Ambulatory management of primary spontaneous pneumothorax. Lancet 2020;396:39', year: 2020, url: 'https://doi.org/10.1016/S0140-6736(20)31043-6' },
  { id: 'pl-breathe', label: 'Shorthose 2024: The contemporary management of spontaneous pneumothorax in adults. Breathe 2024;19:230135', year: 2024, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10790175' },
  { id: 'pl-msdptx', label: 'MSD Manual: Pneumothorax', year: 2026, url: 'https://www.msdmanuals.com/en-gb/professional/pulmonary-disorders/mediastinal-and-pleural-disorders/pneumothorax', note: 'secondary reference' },
  { id: 'pl-msdtens', label: 'MSD Manual: Tension pneumothorax', year: 2026, url: 'https://www.msdmanuals.com/professional/injuries-poisoning/thoracic-trauma/tension-pneumothorax', note: 'secondary reference' },
  { id: 'pl-needle', label: 'Ahmad 2025: Meta-analysis of needle length and decompression site for tension pneumothorax. World J Emerg Surg 2025;20:39', year: 2025, url: 'https://doi.org/10.1186/s13017-025-00613-7' },
  { id: 'pl-inaba', label: 'Inaba 2012: Radiologic evaluation of alternative sites for needle decompression. Arch Surg 2012;147:813', year: 2012, url: 'https://doi.org/10.1001/archsurg.2012.751', note: 'abstract only' },
  { id: 'pl-kidneedle', label: 'Leonhard 2019: Needle size for decompression of tension pneumothorax in children. Scand J Trauma Resusc Emerg Med 2019;27:90', year: 2019, url: 'https://doi.org/10.1186/s13049-019-0671-x' },
  { id: 'pl-35mm', label: 'Bettoni 2024: Needle aspiration of a traumatic pneumothorax, case and literature review. Medicina 2024;60:548', year: 2024, url: 'https://doi.org/10.3390/medicina60040548', note: 'summary of the 35 mm cohort (Eddine 2019)' },
  { id: 'pl-msdhtx', label: 'MSD Manual: Hemothorax', year: 2026, url: 'https://www.msdmanuals.com/en-gb/professional/injuries-poisoning/thoracic-trauma/hemothorax', note: 'secondary reference' },
  { id: 'pl-pcat', label: 'P-CAT: Kulvatunyou N et al. 14 Fr percutaneous catheter vs 28-32 Fr chest tube for traumatic hemothorax. J Trauma Acute Care Surg 2021;91:809', year: 2021, url: 'https://pubmed.ncbi.nlm.nih.gov/33843831', note: 'abstract only' },
  { id: 'pl-leakgrade', label: 'Dugan 2017: Management of persistent air leaks. Chest 2017;152:417', year: 2017, url: 'https://doi.org/10.1016/j.chest.2017.02.020' },
  { id: 'pl-drainfix', label: 'OpenRN: Nursing advanced skills 6.4, chest tube troubleshooting', year: 2023, url: 'https://wtcs.pressbooks.pub/nursingadvancedskills/chapter/6-4-troubleshooting-problems-and-complications/', note: 'open textbook, read in its LibreTexts edition' },
  { id: 'pl-aci', label: 'NSW ACI: Pleural drains in adults, trouble shooting', year: 2026, url: 'https://aci.health.nsw.gov.au/networks/respiratory/resources/pleural-drains-in-adults/section-3-management/trouble-shooting' },
  { id: 'pl-neo', label: 'MSD Manual: Pulmonary air-leak syndromes in newborns', year: 2026, url: 'https://www.msdmanuals.com/professional/pediatrics/respiratory-problems-in-neonates/pulmonary-air-leak-syndromes', note: 'secondary reference' },
  { id: 'pl-cff', label: 'CF Foundation 2010: Flume PA et al. Pulmonary complications: hemoptysis and pneumothorax. Am J Respir Crit Care Med 2010;182:298', year: 2010, url: 'https://cff.org/medical-professionals/pneumothorax-and-hemoptysis-clinical-care-guidelines' },
  { id: 'pl-breathe25', label: 'Hafiz 2025: "Massive" haemoptysis. Breathe 2025;21:250045', year: 2025, url: 'https://doi.org/10.1183/20734735.0045-2025' },
  { id: 'pl-cirse', label: 'CIRSE 2022: Kettenbach J et al. Standards of practice on bronchial artery embolisation. Cardiovasc Intervent Radiol 2022;45:721', year: 2022, url: 'https://doi.org/10.1007/s00270-022-03127-w' },
  { id: 'pl-lifehem', label: 'Kathuria 2020: Management of life-threatening hemoptysis. J Intensive Care 2020;8:23', year: 2020, url: 'https://doi.org/10.1186/s40560-020-00441-8' },
  { id: 'pl-hemoreview', label: 'Charya 2021: Management of life-threatening hemoptysis in the ICU. J Thorac Dis 2021;13:5139', year: 2021, url: 'https://doi.org/10.21037/jtd-19-3991' },
  { id: 'pl-davidson', label: 'Davidson 2020: Managing massive hemoptysis. Chest 2020;157:77', year: 2020, url: 'https://doi.org/10.1016/j.chest.2019.07.012', note: 'abstract only' },
  { id: 'pl-aafphem', label: 'AFP 2022: Hemoptysis: evaluation and management. Am Fam Physician 2022;105:144', year: 2022, url: 'https://www.aafp.org/afp/2022/0200/p144.html' },
  { id: 'pl-wand', label: 'Wand 2018: Inhaled tranexamic acid for hemoptysis, a randomized controlled trial. Chest 2018;154:1379', year: 2018, url: 'https://doi.org/10.1016/j.chest.2018.09.026', note: 'abstract only' },
  { id: 'pl-gopinath', label: 'Gopinath 2023: Nebulized vs IV tranexamic acid for hemoptysis, a pilot randomized trial. Chest 2023', year: 2023, url: 'https://doi.org/10.1016/j.chest.2022.11.021', note: 'abstract only' },
  { id: 'pl-txameta', label: 'Mahalingam 2025: Inhalational tranexamic acid in nonmassive hemoptysis, systematic review. Lung 2025;203:19', year: 2025, url: 'https://doi.org/10.1007/s00408-024-00774-3', note: 'abstract only' },
  { id: 'pl-ebbo', label: 'Chinese Medical Association 2025: Expert consensus on endobronchial balloon occlusion for hemoptysis', year: 2025, url: 'https://doi.org/10.3760/cma.j.cn112138-20250628-00373', note: 'English abstract only' },
  { id: 'pl-dahicu', label: 'Alexandre 2019: Diffuse alveolar hemorrhage: how relevant is etiology? Sarcoidosis Vasc Diffuse Lung Dis 2019;36:47', year: 2019, url: 'https://doi.org/10.36141/svdld.v36i1.7160' },
  { id: 'pl-dahrev', label: 'Diffuse alveolar hemorrhage (book chapter, Springer), histologic patterns, causes and lavage', year: 2015, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7119931', note: 'textbook chapter' },
  { id: 'pl-msddah', label: 'MSD Manual: Diffuse alveolar hemorrhage', year: 2026, url: 'https://www.msdmanuals.com/professional/pulmonary-disorders/diffuse-alveolar-hemorrhage-and-pulmonary-renal-syndrome/diffuse-alveolar-hemorrhage', note: 'secondary reference' },
  { id: 'pl-kdigo24', label: 'KDIGO 2024: ANCA-associated vasculitis guideline, executive summary', year: 2024, url: 'https://kdigo.org/wp-content/uploads/2024/01/KDIGO-2024-ANCA-Vasculitis-Guideline-Update-Executive-Summary.pdf' },
  { id: 'pl-kdigo21', label: 'KDIGO 2021: Glomerular diseases, anti-GBM chapter', year: 2021, url: 'https://guidelinecentral.com/guideline/302267', note: 'read as a published summary' },
];

/* ═════════════════════════ EFFUSION */
const tEff: Topic = {
  id: 'effusion', name: 'Pleural effusion and empyema', short: 'Effusion', pillar: 'pleura', hue: 205, icon: 'Droplets',
  oneLiner: 'Decide if the fluid leaked or was made by disease, tap it safely, and drain infection before it sets.',
  bigIdeas: [
    'Fluid collects when it enters faster than the parietal lymphatics can take it away. Pressure problems give transudates; a sick pleura gives exudates.',
    "Light's criteria are built to miss no exudate. The price is about 1 in 4 transudates called exudate; the albumin gradient finds them.",
    'In pleural infection the pH decides: 7.20 or lower means a drain. Pus means a drain without a pH.',
    'Fibrin walls and sticky DNA stop drainage. tPA plus DNase breaks both in adults; children need tPA alone.',
    'One negative cytology does not exclude cancer: biopsy the pleura.',
    'Ultrasound before every needle: it finds the fluid, the septa, the lung, the liver and the vessel.',
  ],
  tools: ['lights-lab', 'pleural-fluid-gallery', 'safe-tap', 'empyema-path'],
  facts: [
    { title: 'The words', body: '- Pleural effusion: extra fluid between the parietal and visceral pleura.\n- Transudate: fluid pushed out by pressure or low oncotic pressure through a healthy pleura.\n- Exudate: protein and LDH-rich fluid from a leaky, inflamed or infiltrated pleura.\n- Parapneumonic effusion: fluid beside a pneumonia; simple if sterile and free, complicated if infected or acidic.\n- Empyema: pus in the pleural space.\n- Loculated: walled into pockets by fibrin septa.\n- Hemothorax: fluid hematocrit over half of blood hematocrit.\n- Trapped lung: a peel that stops the lung from opening.', src: ['pl-msdeff', 'pl-smith'] },
    { title: 'How fluid builds up', body: 'The space normally holds 10-20 mL. Fluid enters from parietal capillaries and leaves through parietal stomata and lymphatics. High venous pressure (heart failure), low albumin (nephrotic), fluid crossing the diaphragm (cirrhosis) and blocked lymphatics (tumor) all tip the balance.', src: ['pl-msdeff'] },
    { title: 'What you need before you can see it', body: '- About 75 mL blunts the posterior angle on an upright lateral film.\n- About 175 mL blunts the lateral angle; sometimes 500 mL is needed.\n- Supine film: only a gray veil. Use ultrasound.\n- Ventilated, supine: volume in mL is about 20 x the largest gap in mm (mean error 158 mL).', src: ['pl-msdeff', 'pl-balik'] },
    { title: "Light's criteria", body: 'Exudate if ANY one is true:\n- fluid protein / serum protein above 0.5\n- fluid LDH / serum LDH above 0.6\n- fluid LDH above two-thirds of the upper limit of normal for serum\nDraw serum the same day.', src: ['pl-light72', 'pl-bts'] },
    { title: 'When Light is wrong', body: 'It finds 98% of exudates but calls about 25% of transudates exudate, mostly after diuretics. If heart failure fits, subtract: serum minus fluid albumin above 1.2 g/dL, or serum minus fluid protein above 3.1 g/dL, says transudate. Albumin does better in mislabelled cardiac fluid (83% vs 55% correct).', src: ['pl-porcel', 'pl-aafp'] },
    { title: 'Tap or treat?', body: '- Tap a new effusion of unknown cause deeper than 1 cm.\n- Clear bilateral heart failure: treat first. Tap if one-sided, febrile, painful or not clearing.\n- Always tap an effusion beside a pneumonia unless it is tiny.\n- Send: protein, LDH, pH, glucose, cells with differential, Gram stain and culture, cytology.', src: ['pl-aafp', 'pl-btsapp'] },
    { title: 'Reading the extra tests', body: '- pH 7.20 or lower: infection; also rheumatoid, cancer, esophageal rupture.\n- Glucose under 60 mg/dL: infection, rheumatoid (very low), cancer, TB.\n- ADA above 40 U/L with lymphocytes: TB (sensitivity 93%, specificity 90%); in low-prevalence areas a low ADA is best used to rule it out.\n- Triglycerides above 110 mg/dL: chylothorax. Cholesterol above 200 mg/dL, low triglycerides: pseudochylothorax.\n- Hematocrit ratio 0.5 or more: hemothorax.\n- High amylase: pancreatitis, esophageal rupture, cancer.', src: ['pl-aafp', 'pl-ada', 'pl-bts'] },
    { title: 'Suspected cancer', body: 'Send 25-50 mL for cytology. Sensitivity in a prospective series: 46% overall, 95% ovarian, 79% adenocarcinoma, 40% blood cancers, 6% mesothelioma. Then contrast CT and image-guided or thoracoscopic biopsy. A normal CT does not exclude cancer.', src: ['pl-bts', 'pl-cyto'] },
    { title: 'Pleural infection: who needs a drain', body: '- Pus, positive stain or culture, or pH 7.20 or lower: drain now.\n- pH 7.21-7.39: measure LDH. Above 900 IU/L, consider a drain, more so with large volume, glucose 72 mg/dL (4.0 mmol/L) or less, pleural enhancement or septations.\n- pH 7.40 or higher: antibiotics and repeat scan.\n- No pH machine: glucose under 60 mg/dL (3.3 mmol/L) stands in.\nThese cut-offs miss some: in 215 patients the BTS 2023 rule caught 68% of those who went on to need drainage (specificity 70%). Look again at 48 h.', src: ['pl-bts', 'pl-btsapp', 'pl-algos'], updated: 'Changed 2023' },
    { title: 'Antibiotics and tube in adults', body: '- Cover anaerobes; atypical cover is not needed. Community: ceftriaxone plus metronidazole is one standard choice. Hospital-acquired: broader cover by local resistance data.\n- Drain: 12-14 Fr, flushed regularly.\n- Total course usually 2-6 weeks; European guidance says at least 3.\n- Judge at 48 h: fever, CRP, tube output, film.', src: ['pl-cmaj', 'pl-smith', 'pl-btsapp'], varies: true },
    { title: 'tPA plus DNase', body: 'Adults still septic with residual fluid: alteplase 10 mg + dornase alfa 5 mg into the drain, each twice a day for 3 days (clamp 1 h, then open). BTS accepts 5 mg alteplase as an alternative. MIST2: surgery 4% vs 16% on placebo and 6.7 fewer hospital days. DNase alone raised surgery to 39%. Pleural bleeding about 4%, about 10% on therapeutic anticoagulation: hold it if you can.', src: ['pl-mist2', 'pl-bts', 'pl-smith'] },
    { title: 'RAPID score', body: '- Renal: urea 5-8 mmol/L = 1, over 8 = 2\n- Age: 50-70 = 1, over 70 = 2\n- Purulence: NOT purulent = 1\n- Infection source: hospital = 1\n- Dietary: albumin under 27 g/L = 1\nThree-month mortality: 0-2 = 2.3%, 3-4 = 9.2%, 5-7 = 29.3%. It gives prognosis, not a treatment rule.', src: ['pl-pilot', 'pl-rapid'] },
    { title: 'Surgery', body: 'VATS is preferred to thoracotomy. Refer straight away for a thick peel, a solid collection or an unstable patient, and any time tubes and enzymes fail. MIST-3 (60 patients) showed that a trial of early surgery against early enzymes can be done: stay was 7 days in both arms and 10 with standard care, but it was not built to prove a winner.', src: ['pl-bts', 'pl-mist3'], updated: 'Trial 2023' },
    { title: 'Children', body: '- Ultrasound, not CT. Small effusion: antibiotics and watch.\n- Drain if moderate with distress, large, or pus: 12 Fr or smaller plus a fibrinolytic, before surgery.\n- Alteplase 4 mg in 30-50 mL saline once a day, up to 3 days. No DNase.\n- VATS for heavy loculation or failure.\n- Antibiotics 3-4 weeks in total; film at 2-3 months. Death is rare.\n- India 2026: *S. aureus* leads, so cloxacillin plus ceftriaxone.', src: ['pl-pids2026', 'pl-cps', 'pl-indped'], updated: 'Updated 2026', varies: true },
    { title: 'Malignant effusion', body: 'Treat symptoms, not the film. If the lung expands, offer a choice: indwelling pleural catheter (drain at home) or talc pleurodesis. More than 25% of the lung not expanding: catheter. TIME2: equal relief at 6 weeks, repeat procedures 6% vs 22%. AMPLE: 10 vs 12 hospital days. LENT score (LDH, ECOG, neutrophil-lymphocyte ratio, tumor type): median survival 319, 130 and 44 days for low, moderate and high risk.', src: ['pl-bts', 'pl-time2', 'pl-ample', 'pl-lent'] },
    { title: 'Safe drainage', body: '- Ultrasound-guided, just above a rib, inside the triangle of safety for a drain.\n- Stop at 1.5 L in one go, or earlier for cough, chest tightness, pain or breathlessness.\n- Re-expansion edema: usually within an hour. Clamp, oxygen, film, CPAP or high flow.\n- Elective: warfarin off 5 days and INR 1.5 or less, DOAC off 24-48 h, clopidogrel 5 days, ticagrelor 7 days; aspirin carries on. The US SIR limits for low-risk taps are looser: INR up to 2-3, platelets 20 or more.', src: ['pl-btsproc', 'pl-triangle', 'pl-sir'], varies: true },
  ],
  traps: [
    'Calling fluid an exudate in a patient on IV diuretics without checking the albumin gradient.',
    'Air or lidocaine in the pH syringe: air raises the pH, lidocaine lowers it.',
    'Sampling one locule and trusting its pH: the next pocket may be pus.',
    'Reading a high ADA as TB when the cells are neutrophils: empyema raises ADA as well.',
    'Giving DNase alone, or tPA alone: neither beats placebo in adults.',
    'Taking one negative cytology as the end of a cancer work-up, above all in mesothelioma.',
    'Scoring pus as the bad sign in RAPID: non-purulent fluid carries the point.',
    'Draining a big effusion to dryness while the patient coughs harder and harder.',
  ],
};

const qEff: Question[] = [
  { id: 'effusion-1', topic: 'effusion', stem: 'A 79-year-old man with heart failure has had IV furosemide for four days. A stubborn right effusion is tapped. Fluid/serum protein ratio 0.54, LDH ratio 0.48, fluid LDH 0.5 of the upper limit. Serum albumin 3.6 g/dL, fluid albumin 2.0 g/dL. pH 7.44, cytology negative. What is the fluid?', choices: ['An exudate that needs pleural biopsy', 'A transudate concentrated by diuresis', 'A complicated parapneumonic effusion', 'An early malignant effusion that cytology missed'], answer: 1, why: "One Light criterion is met, so the label is exudate, but the albumin gradient is 1.6 g/dL (above 1.2). Diuretics pull water out of the fluid and lift its protein. Biopsy and cancer work-up start from a true exudate, and a pH of 7.44 argues against infection.", src: ['pl-porcel', 'pl-aafp'] },
  { id: 'effusion-2', topic: 'effusion', stem: 'A 58-year-old woman on day 4 of ceftriaxone for pneumonia is febrile again. Clear yellow fluid: pH 7.12, glucose 38 mg/dL, LDH 1,600 IU/L, Gram stain negative. INR 1.1. Next step?', choices: ['Change antibiotics and repeat the film in 48 h', 'Repeat the tap and send it to a second laboratory', 'Insert a 12-14 Fr drain under ultrasound today', 'Refer for thoracotomy and open decortication'], answer: 2, why: 'A pH of 7.20 or lower means a high risk of pleural infection whatever the fluid looks like, so it is drained with a small-bore tube. Waiting lets fibrin wall it off. Thoracotomy is not first line; VATS is for failure of drainage.', src: ['pl-bts', 'pl-btsapp'] },
  { id: 'effusion-3', topic: 'effusion', stem: 'A 64-year-old man has had a drain for empyema for 48 hours. He is still febrile, CRP is rising, and ultrasound shows septated residual fluid. The tube is in position. He takes no anticoagulant. Which intrapleural treatment is supported by trial evidence?', choices: ['Alteplase 10 mg + DNase 5 mg twice daily, 3 days', 'DNase 5 mg alone, given twice daily for a total of 3 days', 'Alteplase 10 mg alone twice daily for 3 days', 'Streptokinase once daily until the fluid clears'], answer: 0, why: 'In MIST2 only the combination improved drainage and cut surgical referral (4% vs 16%). Alteplase alone matched placebo, and DNase alone led to more surgery (39%). Fibrinolytic alone had already failed in the earlier large trial.', src: ['pl-mist2', 'pl-bts'] },
  { id: 'effusion-4', topic: 'effusion', stem: 'A 5-year-old girl with pneumonia has a large septated effusion, a respiratory rate of 48 and needs oxygen. Which plan matches 2026 US guidance?', choices: ['CT chest, then thoracotomy', '24 Fr tube and saline flushes', 'Small tube with tPA and DNase', 'Small tube with tPA alone'], answer: 3, why: 'IDSA/PIDS 2026 suggests a tube of 12 Fr or less with a fibrinolytic before surgery, and tPA alone over tPA plus DNase, because DNase adds no benefit in children. Ultrasound is preferred to CT. Large-bore tubes hurt more without draining better.', src: ['pl-pids2026', 'pl-cps'] },
  { id: 'effusion-5', topic: 'effusion', stem: 'A 27-year-old nurse has five weeks of fever and right pleuritic pain. Fluid: exudate, 3,100 cells/mm³ with 90% lymphocytes, glucose 70 mg/dL, ADA 74 U/L, acid-fast smear negative. Which step best confirms the cause and guides treatment?', choices: ['Repeat acid-fast smears on three further taps', 'Pleural biopsy with culture and NAAT', 'Serum ADA and a tuberculin skin test', 'Flow cytometry on the pleural fluid'], answer: 1, why: 'Lymphocytic fluid with ADA above 40 U/L makes tuberculosis likely (sensitivity 93%, specificity 90%). The fluid holds few bacilli, so smears stay negative. Tissue gives granulomas, organism and resistance. Serum ADA and skin tests do not prove pleural disease.', src: ['pl-ada', 'pl-aafp'] },
  { id: 'effusion-6', topic: 'effusion', stem: 'Two liters of fluid are being drained from a breathless man. After 1.3 L he develops a repetitive cough and chest tightness. What do you do?', choices: ['Speed up with wall suction to finish sooner', 'Give an opioid for cough and carry on draining', 'Stop now, give oxygen and get a chest film', 'Advance the catheter 5 cm to free its tip'], answer: 2, why: 'Cough, tightness, pain or new breathlessness are the stop signs, even below the usual limit of 1.5 L. They warn of re-expansion edema, which mostly starts within an hour. Suction pulls the lung open faster and makes it more likely; an opioid hides the warning.', src: ['pl-btsproc'] },
  { id: 'effusion-7', topic: 'effusion', stem: 'Which patient with pleural infection has the highest RAPID score?', choices: ['Age 74, urea 9 mmol/L, clear fluid, albumin 24 g/L', 'Age 74, urea 9 mmol/L, frank pus, albumin 24 g/L', 'Age 48, urea 12 mmol/L, frank pus, albumin 22 g/L', 'Age 66, urea 6 mmol/L, clear fluid, albumin 31 g/L'], answer: 0, why: 'Age over 70 = 2, urea over 8 = 2, non-purulent fluid = 1, albumin under 27 = 1: total 6, high risk (29% dead at 3 months). The same patient with pus scores 5, because purulence takes a point away. The others score 3 (0 + 2 + 0 + 1) and 3 (1 + 1 + 1 + 0).', src: ['pl-pilot', 'pl-rapid'] },
  { id: 'effusion-8', topic: 'effusion', stem: 'A 70-year-old woman with lung adenocarcinoma has a symptomatic effusion. After drainage, 40% of the lung stays collapsed. She wants to be at home. Best option?', choices: ['Talc slurry through a chest drain', 'Repeat aspiration every week', 'Surgical decortication', 'Indwelling pleural catheter'], answer: 3, why: 'Talc needs the two pleural layers to touch, and with more than 25% of the lung not expanding they cannot. A tunneled catheter relieves breathlessness at home. Repeated taps add procedures and infection risk, and decortication is too much for palliation.', src: ['pl-bts', 'pl-time2'] },
  { id: 'effusion-9', topic: 'effusion', stem: 'Milky fluid drains five days after an esophagectomy. Which result confirms the complication?', choices: ['Total cholesterol of 240 mg/dL', 'Triglycerides of 460 mg/dL', 'Amylase of 900 IU/L', 'Hematocrit ratio of 0.6'], answer: 1, why: 'Triglycerides above 110 mg/dL mean chyle from an injured thoracic duct. Cholesterol above 200 mg/dL with low triglycerides is pseudochylothorax of old pleural disease. Amylase would suggest an anastomotic leak, and a ratio of 0.5 or more means hemothorax, which is red.', src: ['pl-bts', 'pl-aafp'] },
];

const fEff: Flashcard[] = [
  { id: 'fc-effusion-1', topic: 'effusion', front: "Light's criteria", back: 'Exudate if any: protein ratio > 0.5, LDH ratio > 0.6, fluid LDH > 2/3 of the serum upper limit.' },
  { id: 'fc-effusion-2', topic: 'effusion', front: "Light's says exudate, patient on furosemide. Check?", back: 'Serum minus fluid albumin. Above 1.2 g/dL = transudate. (Protein gradient above 3.1 g/dL.)' },
  { id: 'fc-effusion-3', topic: 'effusion', front: 'Pleural pH that means a drain', back: '7.20 or lower. Pus or organisms: drain without needing the pH.' },
  { id: 'fc-effusion-4', topic: 'effusion', front: 'pH 7.21-7.39: which test next?', back: 'Fluid LDH. Above 900 IU/L, consider a drain, more so if large, septated or glucose is 72 mg/dL or less.' },
  { id: 'fc-effusion-5', topic: 'effusion', front: 'Adult enzyme regimen for pleural infection', back: 'Alteplase 10 mg + DNase 5 mg, each twice daily for 3 days, clamped 1 h.' },
  { id: 'fc-effusion-6', topic: 'effusion', front: 'Child with empyema: tube and drug', back: '12 Fr or less + alteplase 4 mg once a day, up to 3 days. No DNase.' },
  { id: 'fc-effusion-7', topic: 'effusion', front: 'RAPID: what does the P stand for, and which way?', back: 'Purulence. NOT purulent scores 1.' },
  { id: 'fc-effusion-8', topic: 'effusion', front: 'RAPID 3-month mortality: low, medium, high', back: '2.3%, 9.2%, 29.3% (scores 0-2, 3-4, 5-7).' },
  { id: 'fc-effusion-9', topic: 'effusion', front: 'Chylothorax vs pseudochylothorax', back: 'Triglycerides > 110 mg/dL with chylomicrons vs cholesterol > 200 mg/dL with low triglycerides.' },
  { id: 'fc-effusion-10', topic: 'effusion', front: 'Hemothorax by numbers', back: 'Fluid hematocrit at least half of blood hematocrit.' },
  { id: 'fc-effusion-11', topic: 'effusion', front: 'Most to drain in one sitting', back: '1.5 L. Stop sooner for cough, tightness, pain or breathlessness.' },
  { id: 'fc-effusion-12', topic: 'effusion', front: 'Cytology yield, mesothelioma vs ovarian cancer', back: 'About 6% vs 95%. Overall 46-60%.' },
];

const cEff: CaseFile[] = [
  { id: 'case-effusion-1', topic: 'effusion', title: 'The fever that came back', setting: 'Medical ward', steps: [
    { prompt: 'A 61-year-old man with alcohol use disorder improves for two days on antibiotics for pneumonia, then his fever returns. The left base is dull.', data: [{ label: 'Temp', value: '38.9 °C', flag: 'high' }, { label: 'CRP', value: '290 mg/L', flag: 'high' }, { label: 'SpO2', value: '92% on 2 L' }], choices: [
      { text: 'Broaden the antibiotics and wait 48 hours', feedback: 'Fever returning on day 4 with a dull base is fluid until proven otherwise. Waiting gives fibrin time.' },
      { text: 'Scan the chest at the bedside', correct: true, feedback: 'Ultrasound finds fluid, shows septa and marks a safe spot in minutes.' },
      { text: 'Order a CT pulmonary angiogram first', feedback: 'Embolism is possible, but dullness with rising CRP points to fluid. Ultrasound answers it now.' }] },
    { prompt: 'Ultrasound: 5 cm of echogenic fluid with a few strands. What do you send the first syringe for?', choices: [
      { text: 'pH in a capped heparinized gas syringe', correct: true, feedback: 'pH drives the decision. Keep air and lidocaine out of the syringe.' },
      { text: 'Tumor markers and a cytology block only', feedback: 'Cytology can go too, but it does not decide on drainage today.' },
      { text: 'Protein only, to run through Light', feedback: 'It will be an exudate. That does not tell you whether to drain.' }] },
    { prompt: 'Fluid is cloudy but not pus.', data: [{ label: 'pH', value: '7.09', flag: 'low' }, { label: 'Glucose', value: '29 mg/dL', flag: 'low' }, { label: 'LDH', value: '2,300 IU/L', flag: 'high' }], choices: [
      { text: 'Tap again tomorrow and compare the pH', feedback: '7.09 is far below 7.20. A second number changes nothing.' },
      { text: '32 Fr surgical tube at the bedside', feedback: 'Large tubes hurt more and drain no better.' },
      { text: '12-14 Fr drain plus anaerobic cover', correct: true, feedback: 'Small-bore drain with ceftriaxone plus metronidazole, for example. Alcohol and poor teeth favor anaerobes.' }] },
    { prompt: 'At 48 hours: 38.5 °C, CRP 270, drain gave 200 mL. The tube is open and well placed; pockets remain.', choices: [
      { text: 'Alteplase plus DNase through the drain', correct: true, feedback: '10 mg and 5 mg twice a day for 3 days. Tell the surgeons now as well.' },
      { text: 'Pull the drain, since output is low', feedback: 'Low output with a residual collection means walls, not success.' },
      { text: 'Alteplase alone, since DNase is hard to get', feedback: 'tPA alone matched placebo in MIST2.' }] },
    { prompt: 'Urea 9.2 mmol/L, age 61, community-acquired, albumin 23 g/L, non-purulent. The family asks how serious this is.', choices: [
      { text: 'RAPID 2: low risk, 2% die by 3 months', feedback: 'Recount: urea over 8 = 2, age 50-70 = 1, non-purulent = 1, albumin under 27 = 1.' },
      { text: 'RAPID 5: high risk, about 29% by 3 months', correct: true, feedback: 'Total 5. Nutrition, early mobilization and close follow-up matter as much as the tube.' },
      { text: 'RAPID 7: death is near certain', feedback: 'He is not over 70 and did not catch it in hospital. Even the top group is not near certain.' }] },
  ], takeaway: 'Fever that returns: scan, tap, read the pH. Drain at 7.20 or lower, judge at 48 hours, then add tPA with DNase and call the surgeon.', src: ['pl-bts', 'pl-btsapp', 'pl-mist2', 'pl-pilot', 'pl-cmaj'] },
  { id: 'case-effusion-2', topic: 'effusion', title: 'Four years old, day 5', setting: 'Pediatric emergency department', steps: [
    { prompt: 'A 4-year-old boy on amoxicillin for pneumonia still has fever and now grunts.', data: [{ label: 'RR', value: '52/min', flag: 'high' }, { label: 'SpO2', value: '89%', flag: 'low' }, { label: 'Film', value: 'white right lower half' }], choices: [
      { text: 'CT chest with contrast', feedback: 'Radiation and often sedation for answers that ultrasound gives.' },
      { text: 'Lateral decubitus films', feedback: 'Shows free fluid but misses septa and gives no safe depth.' },
      { text: 'Chest ultrasound', correct: true, feedback: 'First choice in the 2026 guideline: size, septa, safe site.' }] },
    { prompt: 'Large effusion with septations. He works hard to breathe.', choices: [
      { text: 'IV antibiotics and repeat scan in 3 days', feedback: 'Right for a small effusion in a comfortable child.' },
      { text: 'Drain it: large, and he is in distress', correct: true, feedback: 'Large, or moderate with distress, or pus: drain.' },
      { text: 'Single tap to dryness under sedation', feedback: 'Septated fluid refills. He would need a second procedure.' }] },
    { prompt: 'The team debates the first procedure.', choices: [
      { text: '10-12 Fr tube, then alteplase 4 mg daily', correct: true, feedback: 'Same recovery as VATS at a lower cost, and most children never need surgery.' },
      { text: '28 Fr tube without any fibrinolytic', feedback: 'Large bore adds pain. Septa need enzymes, not width.' },
      { text: 'Tube with alteplase and DNase, as in adults', feedback: 'DNase adds nothing in children and is not suggested.' }] },
    { prompt: 'Three doses later he is afebrile, off oxygen, tube output 20 mL. Culture grew pneumococcus.', choices: [
      { text: 'Keep IV treatment for six full weeks', feedback: 'Longer than needed for a well-drained child.' },
      { text: 'Tube out, oral amoxicillin, 3-4 weeks total', correct: true, feedback: 'Step down when drained, improving and off oxygen.' },
      { text: 'CT to prove that the pleura is clean', feedback: 'The pleura looks abnormal for months. Film at 2-3 months is enough.' }] },
  ], takeaway: 'In children: ultrasound, small tube, tPA alone, then oral treatment. Surgery is the backup. The film lags behind the child.', src: ['pl-pids2026', 'pl-cps'] },
];

/* ═════════════════════════ PNEUMOTHORAX */
const tPtx: Topic = {
  id: 'pneumothorax', name: 'Pneumothorax and chest drains', short: 'Pneumothorax', pillar: 'pleura', hue: 25, icon: 'Scissors',
  oneLiner: 'Treat the patient, not the rim: decompress tension on sight, spare the well, and read the drain like a monitor.',
  bigIdeas: [
    'Tension is a circulation problem. Diagnose it with your hands and treat it before any film.',
    'Since 2023 symptoms and danger signs decide, not size. Size only says whether a needle is safe.',
    'A well patient with a large primary pneumothorax can go home without a procedure.',
    'Sliding, a B line or a lung pulse rules pneumothorax out at that spot. Only the lung point rules it in.',
    'Swing says that the tube is open. Bubbles say that air still leaks. Read both every round.',
    'Never clamp a bubbling drain.',
  ],
  tools: ['tension-sim', 'lus-lab', 'ptx-path', 'chest-drain'],
  facts: [
    { title: 'The words', body: '- Pneumothorax: air between the pleural layers.\n- Primary spontaneous: no known lung disease, often tall young men, from ruptured apical blebs.\n- Secondary spontaneous: diseased lung, mostly COPD; small ones can kill.\n- Catamenial: within 48 h of the start of a period, from thoracic endometriosis.\n- Traumatic and iatrogenic: injury, central line, biopsy, ventilator.\n- Tension: trapped air under pressure that stops venous return.\n- Hemopneumothorax: air plus blood.', src: ['pl-msdptx', 'pl-msdtens'] },
    { title: 'Why tension kills', body: 'The hole acts as a one-way valve: air enters with each breath and cannot leave. Pressure pushes the mediastinum across, squeezes the good lung and blocks venous return. Output falls and shock follows. On a ventilator it takes minutes, and high airway pressure with sudden hypotension is the clue.', src: ['pl-msdtens'] },
    { title: 'Tension: what to do', body: '- Signs: distress, tachycardia, silent hyperresonant side; hypotension, neck veins and tracheal shift come late.\n- Do not wait for a film.\n- Adult: 14-16G long needle or finger thoracostomy at the 4th-5th space, just in front of the mid-axillary line (ATLS: 8 cm for larger adults, 5 cm for small ones). The European Trauma Course uses the 2nd space, mid-clavicular line.\n- Then a chest drain at once.', src: ['pl-msdtens', 'pl-needle'], varies: true },
    { title: 'Why needles fail', body: 'On CT, a 5 cm needle is shorter than the chest wall in 43% at the 2nd space and in 17% at the 5th space, anterior axillary line. Each extra centimeter cuts failure by about 8 points, but a long needle on the left side can reach the heart; a 2025 meta-analysis favors the 2nd space there. No hiss, no change: open the chest with a finger.', src: ['pl-inaba', 'pl-needle'], updated: 'Reviewed 2025', varies: true },
    { title: 'Children and newborns', body: '- CT study, 4th space, anterior axillary line: 22G 2.5 cm in infants, 20G 3.2 cm at 5 years, 18G 4.5 cm at 10 years.\n- Newborns: symptoms in about 0.02% of term babies; silent air is far more common. Tension: aspirate without waiting for a film.\n- Teenagers with a primary pneumothorax: the conservative trial included ages 14-50.', src: ['pl-kidneedle', 'pl-neo', 'pl-brown'] },
    { title: 'Finding it on a film', body: 'Upright: a thin white pleural edge with no lung markings beyond it. Supine: air sits in front, so look for a deep, dark costophrenic sulcus. Skin folds, bullae and sheets mimic it. Old size lines: over 2 cm at the hilum (BTS 2010, about half the volume) or over 3 cm at the apex (ACCP).', src: ['pl-msdptx', 'pl-breathe'] },
    { title: 'Finding it with ultrasound', body: '- Normal: sliding; seashore on M-mode.\n- Pneumothorax: no sliding, no B lines, A lines, barcode on M-mode.\n- Lung point: the edge where sliding starts and stops. Specificity 100%, sensitivity 88% in the BLUE study.\n- In trauma: sensitivity 91% vs 47% for a supine film; specificity 99% vs 100%.', src: ['pl-blue', 'pl-lus', 'pl-cochrane'] },
    { title: 'BLUE protocol numbers', body: 'Sensitivity / specificity in 260 patients:\n- B profile, cardiogenic edema: 97 / 95%\n- Normal profile, COPD or asthma: 89 / 97%\n- A profile plus venous clot, embolism: 81 / 99%\n- No sliding plus lung point, pneumothorax: 88 / 100%\n- Pneumonia profiles together: 89 / 94%\nOverall 90.5% correct.', src: ['pl-blue'] },
    { title: 'BTS 2023 pathway', body: '- Minimal symptoms and no high-risk feature: conservative care, any size.\n- High-risk features: hemodynamic compromise, significant hypoxia, both sides, underlying lung disease, age 50 or more with heavy smoking, hemopneumothorax. If safe to intervene: chest drain and admit.\n- Safe to intervene: usually 2 cm or more on the film, or any size with a safe CT-guided window.\n- Symptomatic, no high-risk feature: choose by priority: conservative, ambulatory device, or aspiration/drain.', src: ['pl-btsapp', 'pl-bts'], updated: 'Changed 2023' },
    { title: 'European guideline 2024', body: '- Conservative care for primary pneumothorax with minimal symptoms (conditional).\n- Needle aspiration over a chest tube first (strong).\n- Ambulatory device (conditional).\n- Early surgery if preventing recurrence comes first (conditional).\n- Secondary with a persistent leak: autologous blood patch (conditional).\n- No recommendation on suction or valves.', src: ['pl-ers2024'], updated: 'New 2024', varies: true },
    { title: 'The two trials to know', body: '- Conservative vs drain (316 patients, 2020): lung up at 8 weeks 94% vs 99%; 15% of the conservative group needed a procedure; 12-month recurrence 9% vs 17%.\n- RAMPP (236 patients, 2020): ambulatory device 0 vs 4 hospital days; adverse events 55% vs 39%, and all 14 serious events were in the device group.', src: ['pl-brown', 'pl-breathe', 'pl-rampp'] },
    { title: 'Trauma', body: '- Stable, on CT 35 mm or less: observe. 89% never needed a tube.\n- Hemothorax: drain with a 14 Fr pigtail or a 28-32 Fr tube; failure 11% vs 13%, and the small one hurts less.\n- Massive: 1,500 mL or more. Call for thoracotomy at over 1,500 mL at once or over 200 mL/h for 2-4 h with instability.\n- Unstable trauma: large bore.', src: ['pl-35mm', 'pl-pcat', 'pl-msdhtx'] },
    { title: 'Drain anatomy', body: 'Chamber 1 collects. Chamber 2 is a one-way valve under 2 cm of water: air bubbles out and cannot come back. Chamber 3 sets suction. The column in chamber 2 swings with breathing: up on a spontaneous breath in, down when a ventilator pushes. Keep the unit below the chest.', src: ['pl-leakgrade', 'pl-drainfix'] },
    { title: 'Reading and fixing the drain', body: '- Leak grades: 1 on cough, 2 breathing out, 3 breathing in, 4 nonstop.\n- Bubbling: clamp near the skin for seconds. Stops = patient or insertion site. Goes on = tubing.\n- No swing: kink, clot, suction on, or lung fully up.\n- Disconnected: tube end into sterile water. Fallen out: dressing taped on three sides, film, new site for a new tube.\n- Suction is not routine; at most 20 cm H2O.', src: ['pl-leakgrade', 'pl-drainfix', 'pl-aci', 'pl-btsproc'] },
    { title: 'Taking it out, and after', body: '- Out when the lung is up and the leak is gone (digital: under 20 mL/min). No routine clamp trial.\n- Leak or collapse beyond a week: thoracic surgery.\n- Recurrence after a first primary: 19-29% in a year.\n- Surgery: second on the same side, first on the other; consider after one for tension, pilots, divers.\n- Fly 7 days after a film shows it resolved (CF: 2 weeks). Scuba never, unless both sides had surgical pleurectomy.', src: ['pl-leakgrade', 'pl-btsproc', 'pl-msdptx', 'pl-bts', 'pl-breathe', 'pl-cff'] },
  ],
  traps: [
    'Waiting for tracheal deviation or a film before treating tension.',
    'Mistaking a big bulla for a pneumothorax and putting a drain into it. If in doubt, CT.',
    'Reading absent sliding as pneumothorax in a patient who is not breathing or has a mainstem tube.',
    'Clamping a bubbling drain for transport: that is how a simple pneumothorax becomes a tension.',
    'Putting suction on early after a long collapse: re-expansion edema.',
    'Sending a COPD patient home with a small rim: secondary pneumothorax is admitted.',
    'Leaving a kinked decompression cannula as the only drainage.',
    'Pulling a tube because it stopped swinging, without checking that the lung is up.',
  ],
};

const qPtx: Question[] = [
  { id: 'pneumothorax-1', topic: 'pneumothorax', stem: 'A ventilated 54-year-old man suddenly drops his pressure to 62/40 mmHg. Peak airway pressure rises from 24 to 48 cm H2O and the left chest is silent and hyperresonant. Next step?', choices: ['Portable chest film, then decide', 'Fluid bolus and raise the PEEP', 'Decompress the left chest now', 'CT pulmonary angiogram'], answer: 2, why: 'Sudden shock with a high airway pressure and a silent, resonant side is tension on a ventilator. Decompression comes before any film. PEEP drives more air into the pleura, and a scanner is the wrong place for a man about to arrest.', src: ['pl-msdtens'] },
  { id: 'pneumothorax-2', topic: 'pneumothorax', stem: 'A 21-year-old man has a 3.5 cm right primary pneumothorax. He has a mild ache, SpO2 98%, normal vital signs, and lives ten minutes away. What does BTS 2023 support?', choices: ['Discharge with review in 2-4 days', 'Chest drain, because the rim is over 2 cm', 'Aspiration, because the rim is over 2 cm', 'Admit for high-flow oxygen'], answer: 0, why: 'Minimal symptoms and no high-risk feature means conservative care whatever the size. In the 2020 trial 94% re-expanded by 8 weeks with fewer recurrences. The 2 cm line now only tells whether an intervention would be safe, not whether it is needed.', src: ['pl-btsapp', 'pl-brown'] },
  { id: 'pneumothorax-3', topic: 'pneumothorax', stem: 'A 69-year-old woman with severe COPD is breathless, SpO2 84% on room air, with a 2.6 cm left pneumothorax. Best management?', choices: ['Conservative care and clinic in 2 weeks', 'Ambulatory valve and discharge today', 'Talc pleurodesis in the emergency room', 'Small-bore chest drain and admission'], answer: 3, why: 'Underlying lung disease and significant hypoxia are high-risk features, and a rim of 2 cm or more is safe to drain. She has no reserve for a failed outpatient plan. Pleurodesis can be discussed once the lung is up.', src: ['pl-btsapp'] },
  { id: 'pneumothorax-4', topic: 'pneumothorax', stem: 'Which ultrasound finding proves pneumothorax?', choices: ['Absent lung sliding', 'A point where sliding comes and goes', 'A lines on both sides', 'Barcode (stratosphere) sign on M-mode'], answer: 1, why: 'The lung point is the edge of the pneumothorax and is 100% specific. Absent sliding and the barcode also occur with apnea, mainstem intubation, pleurodesis and bullae. A lines are normal when sliding is present.', src: ['pl-blue', 'pl-lus'] },
  { id: 'pneumothorax-5', topic: 'pneumothorax', stem: 'Five minutes after intubation SpO2 falls. Left anterior chest: no sliding, A lines, and the pleural line twitches at 110/min with the heart. Right side slides. What now?', choices: ['Needle decompression on the left side', 'Left chest drain at the 5th space', 'Withdraw the tube a few centimeters', 'Increase the tidal volume'], answer: 2, why: 'The lung pulse needs the two pleural layers to touch, so there is no pneumothorax there. The left lung is not ventilated: right mainstem intubation. A needle or drain would injure a healthy lung.', src: ['pl-lus', 'pl-blue'] },
  { id: 'pneumothorax-6', topic: 'pneumothorax', stem: 'The water seal bubbles without pause. A two-second clamp at the skin changes nothing. The lung is fully up on the film. Where is the problem?', choices: ['In the tubing or the drainage unit', 'A large central bronchopleural fistula', 'A small peripheral alveolar leak', 'A blocked tube with trapped air'], answer: 0, why: 'With the tube clamped at the skin, no air can come from the chest, so the air enters further down. Move the clamp along the tube to find it. A fistula or a small leak would stop bubbling with the clamp on, and a blocked tube does not bubble.', src: ['pl-drainfix', 'pl-aci'] },
  { id: 'pneumothorax-7', topic: 'pneumothorax', stem: 'A porter wants to clamp a bubbling chest drain "for safety" before taking a patient to CT. What do you say?', choices: ['Clamp it, but only for the lift ride', 'Clamp it and turn suction up', 'Remove it if the lung is up', 'Leave it open and below the chest'], answer: 3, why: 'Bubbling means air is still leaving the lung. A clamp traps it and can cause tension within minutes. The water seal needs no suction to work, so the unit travels unclamped, upright and below chest level.', src: ['pl-btsproc', 'pl-drainfix'] },
  { id: 'pneumothorax-8', topic: 'pneumothorax', stem: 'A 33-year-old stable man has a 28 mm traumatic pneumothorax found on CT. He is breathing normally. Which plan is supported?', choices: ['28 Fr tube, since trauma always needs one', 'Observe with serial films', 'Prophylactic needle decompression', 'VATS within 24 hours'], answer: 1, why: 'In stable patients with 35 mm or less on CT, 89% got through observation without a tube. ATLS 10 still leans toward a tube for any traumatic pneumothorax, but tubes carry their own injuries and infections. A needle is for tension only.', src: ['pl-35mm', 'pl-msdhtx'] },
  { id: 'pneumothorax-9', topic: 'pneumothorax', stem: 'A 24-year-old scuba instructor has recovered from a first primary pneumothorax. What advice is right?', choices: ['Dive again after 7 days if a chest film is normal', 'Dive after 6 weeks to 10 m depth only', 'No diving unless he has bilateral pleurectomy', 'No limits once lung function is normal'], answer: 2, why: 'Air trapped in a new pneumothorax expands on ascent and can kill, so diving stops for life unless both sides are fixed surgically and CT and lung function are normal. The 7-day rule is for flying after a film shows resolution.', src: ['pl-breathe', 'pl-bts'] },
];

const fPtx: Flashcard[] = [
  { id: 'fc-pneumothorax-1', topic: 'pneumothorax', front: 'BTS 2023: six high-risk characteristics', back: 'Hemodynamic compromise, significant hypoxia, bilateral, underlying lung disease, age 50+ with heavy smoking, hemopneumothorax.' },
  { id: 'fc-pneumothorax-2', topic: 'pneumothorax', front: 'What does the 2 cm rim mean today?', back: 'That a needle or drain is usually safe. Not that one is needed.' },
  { id: 'fc-pneumothorax-3', topic: 'pneumothorax', front: 'Adult needle decompression site (ATLS)', back: '4th-5th space, just in front of the mid-axillary line. Then a chest drain.' },
  { id: 'fc-pneumothorax-4', topic: 'pneumothorax', front: '5 cm needle too short: 2nd space vs 5th space', back: '43% vs 17% on CT.' },
  { id: 'fc-pneumothorax-5', topic: 'pneumothorax', front: 'Lung point', back: 'Border where sliding meets no sliding. 100% specific for pneumothorax.' },
  { id: 'fc-pneumothorax-6', topic: 'pneumothorax', front: 'Seashore vs barcode', back: 'M-mode with sliding (normal) vs without sliding.' },
  { id: 'fc-pneumothorax-7', topic: 'pneumothorax', front: 'No sliding, but the pleura beats with the heart', back: 'Lung pulse: no pneumothorax. Lung not ventilated, e.g. mainstem tube.' },
  { id: 'fc-pneumothorax-8', topic: 'pneumothorax', front: 'Air leak grades 1 to 4', back: 'Cough only, expiration, inspiration, continuous.' },
  { id: 'fc-pneumothorax-9', topic: 'pneumothorax', front: 'Bubbling stops when clamped at the skin', back: 'Leak from the lung or the insertion site. If it goes on: tubing or unit.' },
  { id: 'fc-pneumothorax-10', topic: 'pneumothorax', front: 'Conservative care trial 2020: 12-month recurrence', back: '9% conservative vs 17% with intervention.' },
  { id: 'fc-pneumothorax-11', topic: 'pneumothorax', front: 'Thoracotomy triggers in hemothorax', back: 'Over 1,500 mL at once, or over 200 mL/h for 2-4 h with compromise.' },
  { id: 'fc-pneumothorax-12', topic: 'pneumothorax', front: 'Flying and diving after pneumothorax', back: 'Fly 7 days after a clear film. No scuba unless bilateral pleurectomy.' },
];

const cPtx: CaseFile[] = [
  { id: 'case-pneumothorax-1', topic: 'pneumothorax', title: 'Pop at the gym', setting: 'Emergency department', steps: [
    { prompt: 'A 23-year-old man feels sudden left chest pain while lifting. He walks in and speaks in full sentences.', data: [{ label: 'HR', value: '88/min' }, { label: 'BP', value: '124/76 mmHg' }, { label: 'SpO2', value: '97%' }, { label: 'Rim at hilum', value: '3.1 cm', flag: 'high' }], choices: [
      { text: 'Needle decompression, 5th space', feedback: 'No tension: pressure and pulse are normal.' },
      { text: 'Ask how breathless he is, check for risk features', correct: true, feedback: 'Symptoms and high-risk features come first; the rim comes later.' },
      { text: 'Chest drain, because the rim is over 2 cm', feedback: 'That was the 2010 rule. Size alone no longer decides.' }] },
    { prompt: 'He is breathless climbing stairs and wants relief, but has an exam tomorrow. No high-risk feature. The hospital runs an ambulatory clinic.', choices: [
      { text: 'Ambulatory device and home today', correct: true, feedback: 'Fits his priority. Tell him that adverse events were more common (55% vs 39%).' },
      { text: '28 Fr drain on suction for five days', feedback: 'Pain and a hospital bed with no gain.' },
      { text: 'Same-day VATS pleurodesis', feedback: 'Early surgery is for patients who put preventing recurrence first.' }] },
    { prompt: 'Day 2: more breathless, crackling under the skin of the chest.', data: [{ label: 'HR', value: '108/min', flag: 'high' }, { label: 'SpO2', value: '92%', flag: 'low' }, { label: 'Film', value: 'larger pneumothorax' }], choices: [
      { text: 'Reassure: air under the skin is harmless', feedback: 'Air is escaping past a device that is not draining.' },
      { text: 'Remove the device and observe', feedback: 'The leak is active. He would get worse.' },
      { text: 'Chest drain and admit', correct: true, feedback: 'Enlarging pneumothorax or worse symptoms: drain and admission.' }] },
    { prompt: 'Four days later the lung is up. No bubbles on coughing. The column no longer moves.', choices: [
      { text: 'Clamp for 24 hours before removal', feedback: 'A clamp trial is not routine.' },
      { text: 'Take the drain out', correct: true, feedback: 'Lung up, no leak: finished.' },
      { text: 'Suction at -40 cm H2O overnight', feedback: 'Nothing left to pull out, and too much suction.' }] },
    { prompt: 'He asks about his holiday flight and about the future.', choices: [
      { text: 'Fly 7 days after a clear film; no scuba', correct: true, feedback: 'Recurrence is 19-29% within a year. Come back at once if breathless; a second episode means a surgical opinion.' },
      { text: 'Never fly again; diving is fine', feedback: 'The other way round.' },
      { text: 'Fly tomorrow in an aisle seat', feedback: 'Trapped air expands at cabin altitude.' }] },
  ], takeaway: 'Symptoms, danger, preference. Re-examine at every visit, and take the tube out when the lung is up and quiet.', src: ['pl-btsapp', 'pl-rampp', 'pl-breathe', 'pl-msdptx', 'pl-btsproc'] },
  { id: 'case-pneumothorax-2', topic: 'pneumothorax', title: 'Two hours old', setting: 'Neonatal unit', steps: [
    { prompt: 'A term girl born through thick meconium is on CPAP. She turns pale and mottled.', data: [{ label: 'HR', value: '74/min', flag: 'low' }, { label: 'SpO2', value: '58%', flag: 'low' }, { label: 'Right chest', value: 'silent, high-pitched' }], choices: [
      { text: 'Portable film before anything else', feedback: 'She has seconds, not minutes.' },
      { text: 'Surfactant through the tube', feedback: 'Nothing works until the pressure is released.' },
      { text: 'Aspirate the right chest now', correct: true, feedback: 'Tension in a newborn is aspirated without waiting for a film.' }] },
    { prompt: 'Which kit?', choices: [
      { text: '14G, 8 cm, as in the adult trauma bay', feedback: 'It would go through the lung into the heart.' },
      { text: '22-24G, 2.5 cm or shorter, 4th space, axillary', correct: true, feedback: 'Infant rib spaces are about 4 mm wide on CT. A small cannula reaches the pleura with the least injury.' },
      { text: '18G, 4.5 cm, below the clavicle', feedback: 'That length was fitted to 10-year-olds.' }] },
    { prompt: 'Air rushes out. Heart rate 150, SpO2 91%. What next?', choices: [
      { text: 'Small chest drain on a water seal', correct: true, feedback: 'The cannula is a bridge. The leak goes on while she needs pressure support.' },
      { text: 'Remove the cannula and carry on with CPAP', feedback: 'It will build up again.' },
      { text: 'Raise the CPAP to reopen the lung', feedback: 'More pressure feeds the leak.' }] },
    { prompt: 'Next day the seal bubbles only when she breathes out. The lung is up.', choices: [
      { text: 'Clamp the tube to see if she copes', feedback: 'She still leaks. A clamp risks tension.' },
      { text: 'Grade 2 leak: leave open, reassess daily', correct: true, feedback: 'Lower the airway pressure if you can, and let it seal.' },
      { text: 'Refer for surgery this afternoon', feedback: 'Most leaks seal within a week.' }] },
  ], takeaway: 'Same physiology, smaller kit: treat tension by examination, use a short fine cannula, then a drain, and never clamp a leak.', src: ['pl-neo', 'pl-kidneedle', 'pl-leakgrade', 'pl-msdptx'] },
];

/* ═════════════════════════ HEMOPTYSIS */
const tHem: Topic = {
  id: 'hemoptysis', name: 'Hemoptysis', short: 'Hemoptysis', pillar: 'pleura', hue: 0, icon: 'Droplets',
  oneLiner: 'Patients drown, they do not bleed out: protect the good lung, find the vessel, close it.',
  bigIdeas: [
    'Judge by effect, not by volume: any bleed that threatens gas exchange, airway or circulation is life-threatening.',
    'Bleeding side down. The good lung is the one to save.',
    'About 90% comes from bronchial arteries at systemic pressure, so the cure is embolization.',
    'CT angiography finds the site and cause; the bronchoscope holds the airway.',
    'A normal chest film does not close the case: almost 1 in 10 such patients had cancer.',
    'Lavage that gets redder with every tube means the alveoli are bleeding. Look for vasculitis the same day.',
  ],
  tools: ['hemoptysis-path', 'bleed-side', 'dah-detective'],
  facts: [
    { title: 'The words', body: '- Hemoptysis: coughing up blood from below the vocal cords.\n- Pseudohemoptysis: red sputum or blood from nose, mouth or stomach.\n- Life-threatening hemoptysis: any amount that impairs gas exchange, blocks the airway or destabilizes the circulation; replaces "massive".\n- Diffuse alveolar hemorrhage (DAH): bleeding from the small vessels into alveoli.\n- Siderophage: macrophage loaded with iron from old blood.\n- Bronchial artery embolization (BAE): closing the feeding vessel by catheter.', src: ['pl-breathe25', 'pl-aafphem', 'pl-dahrev'] },
    { title: 'Volume: many cut-offs', body: 'Papers use anything from 100 mL in 24 h to over 1 L in 48 h. CIRSE 2022 and Breathe 2025 use over 100 mL in 24 h; others 100 mL/h or 500 mL in 24 h. Patients misjudge volume and swallow blood. Small amounts can flood the airways, so ask how the patient breathes first.', src: ['pl-cirse', 'pl-breathe25', 'pl-hemoreview', 'pl-davidson'], varies: true },
    { title: 'Where the blood comes from', body: 'Bronchial arteries (systemic pressure, about 90%) grow and twist around chronic inflammation. Over 2 mm is enlarged. The rest is pulmonary artery (cavitating cancer, Rasmussen aneurysm in a TB cavity, catheter injury) or other systemic arteries.', src: ['pl-lifehem', 'pl-hemoreview', 'pl-cirse'] },
    { title: 'Causes', body: '- World: tuberculosis leads.\n- Outpatients: infection (19%), cancer (4%), asthma, COPD, bronchiectasis.\n- Inpatients: infection 23%, cancer 18%, coagulopathy 14%, bronchiectasis 7%; about half unexplained in some series.\n- Do not miss: embolism, mitral stenosis, vasculitis, aspergilloma, anticoagulants.\n- Children (171 cases): infection 65%, heart disease or edema 11%, no cause 20%, tumor 7%. Think foreign body and CF.', src: ['pl-aafphem'] },
    { title: 'Is it really the lung?', body: '- Lung: bright, frothy, alkaline, with cough.\n- Stomach: dark, acid, food particles, nausea, melena.\n- Nose or mouth: look with a light.\n- Red sputum without red cells: Serratia.', src: ['pl-aafphem'] },
    { title: 'First minutes of a big bleed', body: '- Bleeding side down, oxygen, suction, two large lines.\n- Let the patient cough if they clear it.\n- Airway failing: single-lumen tube 8.0 mm or larger (8.5 preferred), so that a therapeutic scope fits.\n- Isolate: blocker in the bleeding main bronchus, or tube in the healthy one. A right mainstem tube can cover the right upper lobe.\n- Double-lumen tubes: narrow, hard to place in blood, not routine.', src: ['pl-lifehem', 'pl-breathe25', 'pl-hemoreview'] },
    { title: 'Find the site', body: '- Film: right side in 35-82%.\n- CT angiography: site 63-100%, cause 48-100%. Scan from neck base to renal arteries.\n- Bronchoscopy: site 42-93%, cause only 2.5-8%. Best within 24-48 h of bleeding.\nStable: CT first. Unstable: secure the airway, scope at the bedside, then angiography.', src: ['pl-aafphem', 'pl-cirse'] },
    { title: 'Tranexamic acid', body: 'Nebulized 500 mg three times a day:\n- vs saline (47 patients): stopped by day 5 in 96% vs 50%, procedures 0 vs 18%.\n- vs IV 500 mg three times a day (110 patients): stopped at 30 min in 73% vs 51%, embolization 13 vs 21 patients.\n- 2025 meta-analysis: odds of stopping 3.9 times higher, with weak trials.\nAll excluded unstable patients: it is an add-on, never a reason to delay the airway. Watch for bronchospasm.', src: ['pl-wand', 'pl-gopinath', 'pl-txameta'], updated: 'Updated 2025' },
    { title: 'Embolization', body: 'First choice for life-threatening or recurrent bleeding.\n- Works within 24 h in 82-100%; still dry at a year in 64-92%.\n- Bleeding returns in up to 47% (CIRSE) or 58% (2021 review) unless the cause is treated.\n- Particles 355-500 µm; never under 300 µm.\n- Spinal cord ischemia: up to 6% in old series, well under 1% now.', src: ['pl-cirse', 'pl-hemoreview'] },
    { title: 'Scope and surgery', body: 'Through the scope: cold saline, balloon tamponade, local agents. A 2025 Chinese consensus sets out balloon occlusion as a bridge to embolization. Surgery is for failed embolization, pulmonary artery sources and resectable aspergilloma: mortality 35-40% in an emergency, 0-18% when planned.', src: ['pl-lifehem', 'pl-hemoreview', 'pl-ebbo'], updated: 'Consensus 2025' },
    { title: 'Small bleeds', body: 'Film first. If it is normal and the patient smokes, is older, loses weight or bleeds again: CT with contrast. Lung cancer was found in 9.6% despite a normal film. If CT is clear and risk stays high, bronchoscopy. In 20-50% no cause is found.', src: ['pl-aafphem'] },
    { title: 'Cystic fibrosis', body: '- Scant (under 5 mL): carry on with airway clearance; call if first or persistent.\n- 5-240 mL: antibiotics, stop NSAIDs.\n- Over 240 mL: admit, stop airway clearance, hypertonic saline and BiPAP. Unstable: embolize, without bronchoscopy first. Resection is the last resort.', src: ['pl-cff'] },
    { title: 'Alveolar hemorrhage: recognize', body: 'Triad: hemoptysis, new opacities, falling hemoglobin. A third never cough blood. Wedge the scope and instill 4-5 aliquots of 30-60 mL: return that gets redder, or does not clear, is DAH. Siderophages of 20% or more support it. Send for infection as well.', src: ['pl-dahicu', 'pl-dahrev'] },
    { title: 'Alveolar hemorrhage: causes', body: '- Capillaritis: ANCA vasculitis, anti-GBM, lupus, antiphospholipid syndrome.\n- Bland: anticoagulants, mitral stenosis, heart failure, idiopathic hemosiderosis.\n- Diffuse alveolar damage: ARDS, stem cell transplant, inhaled cocaine.\nSend: ANCA, anti-GBM, ANA, complement, antiphospholipid antibodies, clotting, urinalysis with microscopy, creatinine.', src: ['pl-dahrev', 'pl-msddah'] },
    { title: 'Alveolar hemorrhage: treat', body: '- ANCA: glucocorticoids plus rituximab or cyclophosphamide. Plasma exchange: consider if hypoxemic or creatinine above 3.4 mg/dL; not needed for DAH without hypoxemia.\n- Anti-GBM: plasma exchange plus cyclophosphamide and glucocorticoids, the same day. Lung bleeding is a reason to treat even on dialysis.\n- Lupus: high-dose glucocorticoids plus a second agent.\n- Bland: reverse the drug, fix the valve or the heart.', src: ['pl-kdigo24', 'pl-kdigo21', 'pl-dahrev'], updated: 'KDIGO 2024' },
  ],
  traps: [
    'Good lung down, as in pneumonia. In hemoptysis that floods it: bleeding side down.',
    'Trusting the volume in the bowl: much is swallowed or still in the airways.',
    'A small tube: under 8.0 mm no therapeutic bronchoscope fits.',
    'Intubating a patient who coughs well just because the blood looks frightening.',
    'Embolizing bronchial arteries when a cavity has eroded a pulmonary artery.',
    'Stopping at a normal chest film in a smoker.',
    'Ruling out alveolar hemorrhage because nobody saw blood.',
    'Waiting for serology before treating a crashing pulmonary-renal syndrome.',
  ],
};

const qHem: Question[] = [
  { id: 'hemoptysis-1', topic: 'hemoptysis', stem: 'A 47-year-old man with right upper lobe bronchiectasis coughs up 200 mL of blood in an hour. He is awake, SpO2 92% on 6 L. How should he be placed while help comes?', choices: ['Left side down', 'Flat on his back', 'Right side down', 'Head down 30 degrees'], answer: 2, why: 'The bleeding right lung goes to the bottom so that blood stays there and the left lung keeps working. Left side down is right for one-sided pneumonia, where better perfusion helps, but here it would flood the good lung. Flat or head down spreads blood across the carina.', src: ['pl-hemoreview', 'pl-lifehem'] },
  { id: 'hemoptysis-2', topic: 'hemoptysis', stem: 'The same patient tires and can no longer clear blood. Which airway is best?', choices: ['Single-lumen tube, 8.5 mm', 'Single-lumen tube, 7.0 mm', 'Double-lumen tube, 35 Fr', 'Laryngeal mask, size 5'], answer: 0, why: 'A single-lumen tube of at least 8.0 mm lets a therapeutic bronchoscope and a blocker pass. A 7.0 is too narrow. Each channel of a double-lumen tube is too small to suction clots, and placing one in blood is hard. A mask protects nothing.', src: ['pl-breathe25', 'pl-lifehem'] },
  { id: 'hemoptysis-3', topic: 'hemoptysis', stem: 'A woman with old tuberculosis has coughed 150 mL in 12 hours. She is stable and clears her airway. Which test comes first?', choices: ['Rigid bronchoscopy', 'Pulmonary function tests with DLCO', 'Ventilation-perfusion scan', 'CT angiography of the chest'], answer: 3, why: 'In a stable patient CT angiography finds the site in 63-100% and the cause far more often than bronchoscopy (2.5-8%), and it maps the arteries for embolization. Rigid bronchoscopy is for an airway that needs rescue. The other tests do not localize bleeding.', src: ['pl-aafphem', 'pl-cirse'] },
  { id: 'hemoptysis-4', topic: 'hemoptysis', stem: 'Bronchial artery embolization goes well, but a patient with a cavitating squamous cancer bleeds 300 mL again two hours later. What is the most likely source?', choices: ['A missed bronchial artery on the other side', 'A pulmonary artery eroded by the tumor', 'A gastric ulcer from steroids', 'A capillary leak from contrast dye'], answer: 1, why: 'About 10% of major bleeds do not come from bronchial arteries. A necrotic cavity can erode a pulmonary artery branch, which bronchial embolization does not reach. It needs pulmonary angiography with coil or stent, or surgery.', src: ['pl-lifehem', 'pl-hemoreview'] },
  { id: 'hemoptysis-5', topic: 'hemoptysis', stem: 'A stable man with acute bronchitis brings up 30 mL of blood a day. Nebulized tranexamic acid is considered. Which statement fits the trials?', choices: ['It cut deaths in patients with life-threatening bleeding', 'It works only when given IV as well', 'It stopped minor bleeding more often than saline', 'It should replace CT in smokers'], answer: 2, why: 'With 500 mg three times a day, bleeding stopped by day 5 in 96% vs 50% on saline, in stable patients. Unstable patients were excluded, so no survival claim can be made. The nebulized route beat IV at 30 minutes, and it does not replace finding the cause.', src: ['pl-wand', 'pl-gopinath'] },
  { id: 'hemoptysis-6', topic: 'hemoptysis', stem: 'A 60-year-old man has dyspnea, hemoglobin down 3 g/dL and new bilateral opacities. Four lavage aliquots come back pink, red, redder, darkest. What does this show?', choices: ['Diffuse alveolar hemorrhage', 'Scope trauma to the airway mucosa', 'A bleeding lobar bronchus', 'Pneumocystis pneumonia'], answer: 0, why: 'Return that gets bloodier in the same wedged segment comes from alveoli. Trauma or an airway source is worst in the first tube and then clears. Pneumocystis gives organisms on stain, not progressive blood.', src: ['pl-dahrev', 'pl-dahicu'] },
  { id: 'hemoptysis-7', topic: 'hemoptysis', stem: 'ANCA-associated vasculitis with alveolar hemorrhage: SpO2 97% on room air, creatinine 1.4 mg/dL. According to KDIGO 2024, what about plasma exchange?', choices: ['Start it today: any lung bleeding needs it', 'Use it instead of glucocorticoids', 'Give it only after cyclophosphamide fails', 'It is not required without hypoxemia'], answer: 3, why: 'KDIGO 2024 says plasma exchange is not required for alveolar hemorrhage without hypoxemia. It can be considered with hypoxemia or a creatinine above 3.4 mg/dL, and it is used with anti-GBM antibodies. The base is glucocorticoids plus rituximab or cyclophosphamide.', src: ['pl-kdigo24'] },
  { id: 'hemoptysis-8', topic: 'hemoptysis', stem: 'A 17-year-old with cystic fibrosis coughs up 300 mL and becomes hypotensive. What does the CF guideline advise?', choices: ['Bronchoscopy first, then embolization', 'Embolization without bronchoscopy first', 'Extra airway clearance sessions and BiPAP', 'Early lobectomy of the worst lobe'], answer: 1, why: 'Massive (over 240 mL) and unstable means bronchial embolization, and bronchoscopy should not delay it. Airway clearance and BiPAP stop, because both can dislodge clots. Resection is the last option in a disease that affects both lungs.', src: ['pl-cff'] },
  { id: 'hemoptysis-9', topic: 'hemoptysis', stem: 'A 58-year-old smoker has streaky hemoptysis for two weeks. The chest film is normal. What next?', choices: ['Reassure and review in 6 months', 'Course of antibiotics, then discharge', 'CT chest with contrast', 'Sputum cytology only'], answer: 2, why: 'Lung cancer was present in 9.6% of patients with hemoptysis and a normal film, and smoking and age raise his risk. CT comes next, then bronchoscopy if it is negative. Sputum cytology misses many cancers, and antibiotics treat a guess.', src: ['pl-aafphem'] },
];

const fHem: Flashcard[] = [
  { id: 'fc-hemoptysis-1', topic: 'hemoptysis', front: 'Life-threatening hemoptysis', back: 'Any amount that impairs gas exchange, blocks the airway or destabilizes the circulation (often quoted: > 100 mL in 24 h).' },
  { id: 'fc-hemoptysis-2', topic: 'hemoptysis', front: 'Which lung goes down?', back: 'The bleeding one.' },
  { id: 'fc-hemoptysis-3', topic: 'hemoptysis', front: 'Source vessel in 90%', back: 'Bronchial arteries (systemic pressure).' },
  { id: 'fc-hemoptysis-4', topic: 'hemoptysis', front: 'Tube size in hemoptysis', back: 'Single lumen, at least 8.0 mm, 8.5 preferred.' },
  { id: 'fc-hemoptysis-5', topic: 'hemoptysis', front: 'CT vs bronchoscopy for the cause', back: 'CT 48-100%; bronchoscopy 2.5-8%.' },
  { id: 'fc-hemoptysis-6', topic: 'hemoptysis', front: 'Nebulized tranexamic acid dose', back: '500 mg three times a day; studied in stable patients only.' },
  { id: 'fc-hemoptysis-7', topic: 'hemoptysis', front: 'Embolization: success and recurrence', back: '82-100% at 24 h; returns in up to about half over time.' },
  { id: 'fc-hemoptysis-8', topic: 'hemoptysis', front: 'Rasmussen aneurysm', back: 'Pulmonary artery aneurysm in a tuberculous cavity. Bronchial embolization misses it.' },
  { id: 'fc-hemoptysis-9', topic: 'hemoptysis', front: 'Lavage sign of alveolar hemorrhage', back: 'Aliquots that get redder or do not clear. Siderophages 20% or more.' },
  { id: 'fc-hemoptysis-10', topic: 'hemoptysis', front: 'Three patterns of alveolar hemorrhage', back: 'Capillaritis, bland hemorrhage, diffuse alveolar damage.' },
  { id: 'fc-hemoptysis-11', topic: 'hemoptysis', front: 'Anti-GBM with lung bleeding: first treatment', back: 'Plasma exchange + cyclophosphamide + glucocorticoids, same day.' },
  { id: 'fc-hemoptysis-12', topic: 'hemoptysis', front: 'CF: scant, mild to moderate, massive', back: 'Under 5 mL, 5-240 mL, over 240 mL.' },
];

const cHem: CaseFile[] = [
  { id: 'case-hemoptysis-1', topic: 'hemoptysis', title: 'A bowl of blood', setting: 'Emergency department, 03:00', steps: [
    { prompt: 'A 52-year-old woman treated for tuberculosis years ago arrives with a bowl of bright blood and left chest gurgling.', data: [{ label: 'HR', value: '118/min', flag: 'high' }, { label: 'BP', value: '138/84 mmHg' }, { label: 'SpO2', value: '89%', flag: 'low' }], choices: [
      { text: 'Turn her onto her left side, oxygen, suction', correct: true, feedback: 'She feels it on the left and you hear it there. Keep the right lung dry.' },
      { text: 'Lay her flat for a central line', feedback: 'Flat, she spreads blood to both lungs.' },
      { text: 'Turn her onto her right side, oxygen, suction', feedback: 'That drains the left lung into the right one.' }] },
    { prompt: 'She coughs well. SpO2 rises to 95%. The resident wants to intubate now.', choices: [
      { text: 'Yes: control is always safer', feedback: 'You would take away her cough and add a difficult airway.' },
      { text: 'Not yet: prepare everything and call the team', correct: true, feedback: 'Have an 8.5 tube, blocker and scope ready; call radiology, critical care and surgery together.' },
      { text: 'No: send her to a ward bed', feedback: 'She can lose her airway in one cough.' }] },
    { prompt: 'Stable for 20 minutes. Clotting is normal.', choices: [
      { text: 'Bedside echocardiogram first', feedback: 'Useful for mitral stenosis, but it will not find this bleed.' },
      { text: 'Rigid bronchoscopy in theater', feedback: 'She holds her own airway. Image first.' },
      { text: 'CT angiography, neck base to kidneys', correct: true, feedback: 'Left upper lobe cavity with a fungal ball, 4 mm bronchial artery.' }] },
    { prompt: 'In the scanner she floods. SpO2 76%, cannot speak.', data: [{ label: 'SpO2', value: '76%', flag: 'low' }, { label: 'HR', value: '140/min', flag: 'high' }], choices: [
      { text: 'Tube into the right main bronchus, or left blocker', correct: true, feedback: 'Either one saves the right lung. Check that the right upper lobe is ventilated.' },
      { text: 'Tube into the left main bronchus', feedback: 'You would ventilate only the bleeding lung.' },
      { text: 'Nebulized tranexamic acid, then reassess', feedback: 'An add-on for stable patients. She is drowning.' }] },
    { prompt: 'Isolated and stable. Definitive control?', choices: [
      { text: 'Emergency pneumonectomy tonight', feedback: 'Emergency resection kills 35-40%.' },
      { text: 'Embolize now, plan surgery for the fungal ball', correct: true, feedback: 'Embolization stops it; aspergilloma rebleeds, so a planned resection is discussed once she is stable.' },
      { text: 'Extubate and start an azole alone', feedback: 'The azole does not stop an arterial bleed.' }] },
  ], takeaway: 'Bleeding side down, keep the cough while it works, image when stable, isolate when not, embolize, then remove the cause.', src: ['pl-lifehem', 'pl-breathe25', 'pl-cirse', 'pl-hemoreview'] },
  { id: 'case-hemoptysis-2', topic: 'hemoptysis', title: 'Tired, pale and breathless', setting: 'Pediatric ward', steps: [
    { prompt: 'A 14-year-old girl has two weeks of fatigue and three days of dyspnea. No hemoptysis.', data: [{ label: 'SpO2', value: '88%', flag: 'low' }, { label: 'Hemoglobin', value: '6.9 g/dL (11.2 last month)', flag: 'low' }, { label: 'Film', value: 'bilateral patchy opacities' }], choices: [
      { text: 'Pneumonia with anemia of infection', feedback: 'A fall of over 4 g/dL in a month needs a place for the blood to go.' },
      { text: 'Iron deficiency; start oral iron', feedback: 'Does not explain hypoxemia with opacities.' },
      { text: 'Alveolar hemorrhage until excluded', correct: true, feedback: 'Opacities plus falling hemoglobin. A third have no hemoptysis.' }] },
    { prompt: 'Which bedside test today points to the cause fastest?', choices: [
      { text: 'Urine microscopy and creatinine', correct: true, feedback: 'Red cell casts, creatinine 2.6 mg/dL: a pulmonary-renal syndrome.' },
      { text: 'Stool occult blood', feedback: 'The lungs already explain the loss.' },
      { text: 'Sweat chloride', feedback: 'CF does not cause this picture with casts.' }] },
    { prompt: 'Lavage gets redder with each aliquot. Cultures are sent. MPO-ANCA is strongly positive, anti-GBM negative.', choices: [
      { text: 'Wait for a lung biopsy before treatment', feedback: 'She can lose lungs and kidneys while waiting. Kidney biopsy can follow.' },
      { text: 'Glucocorticoids plus rituximab or cyclophosphamide', correct: true, feedback: 'Start now, together with nephrology and rheumatology.' },
      { text: 'Prednisone alone for four weeks', feedback: 'Steroids alone are not enough for organ-threatening disease.' }] },
    { prompt: 'She now needs high-flow oxygen at FiO2 0.6.', choices: [
      { text: 'Stop immunosuppression: this must be infection', feedback: 'Cover for infection, but do not stop. The bleeding is active.' },
      { text: 'Bronchial artery embolization', feedback: 'The leak is in capillaries, not in one artery.' },
      { text: 'Add plasma exchange after discussion', correct: true, feedback: 'KDIGO 2024: consider it with alveolar hemorrhage and hypoxemia.' }] },
  ], takeaway: 'Falling hemoglobin plus opacities is alveolar hemorrhage without a drop of blood seen. Look at the urine the same hour.', src: ['pl-dahicu', 'pl-dahrev', 'pl-kdigo24', 'pl-msddah'] },
];

export const DOMAIN: Domain = {
  sources,
  topics: [tEff, tPtx, tHem],
  questions: [...qEff, ...qPtx, ...qHem],
  flashcards: [...fEff, ...fPtx, ...fHem],
  cases: [...cEff, ...cPtx, ...cHem],
  notConfirmed: [
    'Pleura: the ERS/EACTS/ESTS 2024 pneumothorax guideline was read as its abstract; the ERS/ESTS 2023 statement on pleural infection could not be opened and is quoted through a 2025 review.',
    "Pleura: Light's 1972 paper, MIST2, TIME2, the 2020 conservative trial and the RAPID derivation were checked in abstracts or later full-text papers, not in their own full text.",
    'Pleura: SIR 2019 bleeding limits come from a 2022 review of that consensus, not from the consensus itself.',
    'Pleura: ATLS and European Trauma Course decompression sites are quoted from a 2025 meta-analysis; the ATLS 11th edition was not opened.',
    'Pleura: the stage slider, the tension curves and the percentage of healthy lung kept dry are teaching models. They show direction and order, not patient values.',
    'Pleura: lung pulse as a sign that excludes pneumothorax, and right upper lobe blockage by a mainstem cuff, were read in reviews, not in primary studies.',
    'Pleura: no source gave a checked figure for the airway volume that blood must fill to cause asphyxia, so the app gives none.',
    'Pleura: treatment of lupus lung bleeding and of bleeding after stem cell transplant rests on case series; no doses are given.',
  ],
};
