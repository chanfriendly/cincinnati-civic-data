/** Flood risk at the point, from FEMA's flood map (or the county's copy when FEMA doesn't answer). */

import { Out } from '../../components/v2/Evidence';
import { fetchFloodZone } from '../../utils/api';
import { useLoad } from '../../utils/useLoad';
import type { Place } from './geocode';
import Question from './Question';

interface Flood { zone: string | null; shaded: boolean; high: boolean; fromCounty: boolean }

/** FEMA's Special Flood Hazard Area: at least a 1% chance of flooding in any year. */
const HIGH = ['A', 'AE', 'AH', 'AO', 'AR', 'A99', 'V', 'VE'];

async function loadFlood({ lat, lng }: Place): Promise<Flood> {
  const row = (await fetchFloodZone(lat, lng))[0] as Record<string, unknown> | undefined;
  const zone = row?.FLD_ZONE ? String(row.FLD_ZONE) : null;
  return {
    zone,
    shaded: zone === 'X' && /0\.2 PCT/i.test(String(row?.ZONE_SUBTY ?? '')),
    high: zone !== null && HIGH.includes(zone),
    fromCounty: row?.VIA_CAGIS === true,
  };
}

function answer({ zone, shaded, high }: Flood): string {
  if (high) return 'Yes. FEMA’s flood map puts this spot in a high-risk area, with at least a 1 in 100 chance of flooding in any year.';
  if (shaded) return 'It could. FEMA’s flood map gives this spot a 1 in 500 chance of flooding in any year.';
  if (zone === 'D') return 'FEMA hasn’t studied the risk here.';
  if (zone) return 'FEMA’s flood map shows little risk here. A storm can still back up a drain or flood a basement.';
  return 'FEMA’s flood map says nothing about this spot.';
}

const Insurance = () => <Out href="https://www.floodsmart.gov">National Flood Insurance Program</Out>;

function Details({ zone, shaded, high, fromCounty }: Flood) {
  return (
    <>
      <div className="topic-help">
        {high ? (
          <>
            <div>
              <h4 className="topic-sub">If you own or rent here</h4>
              <ul>
                <li>
                  Homeowners and renters insurance don’t cover floods. Flood insurance is sold through the <Insurance /> and
                  by private insurers. A new policy from the program usually takes 30 days to start.
                </li>
                <li>
                  Lenders have to require flood insurance here for a mortgage that is backed by the federal government or
                  made by a federally regulated bank.
                </li>
              </ul>
            </div>
            <div>
              <h4 className="topic-sub">If the building sits higher than the map says</h4>
              <ul>
                <li>
                  An elevation certificate shows how high the building is next to the expected flood level. It can lower
                  the price. Ask your insurance agent.
                </li>
                <li>
                  You can ask FEMA to take the building out of the high-risk area, with a{' '}
                  <Out href="https://hazards.fema.gov/femaportal/onlinelomc/signin">Letter of Map Amendment</Out>. FEMA doesn’t
                  charge to review one.
                </li>
              </ul>
            </div>
          </>
        ) : (
          <div>
            <h4 className="topic-sub">You may still want flood insurance</h4>
            <ul>
              <li>The map is about rivers and creeks. Many flood insurance claims come from outside the high-risk areas, after heavy rain or a backed-up drain. See <a className="link" href="#climate/basements">whose basement floods</a>.</li>
              <li>Homeowners and renters insurance don’t cover floods. You can buy flood insurance here through the <Insurance />.</li>
            </ul>
          </div>
        )}
      </div>
      <p className="source-line">
        {zone && <>FEMA’s name for this area is Zone {zone}{shaded ? ', shaded' : ''}. </>}
        Source: <Out href="https://msc.fema.gov/portal/home">FEMA’s National Flood Hazard Layer</Out>
        {fromCounty && ', from Hamilton County’s copy, because FEMA’s own service didn’t answer'}.
      </p>
    </>
  );
}

export default function FloodQuestion({ place }: { place: Place }) {
  const from = useLoad(`flood:${place.lat},${place.lng}`, () => loadFlood(place));
  return (
    <Question
      text="Could it flood?" from={from} asking="Asking FEMA for its flood map…" missing="The flood map"
      answer={(d) => <p>{answer(d)}</p>} more={(d) => (d.high ? 'What to do' : 'See more')}
    >
      {(d) => <Details {...d} />}
    </Question>
  );
}
