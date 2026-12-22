// Pages that carry guideline links and the author's own text. Edit the text in ./notes/<id>.md.
import intubation from './notes/intubation.md?raw';
import sedation from './notes/sedation.md?raw';

export interface NoteLink { label: string; url: string }
export interface Note { id: string; name: string; icon: string; hue: number; text: string; links: NoteLink[]; more?: NoteLink[] }

const clean = (s: string) => s.replace(/<!--[\s\S]*?-->/g, '').trim();

export const NOTES: Note[] = [
  {
    id: 'intubation', name: 'Intubation', icon: 'Stethoscope', hue: 230, text: clean(intubation),
    links: [
      { label: 'Difficult Airway Society 2025 guidelines for management of unanticipated difficult tracheal intubation in adults', url: 'https://das.uk.com/new-das-2025-intubation-guidelines/' },
      { label: 'Society of Critical Care Medicine 2023. Guidelines for rapid sequence intubation in the critically ill adult patient', url: 'https://www.sccm.org/clinical-resources/guidelines/guidelines/guidelines-rapid-sequence-intubation' },
      { label: 'American Society of Anesthesiologists 2022. Practice guidelines for management of the difficult airway', url: 'https://pubmed.ncbi.nlm.nih.gov/34762729/' },
      { label: 'Difficult Airway Society and partners 2018. Guidelines for the management of tracheal intubation in critically ill adults', url: 'https://pubmed.ncbi.nlm.nih.gov/29406182/' },
      { label: 'ESAIC and British Journal of Anaesthesia. Airway management in neonates and infants: joint guidelines', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10720842' },
    ],
  },
  {
    id: 'sedation', name: 'Sedation', icon: 'Pill', hue: 275, text: clean(sedation),
    links: [
      { label: 'Society of Critical Care Medicine 2025. Focused update of the PADIS guidelines for adults in the ICU', url: 'https://www.sccm.org/clinical-resources/guidelines/guidelines/focused-update-padis-guideline' },
      { label: 'Society of Critical Care Medicine 2018. PADIS guidelines for adults in the ICU', url: 'https://sccm.org/clinical-resources/guidelines/guidelines/guidelines-for-the-prevention-and-management-of-pa' },
      { label: 'Society of Critical Care Medicine 2022. PANDEM guidelines for infants and children', url: 'https://sccm.org/clinical-resources/guidelines/guidelines/pandem-guidelines-for-infants-and-children' },
    ],
    more: [{ label: 'Delirium, on Neuro Master', url: 'https://neuro-master.vercel.app/learn/delirium' }],
  },
];

/** Where a subject this site leaves out is covered, shown on the topic it belongs to and on the Sources page. */
export const ELSEWHERE: Record<string, { text: string; links: NoteLink[] }> = {
  'pe-dx': { text: 'Treatment of pulmonary embolism is not covered here.', links: [{ label: 'See the pulmonary embolism topic on Cardio Master', url: 'https://cardio-master.vercel.app/learn/pe' }] },
  'icu-care': { text: 'Delirium assessment is not covered here.', links: [{ label: 'See the delirium topic on Neuro Master', url: 'https://neuro-master.vercel.app/learn/delirium' }] },
};
