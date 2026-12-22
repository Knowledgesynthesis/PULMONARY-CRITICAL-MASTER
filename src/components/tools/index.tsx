import type { ReactElement } from 'react';
import { TOOLS_GAS } from './Gas';
import { TOOLS_VENT } from './Vent';
import { TOOLS_AIRWAY } from './Airway';
import { TOOLS_ARDS } from './Ards';
import { TOOLS_OBSTR } from './Obstr';
import { TOOLS_PNA } from './Pna';
import { TOOLS_TB } from './Tb';
import { TOOLS_PE } from './Pe';
import { TOOLS_PLEURA } from './Pleura';
import { TOOLS_SLEEP } from './Sleep';
import { TOOLS_ICU } from './Icu';
import { TOOLS_PEDS } from './Peds';

/** Every interactive tool, by the key topics use. */
export const TOOLS: Record<string, () => ReactElement> = {
  ...TOOLS_GAS, ...TOOLS_VENT, ...TOOLS_AIRWAY, ...TOOLS_ARDS, ...TOOLS_OBSTR, ...TOOLS_PNA, ...TOOLS_TB, ...TOOLS_PE, ...TOOLS_PLEURA, ...TOOLS_SLEEP, ...TOOLS_ICU, ...TOOLS_PEDS,
};
