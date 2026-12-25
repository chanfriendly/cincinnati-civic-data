/** The voting precinct at the point, and its polling place, from Hamilton County's precinct map. */

import { Out } from '../../components/v2/Evidence';
import { plainCase } from '../../utils/address';
import { fetchVotingPrecinct, type VotingPrecinct } from '../../utils/api';
import { useLoad } from '../../utils/useLoad';
import type { Place } from './geocode';
import Question from './Question';

/** The county writes "ST BERNARD CH OF SPRING GROVE VILLAGE". */
const placeName = (s: string) => plainCase(s).replace(/\bCh\b/, 'Church');

const CHECK = 'https://voterlookup.ohiosos.gov/voterlookup.aspx';

/** Wrapped, so that "no precinct here" isn't mistaken for "still waiting". */
interface Voting { precinct: VotingPrecinct | null }

function Answer({ precinct }: Voting) {
  if (!precinct?.location) return <p>The county’s map has no polling place for this spot. <Out href={CHECK}>Ohio’s voter lookup</Out> can find yours.</p>;
  return (
    <p>
      At {placeName(precinct.location)}{precinct.address && `, ${plainCase(precinct.address)}`}. Polling places can change before an
      election, so <Out href={CHECK}>check yours</Out> before you go.
    </p>
  );
}

function Details({ precinct }: Voting) {
  return (
    <>
      <div className="topic-help">
        <div>
          <h4 className="topic-sub">On the day</h4>
          <ul>
            {precinct?.name && <li>Your precinct is {plainCase(precinct.name)}.</li>}
            {precinct?.entrance && <li>Way in: {plainCase(precinct.entrance.replace(/\s*-\s*/g, ', '))}.</li>}
            <li><Out href={CHECK}>Check that you’re registered</Out>, and where to vote.</li>
          </ul>
        </div>
        <div>
          <h4 className="topic-sub">Voting early or by mail</h4>
          <ul>
            <li>The <Out href="https://www.votehamiltoncountyohio.gov/">Hamilton County Board of Elections</Out> has the dates, hours and forms.</li>
          </ul>
        </div>
      </div>
      <p className="source-line">
        Source: voting precincts from <Out href="https://cagis.hamilton-co.org/">Hamilton County’s map service</Out>.
      </p>
    </>
  );
}

export default function VotingQuestion({ place }: { place: Place }) {
  const from = useLoad(`vote:${place.lat},${place.lng}`, async (): Promise<Voting> => ({ precinct: await fetchVotingPrecinct(place.lat, place.lng) }));
  return (
    <Question
      text="Where do you vote?" from={from} asking="Asking the county for its precinct map…" missing="The precinct map"
      answer={(d) => <Answer {...d} />}
    >
      {(d) => <Details {...d} />}
    </Question>
  );
}
