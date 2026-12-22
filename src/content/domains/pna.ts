import type { CaseFile, Domain, Flashcard, Question, Source, Topic } from '../types';

/* Domain `pna`: community-acquired pneumonia, hospital and ventilator pneumonia, influenza, COVID-19 and PJP.
   Checked facts: /mnt/project-files/pulmonary-critical-work/verified-pna.md */

const sources: Source[] = [
  /* community-acquired pneumonia */
  { id: 'pn-ats2025', label: 'ATS 2025: Jones BE et al. Diagnosis and management of community-acquired pneumonia. An official American Thoracic Society clinical practice guideline. Am J Respir Crit Care Med 2026;212:24', year: 2025, url: 'https://doi.org/10.1164/rccm.202507-1692ST' },
  { id: 'pn-ats2019', label: 'ATS/IDSA 2019: Metlay JP et al. Diagnosis and treatment of adults with community-acquired pneumonia. Am J Respir Crit Care Med 2019;200:e45-67', year: 2019, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6812437/' },
  { id: 'pn-capecod', label: 'CAPE COD: Dequin PF et al. Hydrocortisone in severe community-acquired pneumonia. N Engl J Med 2023;388:1931-41', year: 2023, url: 'https://doi.org/10.1056/NEJMoa2215145', note: 'abstract and a hosted copy of the paper' },
  { id: 'pn-lim2003', label: 'CURB-65: Lim WS et al. Defining community acquired pneumonia severity on presentation to hospital. Thorax 2003;58:377-82', year: 2003, url: 'https://doi.org/10.1136/thorax.58.5.377', note: 'abstract only; per-score mortality for scores 0 to 4 read in later papers that reprint the derivation cohort' },
  { id: 'pn-curb-rep', label: 'Issues in Community-Acquired Pneumonia Fong IW. In: Current Trends and Concerns in Infectious Diseases, 2020 (Table 3.1 reprints CURB-65 mortality from Lim 2003)', year: 2020, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7120789/', note: 'secondary source' },
  { id: 'pn-curb-kor', label: 'Mortality of community-acquired pneumonia in Korea: assessed with the PSI and the CURB-65 score. J Korean Med Sci 2013;28:1276-82', year: 2013, url: 'https://doi.org/10.3346/jkms.2013.28.9.1276' },
  { id: 'pn-fine1997', label: 'PSI: Fine MJ et al. A prediction rule to identify low-risk patients with community-acquired pneumonia. N Engl J Med 1997;336:243-50', year: 1997, url: 'https://doi.org/10.1056/NEJM199701233360402', note: 'abstract; class IV and V mortality from a reprinted table' },
  { id: 'pn-psi-msd', label: 'MSD Manual: Risk stratification for community-acquired pneumonia (the Pneumonia Severity Index), points table adapted from Fine 1997', year: 2025, url: 'https://www.msdmanuals.com/professional/multimedia/table/risk-stratification-for-community-acquired-pneumonia-the-pneumonia-severity-index', note: 'secondary table' },
  { id: 'pn-ptc', label: 'PTC trial: Dinh A et al. Discontinuing beta-lactam treatment after 3 days for patients with community-acquired pneumonia in non-critical care wards. Lancet 2021;397:1195-203', year: 2021, url: 'https://doi.org/10.1016/S0140-6736(21)00313-5', note: 'abstract only' },
  { id: 'pn-ers2023', label: 'ERS/ESICM 2023: Martin-Loeches I et al. ERS/ESICM/ESCMID/ALAT guidelines for the management of severe community-acquired pneumonia. Intensive Care Med 2023;49:615-32', year: 2023, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10069946/' },
  { id: 'pn-nice2025', label: 'NICE NG250: Pneumonia: diagnosis and management', year: 2025, url: 'https://www.nice.org.uk/guidance/ng250/chapter/Recommendations' },
  { id: 'pn-epic-adult', label: 'EPIC adults: Jain S et al. Community-acquired pneumonia requiring hospitalization among U.S. adults. N Engl J Med 2015;373:415-27', year: 2015, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4728150/', note: 'abstract only' },
  { id: 'pn-epic-child', label: 'EPIC children: Jain S et al. Community-acquired pneumonia requiring hospitalization among U.S. children. N Engl J Med 2015;372:835-45', year: 2015, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4697461/', note: 'abstract only' },
  { id: 'pn-pids2011', label: 'PIDS/IDSA 2011: Bradley JS et al. The management of community-acquired pneumonia in infants and children older than 3 months of age. Clin Infect Dis 2011;53:e25-76', year: 2011, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3202323/' },
  { id: 'pn-afp2012', label: 'AAFP: PIDS and IDSA issue management guidelines for community-acquired pneumonia in infants and young children. Am Fam Physician 2012;86:196-202', year: 2012, url: 'https://www.aafp.org/pubs/afp/issues/2012/0715/p196.html', note: 'summary of the 2011 guideline' },
  { id: 'pn-pids2026', label: 'IDSA/PIDS 2026: Community-acquired pneumonia in infants and children, update on complicated pneumonia (parapneumonic effusion and empyema), 24 February 2026', year: 2026, url: 'https://www.idsociety.org/practice-guideline/community-acquired-pneumonia-in-infants-and-children/' },
  { id: 'pn-scoutcap', label: 'SCOUT-CAP: Williams DJ et al. Short- vs standard-course outpatient antibiotic therapy for community-acquired pneumonia in children. JAMA Pediatr 2022;176:253-61', year: 2022, url: 'https://doi.org/10.1001/jamapediatrics.2021.5547', note: 'abstract only' },
  { id: 'pn-capit', label: 'CAP-IT: Bielicki JA et al. Effect of amoxicillin dose and treatment duration on the need for antibiotic re-treatment in children with community-acquired pneumonia. JAMA 2021;326:1713-24', year: 2021, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8564579/', note: 'abstract only' },
  { id: 'pn-silhouette', label: 'Radiopaedia: Silhouette sign (x-ray)', year: 2025, url: 'https://radiopaedia.org/articles/silhouette-sign-x-ray?lang=gb', note: 'secondary reference' },
  { id: 'pn-aspiration', label: 'MSD Manual: Chemical pneumonitis and aspiration pneumonia', year: 2026, url: 'https://www.msdmanuals.com/professional/pulmonary-disorders/pneumonia/chemical-pneumonitis-and-aspiration-pneumonia', note: 'secondary reference' },
  { id: 'pn-adultvax', label: 'CDC: Adult immunization schedule notes, United States (2 July 2025, still in effect for 2026-27)', year: 2025, url: 'https://www.cdc.gov/vaccines/hcp/imz-schedules/adult-notes.html' },
  { id: 'pn-vanc2020', label: 'ASHP/IDSA/PIDS/SIDP 2020: Rybak MJ et al. Therapeutic monitoring of vancomycin for serious MRSA infections. Am J Health Syst Pharm 2020;77:835-64', year: 2020, url: 'https://doi.org/10.1093/ajhp/zxaa036', note: 'recommendation table read via PMC7358040' },
  { id: 'pn-vq', label: 'Petersson J, Glenny RW. Gas exchange and ventilation-perfusion relationships in the lung. Eur Respir J 2014;44:1023-41', year: 2014, url: 'https://doi.org/10.1183/09031936.00037014', note: 'abstract only' },
  /* hospital and ventilator pneumonia */
  { id: 'pn-idsa2016', label: 'IDSA/ATS 2016: Kalil AC et al. Management of adults with hospital-acquired and ventilator-associated pneumonia. Clin Infect Dis 2016;63:e61-111', year: 2016, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4981759/' },
  { id: 'pn-ers2017', label: 'ERS/ESICM 2017: Torres A et al. International ERS/ESICM/ESCMID/ALAT guidelines for the management of HAP and VAP. Eur Respir J 2017;50:1700582', year: 2017, url: 'https://doi.org/10.1183/13993003.00582-2017' },
  { id: 'pn-amr2026', label: 'IDSA AMR 2026: Tamma PD et al. IDSA 2026 guidance on the treatment of antimicrobial-resistant gram-negative infections. Clin Infect Dis 2026 (30 July 2026)', year: 2026, url: 'https://www.idsociety.org/practice-guideline/amr-guidance/', note: 'ESBL, AmpC and CRE sections read; Pseudomonas and Acinetobacter via summary' },
  { id: 'pn-amr-sum', label: 'Guideline Central: IDSA 2026 resistant gram-negative guidance, spotlight on what changed', year: 2026, url: 'https://www.guidelinecentral.com/insights/aug-2026-idsa-treatmentamrgramnegitiveinfection-guideline-spotlight/', note: 'secondary summary' },
  { id: 'pn-xacduro', label: 'Xacduro (sulbactam-durlobactam) prescribing information, DailyMed', year: 2025, url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c0167aec-a89d-4e96-afe5-2ccf3e89fe72' },
  { id: 'pn-zerbaxa', label: 'Zerbaxa (ceftolozane-tazobactam) prescribing information, revised 05/2026 (FDA)', year: 2026, url: 'https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/206829s023lbl.pdf' },
  { id: 'pn-dapto', label: 'Silverman JA et al. Inhibition of daptomycin by pulmonary surfactant. J Infect Dis 2005;191:2149-52', year: 2005, url: 'https://doi.org/10.1086/430352', note: 'abstract only' },
  { id: 'pn-nares', label: 'MRSA nares meta-analysis: Parente DM et al. The clinical utility of MRSA nasal screening to rule out MRSA pneumonia. Clin Infect Dis 2018;67:1-7', year: 2018, url: 'https://doi.org/10.1093/cid/ciy024', note: 'abstract only' },
  { id: 'pn-shea2022', label: 'SHEA/IDSA/APIC 2022: Klompas M et al. Strategies to prevent VAP, ventilator-associated events and nonventilator HAP in acute-care hospitals: 2022 update. Infect Control Hosp Epidemiol 2022;43:687-713', year: 2022, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10903147/' },
  { id: 'pn-amikinhal', label: 'AMIKINHAL: Ehrmann S et al. Inhaled amikacin to prevent ventilator-associated pneumonia. N Engl J Med 2023;389:2052-62', year: 2023, url: 'https://doi.org/10.1056/NEJMoa2310307', note: 'abstract only' },
  { id: 'pn-prophyvap', label: 'PROPHY-VAP: Dahyot-Fizelier C et al. Ceftriaxone to prevent early ventilator-associated pneumonia in patients with acute brain injury. Lancet Respir Med 2024;12:375-85', year: 2024, url: 'https://doi.org/10.1016/S2213-2600(23)00471-X', note: 'abstract only' },
  { id: 'pn-vae2026', label: 'CDC NHSN: Ventilator-associated event (VAE) protocol, January 2026', year: 2026, url: 'https://www.cdc.gov/nhsn/pdfs/pscManual/10-VAE_FINAL.pdf' },
  { id: 'pn-pedvae', label: 'CDC NHSN: Pediatric ventilator-associated event (PedVAE) protocol, January 2026', year: 2026, url: 'https://www.cdc.gov/nhsn/pdfs/pscmanual/pedvae-current-508.pdf' },
  /* respiratory viruses and PJP */
  { id: 'pn-cdcflu', label: 'CDC: Influenza antiviral medications, summary for clinicians (18 December 2026)', year: 2026, url: 'https://www.cdc.gov/flu/hcp/antivirals/summary-clinicians.html' },
  { id: 'pn-highrisk', label: 'CDC: People at increased risk for flu complications', year: 2026, url: 'https://www.cdc.gov/flu/highrisk/index.htm' },
  { id: 'pn-remapflu', label: 'REMAP-CAP oseltamivir: Murthy S et al. Oseltamivir in critically ill patients with influenza. Lancet 2026 (17 December 2026)', year: 2026, url: 'https://doi.org/10.1016/S0140-6736(26)02249-X', note: 'numbers read via Healio 18 Dec 2026 and the REMAP-CAP explainer' },
  { id: 'pn-whoflu', label: 'WHO: Clinical practice guidelines for influenza, executive summary', year: 2024, url: 'https://cdn.who.int/media/docs/default-source/health-care-readiness/clinical-guidelines-for-influenza---executive-summary.pdf', note: 'executive summary' },
  { id: 'pn-idsaflu', label: 'IDSA 2018: Uyeki TM et al. Diagnosis, treatment, chemoprophylaxis and institutional outbreak management of seasonal influenza. Clin Infect Dis 2019;68:e1-47', year: 2018, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6653685/' },
  { id: 'pn-h5n1', label: 'CDC: Interim guidance on antiviral treatment of human infection with novel influenza A viruses (3 July 2025)', year: 2025, url: 'https://www.cdc.gov/bird-flu/hcp/clinicians-evaluating-patients/interim-guidance-treatment-humans.html' },
  { id: 'pn-cdccovid', label: 'CDC: COVID-19 outpatient treatment (8 October 2026)', year: 2026, url: 'https://www.cdc.gov/covid/hcp/clinical-care/outpatient-treatment.html' },
  { id: 'pn-covid-av', label: 'IDSA COVID-19 antivirals: Shumaker AH et al. 2025 guideline update: antiviral treatment for mild to moderate COVID-19 in adults. Clin Infect Dis 2026;82(Suppl 3):i1-17', year: 2025, url: 'https://doi.org/10.1093/cid/ciaf680' },
  { id: 'pn-covid-im', label: 'IDSA COVID-19 immunomodulators: Nadig N et al. 2025 guideline update: baricitinib vs tocilizumab. Clin Infect Dis 2026;82(Suppl 3):i18-23', year: 2025, url: 'https://doi.org/10.1093/cid/ciaf681' },
  { id: 'pn-covid-idsa', label: 'IDSA COVID-19 guideline: Bhimraj A et al. Treatment and management of patients with COVID-19 (inpatient recommendations). Clin Infect Dis 2024;78:e250-349', year: 2024, url: 'https://academic.oup.com/cid/article/78/7/e250/6692369', note: 'text dated September 2022' },
  { id: 'pn-pedcovid', label: 'An approach to the treatment of children with COVID-19. Pediatr Infect Dis J 2022;41:654-62', year: 2022, url: 'https://doi.org/10.1097/INF.0000000000003576' },
  { id: 'pn-recovery', label: 'RECOVERY dexamethasone: Dexamethasone in hospitalized patients with Covid-19. N Engl J Med 2021;384:693-704', year: 2021, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7383595/', note: 'abstract only' },
  { id: 'pn-recovery-oral', label: 'RECOVERY oral antivirals: Molnupiravir or nirmatrelvir-ritonavir in patients admitted to hospital with COVID-19. Lancet Infect Dis 2025;25:1000-10', year: 2025, url: 'https://doi.org/10.1016/S1473-3099(25)00093-3', note: 'abstract only' },
  { id: 'pn-pinetree', label: 'PINETREE: Gottlieb RL et al. Early remdesivir to prevent progression to severe Covid-19 in outpatients. N Engl J Med 2022;386:305-15', year: 2022, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8757570/', note: 'abstract only' },
  { id: 'pn-epichr', label: 'EPIC-HR: Hammond J et al. Oral nirmatrelvir for high-risk, nonhospitalized adults with Covid-19. N Engl J Med 2022;386:1397-408', year: 2022, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8908851/', note: 'abstract only' },
  { id: 'pn-paxlovid', label: 'Paxlovid (nirmatrelvir; ritonavir) prescribing information, revised 02/2026 (Pfizer)', year: 2026, url: 'https://labeling.pfizer.com/ShowLabeling.aspx?id=19599' },
  { id: 'pn-veklury', label: 'Veklury (remdesivir) prescribing information, revised 07/2026 (FDA)', year: 2026, url: 'https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/214787s033lbl.pdf' },
  { id: 'pn-xocova', label: 'Healio: FDA approves Xocova (ensitrelvir) for COVID-19 prevention after exposure (1 June 2026)', year: 2026, url: 'https://www.healio.com/news/infectious-disease/20260622/fda-approves-xocova-for-covid19-prevention-after-exposure', note: 'news summary; label not opened' },
  { id: 'pn-pjp-oi', label: 'HHS adult and adolescent opportunistic infection guidelines: Pneumocystis pneumonia (27 May 2026)', year: 2026, url: 'https://clinicalinfo.hiv.gov/sites/g/files/mnhszr391/files/guidelines/documents/adult-adolescent-oi/pneumocystis-pneumonia-adult-adolescent-oi.pdf' },
  { id: 'pn-pjp-ped', label: 'HHS pediatric opportunistic infection guidelines: Pneumocystis jirovecii pneumonia (22 December 2025)', year: 2025, url: 'https://clinicalinfo.hiv.gov/sites/default/files/guidelines/documents/pediatric-oi/pneumocystis-jirovecii-pneumonia-pediatric-oi.pdf' },
  { id: 'pn-pic', label: 'PIC trial: Lemiale V et al. Adjunctive corticosteroids in non-AIDS patients with severe Pneumocystis jirovecii pneumonia. Lancet Respir Med 2025;13:800-8', year: 2025, url: 'https://doi.org/10.1016/S2213-2600(25)00125-0', note: 'abstract only' },
  { id: 'pn-lowtmp', label: 'Low-dose TMP-SMX treatment for Pneumocystis pneumonia: a systematic review and meta-analysis, 2024', year: 2024, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11598433/' },
  { id: 'pn-asco-pjp', label: 'ASCO/IDSA 2018: Taplitz RA et al. Antimicrobial prophylaxis for adult patients with cancer-related immunosuppression. J Clin Oncol 2018;36:3043-54', year: 2018, url: 'https://doi.org/10.1200/JCO.18.00374', note: 'abstract only' },
  { id: 'pn-hmpv', label: 'CDC MMWR: Human metapneumovirus seasonality and co-circulation with respiratory syncytial virus, United States, 2014-2024. MMWR 2025;74(11)', year: 2025, url: 'https://www.cdc.gov/mmwr/volumes/74/wr/mm7411a1.htm' },
  { id: 'pn-fluseason', label: 'CDC: Flu season (peak months 1982-83 to 2023-24)', year: 2025, url: 'https://www.cdc.gov/flu/about/season/' },
  { id: 'pn-covidseason', label: 'Emerging Infectious Diseases 2025;31(8): Biannual SARS-CoV-2 peaks, United States, October 2020 to September 2024', year: 2025, url: 'https://wwwnc.cdc.gov/eid/article/31/8/25-0451' },
  { id: 'pn-rsv', label: 'CDC: RSV vaccine and immunization guidance for healthcare professionals', year: 2026, url: 'https://www.cdc.gov/vaccines/hcp/by-disease/rsv.html' },
  { id: 'pn-rsvinf', label: 'CDC: RSV immunization guidance for infants and young children', year: 2025, url: 'https://www.cdc.gov/rsv/hcp/vaccine-clinical-guidance/infants-young-children.html' },
  { id: 'pn-fluvax', label: 'CDC: Interim clinical considerations for seasonal influenza vaccines, 2026-27 (1 September 2026)', year: 2026, url: 'https://www.cdc.gov/flu/hcp/vax-summary/seasonal-influenza-vaccines.html' },
  { id: 'pn-covidvax', label: 'CDC: COVID-19 vaccination clinical considerations, 2026-27 (23 September 2026)', year: 2026, url: 'https://www.cdc.gov/covid/hcp/vaccine-considerations' },
  { id: 'pn-acog', label: 'ACOG: Maternal immunization schedule 2026 (addendum 2 September 2026)', year: 2026, url: 'https://dam.acog.org/download/assets/maternal-immunization-schedule.pdf/3937a78064d811f1a3716ea82fd3e91e' },
  { id: 'pn-precautions', label: 'CDC: Preventing spread of respiratory viruses when you are sick (18 August 2025)', year: 2025, url: 'https://www.cdc.gov/respiratory-viruses/prevention/precautions-when-sick.html' },
  { id: 'pn-hcp', label: 'CDC: Viral respiratory infections in healthcare personnel, return to work (11 September 2026)', year: 2026, url: 'https://www.cdc.gov/infection-control/hcp/healthcare-personnel-epidemiology-control/viral-respiratory-infections.html' },
  { id: 'pn-hanta', label: 'CDC: Clinician brief: hantavirus pulmonary syndrome (8 May 2026)', year: 2026, url: 'https://www.cdc.gov/hantavirus/hcp/clinical-overview/hps.html' },
];

/* ═════════════════════════ 1. Community-acquired pneumonia */

const tCap: Topic = {
  id: 'cap',
  name: 'Community-acquired pneumonia',
  short: 'CAP',
  pillar: 'infection',
  hue: 110,
  icon: 'Bug',
  oneLiner: 'Prove it, score it, treat the likely bugs, and stop at day 3 to 5 once the patient is stable.',
  bigIdeas: [
    'Pneumonia is a clinical syndrome plus a new infiltrate. A chest X-ray or a skilled lung ultrasound both count.',
    'Two separate questions: will this patient die (PSI, CURB-65) and does this patient need an ICU (2007 IDSA/ATS criteria)?',
    'The regimen follows setting, comorbidity and proven resistance risk, not a guess at the organism.',
    'Stable patients stop at 3 to 4 days when the pneumonia is nonsevere. Severe CAP gets 5 days or more.',
    'Severe CAP without influenza: hydrocortisone within 24 hours. Nonsevere CAP: no steroids.',
    'In children, viruses dominate, amoxicillin is the drug, and most need neither an X-ray nor a blood culture.',
  ],
  tools: ['cap-severity', 'cxr-patterns', 'cap-regimen', 'treat-days'],
  facts: [
    { title: 'Words you need', body: '- Pneumonia: infection of the alveoli and distal airways, filling them with inflammatory fluid.\n- CAP: acquired outside hospital, or showing within 48 h of admission.\n- Consolidation: airspace filled with fluid; bronchi inside stay black (air bronchogram).\n- Atypical organisms: Mycoplasma, Chlamydia, Legionella: no cell wall target or intracellular, so beta-lactams fail.\n- Empiric therapy: treatment before the organism is known.', src: ['pn-ats2019', 'pn-idsa2016'] },
    { title: 'What causes it', body: 'In 2,259 hospitalized US adults a pathogen was found in only 38%: viruses in 23%, bacteria in 11%. Leading finds were rhinovirus (9%), influenza (6%) and pneumococcus (5%). Incidence climbs from 24.8 per 10,000 adults a year overall to 164.3 at 80 and over.', src: ['pn-epic-adult'] },
    { title: 'Why the oxygen falls', body: 'Flooded alveoli still receive blood, so blood passes the lung without picking up oxygen (shunt). That is why the SpO₂ rises little with extra FiO₂ when a whole lobe is consolidated.', src: ['pn-vq'] },
    { title: 'Imaging: X-ray or ultrasound', body: 'ATS 2025 accepts lung ultrasound as an alternative to chest X-ray when a trained operator has suitable equipment. Pooled median sensitivity was 95% for ultrasound and 70% for X-ray (11 studies, 939 patients). Do not repeat imaging if symptoms settle within 5 to 7 days; send eligible smokers to lung cancer screening instead.', src: ['pn-ats2025', 'pn-ats2019'], updated: 'Updated 2025' },
    { title: 'Site of care: PSI first, CURB-65 second', body: '- PSI is preferred: classes I to III (up to 90 points) carry 0.1 to 2.8% mortality and usually go home; IV (91 to 130) 8.2 to 9.3%; V (over 130) 27 to 31%.\n- CURB-65, one point each: confusion, urea >7 mmol/L (BUN >19 mg/dL), RR ≥30, SBP <90 or DBP ≤60, age ≥65. Thirty-day mortality for scores 0 to 5 in the derivation cohort: 0.7, 2.1, 9.2, 14.5, 40 and 57%.\n- Both miss hypoxemia in the young, vomiting, homelessness and frailty: judge those separately.', src: ['pn-ats2019', 'pn-fine1997', 'pn-psi-msd', 'pn-lim2003', 'pn-curb-rep', 'pn-curb-kor'], varies: true },
    { title: 'Severe CAP: 1 major or 3 minor', body: '- Major: vasopressors for septic shock, or mechanical ventilation. Either means ICU now.\n- Minor: RR ≥30; PaO₂/FiO₂ ≤250; multilobar infiltrates; confusion; BUN ≥20 mg/dL; WBC <4,000/µL; platelets <100,000/µL; core temperature <36 °C; hypotension needing aggressive fluids.', src: ['pn-ats2019'] },
    { title: 'Tests that change treatment', body: '- Blood and sputum cultures: severe CAP, empiric MRSA or Pseudomonas cover, prior infection with either, or hospital stay with IV antibiotics in 90 days. Not in outpatients.\n- Legionella and pneumococcal urinary antigens: severe CAP; Legionella also with an outbreak or recent travel.\n- Influenza PCR when it circulates.\n- Procalcitonin: never a reason to withhold the first dose.', src: ['pn-ats2019'] },
    { title: 'Outpatient antibiotics', body: '- No comorbidity: amoxicillin 1 g three times daily, or doxycycline 100 mg twice daily. A macrolide alone only where pneumococcal resistance is under 25%.\n- Heart, lung, liver or kidney disease, diabetes, alcoholism, cancer or asplenia: amoxicillin-clavulanate or a cephalosporin plus a macrolide or doxycycline; or levofloxacin 750 mg or moxifloxacin 400 mg daily alone.\n- Positive viral test: no antibiotics if there is no comorbidity; still suggested with comorbidity.', src: ['pn-ats2019', 'pn-ats2025'], updated: 'Updated 2025' },
    { title: 'Inpatient antibiotics', body: '- Nonsevere: ceftriaxone 1 to 2 g daily (or ampicillin-sulbactam 1.5 to 3 g every 6 h) plus azithromycin 500 mg daily, or a respiratory fluoroquinolone alone.\n- Severe: beta-lactam plus macrolide (preferred in Europe) or plus fluoroquinolone. Never a fluoroquinolone alone.\n- MRSA or Pseudomonas: cover at once if grown before from the airway. If the only risk is a hospital stay with IV antibiotics in 90 days, cover in severe CAP but culture and wait in nonsevere CAP.', src: ['pn-ats2019', 'pn-ers2023'], varies: true },
    { title: 'Steroids in severe CAP', body: 'CAPE COD gave ICU patients hydrocortisone 200 mg/day by infusion within 24 h, for 4 or 7 days and then a taper (8 or 14 days in all): 28-day deaths fell from 11.9% to 6.2%, intubation from 29.5% to 18.0%. It excluded influenza, septic shock and aspiration. ATS 2025 suggests a corticosteroid in severe CAP (number needed to treat 17) and recommends against it in nonsevere CAP. Europe (2023) reserves it for shock.', src: ['pn-capecod', 'pn-ats2025', 'pn-ers2023'], varies: true, updated: 'Updated 2025' },
    { title: 'How long', body: 'ATS 2025: once stable, stop before day 5 (minimum 3 days) in outpatients and nonsevere inpatients; 5 days or more in severe CAP. In the PTC trial, patients stable at day 3 who stopped were cured as often as those given 8 days (77% vs 68%). Stable means temperature ≤37.8 °C, HR <100, RR <24, SBP ≥90, SpO₂ ≥90%, clear mind and eating. NICE uses 5 days for adults.', src: ['pn-ats2025', 'pn-ptc', 'pn-ats2019', 'pn-nice2025'], varies: true, updated: 'Updated 2025' },
    { title: 'Aspiration', body: '- Chemical pneumonitis: hypoxemia minutes to hours after a witnessed aspiration. Support, watch, hold antibiotics; it usually clears in 24 to 48 h.\n- Aspiration pneumonia: develops over hours to days in dependent segments (superior and posterior basal lower lobe, posterior upper lobe). Use standard CAP therapy. Add anaerobic cover only for abscess or empyema.', src: ['pn-ats2019', 'pn-aspiration'] },
    { title: 'Children: who needs what', body: '- Viruses were found in 66% of hospitalized children and bacteria in 8%. RSV leads under 5; Mycoplasma (19%) from age 5.\n- No routine X-ray if well enough to go home. Image for hypoxemia, marked distress, or no improvement at 48 to 72 h.\n- Admit: SpO₂ <90%, respiratory distress, age 3 to 6 months with likely bacterial CAP, or suspected MRSA. ICU: SpO₂ <92% on FiO₂ ≥0.50.', src: ['pn-epic-child', 'pn-pids2011', 'pn-afp2012'] },
    { title: 'Children: drugs and days', body: '- Outpatient: amoxicillin 90 mg/kg/day in 2 doses (max 4 g/day). Atypical: azithromycin 10 mg/kg (max 500 mg) then 5 mg/kg (max 250 mg) for 4 days.\n- Admitted and immunized: ampicillin 150 to 200 mg/kg/day every 6 h. Not immunized or severe: ceftriaxone 50 to 100 mg/kg/day.\n- Duration: 5 days beat 10 in SCOUT-CAP; 3 days matched 7 in CAP-IT; NICE uses 3 days from 3 months to 11 years.', src: ['pn-pids2011', 'pn-afp2012', 'pn-scoutcap', 'pn-capit', 'pn-nice2025'], varies: true },
    { title: 'Effusion and empyema in children', body: 'The 2026 IDSA/PIDS update covers only this problem. Use ultrasound, not CT. Watch small effusions; drain large, purulent, or moderate ones with distress. Use a tube of 12 Fr or less with intrapleural tPA alone, before surgery.', src: ['pn-pids2026'], updated: 'New 2026' },
    { title: 'Prevention and recovery', body: '- Pneumococcal vaccine: everyone 50 and over, and 19 to 49 with a risk condition: one PCV20 or PCV21, or PCV15 followed by PPSV23 at least 1 year later.\n- Tell adults what to expect: fever gone by 1 week, sputum much less by 4 weeks, cough and breathlessness by 6 weeks, most symptoms by 3 months, normal by 6 months.', src: ['pn-adultvax', 'pn-nice2025'], updated: 'Updated 2025' },
  ],
  traps: [
    'CURB-65 of 1 in a 30-year-old with an SpO₂ of 84% is not "low risk": the score has no oxygen item.',
    'Two BUN cut-offs: over 19 mg/dL in CURB-65, 20 or more in the severe CAP criteria, 30 or more in PSI.',
    'HCAP is gone. Nursing home or dialysis alone does not earn vancomycin and piperacillin-tazobactam.',
    'A normal procalcitonin does not let you withhold antibiotics in radiographic pneumonia.',
    'Steroids for severe CAP exclude influenza: test before or as you start hydrocortisone.',
    'No better at 72 hours: think empyema, abscess, resistant or unusual organism, TB, embolism or cancer before simply broadening.',
    'Right lower quadrant or upper abdominal pain with fever in a child can be a lower lobe pneumonia.',
    'Ceftriaxone plus nothing is not a ward regimen: beta-lactam alone is not suggested for inpatients in the 2019 guideline.',
  ],
};

const qCap: Question[] = [
  { id: 'cap-1', topic: 'cap', stem: 'A 71-year-old man has cough, fever and a right lower lobe infiltrate. He is alert. RR 24/min, BP 128/74 mmHg, BUN 24 mg/dL. What is his CURB-65 score, and what 30-day mortality did the derivation cohort show for it?', choices: ['Score 1, about 2%', 'Score 2, about 9%', 'Score 2, about 40%', 'Score 3, about 15%', 'Score 4, about 40%'], answer: 1, why: 'Age 65 or over and BUN over 19 mg/dL give 2 points; the respiratory rate (needs 30 or more) and blood pressure give none. In the derivation cohort of Lim 2003, a score of 2 carried 9.2% mortality. About 2% belongs to a score of 1, 14.5% to a score of 3 and 40% to a score of 4.', src: ['pn-lim2003', 'pn-curb-rep'] },
  { id: 'cap-2', topic: 'cap', stem: 'A healthy 34-year-old teacher has 3 days of fever and cough, a lingular infiltrate, SpO₂ 96% and normal vital signs. Viral PCR is negative. Local pneumococcal macrolide resistance is 38%. Which prescription fits the ATS/IDSA guideline?', choices: ['Azithromycin 500 mg, then 250 mg daily', 'Levofloxacin 750 mg by mouth once daily', 'Cefuroxime 500 mg plus azithromycin', 'Amoxicillin 1 g by mouth three times daily'], answer: 3, why: 'With no comorbidity, high-dose amoxicillin (or doxycycline 100 mg twice daily) is first line. A macrolide alone needs local pneumococcal resistance under 25%, and here it is 38%. A fluoroquinolone or a beta-lactam plus macrolide is for patients with comorbidity; here it only adds harm and resistance.', src: ['pn-ats2019'] },
  { id: 'cap-3', topic: 'cap', stem: 'A 58-year-old woman is ventilated for CAP with a PaO₂/FiO₂ of 140. She needs no vasopressor. Influenza and SARS-CoV-2 PCR are negative. Ceftriaxone and azithromycin were given 2 hours ago. What should be added now?', choices: ['Hydrocortisone 200 mg/day IV', 'Dexamethasone 6 mg/day for 10 days', 'Clindamycin for anaerobic cover', 'Vancomycin and piperacillin-tazobactam', 'No further drug until cultures are back'], answer: 0, why: 'This is severe CAP (one major criterion) without influenza. CAPE COD cut 28-day mortality from 11.9% to 6.2% with hydrocortisone 200 mg/day started within 24 hours, and ATS 2025 suggests a corticosteroid. The dexamethasone regimen is for COVID-19. Broad cover needs a resistance risk, and anaerobic cover needs an abscess or empyema.', src: ['pn-capecod', 'pn-ats2025'] },
  { id: 'cap-4', topic: 'cap', stem: 'A 66-year-old admitted to the ward with CAP is on day 3 of ceftriaxone and azithromycin. Temperature 37.3 °C, HR 82, RR 18, BP 126/70, SpO₂ 94% on room air. He is clear-headed and eating. What is the best next step?', choices: ['Continue IV therapy to finish 7 days', 'Switch to oral drugs to finish 10 days', 'Stop antibiotics today and plan discharge', 'Repeat the chest X-ray, then decide to stop'], answer: 2, why: 'He meets every stability criterion on day 3 of nonsevere CAP. ATS 2025 suggests fewer than 5 days with a 3-day minimum, and in PTC those who stopped at day 3 did as well as those treated for 8 days. X-ray clearing lags behind the patient and does not guide stopping.', src: ['pn-ats2025', 'pn-ptc'] },
  { id: 'cap-5', topic: 'cap', stem: 'A frontal chest X-ray shows an opacity in the right lower zone. The right heart border is blurred, but the right hemidiaphragm is sharp. Where is the consolidation?', choices: ['Right upper lobe', 'Right middle lobe', 'Right lower lobe', 'Right pleural space'], answer: 1, why: 'Consolidation erases only the border it touches. The right middle lobe lies against the right heart border, so that border blurs while the diaphragm stays sharp. A right lower lobe pneumonia erases the hemidiaphragm and usually leaves the heart border visible. Free pleural fluid blunts the costophrenic angle.', src: ['pn-silhouette'] },
  { id: 'cap-6', topic: 'cap', stem: 'A 49-year-old is admitted to the ward with nonsevere CAP. She spent 5 days in hospital 6 weeks ago on IV ceftriaxone. She has never grown MRSA or Pseudomonas. What is the guideline approach to MRSA?', choices: ['Start vancomycin and stop it on day 7 of treatment', 'Ignore the risk, because HCAP is no longer a category', 'Give linezolid until sputum culture results are final', 'Send cultures and a nasal PCR; treat only if positive'], answer: 3, why: 'Hospitalization plus IV antibiotics in 90 days is a weaker risk than prior MRSA isolation. In nonsevere CAP you test and withhold; in severe CAP you would cover while testing. HCAP was abandoned, but individual risk factors still count. A negative nasal PCR has a negative predictive value of about 98% in CAP.', src: ['pn-ats2019', 'pn-nares'] },
  { id: 'cap-7', topic: 'cap', stem: 'A 3-year-old (15 kg), fully immunized, has fever, cough and focal crackles. SpO₂ is 96%, she drinks well and is not distressed. You suspect bacterial pneumonia and plan to send her home. Which plan is best?', choices: ['Amoxicillin 675 mg twice daily for 5 days, without an X-ray', 'Azithromycin 150 mg, then 75 mg daily, for 5 days in all', 'Chest X-ray and blood culture, then amoxicillin for 10 days', 'Ceftriaxone 750 mg IM daily until the fever has settled'], answer: 0, why: '90 mg/kg/day x 15 kg is 1,350 mg/day, or 675 mg twice daily. Children well enough for home need no routine X-ray or blood culture, and 5 days was better than 10 in SCOUT-CAP. Azithromycin alone misses pneumococcus, and Mycoplasma is uncommon under 5. Ceftriaxone is for children who are admitted or not immunized.', src: ['pn-pids2011', 'pn-afp2012', 'pn-scoutcap'] },
  { id: 'cap-8', topic: 'cap', stem: 'A 78-year-old vomits during sedation and is seen to aspirate. Within an hour his SpO₂ is 88% and there are new infiltrates at both bases. He is afebrile. What is the best management?', choices: ['Ampicillin-sulbactam 3 g IV every 6 hours', 'Methylprednisolone 1 mg/kg IV daily', 'Oxygen and close observation, no antibiotics', 'Metronidazole added to ceftriaxone'], answer: 2, why: 'Onset within minutes to hours of witnessed aspiration is chemical pneumonitis: an acid burn, sterile at first, that usually clears in 24 to 48 hours. Watch for fever and purulent sputum, because about a quarter develop bacterial infection. Steroids are not recommended, and anaerobic cover is only for abscess or empyema.', src: ['pn-ats2019', 'pn-aspiration'] },
  { id: 'cap-9', topic: 'cap', stem: 'A 62-year-old with CAP has: RR 32/min, new confusion, BUN 28 mg/dL, PaO₂/FiO₂ 290, WBC 14,000/µL, platelets 180,000/µL, BP 108/66 mmHg, one lobe involved. She needs neither a vasopressor nor a ventilator. How do you classify her?', choices: ['Nonsevere, because no major criterion is present', 'Nonsevere, because the PaO₂/FiO₂ is above 250', 'Severe, because three minor criteria are present', 'Severe, because her age and BUN raise the PSI class'], answer: 2, why: 'Severe CAP needs 1 major or 3 minor criteria. She has three minors: RR 30 or more, confusion, and BUN 20 mg/dL or more. Oxygenation counts only at 250 or below, but it is not needed here. PSI predicts death and guides admission; it does not define severe CAP or ICU need.', src: ['pn-ats2019'] },
];

const fCap: Flashcard[] = [
  { id: 'fc-cap-1', topic: 'cap', front: 'Define community-acquired pneumonia by the clock', back: 'Lung infection that starts outside hospital, or shows itself less than 48 h after admission.' },
  { id: 'fc-cap-2', topic: 'cap', front: 'CURB-65: the five items', back: 'Confusion; Urea >7 mmol/L (BUN >19 mg/dL); RR ≥30; BP systolic <90 or diastolic ≤60; age ≥65.' },
  { id: 'fc-cap-3', topic: 'cap', front: 'CURB-65: 30-day mortality for scores 0 to 5', back: '0.7%, 2.1%, 9.2%, 14.5%, 40%, 57% (Lim 2003, derivation cohort).' },
  { id: 'fc-cap-4', topic: 'cap', front: 'PSI class cut-offs', back: 'I: age ≤50 with no illness or bad vital sign. II ≤70, III 71 to 90, IV 91 to 130, V >130 points.' },
  { id: 'fc-cap-5', topic: 'cap', front: 'Two major criteria for severe CAP', back: 'Septic shock needing vasopressors; respiratory failure needing mechanical ventilation. One is enough. Otherwise 3 of 9 minor.' },
  { id: 'fc-cap-6', topic: 'cap', front: 'When may a macrolide be used alone in CAP?', back: 'Outpatient without comorbidity, where pneumococcal macrolide resistance is under 25%.' },
  { id: 'fc-cap-7', topic: 'cap', front: 'Hydrocortisone regimen in CAPE COD', back: '200 mg/day IV infusion started within 24 h, 4 or 7 days, then taper; 8 or 14 days in all. Not for influenza.' },
  { id: 'fc-cap-8', topic: 'cap', front: 'Clinical stability: the numbers', back: 'T ≤37.8 °C, HR <100, RR <24, SBP ≥90, SpO₂ ≥90% (or baseline O₂), normal mentation, eating.' },
  { id: 'fc-cap-9', topic: 'cap', front: 'Shortest CAP course once stable (ATS 2025)', back: 'Nonsevere: 3 to 4 days (minimum 3). Severe: 5 days or more.' },
  { id: 'fc-cap-10', topic: 'cap', front: 'Silhouette sign: four borders, four lobes', back: 'Right heart: middle lobe. Left heart: lingula. Right diaphragm: right lower. Left diaphragm or descending aorta: left lower.' },
  { id: 'fc-cap-11', topic: 'cap', front: 'Outpatient amoxicillin dose for a child with CAP', back: '90 mg/kg/day in 2 doses, max 4 g/day, for 5 days if improving.' },
  { id: 'fc-cap-12', topic: 'cap', front: 'Virus test positive in outpatient CAP: antibiotics?', back: 'No comorbidity: suggest none. Any comorbidity or inpatient: suggest giving them (ATS 2025).' },
];

const cCap: CaseFile[] = [
  {
    id: 'case-cap-1', topic: 'cap', title: 'The breathless farmer', setting: 'Emergency department, January. A 63-year-old man with type 2 diabetes, 4 days of cough and fever.',
    steps: [
      { prompt: 'The chest X-ray shows right middle and lower lobe consolidation. How severe is this?', data: [{ label: 'RR', value: '34/min', flag: 'high' }, { label: 'BP', value: '102/64 mmHg' }, { label: 'SpO₂', value: '91% on 6 L/min', flag: 'low' }, { label: 'PaO₂/FiO₂', value: '190', flag: 'low' }, { label: 'BUN', value: '26 mg/dL', flag: 'high' }, { label: 'Mental state', value: 'clear' }],
        choices: [
          { text: 'Severe CAP: 4 minor criteria', correct: true, feedback: 'RR ≥30, PaO₂/FiO₂ ≤250, multilobar infiltrates and BUN ≥20 make four. Three are enough: he needs a high-dependency or ICU bed.' },
          { text: 'Nonsevere: CURB-65 is only 2', feedback: 'CURB-65 (urea and RR) predicts mortality. It does not decide ICU need: the 2007 criteria do, and he meets four.' },
          { text: 'Nonsevere: no major criterion is present', feedback: 'A major criterion is one route. Three or more minor criteria are the other.' },
        ] },
      { prompt: 'What do you send before the first antibiotic dose?', choices: [
        { text: 'A sputum Gram stain only; blood cultures have a low yield in pneumonia', feedback: 'The yield is low overall, but severe CAP is one of the settings where blood cultures are recommended.' },
        { text: 'Blood and sputum cultures, urinary antigens, influenza and COVID PCR', correct: true, feedback: 'Severe CAP is the indication for cultures and both urinary antigens. The influenza result also decides the steroid question.' },
        { text: 'Procalcitonin, and antibiotics only if it is above 0.25 µg/L', feedback: 'Procalcitonin cannot exclude bacterial CAP. Treat radiographic pneumonia whatever the level.' },
      ] },
      { prompt: 'He has no prior MRSA or Pseudomonas and has not been in hospital for 3 years. QTc is 420 ms. Choose the regimen.', choices: [
        { text: 'Levofloxacin 750 mg IV daily', feedback: 'A fluoroquinolone alone is fine on the ward but not for severe CAP.' },
        { text: 'Vancomycin, piperacillin-tazobactam and azithromycin', feedback: 'No prior isolation and no recent hospital stay with IV antibiotics: this adds kidney injury and C. difficile, not benefit.' },
        { text: 'Ceftriaxone 2 g and azithromycin 500 mg IV', correct: true, feedback: 'Beta-lactam plus macrolide is the preferred pair in severe CAP and covers pneumococcus, Legionella and Mycoplasma.' },
        { text: 'Ceftriaxone 2 g IV daily alone', feedback: 'This leaves Legionella uncovered. Combination therapy is recommended in severe CAP.' },
      ] },
      { prompt: 'Influenza and SARS-CoV-2 PCR are negative. Three hours later he is on high-flow oxygen, FiO₂ 0.60. What do you add?', choices: [
        { text: 'Hydrocortisone 200 mg/day by infusion', correct: true, feedback: 'He matches the CAPE COD population and is within 24 h. Expect higher insulin needs; GI bleeding and hospital infection did not rise in the trial.' },
        { text: 'Nothing: steroids are for septic shock only', feedback: 'That is the 2023 European position. ATS 2025 suggests corticosteroids for severe CAP with or without shock.' },
        { text: 'Oseltamivir, in case the PCR was falsely negative', feedback: 'A negative molecular test in the airway makes influenza unlikely. If suspicion stays high, repeat on a lower sample.' },
      ] },
      { prompt: 'Day 5. Pneumococcal antigen was positive. He is on 2 L/min, T 37.1 °C, HR 78, RR 18, BP 128/76, eating and clear. What now?', choices: [
        { text: 'Continue ceftriaxone to day 10 because the disease was severe', feedback: 'Severe CAP needs 5 days or more, not a fixed 10. He is stable at day 5.' },
        { text: 'Stop antibiotics today and taper hydrocortisone', correct: true, feedback: 'Stable and past the 5-day floor for severe CAP. Taper the steroid as in the trial and offer PCV20 or PCV21 before he leaves.' },
        { text: 'Repeat CT to prove the consolidation has cleared', feedback: 'Radiographic clearing takes weeks. Do not image a patient who is improving.' },
      ] },
    ],
    takeaway: 'Score ICU need with the 2007 criteria, culture severe CAP, pair a beta-lactam with a macrolide, start hydrocortisone within 24 h if influenza is out, and stop once stable at day 5.', src: ['pn-ats2019', 'pn-ats2025', 'pn-capecod', 'pn-ers2023', 'pn-adultvax'],
  },
  {
    id: 'case-cap-2', topic: 'cap', title: 'Tummy ache with a fever', setting: 'Pediatric emergency department, March. A 6-year-old girl, 22 kg, fully immunized.',
    steps: [
      { prompt: 'She has 2 days of fever, vomiting and upper abdominal pain. The abdomen is soft. What do you do first?', data: [{ label: 'Temperature', value: '39.6 °C', flag: 'high' }, { label: 'RR', value: '44/min', flag: 'high' }, { label: 'SpO₂', value: '88% on room air', flag: 'low' }, { label: 'HR', value: '142/min', flag: 'high' }],
        choices: [
          { text: 'Abdominal ultrasound for appendicitis', feedback: 'A soft abdomen with tachypnea and hypoxemia points to the chest. Lower lobe pneumonia often presents as abdominal pain.' },
          { text: 'Oxygen, then a chest X-ray', correct: true, feedback: 'SpO₂ under 90% means oxygen, admission and an X-ray. In a well child with a normal SpO₂ the X-ray would not be routine.' },
          { text: 'Oral amoxicillin and review in 48 hours', feedback: 'Hypoxemia is an admission criterion. She is not an outpatient.' },
        ] },
      { prompt: 'The X-ray shows right lower lobe consolidation without fluid. Local penicillin resistance is low. First-line treatment?', choices: [
        { text: 'Ampicillin 825 to 1,100 mg IV every 6 hours', correct: true, feedback: '150 to 200 mg/kg/day x 22 kg is 3,300 to 4,400 mg/day in 4 doses: the choice for an immunized child without life-threatening disease.' },
        { text: 'Ceftriaxone 2,000 mg IV once daily plus vancomycin 330 mg every 6 hours', feedback: 'Keep ceftriaxone for unimmunized or very sick children, and vancomycin for suspected MRSA.' },
        { text: 'Azithromycin 220 mg IV once daily as single therapy', feedback: 'Mycoplasma is possible at 6, but a lobar pneumonia with a sudden high fever is pneumococcal until shown otherwise.' },
      ] },
      { prompt: 'At 60 hours she is still febrile at 39.4 °C and her breathing is worse. What next?', data: [{ label: 'SpO₂', value: '92% on 2 L/min', flag: 'low' }, { label: 'Percussion', value: 'dull at the right base' }, { label: 'CRP', value: '286 mg/L', flag: 'high' }],
        choices: [
          { text: 'Add azithromycin and wait another 48 hours', feedback: 'No improvement at 48 to 72 h calls for a search for complications, and the dull base gives you the direction.' },
          { text: 'CT of the chest with contrast', feedback: 'Ultrasound comes first: no radiation, and it shows septations. CT or MRI is for when ultrasound is unavailable or unclear.' },
          { text: 'Repeat X-ray and chest ultrasound', correct: true, feedback: 'IDSA/PIDS 2026 prefers ultrasound to CT for a moderate or large effusion: it sizes, grades and marks the fluid.' },
        ] },
      { prompt: 'Ultrasound shows a large, septated effusion. What is the first-line procedure?', choices: [
        { text: 'Video-assisted thoracoscopic surgery today', feedback: 'Drainage with fibrinolytics is preferred over surgical debridement as the first step in most cases.' },
        { text: 'A 24 Fr chest drain without fibrinolytics', feedback: 'The 2026 guideline suggests 12 Fr or less rather than 14 Fr or more, and septations need a fibrinolytic.' },
        { text: 'A 10 Fr chest drain with intrapleural tPA', correct: true, feedback: 'The 2026 guideline suggests tubes of 12 Fr or less with tPA alone; adding DNase was not favored in children.' },
        { text: 'Antibiotics alone, with ultrasound in 48 hours', feedback: 'Observation is for small, uncomplicated effusions. A large one is drained.' },
      ] },
    ],
    takeaway: 'Fever, tachypnea and abdominal pain: look at the chest. No better at 48 to 72 h means ultrasound; a large effusion gets a small tube and tPA. Antibiotics then run 2 to 4 weeks.', src: ['pn-pids2011', 'pn-pids2026', 'pn-epic-child'],
  },
];

/* ═════════════════════════ 2. Hospital-acquired and ventilator-associated pneumonia */

const tHv: Topic = {
  id: 'hap-vap',
  name: 'Hospital and ventilator pneumonia',
  short: 'HAP and VAP',
  pillar: 'infection',
  hue: 95,
  icon: 'Shield',
  oneLiner: 'Name it by the clock, sample before treating, cover resistance only when a rule fires, and stop at day 7.',
  bigIdeas: [
    'Two clocks decide the name: 48 hours from admission makes it hospital-acquired, more than 48 hours on the tube makes it ventilator-associated.',
    'Resistance cover is earned. IV antibiotics in the past 90 days is the risk factor that counts for both HAP and VAP.',
    'Start broad within the rules, then use cultures and the MRSA nasal swab to take drugs away by day 2 or 3.',
    'Seven days is enough for HAP and VAP, Pseudomonas included.',
    'Colonized secretions without a new infiltrate are not pneumonia and need no antibiotics.',
    'VAE surveillance counts ventilator settings, not pneumonia. Never use it to diagnose a patient.',
  ],
  tools: ['pna-classifier', 'hapvap-regimen', 'deescalate', 'vae-tier'],
  facts: [
    { title: 'Words you need', body: '- HAP: pneumonia not incubating at admission, starting 48 h or more after it.\n- VAP: pneumonia starting more than 48 h after endotracheal intubation.\n- Ventilated HAP: HAP so severe that the patient then needs the ventilator. Treat it as high-risk HAP, not as VAP.\n- MDR: multidrug-resistant. DTR: difficult-to-treat resistance (resistant to all first-line beta-lactams and fluoroquinolones).\n- De-escalation: narrowing or stopping drugs once results are back.', src: ['pn-idsa2016', 'pn-amr2026'] },
    { title: 'HCAP is retired', body: 'Healthcare-associated pneumonia (nursing home, dialysis, recent clinic visits) was dropped in 2016 because it predicted resistance poorly and drove overtreatment. A patient arriving from a nursing home has CAP. Ask instead about prior MRSA or Pseudomonas, and hospital stay with IV antibiotics in 90 days.', src: ['pn-idsa2016', 'pn-ats2019'] },
    { title: 'Why it matters', body: 'HAP and VAP make up 22% of hospital infections in the US. About 10% of ventilated patients develop VAP, which adds 7.6 to 11.5 ventilator days. All-cause mortality is 20 to 50%; the share caused by the VAP itself is about 13%.', src: ['pn-idsa2016'] },
    { title: 'How it starts', body: 'The tube holds the glottis open and stops an effective cough. Secretions colonized with hospital bacteria pool above the cuff and seep past it into the lungs. That is why keeping the head up, draining the pool, less sedation and early extubation prevent it.', src: ['pn-shea2022'] },
    { title: 'Diagnosis: infiltrate, signs, sample', body: '- Suspect it with a new or progressive infiltrate plus fever, purulent sputum, leukocytosis or falling oxygenation.\n- Sample first: endotracheal aspirate with semiquantitative culture is preferred to bronchoscopy. Add blood cultures.\n- If you do have quantitative cultures, growth under 10⁴ CFU/mL on BAL or under 10³ on protected brush supports stopping.\n- Procalcitonin and CRP do not decide whether to start.', src: ['pn-idsa2016'] },
    { title: 'Who is at risk of resistance', body: '- HAP: IV antibiotics in the past 90 days.\n- VAP: the same, or any of: septic shock at onset, ARDS before VAP, 5 or more days in hospital before VAP, acute renal replacement therapy before VAP.', src: ['pn-idsa2016'] },
    { title: 'When to cover MRSA', body: '- VAP: a risk factor above, a unit where more than 10 to 20% of S. aureus is MRSA, or an unknown rate.\n- HAP: IV antibiotics in 90 days, MRSA rate over 20% or unknown, or high mortality risk (septic shock or ventilatory support).\n- Drug: vancomycin or linezolid. Daptomycin fails in the lung because surfactant inactivates it.\n- Europe uses a 25% threshold.', src: ['pn-idsa2016', 'pn-ers2017', 'pn-dapto'], varies: true },
    { title: 'One or two antipseudomonals', body: '- VAP: two drugs from different classes if there is an MDR risk factor, more than 10% of local gram-negatives resist the planned single drug, or local rates are unknown.\n- HAP: two if IV antibiotics in 90 days or high mortality risk.\n- Everyone else gets one. Never an aminoglycoside as the only agent.\n- Europe: low-risk early-onset patients may have ceftriaxone, cefotaxime, ertapenem, moxifloxacin or levofloxacin.', src: ['pn-idsa2016', 'pn-ers2017'], varies: true },
    { title: 'Adult doses (normal kidneys)', body: '- Piperacillin-tazobactam 4.5 g every 6 h; cefepime or ceftazidime 2 g every 8 h; meropenem 1 g every 8 h; imipenem 500 mg every 6 h; aztreonam 2 g every 8 h.\n- Second agent: ciprofloxacin 400 mg every 8 h, levofloxacin 750 mg daily, amikacin 15 to 20 mg/kg daily, gentamicin or tobramycin 5 to 7 mg/kg daily.\n- MRSA: linezolid 600 mg every 12 h or vancomycin 15 mg/kg every 8 to 12 h.\n- Extended infusions of beta-lactams are suggested.', src: ['pn-idsa2016'] },
    { title: 'Vancomycin: dose to the AUC', body: 'Aim for a 24-hour AUC of 400 to 600 mg·h/L (MIC 1 mg/L). Trough targets of 15 to 20 are no longer recommended: they add kidney injury without benefit.\n- Adults: load 20 to 35 mg/kg (max 3,000 mg), then 15 to 20 mg/kg every 8 to 12 h.\n- Children 3 months and over: 60 to 80 mg/kg/day in doses every 6 to 8 h, AUC under 800 and trough under 15.\n- Quick check: AUC = daily dose ÷ clearance.', src: ['pn-vanc2020'] },
    { title: 'Resistant gram-negatives (IDSA 2026)', body: '- ESBL: a carbapenem. AmpC producers: cefepime if the MIC allows (8 or less).\n- KPC: meropenem-vaborbactam first, then ceftazidime-avibactam or imipenem-relebactam.\n- NDM: aztreonam-avibactam or cefiderocol.\n- DTR Pseudomonas: ceftolozane-tazobactam 3 g every 8 h, the pneumonia dose (double the urinary dose).\n- Carbapenem-resistant Acinetobacter: sulbactam-durlobactam 1 g/1 g over 3 h every 6 h plus a carbapenem.', src: ['pn-amr2026', 'pn-amr-sum', 'pn-zerbaxa', 'pn-xacduro'], updated: 'Updated 2026' },
    { title: 'De-escalate on day 2 to 3', body: '- MRSA nasal swab negative: predictive value 96.5% for no MRSA pneumonia (94.8% in VAP). Stop vancomycin or linezolid.\n- Proven MSSA: cefazolin, oxacillin or nafcillin.\n- Pseudomonas with known susceptibility: one active drug, unless the patient is still in septic shock.\n- Cultures negative from a good sample taken before antibiotics, and another diagnosis fits: stop.', src: ['pn-nares', 'pn-idsa2016'] },
    { title: 'Seven days', body: 'IDSA/ATS recommends a 7-day course for HAP and VAP; Europe 7 to 8 days; NICE reviews HAP at 5 days with a view to stopping. A falling procalcitonin can support stopping, together with the bedside picture. Go longer for abscess, empyema, bacteremic S. aureus or slow response.', src: ['pn-idsa2016', 'pn-ers2017', 'pn-nice2025'], varies: true },
    { title: 'Not pneumonia: tracheobronchitis', body: 'Purulent secretions and fever with a positive culture but no new infiltrate is ventilator-associated tracheobronchitis. IDSA/ATS suggests no antibiotics. Recheck the image if oxygenation worsens.', src: ['pn-idsa2016'] },
    { title: 'Prevention that works', body: '- Avoid the tube: high-flow or noninvasive support when safe.\n- Get it out: light sedation, daily breathing trial, early mobilization.\n- Head of bed 30 to 45°, toothbrushing without chlorhexidine, early enteral feeding, circuit changes only when soiled.\n- Subglottic drainage tubes if intubation beyond 48 to 72 h is expected.\n- Not recommended: chlorhexidine mouth care (possible extra deaths), probiotics, silver-coated tubes.\n- Children: cuffed tubes, no fluid overload, no unplanned extubations.', src: ['pn-shea2022'], updated: 'Updated 2022' },
    { title: 'Drugs to prevent VAP', body: '- AMIKINHAL: inhaled amikacin 20 mg/kg (ideal weight) daily for 3 days after 72 h of ventilation cut VAP from 22% to 15%.\n- PROPHY-VAP: one dose of ceftriaxone 2 g within 12 h of intubation for acute brain injury cut early VAP from 32% to 14%.\n- Neither is routine everywhere: follow unit policy.', src: ['pn-amikinhal', 'pn-prophyvap'], varies: true },
    { title: 'VAE: surveillance, not diagnosis', body: '- VAC: after 2 stable days, the daily minimum PEEP rises by 3 cm H₂O or more, or FiO₂ by 0.20 or more, for 2 days.\n- IVAC: plus temperature over 38 or under 36 °C, or WBC 12,000 or more or 4,000 or less, plus a new antimicrobial for 4 days.\n- PVAP: plus microbiological evidence.\n- Children: FiO₂ up by 0.25 or mean airway pressure up by 4 cm H₂O.', src: ['pn-vae2026', 'pn-pedvae'], updated: 'Updated 2026' },
  ],
  traps: [
    'Intubated for severe HAP is not VAP. The infection came first.',
    'Fever at 30 hours in hospital is CAP: it was incubating on arrival.',
    'Unknown local rates count as high: with no unit antibiogram the rules send you to double cover in VAP and MRSA cover in both.',
    'Aztreonam covers no gram-positives. In penicillin allergy, always add an MRSA or MSSA drug.',
    'Candida in a tracheal aspirate is colonization. Do not treat it.',
    'Ceftolozane-tazobactam 1.5 g is the urinary dose. Pneumonia needs 3 g.',
    'Aminoglycosides reach the lung poorly: a partner for the first days, never the only drug.',
    'Day 7 with a lingering infiltrate is not a reason to continue. Judge fever, oxygen and secretions.',
  ],
};

const qHv: Question[] = [
  { id: 'hap-vap-1', topic: 'hap-vap', stem: 'A 26-year-old is intubated on arrival after a car crash. On hospital day 5 he has a fever, purulent secretions, a new left lower lobe infiltrate and rising FiO₂. What is this?', choices: ['Community-acquired pneumonia', 'Hospital-acquired pneumonia', 'Ventilator-associated pneumonia', 'Healthcare-associated pneumonia'], answer: 2, why: 'He has been intubated for more than 48 hours, so this is VAP, whatever the admission clock says. HAP is the label when pneumonia starts 48 hours or more after admission without that much ventilator time. Healthcare-associated pneumonia was withdrawn in 2016.', src: ['pn-idsa2016'] },
  { id: 'hap-vap-2', topic: 'hap-vap', stem: 'A 74-year-old on hemodialysis comes from a nursing home with fever, cough and a right lower lobe infiltrate. He is stable on 2 L/min, has never grown MRSA or Pseudomonas, and has not been in hospital or had IV antibiotics for a year. Which initial treatment fits?', choices: ['Ceftriaxone plus azithromycin', 'Vancomycin plus cefepime', 'Meropenem plus linezolid', 'Piperacillin-tazobactam alone'], answer: 0, why: 'This is nonsevere CAP. Nursing home residence and dialysis defined the old HCAP label, which predicted resistance poorly and was dropped. Without prior isolation of MRSA or Pseudomonas, or a hospital stay with IV antibiotics in 90 days, broad cover adds kidney injury and C. difficile without benefit.', src: ['pn-idsa2016', 'pn-ats2019'] },
  { id: 'hap-vap-3', topic: 'hap-vap', stem: 'Six days after a hip fracture, a 70-year-old develops HAP. She needs 3 L/min of oxygen, has normal blood pressure and has had no IV antibiotics in the past 90 days. On this ward 8% of S. aureus is MRSA. What do you start?', choices: ['Cefepime, amikacin and vancomycin', 'Cefepime plus ciprofloxacin', 'Cefepime plus linezolid', 'Cefepime alone', 'Ceftriaxone plus metronidazole'], answer: 3, why: 'No high mortality risk, no IV antibiotics in 90 days and an MRSA rate under 20% means one agent active against Pseudomonas and MSSA. A second antipseudomonal or MRSA cover needs a trigger that she does not have. Ceftriaxone misses Pseudomonas, and metronidazole answers a question nobody asked.', src: ['pn-idsa2016'] },
  { id: 'hap-vap-4', topic: 'hap-vap', stem: 'A 59-year-old on ventilator day 8 develops VAP with septic shock (norepinephrine 0.2 mcg/kg/min). He had ceftriaxone last week. Creatinine is normal. Which empiric regimen follows the IDSA/ATS rules?', choices: ['Piperacillin-tazobactam', 'Meropenem, amikacin and vancomycin', 'Meropenem and daptomycin', 'Amikacin and vancomycin', 'Cefepime and vancomycin'], answer: 1, why: 'Septic shock, recent IV antibiotics and 5 or more hospital days are three triggers for two antipseudomonals from different classes plus MRSA cover. Cefepime with vancomycin leaves only one gram-negative drug. Daptomycin is inactivated by surfactant, and an aminoglycoside must never be the only gram-negative agent.', src: ['pn-idsa2016', 'pn-dapto'] },
  { id: 'hap-vap-5', topic: 'hap-vap', stem: 'Day 3 of cefepime and vancomycin for VAP. The tracheal aspirate grows heavy methicillin-susceptible S. aureus only, and the MRSA nasal PCR is negative. FiO₂ has fallen from 0.60 to 0.40. What now?', choices: ['Continue both drugs to day 7', 'Stop cefepime, keep vancomycin', 'Stop vancomycin, keep cefepime', 'Change both to cefazolin'], answer: 3, why: 'For proven MSSA the preferred drugs are cefazolin, oxacillin or nafcillin. Vancomycin is a weaker drug against MSSA, and cefepime keeps pressure on gram-negatives that are not there. He is improving, so narrow now and plan to finish at 7 days in all.', src: ['pn-idsa2016', 'pn-nares'] },
  { id: 'hap-vap-6', topic: 'hap-vap', stem: 'Day 7 of a single active drug for Pseudomonas VAP. The patient is afebrile, needs FiO₂ 0.30, and has scant secretions. The X-ray still shows a faint infiltrate. What do you do?', choices: ['Stop the antibiotic today', 'Treat for 14 days in all', 'Add tobramycin for 7 days', 'Repeat the culture first'], answer: 0, why: 'IDSA/ATS recommends a 7-day course for VAP, Pseudomonas included, when the patient has responded. The X-ray lags behind the patient. A repeat culture will often show colonization and invite needless treatment, and a second drug is only for ongoing septic shock.', src: ['pn-idsa2016'] },
  { id: 'hap-vap-7', topic: 'hap-vap', stem: 'Daily minimum PEEP on ventilator days 1 to 6 is 5, 5, 8, 8, 8, 7 cm H₂O with a steady FiO₂ of 0.40. On day 3 the temperature is 38.6 °C and a new antibiotic is started and given for 5 days. No airway culture was sent. Which CDC tier applies?', choices: ['No event', 'VAC only', 'IVAC', 'PVAP'], answer: 2, why: 'Two stable days at 5 followed by two days at least 3 cm H₂O higher is a VAC with its event on day 3. Fever plus a new antimicrobial continued for at least 4 days makes it an IVAC. PVAP also needs microbiological or pathological evidence, which was never collected.', src: ['pn-vae2026'] },
  { id: 'hap-vap-8', topic: 'hap-vap', stem: 'A ventilated burn patient has VAP. BAL grows Acinetobacter baumannii resistant to carbapenems. Kidney function is normal. Which treatment does current IDSA guidance put first?', choices: ['Colistin IV with inhaled colistin', 'Sulbactam-durlobactam plus a carbapenem', 'Ceftolozane-tazobactam 3 g every 8 h', 'Tigecycline plus high-dose cefepime'], answer: 1, why: 'Durlobactam protects sulbactam from Acinetobacter beta-lactamases, and the pair is given with a carbapenem as the priority regimen. Other drugs are a bridge until it is available. Ceftolozane-tazobactam is for difficult-to-treat Pseudomonas and has no useful Acinetobacter activity here.', src: ['pn-amr-sum', 'pn-xacduro'] },
  { id: 'hap-vap-9', topic: 'hap-vap', stem: 'A patient with MRSA VAP receives vancomycin 1,000 mg every 12 hours. Two levels give a clearance of 2.5 L/h. The MIC is 1 mg/L. What is the 24-hour AUC, and what do you do?', choices: ['AUC 400: keep the dose', 'AUC 500: keep the dose', 'AUC 600: raise the dose', 'AUC 800: lower the dose'], answer: 3, why: 'AUC = daily dose ÷ clearance = 2,000 ÷ 2.5 = 800 mg·h/L, above the 400 to 600 target and in the range that harms kidneys. A dose of 1,250 mg/day brings it to 500. Trough-only targets of 15 to 20 are no longer recommended.', src: ['pn-vanc2020'] },
];

const fHv: Flashcard[] = [
  { id: 'fc-hap-vap-1', topic: 'hap-vap', front: 'HAP: the definition', back: 'Pneumonia not incubating at admission that starts 48 h or more after admission.' },
  { id: 'fc-hap-vap-2', topic: 'hap-vap', front: 'VAP: the definition', back: 'Pneumonia that starts more than 48 h after endotracheal intubation.' },
  { id: 'fc-hap-vap-3', topic: 'hap-vap', front: 'What replaced HCAP?', back: 'Nothing. Such patients have CAP; decide MRSA and Pseudomonas cover from prior isolation, or hospital stay with IV antibiotics in 90 days.' },
  { id: 'fc-hap-vap-4', topic: 'hap-vap', front: 'Five MDR risk factors in VAP', back: 'IV antibiotics in 90 days; septic shock at onset; ARDS before VAP; 5 or more hospital days before VAP; acute RRT before VAP.' },
  { id: 'fc-hap-vap-5', topic: 'hap-vap', front: 'MRSA rate that triggers cover', back: 'US: over 20% of S. aureus isolates in HAP, over 10 to 20% in VAP, or unknown. Europe: over 25%.' },
  { id: 'fc-hap-vap-6', topic: 'hap-vap', front: 'When two antipseudomonals in VAP?', back: 'Any MDR risk factor, more than 10% local resistance to the planned single drug, or unknown local rates.' },
  { id: 'fc-hap-vap-7', topic: 'hap-vap', front: 'Course length for HAP and VAP', back: '7 days, Pseudomonas included, if the patient responds.' },
  { id: 'fc-hap-vap-8', topic: 'hap-vap', front: 'Vancomycin target', back: '24-hour AUC 400 to 600 mg·h/L (MIC 1). AUC = daily dose ÷ clearance.' },
  { id: 'fc-hap-vap-9', topic: 'hap-vap', front: 'Negative MRSA nasal swab: what is it worth?', back: 'Negative predictive value 96.5% overall, 98.1% in CAP, 94.8% in VAP: stop MRSA cover.' },
  { id: 'fc-hap-vap-10', topic: 'hap-vap', front: 'Why not daptomycin for pneumonia?', back: 'Pulmonary surfactant inactivates it.' },
  { id: 'fc-hap-vap-11', topic: 'hap-vap', front: 'VAC in one line (CDC 2026)', back: 'After 2 stable days: daily minimum PEEP up 3 cm H₂O or more, or FiO₂ up 0.20 or more, for 2 days. PEEP 0 to 5 counts as 5.' },
  { id: 'fc-hap-vap-12', topic: 'hap-vap', front: 'Mouth care on the ventilator', back: 'Daily toothbrushing without chlorhexidine (SHEA 2022).' },
];

const cHv: CaseFile[] = [
  {
    id: 'case-hap-vap-1', topic: 'hap-vap', title: 'Day 9 on the ventilator', setting: 'Surgical ICU. A 64-year-old man, 80 kg, ventilated for 8 days after emergency aortic surgery. He had cefazolin and then ceftriaxone in the first days.',
    steps: [
      { prompt: 'He has a new right-sided infiltrate and thick yellow secretions. What do you do first?', data: [{ label: 'Temperature', value: '38.9 °C', flag: 'high' }, { label: 'FiO₂', value: '0.40 to 0.60', flag: 'high' }, { label: 'MAP', value: '68 mmHg on norepinephrine', flag: 'low' }, { label: 'Lactate', value: '3.4 mmol/L', flag: 'high' }, { label: 'Creatinine', value: '1.9 mg/dL (baseline 0.9)', flag: 'high' }],
        choices: [
          { text: 'Send procalcitonin and treat only if it is raised', feedback: 'Biomarkers do not decide whether to start in suspected VAP. The clinical picture does.' },
          { text: 'Tracheal aspirate and blood cultures, then antibiotics now', correct: true, feedback: 'Noninvasive sampling with semiquantitative culture is preferred and takes a minute. In shock, antibiotics follow at once.' },
          { text: 'Bronchoscopy with BAL before any antibiotic is given', feedback: 'Bronchoscopy adds delay and risk at FiO₂ 0.60 without improving outcome. An aspirate is enough.' },
        ] },
      { prompt: 'Which regimen fits his risks and his kidneys?', choices: [
        { text: 'Cefepime, amikacin and vancomycin', feedback: 'The logic is right (two antipseudomonals plus MRSA cover), but amikacin and vancomycin are the two nephrotoxic options in a man with new kidney injury.' },
        { text: 'Piperacillin-tazobactam alone', feedback: 'Shock, recent IV antibiotics and more than 5 hospital days each call for double gram-negative cover and MRSA cover.' },
        { text: 'Meropenem, ciprofloxacin and linezolid', correct: true, feedback: 'Two antipseudomonals from different classes and an MRSA drug, with the least kidney toxicity. Adjust ciprofloxacin and meropenem as function changes.' },
        { text: 'Ceftriaxone and azithromycin', feedback: 'That is a CAP regimen. It misses Pseudomonas and MRSA.' },
      ] },
      { prompt: 'Day 2. MRSA nasal PCR is negative. The aspirate Gram stain shows many neutrophils and gram-negative rods. He is off norepinephrine. What changes?', choices: [
        { text: 'Stop linezolid today', correct: true, feedback: 'A negative swab has a predictive value near 95% in VAP, and the Gram stain agrees. Drop the MRSA drug.' },
        { text: 'Stop everything until the species is known', feedback: 'He has pneumonia with septic shock and a positive Gram stain. Keep gram-negative cover.' },
        { text: 'Change nothing until day 7', feedback: 'Every extra day of an unneeded drug adds harm: thrombocytopenia in the case of linezolid.' },
      ] },
      { prompt: 'Day 3. Pseudomonas aeruginosa, susceptible to cefepime, meropenem and ciprofloxacin. No shock. FiO₂ 0.40. What is the best regimen?', choices: [
        { text: 'Meropenem and ciprofloxacin to day 14', feedback: 'Two drugs are only suggested while septic shock or a high risk of death persists, and 14 days is not needed.' },
        { text: 'Inhaled tobramycin on its own', feedback: 'Inhaled drugs are an add-on for isolates susceptible only to aminoglycosides or polymyxins.' },
        { text: 'Cefepime alone, to day 7 in all', correct: true, feedback: 'One susceptible drug is recommended once shock has gone, and cefepime spares the carbapenem.' },
        { text: 'Ceftolozane-tazobactam 3 g every 8 h', feedback: 'Keep it for difficult-to-treat Pseudomonas. This isolate is susceptible to standard drugs.' },
      ] },
      { prompt: 'Day 7. T 37.2 °C, FiO₂ 0.30, scant secretions. A fresh aspirate sent "to check" grows a few colonies of Pseudomonas. What now?', choices: [
        { text: 'Extend cefepime until the culture is negative', feedback: 'Airway colonization persists for weeks. Sterile secretions are not a goal of treatment.' },
        { text: 'Stop cefepime and plan extubation', correct: true, feedback: 'He has responded and completed 7 days. Do a breathing trial: the best protection against the next VAP is no tube.' },
        { text: 'Switch to ciprofloxacin for another week', feedback: 'He has no signs of infection. A few colonies without symptoms are colonization.' },
      ] },
    ],
    takeaway: 'Culture, cover by rule, choose the kidney-safe option, subtract drugs on days 2 and 3, stop at day 7, and never treat a colonized tube.', src: ['pn-idsa2016', 'pn-nares'],
  },
  {
    id: 'case-hap-vap-2', topic: 'hap-vap', title: 'The secretions turned green', setting: 'Pediatric ICU. A 4-year-old boy, 16 kg, ventilated for 5 days after a severe head injury.',
    steps: [
      { prompt: 'He has thicker, green secretions and one temperature of 38.2 °C. The chest X-ray is unchanged and clear. A tracheal aspirate grows Klebsiella. What do you do?', data: [{ label: 'FiO₂', value: '0.30, unchanged' }, { label: 'SpO₂', value: '98%' }, { label: 'WBC', value: '11,200/µL' }, { label: 'X-ray', value: 'no infiltrate' }],
        choices: [
          { text: 'Start cefepime for ventilator-associated pneumonia', feedback: 'No new infiltrate and no change in gas exchange: this is not pneumonia.' },
          { text: 'No antibiotics; reassess daily with exam and FiO₂', correct: true, feedback: 'This is colonization or tracheobronchitis. The adult guideline suggests no antibiotics, and a clear film with stable oxygen supports waiting.' },
          { text: 'Start inhaled tobramycin to clear the airway', feedback: 'Eradicating airway bacteria is not a goal, and it selects resistance.' },
        ] },
      { prompt: 'Which change to his care lowers his VAP risk most safely?', choices: [
        { text: 'Mouth care with chlorhexidine twice a day', feedback: 'No longer recommended: no clear benefit and a possible rise in deaths in adults.' },
        { text: 'Changing the ventilator circuit every 48 hours', feedback: 'Routine changes do not help. Change it when soiled or malfunctioning.' },
        { text: 'Daily toothbrushing, head up, and a daily extubation check', correct: true, feedback: 'These are essential practices for children, with a cuffed tube at minimal occlusive pressure, no fluid overload and no unplanned extubation.' },
      ] },
      { prompt: 'Day 7: temperature 39.3 °C, a new right lower lobe consolidation, FiO₂ up from 0.30 to 0.55 and WBC 21,000/µL. The unit reports MRSA in 30% of S. aureus. Best first treatment after cultures?', data: [{ label: 'Temperature', value: '39.3 °C', flag: 'high' }, { label: 'FiO₂', value: '0.55', flag: 'high' }, { label: 'WBC', value: '21,000/µL', flag: 'high' }],
        choices: [
          { text: 'An antipseudomonal beta-lactam plus vancomycin', correct: true, feedback: 'Now it is VAP: infiltrate, fever, leukocytosis and worse oxygenation. The unit MRSA rate justifies vancomycin until cultures are back.' },
          { text: 'Ampicillin 200 mg/kg/day, as for pneumonia from home', feedback: 'That is the CAP drug for immunized children. It misses hospital gram-negatives and staphylococci.' },
          { text: 'Vancomycin alone, because of the unit MRSA rate', feedback: 'His last aspirate grew Klebsiella, and gram-negatives lead VAP. Vancomycin covers none of them.' },
        ] },
      { prompt: 'What vancomycin dose do you start for 16 kg with normal kidneys?', choices: [
        { text: '160 mg every 12 hours (20 mg/kg/day)', feedback: 'Far too little: children clear vancomycin faster than adults.' },
        { text: '400 mg every 6 hours (100 mg/kg/day)', feedback: 'Above the recommended range of 60 to 80 mg/kg/day, with a real risk of an AUC over 800.' },
        { text: '240 to 320 mg every 6 hours (60 to 80 mg/kg/day)', correct: true, feedback: '16 kg x 60 to 80 mg/kg/day is 960 to 1,280 mg/day in 4 doses. Check levels in the first 24 to 48 h and dose to the AUC.' },
      ] },
      { prompt: 'His daily minimum FiO₂ was 0.30 on two days and then 0.55 on two days. The infection-control nurse asks: is this a pediatric VAE?', choices: [
        { text: 'No, because a child needs a rise in PEEP of 3 or more', feedback: 'That is the adult rule. In children the pressure criterion is mean airway pressure, up 4 cm H₂O or more.' },
        { text: 'Yes: minimum FiO₂ rose by 0.25 for 2 days after 2 stable days', correct: true, feedback: 'That meets the 2026 PedVAE rule. It is a surveillance count and did not decide his treatment.' },
        { text: 'No, because pneumonia must be proven by culture first', feedback: 'PedVAE needs no culture at all: it counts worsening ventilator settings.' },
      ] },
    ],
    takeaway: 'Green secretions are not pneumonia. Wait for an infiltrate and worse gas exchange, treat by unit resistance, and prevent with toothbrushes, head-up and early extubation.', src: ['pn-idsa2016', 'pn-shea2022', 'pn-vanc2020', 'pn-pedvae'],
  },
];

/* ═════════════════════════ 3. Influenza, COVID-19 and Pneumocystis pneumonia */

const tRv: Topic = {
  id: 'resp-virus',
  name: 'Influenza, COVID-19 and PJP',
  short: 'Viruses, PJP',
  pillar: 'infection',
  hue: 80,
  icon: 'Thermometer',
  oneLiner: 'Test early, start antivirals inside the window, match COVID drugs to the oxygen need, and spot Pneumocystis behind a clear chest.',
  bigIdeas: [
    'The clinical pictures overlap. A molecular test, not the symptoms, tells influenza, COVID-19 and RSV apart.',
    'Antivirals work early. Do not wait for the result in a hospitalized or high-risk patient with influenza.',
    'COVID-19 has two phases: virus first (antivirals), inflammation later (steroids once oxygen is needed).',
    'Dexamethasone helps patients on oxygen or a ventilator and gives no benefit without oxygen.',
    'Better, then worse again after influenza means bacteria: cover S. aureus and pneumococcus.',
    'Weeks of dry cough, exertional desaturation and a quiet chest in an immunosuppressed patient is Pneumocystis until tested.',
  ],
  tools: ['virus-picker', 'covid-ladder', 'pjp-engine', 'season-map'],
  facts: [
    { title: 'Words you need', body: '- Antiviral window: the days after onset in which a drug was shown to help.\n- Post-exposure prophylaxis (PEP): treatment after contact, before illness.\n- Immunomodulator: a drug that damps the host response (dexamethasone, baricitinib, tocilizumab).\n- PJP: pneumonia from the fungus Pneumocystis jirovecii (older name PCP).\n- A-a gradient: alveolar minus arterial PO₂; it widens when gas transfer fails.\n- hMPV: human metapneumovirus, an RSV relative that peaks in March.', src: ['pn-idsaflu', 'pn-pjp-oi', 'pn-hmpv'] },
    { title: 'Which test', body: '- Influenza: molecular assay, not rapid antigen. A negative antigen test does not exclude it.\n- Inpatients: test on admission in season; use a lower respiratory sample if the patient is ventilated and the nasal swab is negative.\n- Order a wide panel when the answer changes isolation or treatment, as in immunocompromised patients.', src: ['pn-idsaflu'] },
    { title: 'Influenza: who gets treated', body: '- At once, without waiting for the test: anyone hospitalized, severely ill or getting worse, and outpatients at higher risk (age under 5 and above all under 2, age 65 and over, pregnancy, BMI 40 or more, chronic disease, weak immunity).\n- Benefit is largest within 48 h of onset, but hospitalized patients are treated later too.\n- WHO differs: in nonsevere illness it recommends against oseltamivir and suggests baloxavir only at high risk of severe disease.', src: ['pn-cdcflu', 'pn-highrisk', 'pn-whoflu'], varies: true, updated: 'Updated 2026' },
    { title: 'Oseltamivir doses', body: 'Twice daily for 5 days:\n- Adults and children over 40 kg: 75 mg. Over 23 to 40 kg: 60 mg. Over 15 to 23 kg: 45 mg. 15 kg or less (age 1 and over): 30 mg.\n- Under 1 year: 3 mg/kg per dose.\n- CrCl 31 to 60: 30 mg twice daily. CrCl 11 to 30: 30 mg once daily. Hemodialysis: 30 mg after each session.\n- Prophylaxis: the same dose once daily for 7 days, from 3 months of age.', src: ['pn-cdcflu'] },
    { title: 'Other influenza drugs', body: '- Baloxavir: one dose, age 5 and over: 40 mg (20 to under 80 kg) or 80 mg (80 kg and over). Also for contacts within 48 h. Not in pregnancy, not alone in severe immunosuppression, not with milk, antacids or iron.\n- Peramivir: 12 mg/kg IV once (max 600 mg), from 6 months.\n- Zanamivir: 10 mg inhaled twice daily, from 7 years. Avoid in asthma and COPD.', src: ['pn-cdcflu'] },
    { title: 'Critically ill influenza: new doubt', body: 'REMAP-CAP (442 ICU patients aged 12 and over, 17 December 2026) found 90-day deaths of 20% with 5 days of oseltamivir, 19% with 10 days and 14% without an antiviral: no benefit, and a 98% probability of harm. CDC is reviewing its advice for the critically ill only. Its advice for outpatients, ward patients and hospitalized children has not changed.', src: ['pn-remapflu', 'pn-cdcflu'], varies: true, updated: 'New December 2026' },
    { title: 'Bacterial pneumonia after influenza', body: '- Suspect it if illness is severe from the start, or if fever and breathlessness return after improvement.\n- Culture blood and sputum and cover pneumococcus and S. aureus, MRSA included when severe.\n- No corticosteroids for influenza pneumonia itself, unless another condition needs them.', src: ['pn-idsaflu', 'pn-whoflu', 'pn-ats2025'] },
    { title: 'Avian influenza (H5N1)', body: 'Ask about dairy cows, poultry, raw milk and dead birds. For suspected cases: isolate, call public health, and start oseltamivir 75 mg twice daily for 5 days at once, whatever the time since onset. Oseltamivir plus baloxavir may be considered in hospitalized or immunocompromised patients.', src: ['pn-h5n1'] },
    { title: 'COVID-19 without an oxygen need', body: '- High risk (75 and over, transplant, B-cell depletion, treated blood cancer, HIV with CD4 under 200, long-term steroids): nirmatrelvir-ritonavir 300/100 mg twice daily for 5 days within 5 days, or remdesivir IV for 3 days within 7 days.\n- Increased risk (65 to 74, asthma, diabetes, obesity, pregnancy): the same two are suggested.\n- No risk factor: no antiviral.\n- Admission or death fell from 7.0 to 0.8% with nirmatrelvir-ritonavir (EPIC-HR) and from 5.3 to 0.7% with remdesivir (PINETREE) in high-risk patients; EPIC-HR enrolled only the unvaccinated.\n- Molnupiravir only when neither can be used, and never in pregnancy.\n- Kidney: eGFR 30 to 59 gives 150/100 mg twice daily; under 30 has its own once-daily schedule.', src: ['pn-covid-av', 'pn-cdccovid', 'pn-epichr', 'pn-pinetree', 'pn-paxlovid', 'pn-veklury'], updated: 'Updated 2025' },
    { title: 'COVID-19 with an oxygen need', body: '- Dexamethasone 6 mg daily for up to 10 days. RECOVERY deaths: ventilated 29.3 vs 41.4%; oxygen 23.3 vs 26.2%; no oxygen 17.8 vs 14.0% (no benefit).\n- Remdesivir for 5 days on oxygen; IDSA suggests not starting it on a ventilator or ECMO.\n- Getting worse fast, or critical, on steroids: add baricitinib 4 mg daily (up to 14 days) or tocilizumab 8 mg/kg once (max 800 mg). One, not both.\n- Children who need oxygen: dexamethasone 0.15 mg/kg daily (max 6 mg).', src: ['pn-recovery', 'pn-covid-idsa', 'pn-covid-im', 'pn-pedcovid'], updated: 'Updated 2025' },
    { title: 'Isolation and exposure', body: '- Public (CDC): back to normal activity once symptoms have improved and fever has been gone without medicine for 24 h, then 5 days of added precautions.\n- Healthcare staff: at least 3 days from onset, fever-free for 24 h and improving, then a mask to the end of day 7.\n- After COVID exposure: ensitrelvir from age 12, 3 tablets on day 1 then 1 daily to day 5, cut illness from 9.0% to 2.9% (FDA approval June 2026). It is not approved for treatment in the US.', src: ['pn-precautions', 'pn-hcp', 'pn-xocova'], varies: true, updated: 'New 2026' },
    { title: 'RSV protection', body: '- Adults: one lifetime dose at 75 and over, or 50 to 74 with increased risk.\n- Pregnancy: Abrysvo at 32 weeks 0 days to 36 weeks 6 days, September 1 to March 1 in 2026-27 (AAFP and ACOG; the CDC web page still says January).\n- Infants under 8 months, October to March, if the mother was not vaccinated at least 14 days before birth: nirsevimab 50 mg (under 5 kg) or 100 mg (5 kg and over), or clesrovimab 105 mg.\n- High-risk toddlers of 8 to 19 months: nirsevimab 200 mg.', src: ['pn-adultvax', 'pn-rsv', 'pn-rsvinf', 'pd-aafp-rsv2026'], updated: 'Updated 2026' },
    { title: 'Influenza and COVID vaccines', body: '- Influenza: everyone from 6 months, ideally September or October. From 65: high-dose, recombinant or adjuvanted. Children 6 months to 8 years with fewer than 2 earlier doses need 2 doses 4 weeks apart. No live vaccine in pregnancy.\n- COVID-19 2026-27 (CDC): all adults; children from 6 months with moderate or severe immunocompromise; other children by shared decision.', src: ['pn-fluvax', 'pn-covidvax'], varies: true, updated: 'Updated 2026' },
    { title: 'PJP: recognize it', body: '- Subacute: dry cough, fever and breathlessness on exertion for days to weeks. In HIV, 90% of cases have a CD4 count under 200. Without HIV, ask about steroids, transplant and chemotherapy.\n- X-ray: bilateral perihilar haze, or normal; CT shows ground glass. Effusion or cavities suggest something else. A spontaneous pneumothorax in HIV points to PJP.\n- LDH over 500 is common but not specific. Beta-D-glucan under 80 pg/mL makes PJP unlikely.\n- Proof: stain or PCR on BAL (sensitivity 90 to 99%) or induced sputum. PCR can also pick up colonization.', src: ['pn-pjp-oi'] },
    { title: 'PJP: treat it', body: '- TMP-SMX 15 to 20 mg/kg/day of trimethoprim in 3 or 4 doses for 21 days; IV if moderate or severe. Low-certainty data suggest under 15 mg/kg may do as well with less toxicity.\n- Steroids if PaO₂ is under 70 mmHg on room air or the A-a gradient is 35 or more, started within 72 h: prednisone 40 mg twice daily for 5 days, 40 mg daily for 5 days, 20 mg daily for 11 days.\n- Outside HIV: the PIC trial (28-day deaths 21.5 vs 32.4%, p = 0.07) leans toward benefit without proving it.\n- Alternatives: clindamycin plus primaquine (check G6PD), pentamidine, or atovaquone if mild.', src: ['pn-pjp-oi', 'pn-lowtmp', 'pn-pic'], varies: true, updated: 'Updated 2026' },
    { title: 'PJP: prevent it', body: '- HIV, adults: TMP-SMX (one double- or single-strength tablet daily) with CD4 under 200. Stop at 200 or more for over 3 months on therapy.\n- HIV, children: all infants from 4 to 6 weeks to 12 months; CD4 under 500 at 1 to 5 years; under 200 from 6 years.\n- Without HIV: when the regimen carries more than 3.5% risk, such as prednisone 20 mg/day or more for a month or longer, or purine analogs.', src: ['pn-pjp-oi', 'pn-pjp-ped', 'pn-asco-pjp'], updated: 'Updated 2025' },
    { title: 'Hantavirus: the flu that floods', body: 'Rodent exposure, then fever and muscle aches, then pulmonary edema and shock within about a day of presentation. Nearly 4 in 10 patients die. No antiviral is proven: transfer early to an ECMO center, where survival is about 80%.', src: ['pn-hanta'] },
  ],
  traps: [
    'Waiting for a PCR before oseltamivir in a hospitalized or high-risk patient loses the hours that count.',
    'Dexamethasone for COVID-19 on room air: no benefit, and RECOVERY pointed toward harm.',
    'Ritonavir raises tacrolimus and statin levels sharply. Read the drug list before nirmatrelvir; remdesivir is the way round.',
    'A clear chest and a normal X-ray do not exclude PJP. Walk the patient and watch the SpO₂.',
    'The steroid rule in PJP has two doors: a PaO₂ of 74 still qualifies if the A-a gradient is 35 or more.',
    'PJP often worsens in the first 3 to 5 days without steroids. Call treatment failure only after 4 to 8 days.',
    'Doses of TMP-SMX are written as trimethoprim. One double-strength tablet holds 160 mg of it.',
    'Baloxavir taken with milk, antacids or iron is poorly absorbed.',
  ],
};

const qRv: Question[] = [
  { id: 'resp-virus-1', topic: 'resp-virus', stem: 'A 68-year-old with COPD is admitted to the ward in January with 4 days of fever, cough and a new oxygen need. The influenza PCR will be back tomorrow. What do you do about antivirals?', choices: ['Wait for the PCR, then decide', 'Skip them: he is past 48 hours', 'Start oseltamivir 75 mg twice daily now', 'Give a single dose of zanamivir now'], answer: 2, why: 'Hospitalized patients with suspected influenza are treated as soon as possible, without waiting for the test and even after 48 hours. Zanamivir is inhaled, runs for 5 days and can cause bronchospasm in COPD. The December 2026 REMAP-CAP result concerns critically ill patients; CDC left ward advice unchanged.', src: ['pn-cdcflu', 'pn-remapflu'] },
  { id: 'resp-virus-2', topic: 'resp-virus', stem: 'A 5-year-old, 20 kg, with asthma has had influenza A symptoms for 24 hours. What is the correct oseltamivir prescription?', choices: ['30 mg twice daily for 5 days', '45 mg twice daily for 5 days', '45 mg once daily for 10 days', '60 mg twice daily for 5 days', '75 mg once daily for 7 days'], answer: 1, why: 'The band over 15 to 23 kg gets 45 mg twice daily for 5 days. 30 mg is for children of 15 kg or less, and 60 mg for those over 23 to 40 kg. Once-daily dosing for 7 days is the prophylaxis schedule. Asthma puts the child in the higher-risk group, so treatment is advised.', src: ['pn-cdcflu'] },
  { id: 'resp-virus-3', topic: 'resp-virus', stem: 'A 70-year-old admitted with a hip fracture tests positive for SARS-CoV-2. Cough began yesterday; SpO₂ is 97% on room air. The team suggests dexamethasone 6 mg daily "to stop it getting worse". What is the best answer?', choices: ['Give it: age alone is an indication', 'Give it only if the CRP is over 75 mg/L', 'Give it with remdesivir, never alone', 'Do not give it: she needs no oxygen'], answer: 3, why: 'In RECOVERY, patients without respiratory support had more deaths with dexamethasone (17.8% vs 14.0%). Steroids belong to the inflammatory phase, once oxygen is needed. She is at risk and on day 2, so an antiviral is the right question. A CRP threshold of 75 mg/L applies to tocilizumab in hypoxemic patients.', src: ['pn-recovery', 'pn-covid-idsa'] },
  { id: 'resp-virus-4', topic: 'resp-virus', stem: 'A 52-year-old kidney transplant recipient on tacrolimus has had mild COVID-19 for 3 days. SpO₂ is 98%. Which treatment is best?', choices: ['Remdesivir IV once daily for 3 days', 'Nirmatrelvir-ritonavir at full dose', 'Molnupiravir for 5 days', 'Baricitinib 4 mg daily', 'No treatment while oxygen is normal'], answer: 0, why: 'Transplant puts the patient in the high-risk tier, where IDSA recommends an antiviral. Ritonavir blocks CYP3A and drives tacrolimus to toxic levels, so 3 days of remdesivir (started within 7 days) is the safer choice. Molnupiravir is for when neither can be used, and baricitinib is for hypoxemic inpatients on steroids.', src: ['pn-covid-av', 'pn-paxlovid', 'pn-cdccovid'] },
  { id: 'resp-virus-5', topic: 'resp-virus', stem: 'A 38-year-old with HIV (CD4 60) has confirmed PJP. On room air PaO₂ is 74 mmHg and PaCO₂ 30 mmHg at sea level. Does he need steroids?', choices: ['No: the PaO₂ is above 70 mmHg', 'No: steroids are only for the ICU', 'Yes: the A-a gradient is about 38', 'Yes: the CD4 count is under 100'], answer: 2, why: 'A-a = 0.21 x (760 - 47) - 30/0.8 - 74 = 149.7 - 37.5 - 74 = 38 mmHg. Steroids are indicated for a PaO₂ under 70 or an A-a gradient of 35 or more; he meets the second. His fast breathing lowers the PaCO₂ and props up the PaO₂. The CD4 count sets prophylaxis, not steroids.', src: ['pn-pjp-oi'] },
  { id: 'resp-virus-6', topic: 'resp-virus', stem: 'A 24-year-old recovering from influenza B worsens on day 6 with rigors, bloody sputum, bilateral cavitating infiltrates and septic shock. Which antibiotics do you start?', choices: ['Azithromycin alone', 'Ceftriaxone plus azithromycin', 'Piperacillin-tazobactam alone', 'Oseltamivir for 10 days', 'Ceftriaxone plus vancomycin'], answer: 4, why: 'Improvement followed by collapse is bacterial superinfection, and cavities with shock after influenza point to S. aureus, MRSA included. Vancomycin (or linezolid) covers it and ceftriaxone covers pneumococcus. Ceftriaxone with azithromycin and piperacillin-tazobactam both miss MRSA. A longer antiviral course does not treat bacteria.', src: ['pn-idsaflu', 'pn-ats2019'] },
  { id: 'resp-virus-7', topic: 'resp-virus', stem: 'On day 9 of COVID-19 a 60-year-old needs high-flow oxygen at FiO₂ 0.70 after 24 hours of dexamethasone. eGFR is 85. What does IDSA (2025) suggest adding?', choices: ['Baricitinib or tocilizumab', 'Baricitinib and tocilizumab', 'Nirmatrelvir-ritonavir', 'Methylprednisolone 1 g daily'], answer: 0, why: 'In critical illness on steroids IDSA suggests adding baricitinib or tocilizumab: one of them, not both. Nirmatrelvir-ritonavir is an outpatient drug: in RECOVERY inpatients deaths were 19% with and without it. High-dose pulse steroids are not part of the guideline.', src: ['pn-covid-im', 'pn-recovery-oral'] },
  { id: 'resp-virus-8', topic: 'resp-virus', stem: 'An 8-week-old has just been diagnosed with HIV. Her CD4 count is 1,900 cells/mm³ and she is well. What is right for Pneumocystis prophylaxis?', choices: ['None: the CD4 count is far above 200', 'Start only if the CD4 falls under 500', 'TMP-SMX now, whatever the CD4 count', 'Monthly inhaled pentamidine from age 1'], answer: 2, why: 'Infants with HIV get TMP-SMX from 4 to 6 weeks until 12 months whatever the CD4 count, because PJP peaks at 3 to 6 months and strikes at high counts. The threshold of 500 applies from 1 to 5 years and 200 from 6 years. Waiting for a fall in the count misses the peak.', src: ['pn-pjp-ped'] },
  { id: 'resp-virus-9', topic: 'resp-virus', stem: 'It is November. A healthy woman at 34 weeks asks how to protect her baby from RSV. She has never had an RSV vaccine. Which option fits current US advice?', choices: ['Nirsevimab for the mother this week', 'Abrysvo now, or an antibody for the newborn', 'Any adult RSV vaccine after delivery', 'Wait until 37 weeks, then give Abrysvo'], answer: 1, why: 'Abrysvo is given at 32 weeks 0 days to 36 weeks 6 days, from September 1 to March 1 in 2026-27. If it is not given, the baby gets nirsevimab or clesrovimab. The advice is one or the other. Nirsevimab is given to infants, not mothers. Other adult RSV vaccines are not for pregnancy, and 37 weeks is past the window.', src: ['pn-adultvax', 'pn-rsv'] },
];

const fRv: Flashcard[] = [
  { id: 'fc-resp-virus-1', topic: 'resp-virus', front: 'Oseltamivir bands for children aged 1 and over', back: '≤15 kg 30 mg; >15 to 23 kg 45 mg; >23 to 40 kg 60 mg; >40 kg 75 mg. Twice daily for 5 days.' },
  { id: 'fc-resp-virus-2', topic: 'resp-virus', front: 'Oseltamivir under 1 year', back: '3 mg/kg per dose twice daily for 5 days.' },
  { id: 'fc-resp-virus-3', topic: 'resp-virus', front: 'Who gets influenza treatment before the test is back?', back: 'Hospitalized, severe or worsening patients, and outpatients at higher risk.' },
  { id: 'fc-resp-virus-4', topic: 'resp-virus', front: 'RECOVERY dexamethasone: three groups', back: 'Ventilated 29.3 vs 41.4%; oxygen 23.3 vs 26.2%; no oxygen 17.8 vs 14.0% (no benefit).' },
  { id: 'fc-resp-virus-5', topic: 'resp-virus', front: 'Antiviral windows for COVID-19 outpatients', back: 'Nirmatrelvir-ritonavir within 5 days (5-day course); remdesivir within 7 days (3-day course).' },
  { id: 'fc-resp-virus-6', topic: 'resp-virus', front: 'Two doors to steroids in PJP', back: 'PaO₂ <70 mmHg on room air, or A-a gradient ≥35 mmHg. Start within 72 h.' },
  { id: 'fc-resp-virus-7', topic: 'resp-virus', front: 'Prednisone schedule in PJP', back: '40 mg twice daily days 1 to 5; 40 mg daily days 6 to 10; 20 mg daily days 11 to 21.' },
  { id: 'fc-resp-virus-8', topic: 'resp-virus', front: 'TMP-SMX treatment dose for PJP', back: '15 to 20 mg/kg/day of trimethoprim in 3 or 4 doses for 21 days.' },
  { id: 'fc-resp-virus-9', topic: 'resp-virus', front: 'PJP prophylaxis in HIV by age', back: 'Infants: all, 4 to 6 weeks to 12 months. 1 to 5 years: CD4 <500. From 6 years and adults: CD4 <200.' },
  { id: 'fc-resp-virus-10', topic: 'resp-virus', front: 'RSV vaccine in pregnancy', back: 'Abrysvo, 32 weeks 0 days to 36 weeks 6 days, September 1 to March 1 in 2026-27.' },
  { id: 'fc-resp-virus-11', topic: 'resp-virus', front: 'Adults who get an RSV vaccine', back: 'Everyone 75 and over; 50 to 74 with increased risk. One dose.' },
  { id: 'fc-resp-virus-12', topic: 'resp-virus', front: 'Beta-D-glucan in suspected PJP', back: 'Under 80 pg/mL makes PJP unlikely. A high value supports it but is not specific.' },
];

const cRv: CaseFile[] = [
  {
    id: 'case-resp-virus-1', topic: 'resp-virus', title: 'Clear chest, blue lips', setting: 'Emergency department. A 41-year-old man, 70 kg, with 3 weeks of dry cough, fever and breathlessness on stairs. He has lost 8 kg.',
    steps: [
      { prompt: 'The chest is clear on auscultation. What single bedside test tells you most?', data: [{ label: 'Temperature', value: '38.1 °C', flag: 'high' }, { label: 'RR', value: '26/min', flag: 'high' }, { label: 'SpO₂ at rest', value: '93%', flag: 'low' }, { label: 'Mouth', value: 'oral thrush' }, { label: 'X-ray', value: 'faint perihilar haze' }],
        choices: [
          { text: 'Peak expiratory flow before and after albuterol', feedback: 'Nothing here suggests airflow obstruction.' },
          { text: 'A one-minute walk with an oximeter', correct: true, feedback: 'He drops to 84%. Exertional desaturation with a quiet chest and thrush points to Pneumocystis and undiagnosed HIV.' },
          { text: 'Tuberculin skin test', feedback: 'TB belongs on the list, but this takes 48 h, is unreliable in advanced HIV, and does not explain a clear chest with desaturation.' },
        ] },
      { prompt: 'The HIV test is positive and LDH is 610 U/L. How do you prove the diagnosis?', choices: [
        { text: 'Expectorated sputum for Gram stain and culture', feedback: 'Pneumocystis does not grow in routine culture, and expectorated sputum has a poor yield.' },
        { text: 'Beta-D-glucan alone', feedback: 'A value under 80 pg/mL makes PJP unlikely. A high one is not specific, and other fungi raise it.' },
        { text: 'Induced sputum, then BAL if it is negative', correct: true, feedback: 'BAL finds 90 to 99%. Induced sputum ranges widely, so a negative one needs a BAL. Treatment does not have to wait: organisms persist for days.' },
      ] },
      { prompt: 'Room-air gas: PaO₂ 62, PaCO₂ 32 mmHg. Which treatment do you start?', data: [{ label: 'PaO₂', value: '62 mmHg', flag: 'low' }, { label: 'A-a gradient', value: '48 mmHg', flag: 'high' }], choices: [
        { text: 'TMP-SMX 350 mg of TMP IV every 8 h plus prednisone 40 mg twice daily', correct: true, feedback: '15 mg/kg/day x 70 kg is 1,050 mg/day of TMP, or 350 mg every 8 h. Both steroid doors are open: PaO₂ under 70 and A-a over 35.' },
        { text: 'TMP-SMX one double-strength tablet daily', feedback: 'That is the prophylaxis dose: 160 mg of TMP, about one-seventh of what he needs.' },
        { text: 'TMP-SMX 350 mg of TMP IV every 8 h, with prednisone only if he worsens by day 3', feedback: 'Steroids work when started within 72 h, before the inflammatory dip of days 3 to 5.' },
        { text: 'Atovaquone 750 mg by mouth twice daily for 21 days', feedback: 'Atovaquone is for mild disease in patients who cannot take TMP-SMX. An A-a gradient of 45 or more is severe.' },
      ] },
      { prompt: 'Day 3: FiO₂ has gone from 0.30 to 0.40. He is otherwise steady. What now?', choices: [
        { text: 'Switch to pentamidine: TMP-SMX has failed', feedback: 'Too early. Judge failure after 4 to 8 days of treatment.' },
        { text: 'Continue, repeat the X-ray, and look for pneumothorax', correct: true, feedback: 'A small early dip can happen, less often with steroids. Look for the complication PJP is known for: pneumothorax.' },
        { text: 'Double the TMP-SMX dose', feedback: 'More drug adds hyperkalemia, marrow and kidney toxicity, with no gain.' },
      ] },
      { prompt: 'Day 10: on room air. When does he start HIV treatment, and what follows day 21?', choices: [
        { text: 'After the 21 days are over; then no further antibiotic is needed', feedback: 'Delay costs lives, and stopping without prophylaxis with a CD4 under 200 invites relapse.' },
        { text: 'In 3 months, once the CD4 count is over 200', feedback: 'The CD4 count rises because of HIV treatment. Waiting for it makes no sense.' },
        { text: 'Within 2 weeks of PJP treatment; then daily TMP-SMX', correct: true, feedback: 'Start antiretroviral therapy within 2 weeks. After day 21, prophylaxis continues until CD4 is 200 or more for over 3 months.' },
      ] },
    ],
    takeaway: 'Thrush, a quiet chest and exertional desaturation: think PJP. Dose TMP by weight, use both steroid doors, expect a dip by day 3 to 5, and start HIV treatment within 2 weeks.', src: ['pn-pjp-oi'],
  },
  {
    id: 'case-resp-virus-2', topic: 'resp-virus', title: 'Better, then much worse', setting: 'Pediatric clinic, then the emergency department, February. A 7-year-old boy, 24 kg, with moderate asthma.',
    steps: [
      { prompt: 'He has 20 hours of fever, cough and muscle aches. His sister has influenza A. SpO₂ is 97%. What do you prescribe?', data: [{ label: 'Temperature', value: '39.4 °C', flag: 'high' }, { label: 'RR', value: '24/min' }, { label: 'Wheeze', value: 'none' }], choices: [
        { text: 'Oseltamivir 45 mg twice daily for 5 days', feedback: 'At 24 kg he is just over the 23 kg line, so the 45 mg band underdoses him.' },
        { text: 'Zanamivir 10 mg inhaled twice daily for 5 days', feedback: 'Licensed from 7 years, but inhaled zanamivir can cause bronchospasm. Avoid it in asthma.' },
        { text: 'Oseltamivir 60 mg twice daily for 5 days', correct: true, feedback: 'The band over 23 to 40 kg gets 60 mg. Asthma puts him at higher risk, so treat now without waiting for a test.' },
        { text: 'Antipyretics and fluids, no antiviral', feedback: 'Reasonable for a healthy child. Asthma is a higher-risk condition, and he is well inside 48 hours.' },
      ] },
      { prompt: 'His 3-week-old sister sleeps in the same room and is well. Should she have oseltamivir prophylaxis?', choices: [
        { text: 'No: observe closely, and treat at once if she has symptoms', correct: true, feedback: 'Prophylaxis is not recommended under 3 months unless the situation is critical. Any fever at this age needs same-day assessment.' },
        { text: 'Yes: 3 mg/kg once daily for 7 days', feedback: 'That is the schedule from 3 months of age.' },
        { text: 'Yes: baloxavir 2 mg/kg once', feedback: 'Baloxavir is for children of 5 years and over.' },
      ] },
      { prompt: 'Day 3 he was playing again. On day 6 he is brought in drowsy, with high fever. What is happening?', data: [{ label: 'Temperature', value: '40.1 °C', flag: 'high' }, { label: 'SpO₂', value: '86%', flag: 'low' }, { label: 'BP', value: '74/38 mmHg', flag: 'low' }, { label: 'X-ray', value: 'multilobar, pneumatoceles' }], choices: [
        { text: 'Oseltamivir resistance', feedback: 'Resistant virus prolongs shedding. It does not cause shock and pneumatoceles after recovery.' },
        { text: 'S. aureus pneumonia after influenza', correct: true, feedback: 'Improvement followed by collapse is the pattern of bacterial superinfection, and pneumatoceles point to S. aureus.' },
        { text: 'An asthma exacerbation from the virus', feedback: 'Asthma does not explain a temperature of 40 °C, hypotension or pneumatoceles.' },
      ] },
      { prompt: 'After oxygen, fluids and cultures, which antibiotics do you give?', choices: [
        { text: 'Ampicillin 1,200 mg every 6 hours', feedback: 'Ampicillin fails against nearly all S. aureus.' },
        { text: 'Azithromycin 240 mg, then 120 mg daily', feedback: 'Useful for Mycoplasma, not for staphylococcal shock.' },
        { text: 'Ceftriaxone plus vancomycin 360 to 480 mg every 6 hours', correct: true, feedback: '24 kg x 60 to 80 mg/kg/day is 1,440 to 1,920 mg/day in 4 doses. Ceftriaxone covers pneumococcus and H. influenzae.' },
      ] },
      { prompt: 'Should he also have corticosteroids for the influenza pneumonia?', choices: [
        { text: 'Yes: hydrocortisone, as in CAPE COD', feedback: 'CAPE COD enrolled adults and excluded influenza.' },
        { text: 'No, unless asthma or refractory shock needs them', correct: true, feedback: 'IDSA and WHO advise against steroids for influenza itself. Another indication, such as an asthma attack, still counts.' },
        { text: 'Yes: dexamethasone 6 mg, as in COVID-19', feedback: 'RECOVERY tested COVID-19 in adults. The result does not carry over to influenza.' },
      ] },
    ],
    takeaway: 'Dose by weight band, treat high-risk children early, and read a second fever after influenza as staphylococcus until cultures say otherwise.', src: ['pn-cdcflu', 'pn-idsaflu', 'pn-pids2011', 'pn-vanc2020', 'pn-capecod'],
  },
];

export const DOMAIN: Domain = {
  sources,
  topics: [tCap, tHv, tRv],
  questions: [...qCap, ...qHv, ...qRv],
  flashcards: [...fCap, ...fHv, ...fRv],
  cases: [...cCap, ...cHv, ...cRv],
  notConfirmed: [
    'CURB-65 mortality for scores 0 to 4 comes from two later papers that reprint the Lim 2003 derivation cohort; score 5 comes from the abstract. The original table could not be opened, and the abstract prints different figures (3.2% for score 1 and 3% for score 2, which looks like a misprint).',
    'PSI point values and the class IV and V mortality come from reprinted tables, not from the full 1997 paper.',
    'The spectrum map in the CAP regimen tool is a teaching summary of usual activity. It is not taken from one source and does not replace a local antibiogram.',
    'REMAP-CAP oseltamivir results (17 December 2026) were read in a news report and the trial explainer, not in the full Lancet paper.',
    'IDSA 2026 guidance on difficult-to-treat Pseudomonas and carbapenem-resistant Acinetobacter was read through a published summary.',
    'The FDA approval of ensitrelvir (Xocova) for post-exposure prevention was read in a news report. The label was not opened.',
    'The trials CAPE COD, PTC, SCOUT-CAP, CAP-IT, AMIKINHAL, PROPHY-VAP, RECOVERY, PINETREE, EPIC-HR, SCORPIO-PEP and PIC were read as abstracts or summaries.',
    'No IDSA/PIDS document gives antibiotic doses for childhood pneumonia newer than 2011: the 2026 update covers effusion and empyema only.',
    'Links between X-ray pattern and organism in the chest X-ray tool are standard teaching without one primary source: no pattern names the organism.',
    'The month shading in the season map and the virus and inflammation curves in the COVID-19 tool are schematic drawings.',
  ],
};
