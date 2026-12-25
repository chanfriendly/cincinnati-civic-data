/** What can be built at the point: the City's zoning district, and its historic district if it is in one. */

import { Out } from '../../components/v2/Evidence';
import { list } from '../../facts/words';
import { fetchHistoricDistrict, fetchZoning } from '../../utils/api';
import { useLoad } from '../../utils/useLoad';
import type { Place } from './geocode';
import Question from './Question';
import { zoneOf, type Zone } from './zones';

interface Zoning {
  code: string | null;
  zone: Zone | null;
  /** Names of the historic districts it is in; null if the county didn't answer. */
  historic: string[] | null;
}

async function loadZoning({ lat, lng }: Place): Promise<Zoning> {
  const [zones, historic] = await Promise.all([
    fetchZoning(lat, lng),
    fetchHistoricDistrict(lat, lng).then((rows) => rows.map((r) => String(r.HD_NAME ?? '').trim()).filter(Boolean), () => null),
  ]);
  const code = zones[0]?.ZONING ? String(zones[0].ZONING).trim() : null;
  return { code, zone: code ? zoneOf(code) : null, historic };
}

const districts = (names: string[]) => `${list(names)} historic ${names.length === 1 ? 'district' : 'districts'}`;

function answer({ code, zone, historic }: Zoning): string {
  const parts = [];
  if (!code) parts.push('The City’s zoning map has nothing at this spot.');
  else if (!zone) parts.push(`The City’s zoning map calls this spot ${code}.`);
  else {
    parts.push(zone.allows);
    if (zone.reform) {
      parts.push(zone.small
        ? `Since 2024, buildings with two, three or four homes are allowed too, because it’s ${zone.reform}.`
        : `Rules for housing and parking here were eased in 2024, because it’s ${zone.reform}.`);
    }
  }
  if (historic?.length) parts.push(`It’s in the ${districts(historic)}, so work on the outside may need approval first.`);
  return parts.join(' ');
}

function Details({ code, zone, historic }: Zoning) {
  return (
    <>
      <div className="topic-help">
        <div>
          <h4 className="topic-sub">The rules</h4>
          <ul>
            {code && (
              <li>
                The City zones this spot {code}.{' '}
                {zone && <>The full rules are in the City’s zoning code: <Out href={zone.chapter.url}>{zone.chapter.name}</Out>.</>}
              </li>
            )}
            {zone && <li>They also set how tall a building can be, how close it can sit to its neighbors, and what needs a public hearing.</li>}
            {zone && /^SF/.test(zone.code) && (
              <li>A smaller second home on the same lot is allowed when the main one is a single-family house. The code calls it an accessory dwelling unit.</li>
            )}
            <li>This is a summary, not legal advice. A lot can have conditions that no map shows.</li>
          </ul>
        </div>
        {zone?.reform && (
          <div>
            <h4 className="topic-sub">What changed in 2024</h4>
            <ul>
              <li>
                City Council loosened the rules in and around neighborhood business districts and along major transit
                corridors. The change is called Connected Communities.
              </li>
              <li>In those areas, buildings with two, three or four homes are allowed, and a new building with ten homes or fewer doesn’t have to provide parking.</li>
              <li><a className="link" href="#displacement/zoning">Is the zoning reform adding homes?</a></li>
            </ul>
          </div>
        )}
        {historic && historic.length > 0 && (
          <div>
            <h4 className="topic-sub">Historic district</h4>
            <ul>
              <li>
                This spot is in the {districts(historic)}. Work on the outside of a building may need approval from the
                City’s historic conservation staff before it starts.
              </li>
            </ul>
          </div>
        )}
      </div>
      <p className="source-line">
        Source: City zoning and historic districts, from <Out href="https://cagis.hamilton-co.org/">Hamilton County’s map service</Out>.
        {historic === null && ' The list of historic districts didn’t load.'}
      </p>
    </>
  );
}

export default function ZoningQuestion({ place }: { place: Place }) {
  const from = useLoad(`zoning:${place.lat},${place.lng}`, () => loadZoning(place));
  return (
    <Question
      text="What can be built here?" from={from} asking="Asking the county for the zoning map…" missing="The zoning map"
      answer={(d) => <p>{answer(d)}</p>} more={() => 'See the rules'}
    >
      {(d) => <Details {...d} />}
    </Question>
  );
}
