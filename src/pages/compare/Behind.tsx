/** What is behind the order: how it works, where the figures are from, and what isn't here. */

import Point from '../../components/v2/Point';
import { Out } from '../../components/v2/Evidence';
import { CRIME_GAPS, CRIME_LIMITS } from '../../facts/live';
import { MEASURE_BY_ID, type StaticMeasure } from '../../facts/measures';
import { SOURCES } from '../../facts/sources';
import { list } from '../../facts/words';
import { CHOICES, type Choice } from './choices';

const gapOf = (c: Choice) => MEASURE_BY_ID.get(c.id)?.minGap ?? CRIME_GAPS[c.id as 'violent' | 'property'];

export default function Behind({ crime }: { crime: StaticMeasure[] | null }) {
  const measure = (c: Choice) => MEASURE_BY_ID.get(c.id) ?? crime?.find((m) => m.id === c.id);
  return (
    <>
      <Point title="How the order is worked out">
        <p>
          For each thing you choose, we count how many of the other neighborhoods this one does as well as, or better than.
          The order goes by the average. Something that counts twice goes into the average twice.
        </p>
        <p>
          A small gap counts as no difference: {list(CHOICES.map((c) => c.close(gapOf(c))).filter(Boolean))}.
          For recreation centers, what counts is having one.
        </p>
        <p>
          A neighborhood isn’t placed when there is no fair figure for something you chose. That happens with rent and
          supermarkets, which come from census areas. In a few neighborhoods those areas mostly hold people who live somewhere else.
        </p>
      </Point>
      <Point title="Where each number is from, and what it can’t tell you">
        <table className="source-table">
          <thead><tr><th scope="col">What</th><th scope="col">Where it’s from</th><th scope="col">What it can’t tell you</th></tr></thead>
          <tbody>
            {CHOICES.map((c) => {
              const s = SOURCES[c.source];
              return (
                <tr key={c.id}>
                  <th scope="row">{c.column}</th>
                  <td data-label="Where it’s from"><Out href={s.url}>{s.name}</Out>. {measure(c)?.years ?? s.years}.</td>
                  <td data-label="What it can’t tell you">{(measure(c)?.limits ?? CRIME_LIMITS).join(' ')}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Point>
      <Point title="What we left out, and why">
        <ul>
          <li><strong>Who lives there.</strong> Income, race and age are on each neighborhood’s page, but you can’t rank on them here. That would call some people better neighbors than others.</li>
          <li><strong>Schools.</strong> We have no figures on them. The State rates each public school in its <Out href="https://reportcard.education.ohio.gov/">school report cards</Out>, and which school a child is assigned to goes by the exact address.</li>
          <li><strong>City lot clean-ups.</strong> A case starts when someone reports tall grass or litter, so the count is partly about who calls.</li>
          <li><strong>Air pollution.</strong> The EPA’s estimates are nearly the same across the city: a lifetime cancer risk from air pollution of about 30 to 36 in a million, wherever you live.</li>
          <li><strong>New construction.</strong> More building permits can be good or bad news, depending on who you ask. The City also takes months to say which neighborhood a new permit is in.</li>
        </ul>
      </Point>
    </>
  );
}
