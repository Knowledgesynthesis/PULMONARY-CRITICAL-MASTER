import type { SelfTest } from './types';

/* Pure functions for the pneumonia and respiratory-virus tools. Rules and numbers: see verified-pna.md. */

const clamp = (v: number, a: number, b: number) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : a);
export const round = (v: number, d = 0) => { const k = 10 ** d; return Math.round(v * k) / k; };

/* ═════════════ CAP severity: CURB-65, PSI, 2007 IDSA/ATS */
export interface CapPatient {
  age: number; female: boolean; nursingHome: boolean;
  cancer: boolean; liver: boolean; hf: boolean; stroke: boolean; renal: boolean;
  confusion: boolean; rr: number; sbp: number; dbp: number; temp: number; hr: number;
  ph: number; bun: number; na: number; glucose: number; hct: number; pao2: number; fio2: number;
  effusion: boolean; multilobar: boolean; wbc: number; plt: number; fluids: boolean; vaso: boolean; vent: boolean;
}
export interface ScoreItem { label: string; pts: number; on: boolean }

/* Lim 2003, derivation cohort (718 patients). The abstract prints other figures (3.2% and a misprinted 3% for scores 1 and 2). */
export const CURB_MORT = [0.7, 2.1, 9.2, 14.5, 40, 57];
export function curb65(p: Pick<CapPatient, 'confusion' | 'bun' | 'rr' | 'sbp' | 'dbp' | 'age'>) {
  const items: ScoreItem[] = [
    { label: 'Confusion (new)', pts: 1, on: p.confusion },
    { label: 'Urea >7 mmol/L (BUN >19 mg/dL)', pts: 1, on: p.bun > 19 },
    { label: 'Respiratory rate ≥30/min', pts: 1, on: p.rr >= 30 },
    { label: 'BP: systolic <90 or diastolic ≤60 mmHg', pts: 1, on: p.sbp < 90 || p.dbp <= 60 },
    { label: 'Age ≥65 years', pts: 1, on: p.age >= 65 },
  ];
  const total = items.reduce((s, i) => s + (i.on ? i.pts : 0), 0);
  return { items, total, mort: CURB_MORT[total] };
}

export const PSI_MORT = ['0.1 to 0.4%', '0.6 to 0.7%', '0.9 to 2.8%', '8.2 to 9.3%', '27.0 to 31.1%'];
export function psi(p: CapPatient) {
  const items: ScoreItem[] = [
    { label: p.female ? `Age ${p.age} minus 10 (female)` : `Age ${p.age} (male)`, pts: Math.max(0, p.female ? p.age - 10 : p.age), on: true },
    { label: 'Nursing home resident', pts: 10, on: p.nursingHome },
    { label: 'Neoplastic disease', pts: 30, on: p.cancer },
    { label: 'Liver disease', pts: 20, on: p.liver },
    { label: 'Heart failure', pts: 10, on: p.hf },
    { label: 'Cerebrovascular disease', pts: 10, on: p.stroke },
    { label: 'Renal disease', pts: 10, on: p.renal },
    { label: 'Altered mental status', pts: 20, on: p.confusion },
    { label: 'Respiratory rate ≥30/min', pts: 20, on: p.rr >= 30 },
    { label: 'Systolic BP <90 mmHg', pts: 20, on: p.sbp < 90 },
    { label: 'Temperature <35 or ≥40 °C', pts: 15, on: p.temp < 35 || p.temp >= 40 },
    { label: 'Pulse ≥125/min', pts: 10, on: p.hr >= 125 },
    { label: 'Arterial pH <7.35', pts: 30, on: p.ph < 7.35 },
    { label: 'BUN ≥30 mg/dL', pts: 20, on: p.bun >= 30 },
    { label: 'Sodium <130 mmol/L', pts: 20, on: p.na < 130 },
    { label: 'Glucose ≥250 mg/dL', pts: 10, on: p.glucose >= 250 },
    { label: 'Hematocrit <30%', pts: 10, on: p.hct < 30 },
    { label: 'PaO₂ <60 mmHg', pts: 10, on: p.pao2 < 60 },
    { label: 'Pleural effusion', pts: 10, on: p.effusion },
  ];
  const total = items.reduce((s, i) => s + (i.on ? i.pts : 0), 0);
  /* Step 1: class I needs age ≤50, no listed illness and none of the five vital-sign flags. */
  const classOne = p.age <= 50 && !p.cancer && !p.liver && !p.hf && !p.stroke && !p.renal && !p.confusion
    && p.rr < 30 && p.sbp >= 90 && p.temp >= 35 && p.temp < 40 && p.hr < 125;
  const cls = classOne ? 1 : total <= 70 ? 2 : total <= 90 ? 3 : total <= 130 ? 4 : 5;
  return { items, total, cls, classOne, mort: PSI_MORT[cls - 1] };
}

export function severe2007(p: CapPatient) {
  const fio2 = clamp(p.fio2, 0.21, 1);
  const pf = p.pao2 / fio2;
  const major: ScoreItem[] = [
    { label: 'Septic shock needing vasopressors', pts: 1, on: p.vaso },
    { label: 'Respiratory failure needing mechanical ventilation', pts: 1, on: p.vent },
  ];
  const minor: ScoreItem[] = [
    { label: 'Respiratory rate ≥30/min', pts: 1, on: p.rr >= 30 },
    { label: `PaO₂/FiO₂ ≤250 (now ${Math.round(pf)})`, pts: 1, on: pf <= 250 },
    { label: 'Multilobar infiltrates', pts: 1, on: p.multilobar },
    { label: 'Confusion or disorientation', pts: 1, on: p.confusion },
    { label: 'BUN ≥20 mg/dL', pts: 1, on: p.bun >= 20 },
    { label: 'WBC <4,000/µL from infection', pts: 1, on: p.wbc < 4 },
    { label: 'Platelets <100,000/µL', pts: 1, on: p.plt < 100 },
    { label: 'Core temperature <36 °C', pts: 1, on: p.temp < 36 },
    { label: 'Hypotension needing aggressive fluids', pts: 1, on: p.fluids },
  ];
  const nMaj = major.filter((m) => m.on).length;
  const nMin = minor.filter((m) => m.on).length;
  return { major, minor, nMaj, nMin, pf, severe: nMaj >= 1 || nMin >= 3 };
}

/* ═════════════ Empiric regimens for CAP */
export const BUGS = [
  { id: 'spn', name: 'S. pneumoniae' },
  { id: 'hin', name: 'H. influenzae, Moraxella' },
  { id: 'atyp', name: 'Mycoplasma, Chlamydia' },
  { id: 'leg', name: 'Legionella' },
  { id: 'mssa', name: 'MSSA' },
  { id: 'mrsa', name: 'MRSA' },
  { id: 'ent', name: 'Enteric gram-negatives' },
  { id: 'psa', name: 'Pseudomonas' },
  { id: 'ana', name: 'Oral anaerobes' },
] as const;
export type Bug = (typeof BUGS)[number]['id'];
type Cover = 0 | 1 | 2;
/* Usual activity: 2 reliable, 1 partial or resistance common, 0 none. A teaching summary, not an antibiogram. */
const SPEC: Record<string, Partial<Record<Bug, Cover>>> = {
  amox: { spn: 2, hin: 1, ana: 1 },
  amoxclav: { spn: 2, hin: 2, mssa: 2, ent: 1, ana: 2 },
  ampsulb: { spn: 2, hin: 2, mssa: 2, ent: 1, ana: 2 },
  amp: { spn: 2, hin: 1, ana: 1 },
  cefpod: { spn: 2, hin: 2, mssa: 1, ent: 1 },
  ctx: { spn: 2, hin: 2, mssa: 1, ent: 2, ana: 1 },
  doxy: { spn: 1, hin: 2, atyp: 2, leg: 1, mssa: 1, mrsa: 1 },
  azi: { spn: 1, hin: 1, atyp: 2, leg: 2 },
  levo: { spn: 2, hin: 2, atyp: 2, leg: 2, mssa: 1, ent: 1, psa: 1 },
  moxi: { spn: 2, hin: 2, atyp: 2, leg: 2, mssa: 1, ent: 1, ana: 1 },
  piptazo: { spn: 2, hin: 2, mssa: 2, ent: 2, psa: 2, ana: 2 },
  cefepime: { spn: 2, hin: 2, mssa: 2, ent: 2, psa: 2 },
  mero: { spn: 2, hin: 2, mssa: 2, ent: 2, psa: 2, ana: 2 },
  aztreo: { hin: 2, ent: 2, psa: 2 },
  vanc: { spn: 2, mssa: 1, mrsa: 2 },
  linez: { spn: 2, mssa: 2, mrsa: 2 },
  clinda: { spn: 1, mssa: 1, mrsa: 1, ana: 2 },
};
export interface Drug { key: string; name: string; dose: string; why: string }
export type Setting = 'outpt' | 'ward' | 'severe';
export type Risk = 'none' | 'hosp' | 'prior';
export interface CapIn {
  who: 'adult' | 'child'; setting: Setting; comorbid: boolean; mrsa: Risk; psa: Risk;
  allergy: 'none' | 'mild' | 'severe'; qt: boolean; macrolideLow: boolean;
  weight: number; ageY: number; immunized: boolean; atypical: boolean;
}
export interface Regimen { title: string; drugs: Drug[]; alt: string[]; notes: string[]; tests: string[]; duration: string; minDays: number }

const D = {
  amox: (): Drug => ({ key: 'amox', name: 'Amoxicillin', dose: '1 g PO three times daily', why: 'High dose for pneumococcus; works in outpatients although it does not reach atypicals.' }),
  doxy: (why: string): Drug => ({ key: 'doxy', name: 'Doxycycline', dose: '100 mg PO or IV twice daily', why }),
  azi: (why: string): Drug => ({ key: 'azi', name: 'Azithromycin', dose: '500 mg day 1, then 250 mg daily PO', why }),
  aziIv: (why: string): Drug => ({ key: 'azi', name: 'Azithromycin', dose: '500 mg IV or PO daily', why }),
  amoxclav: (): Drug => ({ key: 'amoxclav', name: 'Amoxicillin-clavulanate', dose: '875/125 mg PO twice daily (or 500/125 mg three times daily, or 2,000/125 mg twice daily)', why: 'Adds beta-lactamase producers (H. influenzae, Moraxella, MSSA) that matter more with comorbidity.' }),
  cefpod: (): Drug => ({ key: 'cefpod', name: 'Cefpodoxime', dose: '200 mg PO twice daily (or cefuroxime 500 mg twice daily)', why: 'Cephalosporin partner that avoids amoxicillin after a mild penicillin rash.' }),
  ctx: (): Drug => ({ key: 'ctx', name: 'Ceftriaxone', dose: '1 to 2 g IV daily', why: 'Pneumococcus, H. influenzae and most enteric gram-negatives.' }),
  levo: (why: string): Drug => ({ key: 'levo', name: 'Levofloxacin', dose: '750 mg PO or IV daily (or moxifloxacin 400 mg daily)', why }),
  vanc: (): Drug => ({ key: 'vanc', name: 'Vancomycin', dose: '15 mg/kg IV every 12 h, adjusted to levels (or linezolid 600 mg every 12 h)', why: 'MRSA cover. Stop it if the nasal PCR and cultures are negative.' }),
};

export function capRegimen(i: CapIn): Regimen {
  if (i.who === 'child') return childRegimen(i);
  const notes: string[] = [];
  const tests: string[] = [];
  const alt: string[] = [];
  const drugs: Drug[] = [];
  const severeAllergy = i.allergy === 'severe';
  const mild = i.allergy === 'mild';
  let title = '';

  if (i.setting === 'outpt') {
    tests.push('Viral test (influenza and SARS-CoV-2 when they circulate). No routine sputum or blood cultures.');
    const riskBug = i.mrsa !== 'none' || i.psa !== 'none';
    if (!i.comorbid && !riskBug) {
      title = 'Outpatient, no comorbidity';
      if (i.allergy === 'none') {
        drugs.push(D.amox());
        alt.push('Doxycycline 100 mg twice daily.');
        if (i.macrolideLow && !i.qt) alt.push('Azithromycin or clarithromycin, because local pneumococcal macrolide resistance is under 25%.');
      } else {
        drugs.push(D.doxy('Avoids the beta-lactam and covers pneumococcus and atypicals without QT prolongation.'));
        if (i.macrolideLow && !i.qt) alt.push('Azithromycin 500 mg then 250 mg daily (local macrolide resistance under 25%).');
      }
      if (!i.macrolideLow) notes.push('Macrolide alone is out: use it only where pneumococcal resistance is under 25%. US resistance exceeds 30%.');
      notes.push('Viral test positive and no comorbidity: ATS 2025 suggests no antibiotics.');
    } else {
      title = i.comorbid ? 'Outpatient with comorbidity' : 'Outpatient with resistance risk';
      const partner = i.qt ? D.doxy('Atypical cover without QT prolongation.') : D.azi('Atypical and Legionella cover.');
      if (severeAllergy) {
        if (i.qt) {
          drugs.push(D.doxy('Only listed class left, but doxycycline alone is not a listed regimen for comorbid patients.'));
          notes.push('No standard regimen fits a severe beta-lactam allergy plus a long QT. Get an allergy review (a cephalosporin with a different side chain is often possible) or specialist advice.');
        } else drugs.push(D.levo('One drug covers pneumococcus, H. influenzae and atypicals when beta-lactams are out.'));
      } else {
        drugs.push(mild ? D.cefpod() : D.amoxclav(), partner);
        if (!i.qt) alt.push('Levofloxacin 750 mg or moxifloxacin 400 mg daily alone (tendon, aortic, glucose and C. difficile risks).');
      }
      if (riskBug) notes.push('Prior MRSA or Pseudomonas, or hospital stay with IV antibiotics in 90 days, is uncommon in outpatients: send cultures and reconsider the site of care.');
      notes.push('Viral test positive with comorbidity: ATS 2025 still suggests antibiotics.');
    }
  } else {
    const sev = i.setting === 'severe';
    title = sev ? 'Inpatient, severe CAP' : 'Inpatient, nonsevere CAP';
    const coverMrsa = i.mrsa === 'prior' || (sev && i.mrsa === 'hosp');
    const coverPsa = i.psa === 'prior' || (sev && i.psa === 'hosp');
    const atyp = i.qt ? D.doxy('Third-line partner when macrolides and fluoroquinolones are out (long QT).') : D.aziIv(sev ? 'Macrolide partner: preferred over a fluoroquinolone in the 2023 European severe CAP guideline.' : 'Atypical and Legionella cover.');
    if (severeAllergy) {
      if (coverPsa) {
        drugs.push({ key: 'aztreo', name: 'Aztreonam', dose: '2 g IV every 8 h', why: 'Antipseudomonal beta-lactam usually tolerated in severe penicillin allergy (not if the reaction was to ceftazidime).' });
      }
      drugs.push(D.levo('Covers pneumococcus and atypicals without a penicillin or cephalosporin.'));
      notes.push(sev ? 'Severe CAP needs a beta-lactam partner in the 2019 guideline, so settle the allergy history fast and involve infectious diseases.' : 'A respiratory fluoroquinolone alone is a listed regimen for nonsevere inpatients.');
      if (i.qt) notes.push('Long QT: correct K⁺ and Mg²⁺ and repeat the ECG. If the allergy label can be removed, ceftriaxone plus doxycycline avoids the QT problem.');
    } else {
      if (coverPsa) {
        drugs.push(mild
          ? { key: 'cefepime', name: 'Cefepime', dose: '2 g IV every 8 h', why: 'Replaces ceftriaxone: adds Pseudomonas and still covers pneumococcus.' }
          : { key: 'piptazo', name: 'Piperacillin-tazobactam', dose: '4.5 g IV every 6 h (or cefepime 2 g every 8 h, or meropenem 1 g every 8 h)', why: 'Replaces ceftriaxone: adds Pseudomonas and still covers pneumococcus.' });
      } else drugs.push(D.ctx());
      drugs.push(atyp);
      if (!sev && !i.qt && !coverPsa) alt.push('Levofloxacin 750 mg or moxifloxacin 400 mg daily alone.');
      if (sev && !i.qt) alt.push('Beta-lactam plus a respiratory fluoroquinolone. Never a fluoroquinolone alone in severe CAP.');
      if (!coverPsa && !mild) alt.push('Ampicillin-sulbactam 1.5 to 3 g every 6 h, cefotaxime 1 to 2 g every 8 h or ceftaroline 600 mg every 12 h instead of ceftriaxone.');
    }
    if (coverMrsa) drugs.push(D.vanc());
    if (!coverMrsa && i.mrsa === 'hosp') notes.push('MRSA risk is only a recent hospital stay with IV antibiotics and the CAP is nonsevere: send cultures and a nasal PCR, and hold vancomycin unless one is positive.');
    if (!coverPsa && i.psa === 'hosp') notes.push('Pseudomonas risk is only a recent hospital stay with IV antibiotics and the CAP is nonsevere: culture first, and add antipseudomonal cover only if it grows.');
    tests.push(sev || coverMrsa || coverPsa || i.mrsa !== 'none' || i.psa !== 'none' ? 'Blood and sputum cultures before antibiotics (severe CAP or MRSA/Pseudomonas risk).' : 'No routine blood cultures: not severe and no MRSA or Pseudomonas risk.');
    if (sev) tests.push('Legionella and pneumococcal urinary antigens, plus a lower respiratory sample.');
    if (i.mrsa !== 'none') tests.push('MRSA nasal PCR: a negative result lets you stop or withhold vancomycin.');
    tests.push('Influenza and SARS-CoV-2 molecular tests when they circulate.');
    if (sev) notes.push('Start hydrocortisone 200 mg/day IV within 24 h of severe CAP (ATS 2025 suggests a corticosteroid) unless influenza is the cause.');
    else notes.push('No corticosteroids for nonsevere CAP (ATS 2025, strong).');
    notes.push('Do not add metronidazole or clindamycin for suspected aspiration unless there is an abscess or empyema.');
  }
  const sevDur = i.setting === 'severe';
  return {
    title, drugs, alt, notes, tests,
    duration: sevDur ? '5 days or more, and only stop once stable' : 'Stop at 3 to 4 days if clinically stable (minimum 3 days)',
    minDays: sevDur ? 5 : 3,
  };
}

export function childDose(weight: number, mgKgDay: number, doses: number, maxDay: number) {
  const w = clamp(weight, 3, 100);
  const raw = w * mgKgDay;
  const day = Math.min(raw, maxDay);
  return { day: Math.round(day), each: Math.round(day / doses), capped: raw > maxDay };
}

function childRegimen(i: CapIn): Regimen {
  const w = clamp(i.weight, 3, 100);
  const notes: string[] = [];
  const tests: string[] = [];
  const alt: string[] = [];
  const drugs: Drug[] = [];
  const aziD1 = Math.min(500, Math.round(w * 10));
  const aziD2 = Math.min(250, Math.round(w * 5));
  const azi: Drug = { key: 'azi', name: 'Azithromycin', dose: `${aziD1} mg day 1 (10 mg/kg, max 500), then ${aziD2} mg daily days 2 to 5 (5 mg/kg, max 250)`, why: 'Mycoplasma is found in 19% of hospitalized children aged 5 and over, 3% of younger ones.' };
  if (i.setting === 'outpt') {
    const a = childDose(w, 90, 2, 4000);
    if (i.allergy === 'severe') {
      drugs.push({ key: 'clinda', name: 'Clindamycin or levofloxacin', dose: 'Dose with pharmacy (specialist choice)', why: 'Serious amoxicillin allergy: options in the 2011 guideline are clindamycin or a macrolide if susceptible, linezolid or levofloxacin.' });
      notes.push('Refer for allergy testing: most penicillin labels in children can be removed.');
    } else if (i.allergy === 'mild') {
      drugs.push({ key: 'cefpod', name: 'Oral cephalosporin', dose: 'Cefpodoxime, cefprozil or cefuroxime at label dose, or a supervised amoxicillin challenge', why: 'Nonserious amoxicillin reaction.' });
    } else {
      drugs.push({ key: 'amox', name: 'Amoxicillin', dose: `${a.each} mg PO twice daily (90 mg/kg/day = ${a.day} mg/day${a.capped ? ', capped at 4 g' : ''})`, why: 'Pneumococcus is the main treatable bacterial cause at every age.' });
      alt.push('UK trial and NICE use lower amoxicillin doses: CAP-IT found 35 to 50 mg/kg/day no worse than 70 to 90.');
    }
    if (i.atypical) drugs.push(azi);
    else if (i.ageY >= 5) alt.push(`Add azithromycin (${aziD1} mg, then ${aziD2} mg daily) if you cannot tell bacterial from atypical pneumonia at this age.`);
    if (i.ageY < 5) notes.push('Most preschool pneumonia is viral: antibiotics are not routine when the picture is viral.');
    notes.push('No routine chest X-ray if well enough to go home. Image for hypoxemia, marked distress, or no better at 48 to 72 h.');
    tests.push('Pulse oximetry in every child. Test for influenza and SARS-CoV-2 when they circulate.');
  } else {
    const full = i.immunized && i.setting === 'ward';
    if (i.allergy === 'severe') {
      drugs.push({ key: 'levo', name: 'Levofloxacin', dose: 'Weight-based, with infectious diseases advice', why: 'Listed alternative when beta-lactams cannot be used.' });
    } else if (full && i.allergy === 'none') {
      const lo = childDose(w, 150, 4, 8000); const hi = childDose(w, 200, 4, 8000);
      drugs.push({ key: 'amp', name: 'Ampicillin', dose: lo.each === hi.each ? `${lo.each} mg IV every 6 h (150 to 200 mg/kg/day, capped at 2 g per dose)` : `${lo.each} to ${hi.each} mg IV every 6 h (150 to 200 mg/kg/day)`, why: 'Fully immunized child, low local penicillin resistance, not life-threatening.' });
      alt.push('Penicillin G 200,000 to 250,000 U/kg/day.');
    } else {
      const lo = childDose(w, 50, 1, 2000); const hi = childDose(w, 100, 1, 2000);
      drugs.push({ key: 'ctx', name: 'Ceftriaxone', dose: lo.day === hi.day ? `${lo.day} mg/day IV (50 to 100 mg/kg/day, capped at 2 g)` : `${lo.day} to ${hi.day} mg/day IV (50 to 100 mg/kg/day, max 2 g)`, why: i.immunized ? 'Severe disease or penicillin allergy label: broader cover for H. influenzae and resistant pneumococcus.' : 'Not fully immunized: H. influenzae type b and resistant pneumococcus are back in play.' });
    }
    if (i.atypical) drugs.push(azi);
    if (i.mrsa !== 'none' || i.setting === 'severe') {
      const lo = childDose(w, 60, 4, 3600); const hi = childDose(w, 80, 4, 3600);
      drugs.push({ key: 'vanc', name: 'Vancomycin', dose: lo.each === hi.each ? `${lo.each} mg IV every 6 h (60 to 80 mg/kg/day, capped at 3.6 g/day), AUC-guided` : `${lo.each} to ${hi.each} mg IV every 6 h (60 to 80 mg/kg/day, max 3.6 g/day), AUC-guided`, why: i.mrsa !== 'none' ? 'Suspected community MRSA (necrosis, empyema, influenza coinfection). Clindamycin 40 mg/kg/day is the alternative.' : 'Life-threatening infection: cover S. aureus until cultures are back.' });
    }
    tests.push('Chest X-ray (two views), blood culture, viral PCR. Ultrasound if an effusion is seen.');
    notes.push('Admit for SpO₂ <90%, respiratory distress, age 3 to 6 months with likely bacterial pneumonia, or suspected MRSA. ICU if SpO₂ <92% on FiO₂ ≥0.50.');
    notes.push('Moderate effusion with distress, large, or purulent: chest tube ≤12 Fr plus tPA, not surgery first (IDSA/PIDS 2026).');
    if (i.setting === 'severe') notes.push('Corticosteroid evidence in severe CAP comes from adults. Do not extrapolate CAPE COD to children.');
  }
  return {
    title: i.setting === 'outpt' ? `Child ${w} kg, outpatient` : i.setting === 'ward' ? `Child ${w} kg, admitted` : `Child ${w} kg, severe`,
    drugs, alt, notes, tests,
    duration: i.setting === 'outpt' ? '5 days if improving (SCOUT-CAP); 3 days was noninferior in CAP-IT and is the NICE course' : i.setting === 'ward' ? 'About 5 days in total if improving and uncomplicated (trials are mostly outpatients and short stays)' : '10 days is the best-studied course (2011); shorten with a quick response. Empyema: 2 to 4 weeks',
    minDays: i.setting === 'severe' ? 10 : 5,
  };
}

/** Best cover per organism for a set of drug keys. */
export function coverage(keys: string[]): Record<Bug, Cover> {
  const out = {} as Record<Bug, Cover>;
  BUGS.forEach((b) => { out[b.id] = 0; });
  keys.forEach((k) => { const s = SPEC[k]; if (s) (Object.keys(s) as Bug[]).forEach((b) => { out[b] = Math.max(out[b], s[b] ?? 0) as Cover; }); });
  return out;
}
export const coverOf = (key: string, bug: Bug): Cover => (SPEC[key]?.[bug] ?? 0) as Cover;

/* ═════════════ Clinical stability by day */
export interface DayObs { temp: number; hr: number; rr: number; sbp: number; spo2: number; mental: boolean; oral: boolean }
export function stability(d: DayObs) {
  const items = [
    { label: 'Temperature ≤37.8 °C', ok: d.temp <= 37.8, val: `${d.temp.toFixed(1)} °C` },
    { label: 'Heart rate <100/min', ok: d.hr < 100, val: `${d.hr}/min` },
    { label: 'Respiratory rate <24/min', ok: d.rr < 24, val: `${d.rr}/min` },
    { label: 'Systolic BP ≥90 mmHg', ok: d.sbp >= 90, val: `${d.sbp} mmHg` },
    { label: 'SpO₂ ≥90% (or baseline O₂)', ok: d.spo2 >= 90, val: `${d.spo2}%` },
    { label: 'Normal mentation', ok: d.mental, val: d.mental ? 'clear' : 'confused' },
    { label: 'Able to eat', ok: d.oral, val: d.oral ? 'yes' : 'no' },
  ];
  return { items, stable: items.every((x) => x.ok) };
}
/** First day (1-based) that is stable and stays stable to the end of the data, and the stop day. */
export function stopDay(days: DayObs[], severe: boolean) {
  let first = 0;
  for (let k = days.length - 1; k >= 0; k -= 1) { if (stability(days[k]).stable) first = k + 1; else break; }
  const min = severe ? 5 : 3;
  return { firstStable: first, stop: first ? Math.max(first, min) : 0, min };
}

/* ═════════════ CAP, HAP, VAP by the clock (hours from admission) */
export type PnaType = 'CAP' | 'HAP' | 'vHAP' | 'VAP';
export function classifyPna(onset: number, intub: number | null) {
  const ventAtOnset = intub !== null && intub <= onset;
  const ventH = ventAtOnset ? onset - (intub as number) : 0;
  let type: PnaType;
  let rule: string;
  if (ventAtOnset && ventH > 48) {
    type = 'VAP';
    rule = `Onset is ${ventH} h after intubation (more than 48 h), so the tube owns it. The admission clock no longer decides.`;
  } else if (onset < 48) {
    type = 'CAP';
    rule = onset < 0
      ? `Symptoms began ${-onset} h before admission.`
      : `Onset is ${onset} h after admission, under 48 h, so it was incubating on arrival.`;
  } else {
    type = intub !== null ? 'vHAP' : 'HAP';
    rule = intub === null
      ? `Onset is ${onset} h after admission (48 h or more) with no ventilator.`
      : ventAtOnset
        ? `Onset is ${onset} h after admission but only ${ventH} h after intubation (48 h or less): still HAP, in a patient who is now ventilated.`
        : `HAP started at ${onset} h; intubation came later (at ${intub} h) because of it. That is ventilated HAP, not VAP.`;
  }
  return { type, rule, ventAtOnset, ventH };
}

/* ═════════════ Empiric HAP / VAP (IDSA/ATS 2016) */
export interface HapIn {
  kind: 'HAP' | 'VAP'; iv90: boolean; shock: boolean; ards: boolean; los5: boolean; rrt: boolean; ventForHap: boolean;
  mrsaKnown: boolean; mrsaPct: number; gnKnown: boolean; gnPct: number; allergy: boolean; aki: boolean; weight: number;
}
export function hapvap(i: HapIn) {
  const mrsaWhy: string[] = [];
  const twoWhy: string[] = [];
  const vap = i.kind === 'VAP';
  const mrsaCut = vap ? 10 : 20;
  if (i.iv90) { mrsaWhy.push('IV antibiotics in the past 90 days'); twoWhy.push('IV antibiotics in the past 90 days'); }
  if (vap) {
    if (i.shock) { mrsaWhy.push('septic shock at VAP onset'); twoWhy.push('septic shock at VAP onset'); }
    if (i.ards) { mrsaWhy.push('ARDS before VAP'); twoWhy.push('ARDS before VAP'); }
    if (i.los5) { mrsaWhy.push('5 or more days in hospital before VAP'); twoWhy.push('5 or more days in hospital before VAP'); }
    if (i.rrt) { mrsaWhy.push('acute renal replacement therapy before VAP'); twoWhy.push('acute renal replacement therapy before VAP'); }
    if (!i.gnKnown) twoWhy.push('local gram-negative susceptibilities unknown');
    else if (i.gnPct > 10) twoWhy.push(`${i.gnPct}% of local gram-negatives resist the planned single drug (threshold >10%)`);
  } else {
    const high: string[] = [];
    if (i.shock) high.push('septic shock (high mortality risk)');
    if (i.ventForHap) high.push('needs ventilatory support for HAP (high mortality risk)');
    high.forEach((h) => { mrsaWhy.push(h); twoWhy.push(h); });
  }
  if (!i.mrsaKnown) mrsaWhy.push('unit MRSA rate unknown');
  else if (i.mrsaPct > mrsaCut) mrsaWhy.push(`${i.mrsaPct}% of unit S. aureus isolates are MRSA (threshold ${vap ? '>10 to 20%' : '>20%'})`);
  const gray = vap && i.mrsaKnown && i.mrsaPct > 10 && i.mrsaPct <= 20 && mrsaWhy.length === 1;
  const mrsa = mrsaWhy.length > 0;
  const two = twoWhy.length > 0;
  const drugs: Drug[] = [];
  if (i.allergy) drugs.push({ key: 'aztreo', name: 'Aztreonam', dose: '2 g IV every 8 h', why: `Severe penicillin or cephalosporin allergy. It has no gram-positive activity${mrsa ? '' : ', so MSSA cover must be added'}.` });
  else drugs.push({ key: 'cefepime', name: 'Cefepime (or piperacillin-tazobactam)', dose: 'Cefepime 2 g IV every 8 h, or pip-tazo 4.5 g every 6 h, or meropenem 1 g every 8 h', why: 'Antipseudomonal beta-lactam that also covers MSSA.' });
  if (two) {
    drugs.push(i.aki
      ? { key: 'levo', name: 'Levofloxacin (renally dosed)', dose: '750 mg IV load, then adjust to creatinine clearance (ciprofloxacin 400 mg every 8 h is the other option)', why: 'Second class without aminoglycoside nephrotoxicity in acute kidney injury.' }
      : { key: 'amik', name: 'Amikacin (or ciprofloxacin)', dose: `Amikacin 15 to 20 mg/kg IV daily = ${Math.round(i.weight * 15).toLocaleString('en-US')} to ${Math.round(i.weight * 20).toLocaleString('en-US')} mg, or ciprofloxacin 400 mg every 8 h`, why: 'Second antipseudomonal from another class, for the first days only. Never an aminoglycoside alone.' });
  }
  if (mrsa) {
    drugs.push(i.aki
      ? { key: 'linez', name: 'Linezolid', dose: '600 mg IV every 12 h', why: 'MRSA cover without renal dosing or nephrotoxicity. Check platelets and serotonergic drugs.' }
      : { key: 'vanc', name: 'Vancomycin (or linezolid 600 mg every 12 h)', dose: `15 mg/kg IV every 8 to 12 h = ${(Math.round((i.weight * 15) / 50) * 50).toLocaleString('en-US')} mg; load 25 to 30 mg/kg if severe`, why: 'MRSA cover, dosed to AUC 400 to 600.' });
  } else if (i.allergy) {
    drugs.push({ key: 'msmssa', name: 'MSSA agent', dose: 'Vancomycin or linezolid until cultures are back', why: 'Aztreonam leaves staphylococci and streptococci uncovered.' });
  }
  return { mrsa, mrsaWhy, two, twoWhy, gray, drugs };
}

/** AUC24 = 24-hour dose / clearance. */
export const vancAuc = (doseMg: number, everyH: number, clLh: number) => (clLh > 0 && everyH > 0 ? (doseMg * (24 / everyH)) / clLh : 0);
/** Loading dose, capped at 3,000 mg. */
export const vancLoad = (kg: number, mgkg: number) => Math.min(3000, kg * mgkg);

/* ═════════════ CDC NHSN ventilator-associated events (January 2026) */
export interface VaeIn { peep: number[]; fio2: number[]; tempWbc: boolean; abx4: boolean; crit: 0 | 1 | 2 | 3 }
export function vae(i: VaeIn) {
  const p = i.peep.map((v) => Math.max(5, v));
  const f = i.fio2;
  const n = Math.min(p.length, f.length);
  const hit = (a: number[], delta: number) => {
    for (let d = 2; d < n - 1; d += 1) {
      const base = a[d - 2];
      if (a[d - 1] <= base + 1e-9 && a[d] >= base + delta - 1e-9 && a[d + 1] >= base + delta - 1e-9) return d;
    }
    return -1;
  };
  const dp = hit(p, 3);
  const df = hit(f, 20);
  const cands = [dp, df].filter((x) => x >= 0);
  const day = cands.length ? Math.min(...cands) : -1;
  const by = day < 0 ? null : dp === day && df === day ? 'PEEP and FiO₂' : dp === day ? 'PEEP' : 'FiO₂';
  const vac = day >= 0;
  const ivac = vac && i.tempWbc && i.abx4;
  const pvap = ivac && i.crit > 0;
  const tier: 'none' | 'VAC' | 'IVAC' | 'PVAP' = pvap ? 'PVAP' : ivac ? 'IVAC' : vac ? 'VAC' : 'none';
  return { tier, day: day + 1, by, vac, ivac, pvap, eff: p };
}

/* ═════════════ Antivirals */
export interface OseltIn { ageMo: number; weight: number; crcl: number }
export function oseltamivir({ ageMo, weight, crcl }: OseltIn) {
  const w = clamp(weight, 1.5, 250);
  if (ageMo < 12) {
    const mg = round(w * 3, 1);
    return { mg, text: `${mg} mg twice daily (3 mg/kg) for 5 days`, band: 'Under 1 year: 3 mg/kg per dose', prophy: ageMo >= 3 ? `${mg} mg once daily for 7 days` : 'Not recommended under 3 months unless the situation is critical' };
  }
  const mg = w <= 15 ? 30 : w <= 23 ? 45 : w <= 40 ? 60 : 75;
  const band = w <= 15 ? '≤15 kg' : w <= 23 ? '>15 to 23 kg' : w <= 40 ? '>23 to 40 kg' : '>40 kg or adult';
  if (mg === 75 && crcl <= 60) {
    if (crcl > 30) return { mg: 30, text: '30 mg twice daily for 5 days (CrCl 31 to 60)', band, prophy: 'Reduce for kidney function (CDC dosing table)' };
    if (crcl > 10) return { mg: 30, text: '30 mg once daily for 5 days (CrCl 11 to 30)', band, prophy: 'Reduce for kidney function (CDC dosing table)' };
    return { mg: 30, text: '30 mg after each hemodialysis session, up to 5 days. Not recommended in kidney failure without dialysis', band, prophy: 'Specialist advice' };
  }
  return { mg, text: `${mg} mg twice daily for 5 days`, band, prophy: `${mg} mg once daily for 7 days` };
}
export function baloxavir(ageY: number, weight: number) {
  if (ageY < 5) return { mg: 0, text: 'Not for children under 5 years' };
  if (weight < 20) { const mg = round(weight * 2, 0); return { mg, text: `${mg} mg once (2 mg/kg, suspension; not marketed in the US now)` }; }
  return weight < 80 ? { mg: 40, text: '40 mg once' } : { mg: 80, text: '80 mg once' };
}
export function paxlovid(egfr: number) {
  if (egfr >= 60) return '300 mg nirmatrelvir + 100 mg ritonavir twice daily for 5 days';
  if (egfr >= 30) return '150 mg nirmatrelvir + 100 mg ritonavir twice daily for 5 days';
  return 'Day 1: 300 mg/100 mg once. Days 2 to 5: 150 mg/100 mg once daily (after hemodialysis on dialysis days)';
}

/* ═════════════ Pneumocystis */
export const aaGradient = (pao2: number, paco2: number, fio2 = 0.21) => fio2 * (760 - 47) - paco2 / 0.8 - pao2;
export function pjp(i: { hiv: boolean; pao2: number; paco2: number; weight: number; mgkg: number }) {
  const aa = aaGradient(i.pao2, i.paco2);
  const steroid = i.pao2 < 70 || aa >= 35;
  const sev = aa >= 45 ? 'severe' : aa >= 35 || i.pao2 < 70 ? 'moderate' : 'mild';
  const day = i.weight * i.mgkg;
  return { aa, steroid, sev, tmpDay: day, tmpDose8: day / 3, smxDay: day * 5, dsPerDay: day / 160 };
}
/** Prednisone mg per day on day d (1 to 21). */
export const pjpPred = (d: number): number => (d < 1 || d > 21 ? 0 : d <= 5 ? 80 : d <= 10 ? 40 : 20);

/* ═════════════ COVID-19 therapy ladder */
export type O2 = 'none' | 'low' | 'hfnc' | 'imv';
export type Tier = 'high' | 'increased' | 'low';
export type Say = 'use' | 'consider' | 'avoid' | 'no';
export function covid(o2: O2, day: number, tier: Tier) {
  const out: { drug: string; dose: string; say: Say; why: string }[] = [];
  const outpt = o2 === 'none';
  const risk = tier !== 'low';
  if (outpt) {
    const w5 = day <= 5; const w7 = day <= 7;
    out.push({ drug: 'Nirmatrelvir-ritonavir', dose: '300/100 mg twice daily, 5 days', say: !w5 ? 'no' : tier === 'high' ? 'use' : tier === 'increased' ? 'consider' : 'no', why: !w5 ? 'Outside the 5-day window.' : tier === 'high' ? 'IDSA recommends it at high risk.' : tier === 'increased' ? 'IDSA suggests it at increased risk; check CYP3A interactions first.' : 'IDSA suggests against routine use without risk factors.' });
    out.push({ drug: 'Remdesivir IV', dose: '200 mg, then 100 mg on days 2 and 3', say: !w7 ? 'no' : tier === 'high' ? 'use' : tier === 'increased' ? 'consider' : 'no', why: !w7 ? 'Outside the 7-day window.' : tier === 'high' ? 'IDSA recommends it at high risk: the choice when interactions block nirmatrelvir.' : tier === 'increased' ? 'IDSA suggests it: PINETREE cut admission or death from 5.3% to 0.7%.' : 'IDSA suggests against routine use without risk factors.' });
    out.push({ drug: 'Molnupiravir', dose: '800 mg twice daily, 5 days, adults only', say: w5 && tier === 'high' ? 'consider' : 'no', why: w5 && tier === 'high' ? 'Only when the other two cannot be used. Not in pregnancy.' : 'Not recommended here.' });
    out.push({ drug: 'Dexamethasone', dose: '6 mg daily', say: 'avoid', why: 'No oxygen need: RECOVERY deaths were 17.8% with it and 14.0% without.' });
    out.push({ drug: 'Baricitinib or tocilizumab', dose: '', say: 'no', why: 'Only for hypoxemic inpatients on steroids.' });
    return { out, setting: 'No oxygen need', bars: null, risk };
  }
  const rem: Say = o2 === 'imv' ? 'no' : 'use';
  out.push({ drug: 'Dexamethasone', dose: '6 mg PO or IV daily, up to 10 days', say: 'use', why: o2 === 'imv' ? 'RECOVERY on the ventilator: deaths 29.3% vs 41.4%.' : 'RECOVERY on oxygen: deaths 23.3% vs 26.2%.' });
  out.push({ drug: 'Remdesivir IV', dose: o2 === 'imv' ? '' : '200 mg, then 100 mg daily, 5 days', say: rem, why: o2 === 'imv' ? 'IDSA suggests not starting it on the ventilator or ECMO; finish a course already begun.' : tier === 'high' ? 'Suggested for severe illness; matters most in immunocompromised patients, who clear virus slowly.' : day <= 10 ? 'Suggested for severe illness (SpO₂ ≤94% on room air or on oxygen).' : 'Suggested on oxygen, but expect less from an antiviral this late: inflammation now drives the injury.' });
  out.push({ drug: 'Baricitinib or tocilizumab', dose: 'Baricitinib 4 mg daily up to 14 days, or tocilizumab 8 mg/kg once (max 800 mg)', say: o2 === 'low' ? 'consider' : 'use', why: o2 === 'low' ? 'Add one (not both) if oxygen needs climb fast on dexamethasone.' : 'Critical illness on steroids: IDSA 2025 suggests adding either one, not both.' });
  out.push({ drug: 'Nirmatrelvir-ritonavir', dose: '', say: 'no', why: 'An outpatient drug: in RECOVERY inpatients deaths were 19% with it and 19% without (small trial, 137 patients).' });
  out.push({ drug: 'Antibiotics', dose: '', say: 'avoid', why: 'COVID-19 is viral: give antibiotics only when bacterial coinfection is suspected or proven.' });
  return { out, setting: o2 === 'low' ? 'Low-flow oxygen' : o2 === 'hfnc' ? 'High-flow oxygen or NIV' : 'Invasive ventilation or ECMO', bars: o2 === 'imv' ? [41.4, 29.3] : [26.2, 23.3], risk };
}
export const RECOVERY = [
  { id: 'none', label: 'No oxygen', usual: 14.0, dex: 17.8 },
  { id: 'low', label: 'Oxygen', usual: 26.2, dex: 23.3 },
  { id: 'imv', label: 'Ventilator', usual: 41.4, dex: 29.3 },
] as const;

/* ═════════════ Site of care: reads the three CAP tools together */
export function capSite(p: CapPatient) {
  const c = curb65(p); const f = psi(p); const s = severe2007(p);
  const hypox = p.pao2 < 60;
  const why: string[] = [];
  let site: 'icu' | 'step' | 'ward' | 'home';
  if (s.nMaj > 0) { site = 'icu'; why.push('A major criterion (vasopressors or ventilator) means ICU now.'); }
  else if (s.severe) { site = 'step'; why.push(`${s.nMin} minor criteria: severe CAP. Use a high-acuity bed.`); }
  else if (f.cls >= 4) { site = 'ward'; why.push(`PSI class ${['I', 'II', 'III', 'IV', 'V'][f.cls - 1]} carries ${f.mort} mortality: admit.`); }
  else if (hypox) { site = 'ward'; why.push('Low score, but the PaO₂ is under 60 mmHg: hypoxemia alone is a reason to admit.'); }
  else if (c.total >= 2) { site = 'ward'; why.push(`PSI is low but CURB-65 is ${c.total}: a short admission or a hospital-supervised home plan. PSI is the preferred tool when they disagree.`); }
  else { site = 'home'; why.push('Low mortality on both scores and no hypoxemia: home, if the patient can swallow tablets and has support.'); }
  if (s.severe && c.total <= 2) why.push(`CURB-65 is only ${c.total}. It predicts death, not the need for an ICU.`);
  if (hypox && c.total <= 1) why.push('CURB-65 has no oxygen item, so it misses this patient.');
  return { site, why };
}

/* ═════════════ Respiratory virus plan */
export type Virus = 'unknown' | 'flu' | 'covid' | 'rsv' | 'h5';
export interface VirusIn { virus: Virus; ageY: number; weight: number; day: number; site: 'home' | 'ward' | 'icu'; risk: boolean; preg: boolean; airway: boolean; immuno: boolean; crcl: number; ddi: boolean }
export interface VirusRx { drug: string; dose: string; say: Say; why: string }
export function virusPlan(i: VirusIn): { tests: string[]; rx: VirusRx[]; higher: boolean; why: string } {
  const tests: string[] = []; const rx: VirusRx[] = [];
  const kid = i.ageY < 18;
  const higher = i.risk || i.preg || i.airway || i.immuno || i.ageY < 5 || i.ageY >= 65;
  const why = i.immuno ? 'weak immunity' : i.preg ? 'pregnancy' : i.airway ? 'asthma or COPD' : i.ageY < 5 ? 'age under 5' : i.ageY >= 65 ? 'age 65 or over' : i.risk ? 'chronic disease' : 'none';
  const inpt = i.site !== 'home';
  const os = oseltamivir({ ageMo: Math.round(i.ageY * 12), weight: i.weight, crcl: i.crcl });
  if (i.virus === 'unknown') {
    tests.push(inpt ? 'Molecular test for influenza, SARS-CoV-2 and RSV on admission.' : 'Molecular test for influenza and SARS-CoV-2 (add RSV in infants and older adults).');
    if (i.immuno && inpt) tests.push('Immunocompromised inpatient: send a multiplex respiratory panel.');
    if (i.site === 'icu') tests.push('Ventilated: send a tracheal aspirate even if the nasal swab is negative.');
  } else if (i.virus === 'h5') tests.push('Isolate, call the health department, and send the samples it asks for (H5 needs a public health test).');
  else tests.push(i.site === 'icu' ? 'Confirmed. Send blood and lower respiratory cultures: look for bacterial coinfection.' : 'Confirmed. Repeat testing does not guide recovery.');
  if (i.virus === 'flu' || i.virus === 'unknown') {
    const doubt = i.site === 'icu' && i.ageY >= 12;
    const say: Say = doubt ? 'consider' : inpt || higher ? 'use' : i.day <= 2 ? 'consider' : 'no';
    rx.push({ drug: 'Oseltamivir', dose: say === 'no' ? '' : os.text, say, why: doubt ? 'REMAP-CAP (December 2026) found no benefit and probable harm in critically ill patients aged 12 and over. CDC is reviewing this group: decide with the ICU and infectious disease teams.' : inpt ? 'Hospitalized: start now, whatever the day of illness, before the result.' : higher ? `Higher risk (${why}): start now. ${i.day > 2 ? 'Past 48 h the benefit is smaller but still possible.' : 'Inside the 48 h window.'}` : i.day <= 2 ? 'Healthy outpatient inside 48 h: optional, shortens illness. WHO advises against it here.' : 'Healthy outpatient past 48 h: supportive care.' });
    if (!inpt) {
      const bx = baloxavir(i.ageY, i.weight);
      const no = i.ageY < 5 ? 'Not under 5 years.' : i.preg ? 'Not in pregnancy.' : i.immuno ? 'Not as the only drug in severe immunosuppression.' : i.day > 2 ? 'Studied within 48 h of onset.' : '';
      rx.push({ drug: 'Baloxavir', dose: no ? '' : bx.text, say: no ? 'no' : higher ? 'use' : 'consider', why: no || (higher ? 'Single-dose alternative to oseltamivir, and WHO’s choice at high risk. No milk, antacids or iron with it.' : 'Single dose, optional.') });
      rx.push({ drug: 'Zanamivir (inhaled)', dose: !i.airway && i.ageY >= 7 ? '10 mg twice daily for 5 days' : '', say: i.airway ? 'avoid' : i.ageY < 7 ? 'no' : higher || i.day <= 2 ? 'consider' : 'no', why: i.airway ? 'Bronchospasm risk in asthma and COPD.' : i.ageY < 7 ? 'From 7 years only.' : 'Alternative when tablets cannot be used.' });
    } else rx.push({ drug: 'Peramivir IV', dose: i.ageY >= 0.5 ? `${Math.min(600, Math.round(i.weight * 12))} mg once (12 mg/kg, max 600 mg; adjust for kidneys)` : '', say: i.ageY >= 0.5 ? 'consider' : 'no', why: i.ageY >= 0.5 ? 'Only if the gut cannot absorb oseltamivir.' : 'From 6 months only.' });
    rx.push({ drug: 'Corticosteroids', dose: '', say: 'avoid', why: 'Not for influenza itself. Give them only for another reason, such as asthma.' });
    if (inpt) rx.push({ drug: 'Antibiotics', dose: '', say: 'consider', why: 'If severe from the start, or worse after getting better: cover pneumococcus and S. aureus, MRSA included.' });
  }
  if (i.virus === 'covid') {
    const nOk = i.ageY >= 12 && i.weight >= 40; const w5 = i.day <= 5; const w7 = i.day <= 7;
    const high = i.immuno || i.ageY >= 75; const any = i.risk || i.preg || i.airway || i.immuno || i.ageY >= 65;
    const neo = i.ageY * 12 < 1; const a = neo ? 2.5 : 5; const b = neo ? 1.25 : 2.5;
    const kg = (first: string) => `${round(i.weight * a, 0)} mg, then ${round(i.weight * b, 0)} mg ${first} (${a} then ${b} mg/kg)`;
    if (inpt) {
      rx.push({ drug: 'Dexamethasone', dose: kid ? '0.15 mg/kg daily (max 6 mg)' : '6 mg daily, up to 10 days', say: i.site === 'icu' ? 'use' : 'consider', why: 'Give it if the patient needs oxygen. Without an oxygen need it does not help. The COVID-19 ladder has the full plan.' });
      rx.push({ drug: 'Remdesivir IV', dose: i.weight >= 40 ? '200 mg, then 100 mg daily, 5 days' : kg('daily, 5 days'), say: 'consider', why: i.site === 'icu' ? 'On oxygen or high flow. IDSA suggests not starting it once ventilated.' : 'For patients who need oxygen. No kidney adjustment.' });
    } else {
      const blocked = !nOk || i.ddi || !w5;
      rx.push({ drug: 'Nirmatrelvir-ritonavir', dose: blocked || !any ? '' : paxlovid(i.crcl), say: i.ddi && nOk ? 'avoid' : blocked || !any ? 'no' : high ? 'use' : 'consider', why: !nOk ? 'From 12 years and 40 kg.' : i.ddi ? 'A drug on the list clashes with ritonavir (tacrolimus, simvastatin, many others).' : !w5 ? 'Outside the 5-day window.' : !any ? 'No risk factor: IDSA suggests no antiviral.' : high ? 'High-risk tier: recommended.' : 'Increased-risk tier: suggested.' });
      rx.push({ drug: 'Remdesivir IV', dose: any && w7 ? (i.weight >= 40 ? '200 mg, then 100 mg on days 2 and 3' : kg('on days 2 and 3')) : '', say: !any || !w7 ? 'no' : high || i.ddi ? 'use' : 'consider', why: !w7 ? 'Outside the 7-day window.' : !any ? 'No risk factor: IDSA suggests no antiviral.' : i.ddi ? 'The way round a ritonavir interaction.' : 'Three daily infusions. No kidney adjustment.' });
      rx.push({ drug: 'Molnupiravir', dose: !kid && !i.preg && high && w5 ? '800 mg twice daily, 5 days' : '', say: kid || i.preg ? 'avoid' : high && w5 ? 'consider' : 'no', why: kid ? 'Adults only.' : i.preg ? 'Not in pregnancy.' : 'Last choice, when the other two cannot be used.' });
      rx.push({ drug: 'Dexamethasone', dose: '', say: 'avoid', why: 'No oxygen need, no benefit.' });
    }
  }
  if (i.virus === 'rsv') {
    rx.push({ drug: 'Supportive care', dose: 'Oxygen, fluids, nasal suction in infants', say: 'use', why: 'No antiviral is in routine use for RSV. Protection comes from vaccines and infant antibodies: see the season map.' });
    rx.push({ drug: 'Antibiotics', dose: '', say: 'avoid', why: 'Only for a proven or strongly suspected bacterial infection.' });
  }
  if (i.virus === 'h5') {
    rx.push({ drug: 'Oseltamivir', dose: os.text, say: 'use', why: 'Start at once, whatever the day of illness. Do not wait for confirmation.' });
    rx.push({ drug: 'Add baloxavir', dose: i.ageY >= 5 ? baloxavir(i.ageY, i.weight).text : '', say: (inpt || i.immuno) && i.ageY >= 5 && !i.preg ? 'consider' : 'no', why: inpt || i.immuno ? 'Combination may be considered in hospitalized or immunocompromised patients.' : 'Combination is for hospitalized or immunocompromised patients.' });
  }
  return { tests, rx, higher, why };
}

/* ═════════════ Season map: relative activity by month (January first). Shape is schematic; start, peak and end follow CDC data. */
export const SEASON = {
  flu: [0.9, 1, 0.6, 0.25, 0.08, 0.03, 0.03, 0.03, 0.05, 0.12, 0.35, 0.8],
  rsv: [0.85, 0.55, 0.3, 0.12, 0.03, 0.02, 0.02, 0.02, 0.05, 0.2, 0.6, 1],
  hmpv: [0.3, 0.65, 1, 0.75, 0.35, 0.1, 0.04, 0.03, 0.03, 0.05, 0.08, 0.12],
  covid: [1, 0.7, 0.35, 0.18, 0.18, 0.35, 0.75, 0.9, 0.7, 0.35, 0.4, 0.8],
} as const;
export type Who = 'infant' | 'toddler' | 'child' | 'preg' | 'adult' | 'risk50' | 'a65' | 'a75';
export interface Shot { name: string; say: 'now' | 'later' | 'any' | 'no'; text: string }
/** month 1 to 12; ga = weeks of pregnancy. */
export function shots(month: number, who: Who, ga: number): Shot[] {
  const out: Shot[] = [];
  const fluNow = month >= 9 || month <= 3;
  const rsvInf = month >= 10 || month <= 3;
  if (who === 'infant') {
    out.push({ name: 'RSV antibody', say: rsvInf ? 'now' : 'later', text: rsvInf ? 'One dose if the mother had no RSV vaccine at least 14 days before birth: nirsevimab 50 mg (<5 kg) or 100 mg (≥5 kg), or clesrovimab 105 mg.' : 'Give from October, just before or in the first season (or within a week of birth from October to March).' });
    out.push({ name: 'Influenza', say: fluNow ? 'now' : 'later', text: 'Only from 6 months: 2 doses, 4 weeks apart, in the first season. Before that, vaccinate the household.' });
    out.push({ name: 'COVID-19', say: 'any', text: 'From 6 months with moderate or severe immunocompromise; otherwise a shared decision.' });
    return out;
  }
  if (who === 'toddler') out.push({ name: 'RSV antibody', say: rsvInf ? 'now' : 'later', text: `Second season, high risk only: nirsevimab 200 mg${rsvInf ? '.' : ', from October.'}` });
  if (who === 'preg') {
    const inSeason = month >= 9 || month <= 2; const inGa = ga >= 32 && ga < 37;
    out.push({ name: 'RSV (Abrysvo)', say: inSeason && inGa ? 'now' : inSeason && ga < 32 ? 'later' : 'no', text: !inSeason ? 'Given September 1 to March 1 only (2026-27). The baby can have an antibody instead.' : inGa ? 'One dose at 32 weeks 0 days to 36 weeks 6 days.' : ga < 32 ? 'Wait for week 32.' : 'Past 36 weeks 6 days: plan an antibody for the baby.' });
  }
  if (who === 'risk50') out.push({ name: 'RSV', say: 'any', text: 'Age 50 to 74 with increased risk: one lifetime dose.' });
  if (who === 'a75') out.push({ name: 'RSV', say: 'any', text: 'Everyone 75 and over: one lifetime dose.' });
  if (who === 'a65') out.push({ name: 'RSV', say: 'no', text: 'Age 65 to 74 without a risk condition: not yet. With one: one dose.' });
  const early = month === 7 || month === 8;
  out.push({ name: 'Influenza', say: month === 9 || month === 10 ? 'now' : fluNow ? 'now' : early && (who === 'child' || who === 'toddler') ? 'now' : 'later', text: `${month === 9 || month === 10 ? 'Best months.' : fluNow ? 'Still worth giving while influenza circulates.' : early && (who === 'child' || who === 'toddler') ? 'July or August only for a child under 9 who needs 2 doses.' : 'Plan for September or October.'}${who === 'a65' || who === 'a75' ? ' High-dose, recombinant or adjuvanted.' : who === 'preg' ? ' Any trimester; inactivated or recombinant, never live.' : ''}` });
  out.push({ name: 'COVID-19 (2026-27)', say: 'any', text: who === 'preg' ? 'ACOG recommends it in any trimester; the CDC page does not address pregnancy.' : who === 'child' || who === 'toddler' ? 'Moderate or severe immunocompromise: yes. Other children: shared decision.' : 'CDC: all adults.' });
  if (who === 'risk50' || who === 'a65' || who === 'a75') out.push({ name: 'Pneumococcal', say: 'any', text: 'If never given: one PCV20 or PCV21, or PCV15 and then PPSV23 at least 1 year later. From age 50.' });
  return out;
}

/* ═════════════ Hand-worked checks */
const base: CapPatient = { age: 72, female: false, nursingHome: false, cancer: false, liver: false, hf: true, stroke: false, renal: false, confusion: true, rr: 32, sbp: 104, dbp: 58, temp: 38.9, hr: 118, ph: 7.38, bun: 34, na: 134, glucose: 160, hct: 38, pao2: 56, fio2: 0.21, effusion: false, multilobar: false, wbc: 15, plt: 210, fluids: false, vaso: false, vent: false };
const day = (o: Partial<DayObs>): DayObs => ({ temp: 37.2, hr: 84, rr: 18, sbp: 122, spo2: 95, mental: true, oral: true, ...o });
const T: Record<PnaType, number> = { CAP: 1, HAP: 2, vHAP: 3, VAP: 4 };

export const TESTS: SelfTest[] = [
  ['CURB-65: confused, BUN 34, RR 32, DBP 58, age 72', curb65(base).total, 5, 0],
  ['CURB-65 of 2 carries 9.2% 30-day mortality (Lim, derivation cohort)', CURB_MORT[2], 9.2, 0],
  ['PSI: 72 + HF 10 + confusion 20 + RR 20 + BUN 20 + PaO2 10', psi(base).total, 152, 0],
  ['PSI class V', psi(base).cls, 5, 0],
  ['PSI class I: 40 y, well', psi({ ...base, age: 40, hf: false, confusion: false, rr: 22, bun: 12, pao2: 75 }).cls, 1, 0],
  ['2007 minor criteria: RR, confusion, BUN (P/F 267 does not count)', severe2007(base).nMin, 3, 0],
  ['Child amoxicillin 20 kg: 90 mg/kg/day in 2 doses', childDose(20, 90, 2, 4000).each, 900, 0],
  ['Child amoxicillin capped at 4 g/day', childDose(60, 90, 2, 4000).day, 4000, 0],
  ['Stable from day 2, nonsevere: stop day 3', stopDay([day({ temp: 39 }), day({}), day({}), day({})], false).stop, 3, 0],
  ['Stable from day 2, severe: stop day 5', stopDay([day({ temp: 39 }), day({}), day({}), day({}), day({})], true).stop, 5, 0],
  ['Ventilated from hour 24, onset hour 96: VAP (old app said HAP)', T[classifyPna(96, 24).type], 4, 0],
  ['Onset 30 h after admission: CAP (old app returned blank)', T[classifyPna(30, null).type], 1, 0],
  ['Onset 90 h, intubated 60 h: 30 h on ventilator, ventilated HAP', T[classifyPna(90, 60).type], 3, 0],
  ['VAE: PEEP 5,5,8,8 has event day 3', vae({ peep: [5, 5, 8, 8, 8], fio2: [40, 40, 40, 40, 40], tempWbc: false, abx4: false, crit: 0 }).day, 3, 0],
  ['VAE: PEEP 0 to 5 equal, so 3 to 6 is no event', vae({ peep: [3, 3, 6, 6, 6], fio2: [40, 40, 40, 40, 40], tempWbc: false, abx4: false, crit: 0 }).day, 0, 0],
  ['Vancomycin 1,000 mg q12h at clearance 4 L/h: AUC 500', vancAuc(1000, 12, 4), 500, 0.01],
  ['Vancomycin load 25 mg/kg x 140 kg capped', vancLoad(140, 25), 3000, 0],
  ['TMP 15 mg/kg x 70 kg', pjp({ hiv: true, pao2: 62, paco2: 32, weight: 70, mgkg: 15 }).tmpDay, 1050, 0],
  ['A-a gradient room air, PaO2 62, PaCO2 32', aaGradient(62, 32), 47.73, 0.01],
  ['Oseltamivir 20 kg child', oseltamivir({ ageMo: 60, weight: 20, crcl: 100 }).mg, 45, 0],
  ['Oseltamivir 8 kg infant, 3 mg/kg', oseltamivir({ ageMo: 7, weight: 8, crcl: 100 }).mg, 24, 0],
  ['Prednisone total over 21 days', Array.from({ length: 21 }, (_, k) => pjpPred(k + 1)).reduce((a, b) => a + b, 0), 820, 0],
  ['Site of care: young, hypoxemic, CURB-65 0 still goes to the ward (1 = ward)', capSite({ ...base, age: 30, hf: false, confusion: false, rr: 26, dbp: 72, bun: 12, pao2: 52, fio2: 0.21 }).site === 'ward' ? 1 : 0, 1, 0],
  ['Virus plan: outpatient on tacrolimus, day 3: remdesivir is used (1 = use)', virusPlan({ virus: 'covid', ageY: 52, weight: 70, day: 3, site: 'home', risk: true, preg: false, airway: false, immuno: true, crcl: 70, ddi: true }).rx[1].say === 'use' ? 1 : 0, 1, 0],
  ['Pregnant, 34 weeks, November: RSV vaccine now (1 = now)', shots(11, 'preg', 34)[0].say === 'now' ? 1 : 0, 1, 0],
  ['Pregnant, 34 weeks, March: no RSV vaccine (1 = no)', shots(3, 'preg', 34)[0].say === 'no' ? 1 : 0, 1, 0],
];
