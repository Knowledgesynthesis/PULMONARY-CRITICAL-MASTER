import type { SelfTest } from './types';

/* Pure logic for the TB domain: skin test and blood test reading, TB infection and disease regimens,
   liver rules, isolation, NTM criteria, ABPA criteria and the fungus ranking.
   Checked values: /mnt/project-files/pulmonary-critical-work/verified-tb.md */

export type Say = 'ok' | 'warn' | 'stop' | 'info';
const fin = (v: number, d = 0) => (Number.isFinite(v) ? v : d);
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, fin(v, a)));
const r3 = (v: number) => Math.round(fin(v) * 1000) / 1000;

/* ───────────── tuberculin skin test (CDC groups) */
export interface TstGroup { id: string; label: string; cut: 5 | 10; why: string }
export const TST_GROUPS: TstGroup[] = [
  { id: 'hiv', label: 'HIV', cut: 5, why: 'a weak T-cell response makes a small swelling meaningful' },
  { id: 'contact', label: 'Recent contact of infectious TB', cut: 5, why: 'recent infection is likely and carries the highest early risk' },
  { id: 'oldcxr', label: 'Chest film suggesting old TB', cut: 5, why: 'scarring from earlier TB raises the chance of reactivation' },
  { id: 'transplant', label: 'Organ transplant', cut: 5, why: 'transplant drugs suppress the T-cell response' },
  { id: 'immuno', label: 'Prednisone 15 mg/day or more, or a TNF blocker', cut: 5, why: 'immunosuppression shrinks the reaction and raises the risk' },
  { id: 'born', label: 'Born where TB is common', cut: 10, why: 'the chance of infection before the test is higher' },
  { id: 'child', label: 'Child under 5 years', cut: 10, why: 'young children progress fast after infection' },
  { id: 'exposedchild', label: 'Child around high-risk adults', cut: 10, why: 'exposure at home is more likely' },
  { id: 'settings', label: 'Shelter, prison or nursing home (lives or works there)', cut: 10, why: 'TB spreads in crowded indoor settings' },
  { id: 'drugs', label: 'Drug or alcohol misuse', cut: 10, why: 'both exposure and progression are more likely' },
  { id: 'medical', label: 'Diabetes, silicosis, severe kidney disease, some cancers', cut: 10, why: 'these conditions raise the risk of progression' },
  { id: 'weight', label: 'Weight under 90% of ideal', cut: 10, why: 'low weight raises the risk of progression' },
  { id: 'lab', label: 'Mycobacteriology laboratory worker', cut: 10, why: 'exposure at work' },
];
export function tstCut(ids: string[]): 5 | 10 | 15 {
  const cuts = TST_GROUPS.filter((g) => ids.includes(g.id)).map((g) => g.cut);
  return cuts.includes(5) ? 5 : cuts.includes(10) ? 10 : 15;
}
export const tstPositive = (mm: number, ids: string[]) => fin(mm) >= tstCut(ids);
/** Baseline two-step testing: first and second reading, both judged against the person's cut-off. */
export function twoStep(first: number, second: number, ids: string[]): { tone: Say; title: string; text: string } {
  if (tstPositive(first, ids)) return { tone: 'warn', title: 'First test positive: stop here', text: 'No second test is placed. Check symptoms and a chest film, then offer treatment for TB infection if disease is excluded.' };
  if (tstPositive(second, ids)) return { tone: 'warn', title: 'Boosted reaction: an old infection', text: 'The first test woke up a faded memory response. Record this as the true baseline: infected in the past, not newly converted. The person is still a candidate for treatment.' };
  return { tone: 'ok', title: 'Both negative: true negative baseline', text: 'A positive test after a later exposure can now be read as a new infection.' };
}

/* ───────────── blood tests */
export interface Igra { result: 'positive' | 'negative' | 'indeterminate'; tb1: number; tb2: number; mit: number; quarter: number; why: string; which: string[] }
export function qftRead(nil: number, tb1: number, tb2: number, mit: number): Igra {
  const n = Math.max(0, fin(nil));
  const a = r3(fin(tb1) - n), b = r3(fin(tb2) - n), m = r3(fin(mit) - n), q = r3(0.25 * n);
  const base = { tb1: a, tb2: b, mit: m, quarter: q };
  const pos = (v: number) => v >= 0.35 && v >= q;
  if (n > 8) return { ...base, result: 'indeterminate', which: [], why: 'Nil is above 8.0 IU/mL: the background is too high to read any tube.' };
  const which = [pos(a) ? 'TB1' : '', pos(b) ? 'TB2' : ''].filter(Boolean);
  if (which.length) return { ...base, result: 'positive', which, why: `${which.join(' and ')} minus Nil is at least 0.35 IU/mL and at least 25% of Nil. The mitogen no longer matters.` };
  if (m < 0.5) return { ...base, result: 'indeterminate', which: [], why: 'Neither TB tube is positive and Mitogen minus Nil is below 0.50 IU/mL: the T cells did not answer the control either, so a negative cannot be trusted.' };
  const near = Math.max(a, b) >= 0.35;
  return { ...base, result: 'negative', which: [], why: near ? 'The TB response reaches 0.35 IU/mL but stays under 25% of Nil, so it counts as background. The control worked.' : 'Both TB tubes are below 0.35 IU/mL over Nil and the control worked.' };
}
export function tspotRead(nil: number, a: number, b: number, mit: number): { result: 'positive' | 'borderline' | 'negative' | 'invalid'; top: number; why: string } {
  const n = Math.max(0, fin(nil));
  const top = Math.max(fin(a) - n, fin(b) - n);
  if (n > 10) return { result: 'invalid', top, why: 'More than 10 spots in the Nil well: the test is invalid.' };
  if (top >= 8) return { result: 'positive', top, why: 'At least 8 spots over Nil in panel A or B.' };
  if (top >= 5) return { result: 'borderline', top, why: '5 to 7 spots over Nil: borderline. Repeat with a new sample.' };
  if (fin(mit) < 20) return { result: 'invalid', top, why: 'Fewer than 20 spots in the positive control and no panel positive or borderline: invalid.' };
  return { result: 'negative', top, why: '4 spots or fewer over Nil in both panels, and the control worked.' };
}

/* ───────────── TB infection regimens */
export const rptBand = (kg: number): number => { const k = fin(kg); return k < 10 ? 0 : k <= 14 ? 300 : k <= 25 ? 450 : k <= 32 ? 600 : k < 50 ? 750 : 900; };
/** INH once a week in 3HP: 15 mg/kg from 12 y, 25 mg/kg at 2 to 11 y, rounded up to 50 mg, maximum 900 mg */
export const inh3hp = (age: number, kg: number) => Math.min(900, Math.ceil((fin(kg) * (fin(age) >= 12 ? 15 : 25)) / 50) * 50);
export const rpt1hp = (kg: number) => (fin(kg) < 35 ? 300 : fin(kg) <= 45 ? 450 : 600);
export const inhDaily = (kg: number) => Math.min(300, 5 * Math.max(0, fin(kg)));
export const rifDaily = (kg: number) => Math.min(600, 10 * Math.max(0, fin(kg)));
export type TbiId = '3HP' | '4R' | '3HR' | '1HP' | '6H' | '9H' | '6Lfx';
export interface TbiIn { age: number; kg: number; hiv: 'no' | 'dtg' | 'pi'; preg: boolean; recent: boolean; rif: boolean; liver: boolean; index: 'ds' | 'inh' | 'mdr' }
export interface TbiOpt { id: TbiId; name: string; st: 'first' | 'ok' | 'alt' | 'avoid'; dose: string[]; count: string; months: number; why: string }
const rng = (lo: number, hi: number, kg: number, cap: number) => {
  const a = Math.min(cap, Math.round(lo * kg)), b = Math.min(cap, Math.round(hi * kg));
  return a === b ? `${a} mg` : `${a} to ${b} mg`;
};
export function tbiOptions(x: TbiIn): TbiOpt[] {
  const kg = clamp(x.kg, 3, 150), age = clamp(x.age, 0, 100), child = age < 12;
  const inh = child ? rng(10, 20, kg, 300) : `${Math.round(inhDaily(kg))} mg`;
  const rif = child ? rng(15, 20, kg, 600) : `${Math.round(rifDaily(kg))} mg`;
  const inhW = inh3hp(age, kg), rptW = rptBand(kg);
  const pills = `${rptW / 150} rifapentine 150 mg tablets + isoniazid ${inhW} mg, once a week`;
  const rifNo = x.rif || x.hiv === 'pi';
  const rifWhy = x.hiv === 'pi' ? 'A rifamycin lowers protease inhibitor levels.' : 'The interacting drug cannot be changed, and every rifamycin induces its metabolism.';
  const out: TbiOpt[] = [];
  const add = (id: TbiId, name: string, dose: string[], count: string, months: number, st: TbiOpt['st'], why: string) => out.push({ id, name, dose, count, months, st, why });
  const mdr = x.index === 'mdr', hr = x.index === 'inh';
  const resist = mdr ? 'The source case is resistant to isoniazid and rifampin.' : 'The source strain is resistant to isoniazid.';

  add('3HP', '3HP: isoniazid + rifapentine weekly', [`Isoniazid ${inhW} mg (${child ? 25 : 15} mg/kg, max 900)`, `Rifapentine ${rptW || 'no dose under 10 kg'}${rptW ? ' mg (weight band)' : ''}`, ...(rptW ? [pills] : [])], '12 weekly doses', 3,
    mdr || hr || x.preg || rifNo || age < 2 || rptW === 0 ? 'avoid' : 'first',
    mdr || hr ? resist : x.preg ? 'Not studied enough in pregnancy, or if pregnancy is expected during treatment.' : rifNo ? rifWhy : age < 2 || rptW === 0 ? 'CDC does not recommend it under 2 years. WHO allows it at all ages.' : x.hiv === 'dtg' ? 'Works with dolutegravir 50 mg once daily; not if dolutegravir is needed twice daily.' : 'Fewest doses of the preferred courses. Highest completion.');
  add('4R', '4R: rifampin daily', [`Rifampin ${rif} (${child ? '15 to 20' : '10'} mg/kg, max 600)`], '120 daily doses', 4,
    mdr || rifNo ? 'avoid' : x.hiv === 'dtg' ? 'ok' : 'first',
    mdr ? resist : hr ? 'The course for contacts of isoniazid-resistant, rifampin-susceptible TB.' : rifNo ? rifWhy : x.hiv === 'dtg' ? 'CDC recommends it for people without HIV; with HIV check every antiretroviral first.' : x.liver ? 'Least liver injury of the daily courses. Exclude TB disease first: single-drug rifampin breeds resistance.' : x.preg ? 'Can be used in pregnancy.' : 'Exclude TB disease first: single-drug rifampin breeds resistance.');
  add('3HR', '3HR: isoniazid + rifampin daily', [`Isoniazid ${inh} (${child ? '10 to 20' : '5'} mg/kg, max 300)`, `Rifampin ${rif} (max 600)`], '90 daily doses', 3,
    mdr || hr || rifNo ? 'avoid' : 'ok',
    mdr || hr ? resist : rifNo ? rifWhy : x.liver ? 'Two liver-active drugs together: the riskier choice in liver disease.' : 'Preferred course, any age. Child tablets combine both drugs.');
  add('1HP', '1HP: isoniazid + rifapentine daily for 1 month', [`Isoniazid 300 mg`, `Rifapentine ${rpt1hp(kg)} mg (under 35 kg 300, 35 to 45 kg 450, over 45 kg 600)`], '28 daily doses', 1,
    mdr || hr || x.preg || rifNo || age < 13 ? 'avoid' : 'ok',
    mdr || hr ? resist : x.preg ? 'Caution in pregnancy: few data.' : rifNo ? rifWhy : age < 13 ? 'Dose not set under 13 years.' : x.hiv === 'dtg' ? 'Raise dolutegravir to 50 mg twice daily during the month and for 14 days after.' : 'WHO option from 13 years; the trial enrolled people with HIV. Not in the CDC 2020 list.');
  add('6H', '6H or 9H: isoniazid daily', [`Isoniazid ${inh} (${child ? '10 to 20' : '5'} mg/kg, max 300)`, 'Pyridoxine 25 to 50 mg/day if at risk of neuropathy'], '180 or 270 daily doses', 6,
    mdr || hr ? 'avoid' : rifNo ? 'first' : 'alt',
    mdr || hr ? resist : rifNo ? 'The choice when no rifamycin fits.' : x.liver ? 'More liver injury than rifampin: avoid if another course fits.' : 'Alternative: works, but more liver injury and fewer people finish.');
  if (mdr) add('6Lfx', '6Lfx: levofloxacin daily', ['Weight-band dose from the WHO 2024 table'], '6 months, daily', 6, 'first', 'WHO 2024 recommends it for contacts of MDR or rifampin-resistant TB of any age. Decide with a TB expert.');
  const rank = { first: 0, ok: 1, alt: 2, avoid: 3 } as const;
  return out.sort((p, q) => rank[p.st] - rank[q.st]);
}

/* ───────────── risk of progression */
export interface RiskFactor { id: string; label: string; lo: number; hi: number }
export const RISK_FACTORS: RiskFactor[] = [
  { id: 'hiv', label: 'HIV / AIDS', lo: 10, hi: 100 },
  { id: 'transplant', label: 'Organ transplant', lo: 20, hi: 70 },
  { id: 'dialysis', label: 'Dialysis', lo: 6.9, hi: 52.5 },
  { id: 'cxr', label: 'Fibronodular chest film', lo: 6, hi: 19 },
  { id: 'tnf', label: 'TNF blocker', lo: 1.6, hi: 25.1 },
  { id: 'steroid', label: 'Glucocorticoids', lo: 2.8, hi: 7.7 },
  { id: 'silicosis', label: 'Silicosis', lo: 2.8, hi: 2.8 },
  { id: 'diabetes', label: 'Diabetes', lo: 1.6, hi: 7.83 },
  { id: 'thin', label: 'Underweight', lo: 2, hi: 3 },
  { id: 'smoke', label: 'Smoking', lo: 2, hi: 3.4 },
];
/** Share of the lifetime TB risk already spent t years after infection (points at 1, 2 and 5 y from Borgdorff in Behr 2018; the tail is drawn to reach 1). */
export function spent(t: number): number {
  const x = Math.max(0, fin(t));
  const pts: [number, number][] = [[0, 0], [1, 0.45], [2, 0.62], [5, 0.83], [20, 0.97], [40, 1]];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i]; return b + ((x - a) / (c - a)) * (d - b); }
  return 1;
}
/** Remaining risk from lifetime risk L (0 to 1), years since infection and a relative hazard. */
export function remaining(L: number, years: number, rr: number): number {
  const base = clamp(L, 0, 0.5) * (1 - spent(years));
  return 1 - Math.pow(1 - base, Math.max(0, fin(rr, 1)));
}
/** Isoniazid relative risk 0.35 (IUAT trial, USPSTF 2023), applied to the same risk. */
export const treated = (risk: number, rr = 0.35) => clamp(risk, 0, 1) * rr;
export const CHILD_RISK: { band: string; none: [number, number]; lung: [number, number]; severe: [number, number] }[] = [
  { band: 'Under 1 year', none: [50, 50], lung: [30, 40], severe: [10, 20] },
  { band: '1 to 2 years', none: [75, 80], lung: [10, 20], severe: [2, 5] },
  { band: '2 to 5 years', none: [95, 95], lung: [5, 5], severe: [0.5, 0.5] },
  { band: '5 to 10 years', none: [98, 98], lung: [2, 2], severe: [0, 0.5] },
  { band: 'Over 10 years', none: [80, 90], lung: [10, 20], severe: [0, 0.5] },
];

/* ───────────── TB disease: spectrum */
export interface SpecIn { test: 'none' | 'neg' | 'pos'; exposed: boolean; sx: boolean; cxr: 'normal' | 'old' | 'active' | 'miliary'; smear: 'none' | 'neg' | 'pos'; naat: 'none' | 'neg' | 'pos'; culture: 'none' | 'neg' | 'pos' }
export interface SpecOut { pos: number; tone: Say; title: string; why: string; next: string[]; isolate: boolean; cannot: string }
export function spectrum(x: SpecIn): SpecOut {
  const proof = x.naat === 'pos' || x.culture === 'pos';
  if (proof) {
    const how = x.culture === 'pos' ? 'Culture grew M. tuberculosis, the reference test.' : 'The NAAT found M. tuberculosis DNA. In a smear-negative person this is presumptive TB: treat and wait for the culture.';
    const next = ['Start multidrug treatment', 'Rapid molecular rifampin resistance test, then full susceptibility testing', 'HIV test, liver tests, vision check', 'Report to public health and trace contacts'];
    return x.sx || x.cxr === 'miliary'
      ? { pos: 4, tone: 'stop', title: 'TB disease', why: how, next, isolate: true, cannot: x.test === 'neg' ? 'The negative skin or blood test changes nothing: it can be negative in TB disease.' : 'Drug resistance is not excluded until susceptibility results are back.' }
      : { pos: 3, tone: 'stop', title: 'TB disease without symptoms (subclinical)', why: `${how} No symptoms does not mean no transmission.`, next, isolate: true, cannot: 'Drug resistance is not excluded until susceptibility results are back.' };
  }
  if (x.smear === 'pos' && x.naat === 'neg') return { pos: 2, tone: 'warn', title: 'Smear positive, NAAT negative: probably NTM', why: 'The smear shows acid-fast bacilli but not which species. A negative NAAT with a positive smear makes TB disease unlikely.', next: ['Repeat the NAAT on a second sample', 'Wait for culture and species', 'Keep precautions until the repeat test is back'], isolate: true, cannot: 'A laboratory inhibitor or a sampling error: hence the repeat.' };
  if (x.cxr === 'active' || x.cxr === 'miliary' || x.sx || x.smear === 'pos') {
    const worked = x.smear === 'neg' && x.naat === 'neg' && x.culture === 'neg';
    if (worked) return { pos: 2.4, tone: 'warn', title: 'Culture-negative TB is still possible', why: 'All sputum tests are negative but the picture still suggests TB. In adults, improvement after 2 months of HRZE with no other cause supports culture-negative TB.', next: ['Look for another cause: CT, bronchoscopy, fungal and cancer workup', 'If TB stays likely, treat with HRZE and review at 2 months', 'Response and negative cultures: finish with 2 more months of isoniazid + rifampin (4 months in all)'], isolate: false, cannot: 'TB: smear, NAAT and culture can all miss a small number of bacilli, and most often do in children.' };
    const extra = x.cxr === 'miliary' ? ['Lumbar puncture if there is any headache, irritability or drowsiness', 'Do not wait for culture before treating'] : [];
    return { pos: 2.4, tone: 'warn', title: x.cxr === 'miliary' ? 'Suspected disseminated TB' : 'Suspected TB disease', why: `${x.cxr === 'miliary' ? 'A miliary pattern' : x.cxr === 'active' ? 'The chest film' : x.smear === 'pos' ? 'The positive smear' : 'The symptoms'} must be explained before TB is dismissed${x.test === 'neg' ? ', whatever the skin or blood test shows' : ''}.`, next: [...extra, x.sx && x.cxr === 'normal' ? 'Chest film read again, CT if the suspicion is high' : 'Airborne precautions now', '3 sputa, 8 to 24 hours apart, one early morning: smear, culture and at least one NAAT', 'Children who cannot cough: early morning gastric aspirates'], isolate: x.cxr !== 'normal' || x.smear === 'pos', cannot: x.test === 'neg' ? 'A negative TST or IGRA does not rule out TB disease.' : 'A negative smear does not rule out TB disease.' };
  }
  if (x.cxr === 'old') return { pos: 1.6, tone: 'warn', title: x.test === 'pos' ? 'Infection with scars of old TB' : 'Scars that may be old TB', why: 'Fibronodular scars raise the relative risk 6 to 19 times, and at a glance they can hide active disease.', next: ['Old films for comparison', '3 sputa for smear and culture before any single-drug treatment', x.test === 'pos' ? 'Cultures negative and film stable: treat TB infection' : 'TST counts from 5 mm in this group'], isolate: false, cannot: 'Active disease, until the cultures are negative.' };
  if (x.test === 'pos') return { pos: 1, tone: 'info', title: 'TB infection', why: 'Positive test, no symptoms, normal chest film: living bacilli held in check. Not contagious.', next: ['Offer 3HP, 4R or 3HR', 'HIV test', 'Liver tests if there is liver disease, alcohol use, HIV, pregnancy or recent birth'], isolate: false, cannot: 'The test cannot tell a new infection from an old one, or say who will progress.' };
  if (x.exposed) return { pos: 0.5, tone: 'warn', title: x.test === 'neg' ? 'Window period: too early to call' : 'Exposed, not tested', why: 'The immune response needs 2 to 8 weeks to show.', next: [x.test === 'neg' ? 'Repeat the test 8 to 10 weeks after the last contact' : 'Test now and again 8 to 10 weeks after the last contact', 'Child under 5 or immunosuppressed: chest film, then start preventive treatment now', 'Child at least 6 months old, repeat test negative 8 weeks or more after exposure: stop'], isolate: false, cannot: 'A recent infection.' };
  return x.test === 'neg'
    ? { pos: 0, tone: 'ok', title: 'No evidence of TB infection', why: 'Negative test, no exposure, no symptoms, normal film.', next: ['No routine repeat without a new exposure'], isolate: false, cannot: 'Infection in a person whose T cells respond poorly (advanced HIV, heavy immunosuppression, age under 6 months).' }
    : { pos: 0, tone: 'info', title: 'Not tested', why: 'Test only people at risk: exposure, birthplace, setting or a condition that speeds progression.', next: ['Pick a test result to go on'], isolate: false, cannot: 'Anything, without a test.' };
}

/* ───────────── TB disease: doses and regimens */
export const pzaAdult = (kg: number) => (fin(kg) <= 55 ? 1000 : fin(kg) <= 75 ? 1500 : 2000);
export const embAdult = (kg: number) => (fin(kg) <= 55 ? 800 : fin(kg) <= 75 ? 1200 : 1600);
export const pzaHpzm = (kg: number) => (fin(kg) < 55 ? 1000 : fin(kg) <= 75 ? 1500 : 2000);
/** Child combination tablets (rifampicin 75 / isoniazid 50 / pyrazinamide 150 mg); 0 means use adult doses */
export const childTabs = (kg: number) => { const k = fin(kg); return k < 4 ? 0 : k < 8 ? 1 : k < 12 ? 2 : k < 16 ? 3 : k < 25 ? 4 : 0; };

export type RegId = 'hrze' | 'hpzm' | 'shine' | 'hr' | 'bpalm' | 'bpal' | 'tbm';
export interface RegPt { age: number; kg: number; site: 'lung' | 'mild' | 'cns'; res: 'ds' | 'inh' | 'rif' | 'riffq'; preg: boolean; hiv: 'no' | 'art' | 'noart'; cavity: boolean; pos2: boolean; noPza: boolean }
export interface Bar { drug: string; from: number; to: number; dose: string; opt?: boolean }
export interface Plan { id: RegId; name: string; months: number; bars: Bar[]; notes: string[] }
const childDose = (lo: number, hi: number, kg: number, cap: number) => `${rng(lo, hi, kg, cap)} (${lo} to ${hi} mg/kg)`;
export function firstLine(age: number, kg: number) {
  const child = fin(age) < 15 && fin(kg) < 40;
  return child
    ? { child, h: childDose(10, 15, kg, 300), r: childDose(10, 20, kg, 600), z: childDose(30, 40, kg, 2000), e: childDose(15, 25, kg, 1600) }
    : { child, h: `${Math.round(inhDaily(kg))} mg (5 mg/kg, max 300)`, r: `${Math.round(rifDaily(kg))} mg (10 mg/kg, max 600)`, z: `${pzaAdult(kg)} mg (weight band)`, e: `${embAdult(kg)} mg (weight band)` };
}
export function regPlan(id: RegId, p: RegPt): Plan {
  const kg = clamp(p.kg, 4, 120);
  const d = firstLine(p.age, kg);
  if (id === 'hpzm') return { id, name: '4 months: 2HPZM / 2HPM', months: 17 / 4.345, bars: [
    { drug: 'Isoniazid', from: 0, to: 17 / 4.345, dose: '300 mg daily' }, { drug: 'Rifapentine', from: 0, to: 17 / 4.345, dose: '1,200 mg daily (8 tablets of 150 mg)' },
    { drug: 'Moxifloxacin', from: 0, to: 17 / 4.345, dose: '400 mg daily' }, { drug: 'Pyrazinamide', from: 0, to: 8 / 4.345, dose: `${pzaHpzm(kg)} mg daily (weight band)` }],
    notes: ['17 weeks, 7 days a week, with food and away from milk, antacids and iron.', 'Pyridoxine 25 to 50 mg/day for everyone.', 'Check moxifloxacin susceptibility and the QT interval.'] };
  if (id === 'shine') return { id, name: '4 months: 2HRZ(E) / 2HR', months: 4, bars: [
    { drug: 'Isoniazid', from: 0, to: 4, dose: d.h }, { drug: 'Rifampin', from: 0, to: 4, dose: d.r }, { drug: 'Pyrazinamide', from: 0, to: 2, dose: d.z }, { drug: 'Ethambutol', from: 0, to: 2, dose: d.e, opt: true }],
    notes: [childTabs(kg) ? `Child combination tablets (75/50/150 mg): ${childTabs(kg)} a day at ${kg} kg, then the same number of 75/50 mg tablets.` : 'From 25 kg use adult doses.', 'Not for severe malnutrition, TB in the last 2 years, or babies under 3 months born before 37 weeks.'] };
  if (id === 'hr') return { id, name: '6 months: (H)REZ + levofloxacin', months: 6, bars: [
    { drug: 'Rifampin', from: 0, to: 6, dose: d.r }, { drug: 'Ethambutol', from: 0, to: 6, dose: d.e }, { drug: 'Pyrazinamide', from: 0, to: 6, dose: d.z }, { drug: 'Levofloxacin', from: 0, to: 6, dose: 'usually 750 to 1,000 mg daily in adults' }, { drug: 'Isoniazid', from: 0, to: 6, dose: 'optional; 5 mg/kg if used', opt: true }],
    notes: ['Exclude rifampin resistance before you add the levofloxacin.', 'Levofloxacin cannot be used: 6 months of (H)REZ.'] };
  if (id === 'bpalm' || id === 'bpal') {
    const end = 26 / 4.345;
    return { id, name: id === 'bpalm' ? '26 weeks: BPaLM' : '26 weeks: BPaL', months: end, bars: [
      { drug: 'Bedaquiline', from: 0, to: end, dose: '400 mg daily for 2 weeks, then 200 mg three times a week' }, { drug: 'Pretomanid', from: 0, to: end, dose: '200 mg daily' }, { drug: 'Linezolid', from: 0, to: end, dose: '600 mg daily' },
      ...(id === 'bpalm' ? [{ drug: 'Moxifloxacin', from: 0, to: end, dose: '400 mg daily' }] : [])],
      notes: ['Culture still positive, or positive again, between months 4 and 6: test for resistance and consider 39 weeks.', 'ECG at baseline, 2, 12 and 24 weeks (monthly with moxifloxacin). Blood count every 1 to 2 weeks at first. Vision and nerve check monthly.'] };
  }
  if (id === 'tbm') return { id, name: '12 months: 2HRZE / 10HR + steroid', months: 12, bars: [
    { drug: 'Isoniazid', from: 0, to: 12, dose: d.h }, { drug: 'Rifampin', from: 0, to: 12, dose: d.r }, { drug: 'Pyrazinamide', from: 0, to: 2, dose: d.z }, { drug: 'Ethambutol', from: 0, to: 2, dose: d.e }, { drug: 'Steroid', from: 0, to: 1.75, dose: 'dexamethasone or prednisolone, tapered over 6 to 8 weeks' }],
    notes: ['US guidance: 9 to 12 months in all. WHO: 12 months for children.', 'With HIV start antiretrovirals only after at least 2 weeks of TB treatment.'] };
  const noZ = p.noPza || p.preg;
  const nine = (p.cavity && p.pos2) || noZ || p.hiv === 'noart';
  const m = nine ? 9 : 6;
  const notes: string[] = [];
  if (p.cavity && p.pos2) notes.push('Cavity plus a positive 2-month culture: relapse is about 20% after 6 months, so the HR phase grows to 7 months.');
  if (noZ) notes.push(p.preg ? 'US practice leaves pyrazinamide out in pregnancy, so the course lasts 9 months. Many countries keep it and finish in 6.' : 'No pyrazinamide in the first 2 months: the course lasts 9 months.');
  if (p.hiv === 'noart') notes.push('HIV without antiretroviral treatment: 9 months.');
  if (!nine) notes.push('Send sputum at 2 months. A cavity on the first film plus a positive culture then turns 6 months into 9.');
  if (!nine && (p.cavity || p.pos2)) notes.push(p.cavity ? 'Cavity alone: 6 months holds if the 2-month culture is negative.' : 'Positive 2-month culture without a cavity: check adherence, absorption and resistance.');
  return { id: 'hrze', name: `${m} months: 2HR${noZ ? '' : 'Z'}E / ${m - 2}HR`, months: m, bars: [
    { drug: 'Isoniazid', from: 0, to: m, dose: d.h }, { drug: 'Rifampin', from: 0, to: m, dose: d.r },
    ...(noZ ? [] : [{ drug: 'Pyrazinamide', from: 0, to: 2, dose: d.z }]), { drug: 'Ethambutol', from: 0, to: 2, dose: d.e }], notes };
}
export interface RegCheck { id: RegId; ok: boolean; why: string }
/** Which regimens fit this person, best first. */
export function regFit(p: RegPt): RegCheck[] {
  const ds = p.res === 'ds';
  const list: RegCheck[] = [];
  const add = (id: RegId, ok: boolean, why: string) => list.push({ id, ok, why });
  const cns = p.site === 'cns';
  if (cns) add('tbm', ds, ds ? 'Meningitis needs the long course and an early steroid.' : 'Resistant TB meningitis needs an individual regimen from a TB expert.');
  add('shine', ds && !cns && p.site === 'mild' && p.age >= 0.25 && p.age < 16, !ds ? 'Needs a fully susceptible strain.' : p.age >= 16 ? 'For ages 3 months to 16 years.' : p.age < 0.25 ? 'Not under 3 months.' : p.site !== 'mild' ? 'Only for nonsevere disease: nodes without airway obstruction, a simple effusion, or one lobe without a cavity.' : 'Nonsevere TB: 4 months works as well as 6 (success 96.9% in both arms).');
  add('hrze', ds && !cns, !ds ? 'Needs a fully susceptible strain.' : cns ? 'Meningitis needs a longer course.' : 'The standard course for any age, in pregnancy (US: without pyrazinamide) and with HIV.');
  add('hpzm', ds && !cns && p.age >= 12 && p.kg >= 40 && !p.preg && p.hiv !== 'noart', !ds ? 'Needs isoniazid, rifampin and fluoroquinolone susceptibility.' : cns ? 'Not for meningitis, bone, miliary or pericardial TB.' : p.age < 12 || p.kg < 40 ? 'From 12 years and 40 kg.' : p.preg ? 'Not in pregnancy or breastfeeding.' : p.hiv === 'noart' ? 'With HIV it needs a CD4 count of 100 or more and compatible antiretrovirals.' : p.hiv === 'art' ? 'Allowed with a CD4 count of 100 or more and compatible antiretrovirals.' : 'Lung TB: cure 84.6% against 85.4% with 6 months.');
  add('hr', p.res === 'inh' && !cns, p.res === 'inh' ? 'Isoniazid-resistant, rifampin-susceptible: add levofloxacin.' : 'For isoniazid resistance only.');
  add('bpalm', p.res === 'rif' && !cns && p.age >= 14 && !p.preg, p.res !== 'rif' ? (p.res === 'riffq' ? 'Fluoroquinolone resistance: drop moxifloxacin.' : 'For rifampin resistance.') : cns ? 'Not for meningitis or bone TB.' : p.age < 14 ? 'From 14 years. Younger children: a longer regimen, or BDLLfxC (WHO).' : p.preg ? 'Not in pregnancy. WHO offers BDLLfxC.' : 'Rifampin-resistant, fluoroquinolone-susceptible, under 1 month of earlier use of these drugs.');
  add('bpal', p.res === 'riffq' && !cns && p.age >= 14 && !p.preg, p.res !== 'riffq' ? 'For rifampin and fluoroquinolone resistance.' : p.age < 14 || p.preg || cns ? 'Same limits as BPaLM.' : 'Rifampin-resistant with fluoroquinolone resistance or intolerance.');
  return list.sort((a, b) => Number(b.ok) - Number(a.ok));
}

/* ───────────── toxicity */
export function altRule(xUln: number, sx: boolean): { stop: boolean; tone: Say; title: string; text: string } {
  const a = Math.max(0, fin(xUln));
  if (a >= 5) return { stop: true, tone: 'stop', title: 'Stop the liver-active drugs now', text: 'ALT is at least 5 times the upper limit: stop with or without symptoms.' };
  if (a >= 3 && sx) return { stop: true, tone: 'stop', title: 'Stop the liver-active drugs now', text: 'ALT is at least 3 times the upper limit with symptoms of hepatitis or jaundice.' };
  if (sx) return { stop: false, tone: 'warn', title: 'Hold the next dose until you know', text: 'Nausea, pain or fatigue on these drugs is hepatitis until liver tests say otherwise. Repeat ALT and bilirubin now and look for another cause.' };
  if (a >= 3) return { stop: false, tone: 'warn', title: 'Go on, with a repeat within days', text: 'Between 3 and 5 times the limit without symptoms: continue, repeat the test, and teach the person to stop and call at the first symptom.' };
  if (a > 1) return { stop: false, tone: 'info', title: 'Continue and recheck', text: 'A small rise is common in the first weeks and usually settles.' };
  return { stop: false, tone: 'ok', title: 'Continue', text: 'ALT within the normal range.' };
}
/** Drugs that may be restarted at a given ALT during rechallenge: 0 none, 1 rifampin +/- ethambutol, 2 add isoniazid */
export const rechallenge = (xUln: number, daysOnRif: number) => (fin(xUln, 9) >= 2 ? 0 : fin(daysOnRif) >= 3 ? 2 : 1);

/* ───────────── isolation */
export interface IsoIn { place: 'hospital' | 'home'; status: 'suspected' | 'confirmed'; altDx: boolean; smears: number; days: number; better: boolean; rr: boolean; vulnerable: boolean; heavy: boolean }
export function isolation(x: IsoIn): { level: 'airborne' | 'extensive' | 'moderate' | 'none'; tone: Say; title: string; why: string[]; missing: string[] } {
  const s = clamp(x.smears, 0, 3), d = clamp(x.days, 0, 60);
  if (x.place === 'hospital') {
    if (x.status === 'suspected') {
      if (x.altDx) return { level: 'none', tone: 'ok', title: 'Stop airborne precautions', why: ['TB is now unlikely and another diagnosis explains the picture.'], missing: [] };
      if (s >= 3) return { level: 'none', tone: 'ok', title: 'Stop airborne precautions', why: ['3 negative smears, 8 to 24 hours apart, one from early morning.', 'Suspicion still high? Keep precautions, treat for 2 weeks and wait for clinical improvement.'], missing: [] };
      return { level: 'airborne', tone: 'stop', title: 'Keep airborne precautions', why: ['Negative-pressure room and N95 respirators until TB is excluded.'], missing: [`${3 - s} more negative smear${3 - s === 1 ? '' : 's'}, or another firm diagnosis`] };
    }
    const missing = [s < 3 ? `${3 - s} more negative smear${3 - s === 1 ? '' : 's'}` : '', d < 14 ? `${14 - d} more days of effective treatment` : '', !x.better ? 'clinical improvement' : ''].filter(Boolean);
    if (x.rr) return { level: 'airborne', tone: 'stop', title: 'Keep airborne precautions', why: ['Rifampin-resistant TB: the 2-week clock starts only with drugs the strain is susceptible to. Set the end point with infection control and a TB expert.'], missing };
    return missing.length
      ? { level: 'airborne', tone: 'stop', title: 'Keep airborne precautions', why: ['Confirmed TB in hospital needs all three: 3 negative smears, 2 weeks of effective treatment and clinical improvement.'], missing }
      : { level: 'none', tone: 'ok', title: 'Stop airborne precautions', why: ['All three hospital criteria are met.'], missing: [] };
  }
  if (x.status === 'suspected' && x.altDx) return { level: 'none', tone: 'ok', title: 'No restriction', why: ['Another diagnosis explains the picture.'], missing: [] };
  if (d === 0) return { level: x.heavy ? 'extensive' : 'moderate', tone: 'stop', title: x.heavy ? 'Extensive restriction: stay at home' : 'Moderate restriction at least', why: ['Not on treatment yet: infectiousness is at its highest.', 'No visitors under 5 years or immunosuppressed. Ventilate rooms.'], missing: ['effective treatment'] };
  if (d < 5) return { level: 'moderate', tone: 'warn', title: 'Moderate restriction until day 5', why: ['Effective drugs cut infectiousness within days. Agreed outings, mostly outdoors, are possible.'], missing: [`${5 - d} more days of effective treatment`] };
  if (x.rr) return { level: 'moderate', tone: 'warn', title: 'Extend: is the treatment effective?', why: ['Day 5 counts only if the drugs match the strain. Decide with the TB program.'], missing: ['proof that the regimen is active'] };
  if (x.vulnerable || (x.heavy && d < 14)) return { level: 'moderate', tone: 'warn', title: 'Extend case by case', why: [x.vulnerable ? 'Contact with children under 5 or immunosuppressed people at home or work.' : 'Heavy disease before treatment: individual decision.', 'Beyond 14 days ask for expert review.'], missing: [] };
  return { level: 'none', tone: 'ok', title: 'Release from home isolation', why: ['At least 5 days of effective treatment. The smear result no longer decides: dead bacilli stay visible.', 'Never applies to a hospital, prison or shelter.'], missing: [] };
}

/* ───────────── NTM */
export interface NtmIn { sx: boolean; excl: boolean; img: 'none' | 'nodular' | 'cavity'; sputa: number; same: boolean; bal: boolean; biopsy: boolean; bug: 'mac' | 'kansasii' | 'abscessus'; smear: boolean; macR: boolean; kg: number }
export function ntm(x: NtmIn) {
  const clin = x.sx && x.excl, rad = x.img !== 'none';
  const micro = (x.sputa >= 2 && x.same) || x.bal || x.biopsy;
  const how = x.sputa >= 2 && x.same ? `${x.sputa} positive sputum cultures of the same species` : x.bal ? 'one positive bronchial wash or lavage' : x.biopsy ? 'biopsy with mycobacterial features and a positive culture' : x.sputa >= 2 ? 'the sputum cultures grew different species' : x.sputa === 1 ? 'one positive sputum is not enough' : 'no positive culture yet';
  const meets = clin && rad && micro;
  const urgent = x.smear || x.img === 'cavity';
  return { clin, rad, micro, how, meets, urgent };
}
export function macDoses(kg: number, daily: boolean) {
  const k = clamp(kg, 30, 120);
  return daily
    ? { azi: '250 to 500 mg daily', emb: `${Math.round(15 * k)} mg daily (15 mg/kg)`, rif: `${k < 50 ? 450 : 600} mg daily (10 mg/kg)`, amk: `${Math.round(15 * k)} to ${Math.round(25 * k)} mg IV three times a week (15 to 25 mg/kg)` }
    : { azi: '500 mg three times a week', emb: `${Math.round(25 * k)} mg three times a week (25 mg/kg)`, rif: '600 mg three times a week', amk: '' };
}

/* ───────────── ABPA (revised ISHAM 2024) */
export interface AbpaIn { base: boolean; afIge: number; total: number; igg: boolean; eos: number; ct: boolean; ham: boolean }
export function abpa(x: AbpaIn) {
  const spec = fin(x.afIge) >= 0.35, tot = fin(x.total) >= 500;
  const others = [x.igg, fin(x.eos) >= 500, x.ct || x.ham].filter(Boolean).length;
  const meets = x.base && spec && tot && others >= 2;
  const nearly = x.base && spec && !tot && others === 3;
  return { spec, tot, others, meets: meets || (x.ham && x.base), nearly, byHam: x.ham && x.base && !meets };
}
export function abpaCourse(base: number, now: number, worse: boolean, weeks: number) {
  const b = Math.max(1, fin(base, 1)), ch = (fin(now) - b) / b;
  if (worse && ch >= 0.5 && weeks >= 2) return { ch, tone: 'stop' as Say, title: 'Exacerbation', text: 'Worse for more than 14 days and total IgE at least 50% above the last stable value. Exclude infection, then treat as acute ABPA.' };
  if (ch >= 0.5) return { ch, tone: 'warn' as Say, title: 'IgE is up but the person is not worse', text: 'Repeat IgE and the chest film. A rise alone is a warning, not an exacerbation.' };
  if (worse) return { ch, tone: 'warn' as Say, title: 'Worse without the IgE rise', text: 'Think of an asthma or bronchiectasis flare first, not ABPA.' };
  if (ch <= -0.2 && weeks >= 8) return { ch, tone: 'ok' as Say, title: 'Response', text: 'IgE has fallen by at least 20% at 8 weeks. With symptoms at least 50% better this counts as a response. IgE rarely returns to normal: the new low is the baseline.' };
  return { ch, tone: 'info' as Say, title: 'No clear change', text: 'Judge the response at 8 weeks: symptoms at least 50% better plus IgE down by 20% or more, or opacities more than 50% smaller.' };
}

/* ───────────── fungus ranking (teaching weights, not a validated score) */
export type Fungus = 'histo' | 'blasto' | 'cocci' | 'ia' | 'mucor' | 'crypto' | 'ball' | 'abpa';
export type Zone = 'ohio' | 'lakes' | 'southwest' | 'texas' | 'other';
export type Host = 'normal' | 'neutro' | 'tnf' | 'hiv' | 'dka' | 'asthma' | 'oldcavity';
export type Ct = 'nodes' | 'consol' | 'halo' | 'reverse' | 'cavity' | 'ball' | 'nodules' | 'mucus';
export type Expo = 'none' | 'bats' | 'wood' | 'dust' | 'pigeon';
const W: Record<Fungus, { zone: Partial<Record<Zone, number>>; host: Partial<Record<Host, number>>; ct: Partial<Record<Ct, number>>; ex: Partial<Record<Expo, number>> }> = {
  histo: { zone: { ohio: 3, lakes: 1.5, texas: 1.5 }, host: { normal: 1, tnf: 2, hiv: 2 }, ct: { nodes: 3, nodules: 2, cavity: 1, consol: 1 }, ex: { bats: 3 } },
  blasto: { zone: { ohio: 2, lakes: 3, texas: 0.5 }, host: { normal: 1, tnf: 1 }, ct: { consol: 3, nodules: 1, cavity: 1 }, ex: { wood: 3 } },
  cocci: { zone: { southwest: 4, texas: 3 }, host: { normal: 1, tnf: 2, hiv: 1, dka: 1 }, ct: { cavity: 2, consol: 2, nodes: 2, nodules: 1 }, ex: { dust: 3 } },
  ia: { zone: {}, host: { neutro: 5, tnf: 1 }, ct: { halo: 4, nodules: 1, cavity: 1, consol: 1, ball: 1 }, ex: { wood: 0.5, dust: 0.5 } },
  mucor: { zone: {}, host: { dka: 4, neutro: 3 }, ct: { reverse: 5, nodules: 2, consol: 1 }, ex: {} },
  crypto: { zone: { other: 0.5 }, host: { hiv: 4, tnf: 1 }, ct: { nodules: 2, consol: 1, cavity: 0.5 }, ex: { pigeon: 3 } },
  ball: { zone: {}, host: { oldcavity: 5 }, ct: { ball: 5, cavity: 1 }, ex: {} },
  abpa: { zone: {}, host: { asthma: 5 }, ct: { mucus: 5 }, ex: {} },
};
export function rankFungi(zone: Zone, host: Host, ct: Ct, ex: Expo): { id: Fungus; pts: number; parts: { k: 'place' | 'host' | 'image' | 'exposure'; v: number }[] }[] {
  return (Object.keys(W) as Fungus[]).map((id) => {
    const w = W[id];
    const parts = [
      { k: 'place' as const, v: w.zone[zone] ?? 0 }, { k: 'host' as const, v: w.host[host] ?? 0 }, { k: 'image' as const, v: w.ct[ct] ?? 0 }, { k: 'exposure' as const, v: w.ex[ex] ?? 0 },
    ];
    return { id, pts: parts.reduce((s, p) => s + p.v, 0), parts };
  }).sort((a, b) => b.pts - a.pts);
}

/* ───────────── cavity: clue weights (teaching aid) and the wall-thickness data (Woodring, plain film, solitary cavities) */
export type Cause = 'tb' | 'ntm' | 'abscess' | 'ball' | 'cocci' | 'emboli' | 'cancer' | 'gpa';
export type Clue = 'upper' | 'dependent' | 'periph' | 'rml' | 'fluid' | 'sat' | 'moves' | 'smoker' | 'aspir' | 'born' | 'ivdu' | 'copd' | 'sw' | 'kidney' | 'slow' | 'acute' | 'thin' | 'thick';
const CW: Record<Cause, Partial<Record<Clue, number>>> = {
  tb: { upper: 3, sat: 2, born: 3, slow: 2 }, ntm: { upper: 1.5, rml: 3, copd: 2, slow: 2, thin: 1.5 }, abscess: { dependent: 3, fluid: 3, aspir: 3, acute: 1.5, thick: 1 },
  ball: { upper: 1.5, moves: 6, copd: 1, slow: 1 }, cocci: { sw: 4, thin: 2, periph: 0.5, slow: 0.5 }, emboli: { periph: 3, ivdu: 4, acute: 2 }, cancer: { smoker: 3, thick: 4, slow: 1.5 }, gpa: { kidney: 5, thick: 1, periph: 0.5 },
};
export function cavityRank(clues: Clue[], wall: number): { id: Cause; pts: number }[] {
  const all: Clue[] = [...clues, ...(wall <= 4 ? ['thin' as const] : wall > 15 ? ['thick' as const] : [])];
  return (Object.keys(CW) as Cause[]).map((id) => ({ id, pts: all.reduce((s, c) => s + (CW[id][c] ?? 0), 0) })).sort((a, b) => b.pts - a.pts);
}
export const wallBand = (mm: number) => (fin(mm) <= 4 ? { l: '4 mm or less', benign: 94, n: '30 of 32' } : fin(mm) <= 15 ? { l: '5 to 15 mm', benign: 60, n: '33 of 55' } : { l: 'over 15 mm', benign: 10, n: '4 of 39' });

/* ───────────── checks */
const base: RegPt = { age: 40, kg: 70, site: 'lung', res: 'ds', preg: false, hiv: 'no', cavity: false, pos2: false, noPza: false };
export const TESTS: SelfTest[] = [
  ['TB: isoniazid 5 mg/kg at 50 kg', inhDaily(50), 250, 0],
  ['TB: isoniazid capped at 300 mg', inhDaily(80), 300, 0],
  ['TB: 3HP rifapentine at 32.1 kg', rptBand(32.1), 750, 0],
  ['TB: 3HP rifapentine at 14 kg', rptBand(14), 300, 0],
  ['TB: 3HP isoniazid, 6 y, 21 kg (525 rounded up)', inh3hp(6, 21), 550, 0],
  ['TB: 3HP isoniazid capped, adult 70 kg', inh3hp(30, 70), 900, 0],
  ['TB: TST cut-off, HIV beats born abroad', tstCut(['born', 'hiv']), 5, 0],
  ['TB: TST 12 mm with no risk factor is negative', tstPositive(12, []) ? 1 : 0, 0, 0],
  ['TB: QFT nil 0.05, TB1 0.40 is positive', qftRead(0.05, 0.4, 0.1, 8).result === 'positive' ? 1 : 0, 1, 0],
  ['TB: QFT nil 4, TB1 4.6 is under 25% of nil', qftRead(4, 4.6, 4.2, 10).result === 'negative' ? 1 : 0, 1, 0],
  ['TB: QFT low mitogen is indeterminate', qftRead(0.1, 0.1, 0.1, 0.3).result === 'indeterminate' ? 1 : 0, 1, 0],
  ['TB: T-SPOT 6 spots is borderline', tspotRead(1, 7, 2, 30).result === 'borderline' ? 1 : 0, 1, 0],
  ['TB: SHINE tablets at 13 kg', childTabs(13), 3, 0],
  ['TB: ALT 4x with symptoms stops', altRule(4, true).stop ? 1 : 0, 1, 0],
  ['TB: ALT 4x without symptoms goes on', altRule(4, false).stop ? 1 : 0, 0, 0],
  ['TB: cavity and positive 2-month culture = 9 months', regPlan('hrze', { ...base, cavity: true, pos2: true }).months, 9, 0],
  ['TB: adult default regimen is HRZE', regFit(base)[0].id === 'hrze' ? 1 : 0, 1, 0],
  ['TB: nonsevere TB at 4 years gets 4 months', regFit({ ...base, age: 4, kg: 15, site: 'mild' })[0].id === 'shine' ? 1 : 0, 1, 0],
  ['TB: cavity alone = 6 months', regPlan('hrze', { ...base, cavity: true }).months, 6, 0],
  ['TB: risk 10%, 2 years after infection, no factor', remaining(0.1, 2, 1), 0.038, 0.0005],
  ['NTM: one sputum does not meet the criteria', ntm({ sx: true, excl: true, img: 'nodular', sputa: 1, same: true, bal: false, biopsy: false, bug: 'mac', smear: false, macR: false, kg: 55 }).meets ? 1 : 0, 0, 0],
  ['ABPA: IgE 480 is under the threshold', abpa({ base: true, afIge: 2, total: 480, igg: true, eos: 700, ct: false, ham: false }).meets ? 1 : 0, 0, 0],
  ['Cavity: wall 3 mm is 94% benign', wallBand(3).benign, 94, 0],
  ['Fungi: Arizona cavity ranks Coccidioides first', rankFungi('southwest', 'normal', 'cavity', 'dust')[0].id === 'cocci' ? 1 : 0, 1, 0],
];
