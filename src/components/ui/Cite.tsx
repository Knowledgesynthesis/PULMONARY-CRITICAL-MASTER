import { SRC } from '@/content/sources';

/** Small citation chips that link to the primary source. */
export function Cite({ ids, className = '' }: { ids?: string[]; className?: string }) {
  if (!ids?.length) return null;
  return (
    <span className={`inline-flex flex-wrap gap-1 align-middle ${className}`}>
      {ids.map((id) => {
        const s = SRC[id];
        if (!s) return null;
        return (
          <a
            key={id}
            href={s.url}
            target="_blank"
            rel="noreferrer"
            title={s.label + (s.note ? ` (${s.note})` : '')}
            className="rounded-md border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {shortLabel(id, s.label)}
            {s.note && <span aria-hidden className="ml-0.5 text-amber-600">*</span>}
          </a>
        );
      })}
    </span>
  );
}

const ORGS: [string, string][] = [
  ['American Academy of Pediatrics', 'AAP'], ['American Heart Association', 'AHA'], ['Canadian Paediatric Society', 'CPS'], ['Surviving Sepsis Campaign international guidelines', 'SSC children'],
  ['Surviving Sepsis Campaign', 'SSC'], ['Global Initiative for Asthma', 'GINA'], ['Global Initiative for Chronic', 'GOLD'], ["Royal Children's Hospital Melbourne", 'RCH Melbourne'],
  ["Children's Hospital of Philadelphia", 'CHOP'], ["Queensland Children's Hospital", 'Queensland'], ['Royal Hospital for Children Glasgow', 'RHC Glasgow'], ['University of Maryland', 'U Maryland'],
  ['University of Illinois', 'U Illinois'], ['New Jersey Department of Health', 'New Jersey'], ['Kansas Department of Health', 'Kansas'], ['Maryland Department of Health', 'Maryland'],
  ['Child and Adolescent Health Service, Western Australia', 'Western Australia'], ['National Capital Poison Center', 'Poison Control'], ['NIH NHLBI ARDS', 'ARDSNet protocol'], ['RECOVERY Collaborative', 'RECOVERY'],
  ['American Society of Hematology', 'ASH'], ['European Paediatric Pulmonary', 'EPPVDN'], ['European consensus guidelines', 'European RDS guideline'], ['Chinese Medical Association', 'Chinese consensus'],
  ['Children Healthcare of Atlanta', 'CHOA'], ['Johns Hopkins All Children', 'Johns Hopkins ACH'], ['Connecticut Children', 'Connecticut Children'], ['Rutgers', 'Rutgers'], ['Vanderbilt', 'Vanderbilt'], ['ANDROMEDA-SHOCK capillary', 'ANDROMEDA protocol'],
];

/** A name of a few words for the chip: "Goel 2026", "MSD Manual", "ESICM 2025". The full reference is in the tooltip. */
function shortLabel(id: string, label: string) {
  const u = label.match(/^USPSTF (\d{4})( draft)?:/);
  if (u) return `USPSTF ${u[1]}${u[2] ?? ''}`;
  if (id.startsWith('lbl-')) return label.replace(/ \(.*?\)/g, '').replace(/ FDA label.*| label.*/, '') + ' label';
  const head = label.match(/^([^:]+):/)?.[1] ?? label;
  if (head.length <= 26) return head;
  const years = [...label.matchAll(/(?<![\d:-])(?:19|20)\d{2}(?!\d)/g)].map((m) => m[0]).filter((y) => Number(y) <= 2027);
  const year = id.match(/((?:19|20)\d{2})$/)?.[1] ?? label.match(/((?:19|20)\d{2});/)?.[1] ?? years[years.length - 1];
  const dated = (name: string) => (year && !name.includes(year) ? `${name} ${year}` : name);
  const author = label.match(/^((?:(?:[Dd]e|[Vv]an|[Vv]on|der|den|la|[Dd]el|[Dd]i|[Ll]e|El|Al|St) )*[A-ZÀ-Ž][\p{L}'’-]+(?: [A-ZÀ-Ž][\p{Ll}'’-]+)?) [A-Z]{1,4}(?:,| et al|\. |:)/u);
  if (author) return dated(author[1]);
  const org = ORGS.find(([long]) => label.startsWith(long));
  if (org) return dated(org[1]);
  const trial = label.match(/\(([A-Z][A-Z-]{4,}|SynAIRgy|MIST)\)/);
  if (trial) return trial[1];
  const acronym = label.match(/^(?:\d{4} )?([A-Z][A-Z/]{2,}(?: SHOCK)?)(?= )/);
  if (acronym) return dated(acronym[1]);
  const site = label.match(/StatPearls|MSD Manual|DailyMed|WikEM|OpenAnesthesia|Pediatrics in Review|Life in the Fast Lane/);
  if (site) return site[0];
  const first = label.split(/[.:(,]/)[0].trim();
  if (first.length <= 26) return dated(first);
  const cut = label.slice(0, 27);
  const end = cut.lastIndexOf(' ');
  return `${cut.slice(0, end > 15 ? end : 24).replace(/[ .,;:(]+$/, '')}…`;
}
