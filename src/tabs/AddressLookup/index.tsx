/**
 * What public records say about one address (#address).
 *
 * Mapbox finds the address; the point is placed in one of the City's 50
 * neighborhoods using the City's own boundaries (utils/geo.ts); then each
 * question asks its own source and shows its answer while it is closed.
 *
 * Questions that only the City of Cincinnati can answer are left out for a
 * point outside it. The address finder also covers suburbs and the cities
 * inside Cincinnati (Norwood, St. Bernard, Elmwood Place), where a missing City
 * record would wrongly read as "nothing found".
 *
 * The address is never put in the page's link: it stays out of the browser's
 * history and out of anything someone shares.
 */

import { useEffect, useRef } from 'react';
import { CivicCalendar } from '../../components/ui';
import { Out } from '../../components/v2/Evidence';
import { correctionLink } from '../../config/correction';
import type { Neighborhood } from '../../data/neighborhoods';
import { handOverAddress } from '../../search/search';
import { ohgoEnabled } from '../../utils/api';
import { neighborhoodAt } from '../../utils/geo';
import { useKept } from '../../utils/useKept';
import { useLoad, type Loaded } from '../../utils/useLoad';
import AddressSearch from './AddressSearch';
import Crime from './Crime';
import Flood from './Flood';
import { canLookUp, type Place } from './geocode';
import Lead from './Lead';
import Nearby from './Nearby';
import Question from './Question';
import Records from './Records';
import StreetMap from './StreetMap';
import Traffic from './Traffic';
import Voting from './Voting';
import Zoning from './Zoning';

const ASKED = [
  'What has the City recorded here?',
  'Is the water pipe lead?',
  'Could it flood?',
  'What can be built here?',
  'What can you walk to?',
  'What crime gets reported nearby?',
  'Where do you vote?',
  'Who decides what gets built here?',
];

function Start({ onFound }: { onFound: (p: Place) => void }) {
  return (
    <div className="wrap addr-start">
      <div>
        <h1 className="title">What do public records say about your address?</h1>
        <p className="lead">
          The City, the county and FEMA each keep their own records of a property. Type a street address to see what they
          have, in plain words.
        </p>
        <AddressSearch
          label="Street address in Hamilton County" onFound={onFound} fromMain
          help={canLookUp && (
            <p>
              No address in mind?{' '}
              <button type="button" className="link" onClick={() => handOverAddress('801 Plum St')}>Try City Hall, 801 Plum Street</button>
            </p>
          )}
        />
        <p className="fine addr-private">
          What you type goes to Mapbox, the company that finds the address on a map. Then the City, the county and FEMA are
          asked for their records of that spot. This site keeps none of it.
        </p>
      </div>
      <section aria-labelledby="addr-asked">
        <h2 id="addr-asked" className="picker-place">What you’ll find out</h2>
        <ul className="addr-asked">{ASKED.map((q) => <li key={q}>{q}</li>)}</ul>
      </section>
    </div>
  );
}

/** Nothing to wait for: the usual meeting times are kept by hand. */
const MEETINGS: Loaded<true> = { data: true, error: null, retry: () => {} };

function Where({ at }: { at: Loaded<{ nb: Neighborhood | null }> }) {
  if (at.error) return <p className="lead">We couldn’t check which neighborhood this is in. <button type="button" className="link" onClick={at.retry}>Try again</button></p>;
  if (!at.data) return <p className="lead">{'\u00a0'}</p>;
  const { nb } = at.data;
  if (nb) return <p className="lead">In the neighborhood of <a className="link" href={`#neighborhoods/${nb.key}`}>{nb.name}</a>, by the City’s boundaries.</p>;
  return (
    <>
      <p className="lead">This address is outside the City of Cincinnati.</p>
      <p className="addr-outside">
        It may be in a suburb, or in one of the cities that Cincinnati surrounds: Norwood, St. Bernard and Elmwood Place. The
        City’s records stop at its border, so we can’t show property records, lead pipes, zoning or crime here.
      </p>
    </>
  );
}

function Result({ place, search }: { place: Place; search: React.ReactNode }) {
  // Wrapped, so that "outside the city" isn't mistaken for "still waiting".
  const at = useLoad(`nb:${place.lat},${place.lng}`, async () => ({ nb: await neighborhoodAt(place.lat, place.lng) }));
  const nb = at.data?.nb ?? null;
  // If the boundaries didn't load, the City's own questions still work.
  const inCity = at.error !== null || nb !== null;
  const settled = at.data !== null || at.error !== null;
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);

  return (
    <>
      <header className="wrap nb-top addr-top">
        <div>
          {search}
          <h1 ref={title} tabIndex={-1} className="title nb-name">{place.street}</h1>
          <p className="addr-town">{place.town}</p>
          <Where at={at} />
          {place.estimated && (
            <p className="fine addr-estimate">
              The address finder estimated this spot from the numbers at each end of the block. If the dot on the map is
              off, the answers about flooding and zoning may be too.
            </p>
          )}
        </div>
        <StreetMap at={place} label={`Street map around ${place.street}`} />
      </header>

      {settled && (
        <section className="wrap nb-section" aria-labelledby="addr-says">
          <h2 id="addr-says" className="heading">What the records say</h2>
          <div className="questions">
            {inCity && <Records place={place} />}
            {inCity && <Lead place={place} nb={nb} />}
            <Flood place={place} />
            {inCity && <Zoning place={place} />}
            <Nearby place={place} />
            {inCity && <Crime place={place} nb={nb} />}
            <Voting place={place} />
            {inCity && (
              <Question
                text="Who decides what gets built here, and when do they meet?" from={MEETINGS} asking="" missing=""
                answer={() => <p>The City Planning Commission reviews zoning changes, usually on the first and third Fridays. City Council votes on them, most Wednesdays.</p>}
                more={() => 'Where and when'}
              >
                {() => <CivicCalendar />}
              </Question>
            )}
            {ohgoEnabled && <Traffic place={place} />}
          </div>
        </section>
      )}

      <section className="band band-paper nb-check no-print" aria-labelledby="addr-check">
        <div className="wrap nb-check-row">
          <div>
            <h2 id="addr-check" className="heading">Does this match what you know?</h2>
            <p className="nb-intro">
              You know this place better than a database does. Records can be late, or filed under the wrong address. If
              something looks wrong, say so and we’ll check it. The form doesn’t include the address unless you add it.
            </p>
          </div>
          <a className="btn btn-main" href={correctionLink({ about: 'The address page' })} target="_blank" rel="noopener noreferrer">
            Tell us if we’re wrong
          </a>
        </div>
      </section>

      <div className="wrap nb-section">
        {nb && (
          <>
            <h2 className="heading no-print">What about the neighborhood?</h2>
            <ul className="nb-more no-print">
              <li>
                <a className="link" href={`#neighborhoods/${nb.key}`}>What stands out in {nb.name}</a>
                <p>Rents, health, buses and what people call the City about, next to the city as a whole.</p>
              </li>
              <li>
                <a className="link" href={`#sheet/${nb.key}`}>A page to take to a meeting</a>
                <p>Pick the facts that matter to you and print them on one sheet, with who decides and when they meet.</p>
              </li>
              <li>
                <a className="link" href="#displacement/owners">Who owns a building</a>
                <p>The owner the county lists, what else that company has, and what work has been done.</p>
              </li>
            </ul>
          </>
        )}
        <p className="sources addr-sources">
          Sources: addresses from <Out href="https://www.mapbox.com/">Mapbox</Out>, neighborhood boundaries from the City of
          Cincinnati (2020). Each answer names its own.
        </p>
      </div>
    </>
  );
}

export default function AddressLookup() {
  const [place, setPlace] = useKept<Place | null>('address', null);
  const found = (p: Place) => { setPlace(p); window.scrollTo({ top: 0, behavior: 'instant' }); };
  if (!place) return <Start onFound={found} />;
  return (
    <article>
      {/* A new address starts afresh, with every question closed. */}
      <Result
        key={`${place.lat},${place.lng},${place.street}`} place={place}
        search={<AddressSearch label="Look up another address" onFound={found} fromMain />}
      />
    </article>
  );
}
