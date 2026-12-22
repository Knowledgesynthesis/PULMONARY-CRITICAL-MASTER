import type { Pillar, Topic } from './types';
import { DOMAINS } from './all';

export const PILLARS: Record<Pillar, { name: string; blurb: string; hue: number }> = {
  foundations: { name: 'Gas exchange', blurb: 'Respiratory failure, blood gases, oxygen and noninvasive support', hue: 200 },
  ventilator: { name: 'Airway and ventilator', blurb: 'Ventilator waveforms, asynchrony, liberation, intubation and sedation', hue: 225 },
  ards: { name: 'ARDS and ECMO', blurb: 'Definition, lung-protective ventilation, proning and extracorporeal support', hue: 265 },
  airways: { name: 'Asthma and COPD attacks', blurb: 'Acute severe asthma, COPD exacerbation and noninvasive ventilation', hue: 160 },
  infection: { name: 'Lung infection', blurb: 'Pneumonia, respiratory viruses, tuberculosis, NTM and fungi', hue: 110 },
  vascular: { name: 'Pulmonary vascular', blurb: 'Pulmonary embolism, pulmonary hypertension and right heart failure', hue: 350 },
  pleura: { name: 'Pleura and bleeding', blurb: 'Effusion and empyema, pneumothorax, hemoptysis', hue: 30 },
  sleep: { name: 'Sleep and hypoventilation', blurb: 'Obstructive and central sleep apnea, obesity and neuromuscular hypoventilation', hue: 285 },
  shock: { name: 'Shock and ICU care', blurb: 'Shock hemodynamics, sepsis and the daily ICU bundle', hue: 10 },
  children: { name: 'Children', blurb: 'Bronchiolitis, croup and the upper airway, pediatric ARDS, newborn lung disease', hue: 140 },
};

export const PILLAR_ORDER: Pillar[] = ['foundations', 'ventilator', 'ards', 'airways', 'infection', 'vascular', 'pleura', 'sleep', 'shock', 'children'];

/** Topics in teaching order: grouped by pillar, domain order within a pillar. */
export const TOPICS: Topic[] = PILLAR_ORDER.flatMap((p) => DOMAINS.flatMap((d) => d.topics).filter((t) => t.pillar === p));
export const TOPIC: Record<string, Topic> = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
