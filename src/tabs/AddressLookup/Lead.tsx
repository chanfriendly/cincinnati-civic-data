/**
 * Whether the water pipe is lead: the Water Works' replacement record for the
 * address if there is one, how far the program has got in the neighborhood,
 * and what to do.
 *
 * These are replacement records (b4xq-u3su), not a list of every pipe, so no
 * record says nothing about whether the pipe is lead. An earlier version had a
 * "lower risk" label that read a missing record as safety.
 */

import { Out } from '../../components/v2/Evidence';
import LeadRecords from '../../components/v2/LeadRecords';
import type { Neighborhood } from '../../data/neighborhoods';
import { count } from '../../facts/words';
import type { NeighborhoodLeadStats } from '../../types';
import { fetchNeighborhoodLeadStats, searchLeadByAddress, type LeadReplacementRecord } from '../../utils/api';
import { GCWW_CONTACT_URL, GCWW_MAP_URL, LEAD_PHONE, LEAD_PHONE_WORDS, inWords } from '../../utils/lead';
import { useLoad } from '../../utils/useLoad';
import type { Place } from './geocode';
import Question from './Question';

interface Lead { records: LeadReplacementRecord[]; here: NeighborhoodLeadStats | null }

async function loadLead(place: Place, nb: Neighborhood | null): Promise<Lead> {
  const [records, here] = await Promise.all([
    searchLeadByAddress(place.street, { cincinnatiOnly: true }),
    // Nice to have: the answer doesn't depend on it.
    nb ? fetchNeighborhoodLeadStats().then((m) => m.get(nb.key) ?? null, () => null) : null,
  ]);
  return { records, here };
}

const Call = () => <a className="link whitespace-nowrap" href={`tel:${LEAD_PHONE}`}>{LEAD_PHONE_WORDS}</a>;
const TheirMap = ({ children }: { children: React.ReactNode }) => <Out href={GCWW_MAP_URL}>{children}</Out>;

function Answer({ records }: Lead) {
  if (!records.length) {
    return (
      <p>
        The Water Works’ replacement program has no record of this address. That doesn’t mean the pipe isn’t lead.{' '}
        <TheirMap>Its map</TheirMap> shows what it knows about every address.
      </p>
    );
  }
  const said = [...new Set(records.map(inWords))];
  return said.length === 1
    ? <p>{said[0]}</p>
    : <p>The Water Works has {count(records.length)} records for this address, and they don’t all say the same thing.</p>;
}

function Details({ records, here, nb }: Lead & { nb: Neighborhood | null }) {
  return (
    <>
      {records.length > 0 && <LeadRecords records={records} />}
      <div className="topic-help addr-part">
        <div>
          <h4 className="topic-sub">What you can do</h4>
          <ul>
            <li>Ask the Water Works about your pipe: <Call />. Replacing the lead line to a home costs the owner nothing.</li>
            <li>Ask for a <Out href={GCWW_CONTACT_URL}>free water test kit</Out>.</li>
            <li>
              Until you know, use cold water for drinking, cooking and baby formula, and a filter certified to remove
              lead (NSF/ANSI Standard 53).
            </li>
          </ul>
        </div>
        <div>
          <h4 className="topic-sub">What to know</h4>
          <ul>
            <li>
              The pipe has two sides. The owner’s runs from the property line into the building; the City’s runs from the
              water main to the property line. Both need to be free of lead.
            </li>
            <li>In homes built before 1986, the plumbing inside can have lead in it even when the pipe outside doesn’t.</li>
            {nb && here && here.replaced > 0 && (
              <li>
                In {nb.name}, the program has replaced {count(here.replaced)} lead {here.replaced === 1 ? 'line' : 'lines'} so far.
                Nobody publishes how many are left there.
              </li>
            )}
          </ul>
        </div>
      </div>
      <p className="addr-next"><a className="link" href="#lead">Lead pipes across the city</a></p>
      <p className="source-line">
        Source: Greater Cincinnati Water Works,{' '}
        <Out href="https://data.cincinnati-oh.gov/d/b4xq-u3su">lead service line replacement records</Out>, from the City’s open data.
      </p>
    </>
  );
}

export default function LeadQuestion({ place, nb }: { place: Place; nb: Neighborhood | null }) {
  const from = useLoad(`lead:${place.street}:${nb?.key ?? ''}`, () => loadLead(place, nb));
  return (
    <Question
      text="Is the water pipe lead?" from={from}
      asking="Asking the Water Works’ records…" missing="The Water Works’ records"
      answer={(d) => <Answer {...d} />} more={() => 'What to do'}
    >
      {(d) => <Details {...d} nb={nb} />}
    </Question>
  );
}
