/** Apartment buildings where HUD pays part of the rent, and the contracts that end soon. */

import hudFile from '../../../public/data/hud_affordable_housing.json';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import TallyBars from '../../components/v2/TallyBars';
import type { Neighborhood } from '../../data/neighborhoods';
import { count } from '../../facts/words';
import type { NeighborhoodHUDStats } from '../../types';
import { localDay } from '../../utils/soql';

const HUD = hudFile as unknown as Record<string, NeighborhoodHUDStats | undefined>;

/** HUD's program codes, by who the homes were built for. */
const KINDS: Array<{ label: string; codes: string[] }> = [
  { label: 'Under a Section 8 contract', codes: ['Sec 8 NC', 'Sec 8 SR', 'LMSA', 'PD/8 Existing', 'PD/8 SR', 'HFDA/8 NC', 'HFDA/8 SR', 'RAD Mod Rehab Conv'] },
  { label: 'Built for older people or people with disabilities', codes: ['202/8 NC', 'PRAC/202', 'PRAC/811', '811 PRA DEMO'] },
  { label: 'Used to be public housing', codes: ['RAD PH Conv'] },
];

const KEEP_CAPITALS = /^(OTR|II|III|IV|VI|I|V|LLC|LP|UC)$/;
/** "ST PAUL VILLAGE I" as "St Paul Village I" */
const calmer = (s: string) =>
  s.split(' ').map((w) => (KEEP_CAPITALS.test(w) ? w : w.toLowerCase().replace(/(^|[-.(])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()))).join(' ');

const monthOf = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

export default function LoweredRents({ nb }: { nb: Neighborhood }) {
  const here = HUD[nb.key];
  if (!here) return <p className="record-say">HUD’s list has no buildings in {nb.name}.</p>;

  const known = new Set(KINDS.flatMap((k) => k.codes));
  const rows = [
    ...KINDS.map((k) => ({ label: k.label, value: k.codes.reduce((s, c) => s + (here.byProgram[c] ?? 0), 0) })),
    { label: 'Another HUD program', value: Object.entries(here.byProgram).reduce((s, [c, n]) => s + (known.has(c) ? 0 : n), 0) },
  ].filter((r) => r.value > 0);
  const today = localDay(new Date());
  const ending = here.expiringProperties.filter((p) => p.contractEnd >= today);

  return (
    <>
      <p className="record-say">
        HUD pays part of the rent for {count(here.totalAssistedUnits)} homes here,
        in {count(here.propertyCount)} {here.propertyCount === 1 ? 'building or complex' : 'buildings or complexes'}.
      </p>
      <TallyBars rows={rows} caption={`Homes with HUD help in ${nb.name}, by kind`} />
      {ending.length > 0 && (
        <>
          <h4 className="record-small">Contracts that end in the next five years</h4>
          <ul className="record-list">
            {ending.map((p) => (
              <li key={p.name + p.contractEnd}>
                <strong>{calmer(p.name)}</strong>, {p.address}. {count(p.units)} homes. Ends in {monthOf(p.contractEnd)}.
              </li>
            ))}
          </ul>
          <p className="fine">
            An end date is not a closing date. The owner can renew, and some have already agreed to. An owner who wants to leave the program has to tell
            tenants a year ahead, and tenants who qualify get a voucher that can help them stay.
            See <Out href="https://www.hud.gov/hud-partners/multifamily-section8-renewal">HUD’s rules for owners</Out>. If
            you live in one of these buildings and have questions, call Legal Aid
            at <a className="link" href="tel:513-241-9400">513-241-9400</a>.
          </p>
        </>
      )}
      <Point title="What this list leaves out">
        <p>
          Public housing run by the Cincinnati Metropolitan Housing Authority, vouchers that people take with them when
          they move, and buildings financed only with tax credits. Contracts for housing for older people and people with
          disabilities are renewed on a set cycle, so their end dates aren’t shown.
        </p>
      </Point>
      <p className="source-line">
        Source: <Out href="https://www.hud.gov/hud-partners/multifamily">U.S. Department of Housing and Urban Development</Out>,
        assisted multifamily properties, copied {new Date(`${here.asOf}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}.
      </p>
    </>
  );
}
