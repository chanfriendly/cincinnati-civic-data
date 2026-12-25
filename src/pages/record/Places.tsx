/** Where to go nearby: the community council, recreation centers and community health centers. */

import careFile from '../../../public/data/healthcare_facilities.json';
import centerFile from '../../../public/data/recreation_centers.json';
import transitFile from '../../../public/data/neighborhood_transit_equity.json';
import { Out } from '../../components/v2/Evidence';
import type { Neighborhood } from '../../data/neighborhoods';
import { distanceMiles } from '../../utils/api';
import { CommunityCouncils } from '../neighborhood/WhoToTalkTo';

const NEAREST = 3;
const MIDDLES = new Map(transitFile.map((t) => [t.key, t]));
/** Only the federally funded centers: the rest of that file is a volunteer map with gaps. */
const HEALTH_CENTERS = careFile.filter((c) => c.type === 'fqhc');

interface Place { name: string; address: string | null; phone: string | null; site: string | null; miles: number; inside: boolean }

function nearest(nb: Neighborhood, all: Array<Omit<Place, 'miles' | 'inside'> & { lat: number; lon: number; neighborhood: string | null }>): Place[] {
  const from = MIDDLES.get(nb.key)!;
  return all
    .map((p) => ({ ...p, miles: distanceMiles(from.lat, from.lon, p.lat, p.lon), inside: p.neighborhood === nb.key }))
    .sort((a, b) => Number(b.inside) - Number(a.inside) || a.miles - b.miles)
    .filter((p, i) => p.inside || i < NEAREST);
}

function Listing({ places }: { places: Place[] }) {
  return (
    <>
      {places.map((p) => (
        <div key={`${p.name}${p.address}`} className="talk-item">
          <p className="talk-name">{p.site ? <Out href={p.site}>{p.name}</Out> : p.name}</p>
          {p.address && <p>{p.address}</p>}
          <p>
            {p.phone && <><a className="link" href={`tel:${p.phone}`}>{p.phone}</a>. </>}
            {p.inside ? 'In the neighborhood.' : `About ${Number(p.miles.toFixed(1)) === 1 ? '1 mile' : `${p.miles.toFixed(1)} miles`} away.`}
          </p>
        </div>
      ))}
    </>
  );
}

export default function Places({ nb }: { nb: Neighborhood }) {
  const centers = nearest(nb, centerFile.map((c) => ({ ...c, site: c.url })));
  const care = nearest(nb, HEALTH_CENTERS.map((c) => ({
    ...c, address: c.address?.replace(/, OH \d{5}$/, '') ?? null,
    site: c.website ? (/^https?:/.test(c.website) ? c.website : `https://${c.website}`) : null,
  })));
  return (
    <div className="talk">
      <CommunityCouncils nb={nb} />
      <div>
        <h3>Recreation centers</h3>
        <p>Run by the City. Hours and programs change with the season, so check before you go.</p>
        <Listing places={centers} />
        <p className="fine talk-item">Source: <Out href="https://www.cincinnati-oh.gov/recreation/">Cincinnati Recreation Commission</Out>.</p>
      </div>
      <div>
        <h3>Community health centers</h3>
        <p>
          Doctors, and often dentists and counselors. They see patients whether or not they can pay, and charge less when
          a household’s income is low. Call before you go.
        </p>
        <Listing places={care} />
        <p className="fine talk-item">Source: <Out href="https://findahealthcenter.hrsa.gov/">U.S. Health Resources and Services Administration</Out>.</p>
      </div>
    </div>
  );
}
