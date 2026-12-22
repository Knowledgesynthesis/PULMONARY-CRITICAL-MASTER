# Pulmonary Critical Master

Interactive pulmonary and critical care medicine for students, residents and clinicians, checked against primary sources in December 2026.

**Live:** https://pulmonary-critical-master.vercel.app

## What is inside
- 31 topics in 10 pillars: gas exchange (respiratory failure, blood gases, oxygen, high flow and NIV), ventilator (basics and waveforms, alarms and asynchrony, liberation), ARDS and ECMO, asthma and COPD attacks, lung infection (community, hospital and ventilator pneumonia, respiratory viruses, TB infection and disease, NTM and fungi), pulmonary vascular (PE diagnosis, pulmonary hypertension), pleura and bleeding (effusion, pneumothorax, hemoptysis), sleep and hypoventilation, shock and ICU care (shock, sepsis, the daily bundle) and children (bronchiolitis, the upper airway, pediatric ARDS, newborn lung disease).
- 118 interactive tools, among them a six-step blood gas engine with an acid-base map, a V/Q lab, a running ventilator with pressure, flow and volume traces, an asynchrony lab, the ARDSNet protocol, an ECMO circuit, a PE workup that compares every rule, a right heart catheter reader, TB regimens on a timeline, a lung ultrasound lab, a three-chamber chest drain, Guyton curves, SOFA-2 and Phoenix scores, and newborn chest films.
- 274 board-style questions, 62 branching cases, 375 flashcards and a formulas page.
- Every fact links to its source; the Sources page lists what was read only as an abstract or summary.

## Your own notes
The Intubation and Sedation pages hold guideline links and a space for the author's text. Edit these files; the page updates with the next deploy:
- `src/content/notes/intubation.md`
- `src/content/notes/sedation.md`

## Develop
```
npm ci
npm run dev
npm run build   # type check, content integrity check (sources, tool keys, math self-tests), then Vite build
```
Stack: Vite 5, React 18, TypeScript, Tailwind, zustand, react-router, vite-plugin-pwa. Content lives in `src/content/domains/*.ts`, tools in `src/components/tools/*.tsx`, formulas and waveform generators in `src/lib/clinical/*.ts`.
