import type { Domain } from './types';
import { DOMAIN as gas } from './domains/gas';
import { DOMAIN as vent } from './domains/vent';
import { DOMAIN as airway } from './domains/airway';
import { DOMAIN as ards } from './domains/ards';
import { DOMAIN as obstr } from './domains/obstr';
import { DOMAIN as pna } from './domains/pna';
import { DOMAIN as tb } from './domains/tb';
import { DOMAIN as pe } from './domains/pe';
import { DOMAIN as pleura } from './domains/pleura';
import { DOMAIN as sleep } from './domains/sleep';
import { DOMAIN as icu } from './domains/icu';
import { DOMAIN as peds } from './domains/peds';

export const DOMAINS: Domain[] = [gas, vent, airway, ards, obstr, pna, tb, pe, pleura, sleep, icu, peds];
export const ALL_SOURCES = DOMAINS.flatMap((d) => d.sources);
export const ALL_NOT_CONFIRMED = DOMAINS.flatMap((d) => d.notConfirmed);
