import type { SelfTest } from './types';
import { TESTS as gas } from './gas';
import { TESTS as vent } from './vent';
import { TESTS as airway } from './airway';
import { TESTS as ards } from './ards';
import { TESTS as obstr } from './obstr';
import { TESTS as pna } from './pna';
import { TESTS as tb } from './tb';
import { TESTS as pe } from './pe';
import { TESTS as pleura } from './pleura';
import { TESTS as sleep } from './sleep';
import { TESTS as icu } from './icu';
import { TESTS as peds } from './peds';

export type { SelfTest };
/** Hand-worked numbers every formula must reproduce; run by scripts/check-content.ts before each build. */
export const SELF_TESTS: SelfTest[] = [...gas, ...vent, ...airway, ...ards, ...obstr, ...pna, ...tb, ...pe, ...pleura, ...sleep, ...icu, ...peds];
