/**
 * "Whose basement floods?" (#climate/basements): where the sewer backed up into
 * buildings in two storms, beside FEMA's flood zones. The court reports behind
 * this print every address. We publish totals for a neighborhood and nothing
 * smaller, and the circles sit in the middle of each neighborhood.
 */

import { useState } from 'react';
import CityMap, { CITY_CROP } from '../../components/v2/CityMap';
import { Out } from '../../components/v2/Evidence';
import RankBars from '../../components/v2/RankBars';
import TopicPage from '../../components/v2/TopicPage';
import flood from '../../data/floodZones.json';
import { getNeighborhood } from '../../data/neighborhoods';
import { topicAt } from '../../data/topics';
import { count } from '../../facts/words';
import { BOTH, CALLS, CALLS_THROUGH, IN_FLOOD_ZONES, STORMS, STORM_2016, STORM_2026, backupsIn, protectedIn } from '../../pages/story/climate';
import { dayOf } from '../../utils/soql';
import { Columns } from '../Citywide/charts';
import { PickPlace, Switch } from './shared';

const REPORTS = 'https://msdgc.org/sites/default/assets/downloads/programs/Progress/Consent_Decree_Quarterly_Reports/';
export const REPORT_2016 = `${REPORTS}CD_Q3_2016.pdf`, REPORT_2026 = `${REPORTS}CD_Q3_2026.pdf`;
const YEARLY = 'https://msdgc.org/sites/default/assets/downloads/programs/Sewer_Backup_Program/SBU_Group_Report.pdf';
export const SEWER_HELP = 'https://msdgc.org/programs/sewer-backup-program/ive-experienced-a-sewer-backup-what-do-i-do-now';
const PREVENTION = 'https://msdgc.org/programs/sewer-backup-sbu-program/prevention-program';
const FLOODSMART = 'https://www.floodsmart.gov/whats-covered';
const RAIN = 'https://www.wvxu.org/environment/2026-09-03/thousand-year-storm-explained-cincinnati-flooding-climate-change';

const MOST = Math.max(...STORMS.flatMap((s) => Object.values(s.at)));
const FEW = 6;
const when: Record<number, string> = { 2016: 'August 28, 2016', 2026: 'July 17, 2026' };

function Storms({ chosen, onPick }: { chosen: string; onPick: (key: string) => void }) {
  const [year, setYear] = useState(STORM_2026.year);
  const [pointed, setPointed] = useState<string | null>(null);
  const storm = STORMS.find((s) => s.year === year)!, told = pointed ?? (chosen || null);
  const rows = Object.entries(storm.at).sort((a, b) => b[1] - a[1]).map(([key, value]) => ({ key, value, name: getNeighborhood(key)!.name, display: count(value) }));
  return (
    <>
      <Switch name="storm" legend="Storm of" options={STORMS.map((s) => ({ id: s.year, name: when[s.year] }))} value={year} onChange={setYear} />
      <div className="topic-split basements">
        <div>
          <RankBars title={`Where sewers backed up most, ${dayOf(storm.from)} to ${dayOf(storm.to)}, ${year}`} rows={rows.slice(0, FEW)} max={MOST} />
          <p className="fine" style={{ marginTop: 12 }}>
            {count(storm.city)} addresses in the city. {rows.length > FEW && `${rows.length - FEW} other neighborhoods had the remaining ${count(rows.slice(FEW).reduce((n, r) => n + r.value, 0))}. `}
            {storm.inFloodZone === 0 ? 'None were' : storm.inFloodZone === 6 ? 'Six were' : `Of all these, ${storm.inFloodZone} were`} in a flood zone.
          </p>
        </div>
        <figure className="map-one">
          <CityMap label={`Map of sewer backups after the storm of ${when[year]}, with circles largest in ${rows.slice(0, 3).map((r) => r.name).join(', ')}. FEMA’s flood zones follow the Ohio River, the Mill Creek and the Little Miami.`}
            crop={CITY_CROP} bubbles={{ of: rows, most: MOST }} wash={flood.d} pointed={pointed} outlined={chosen ? [chosen] : undefined} onPoint={setPointed} onPick={onPick} />
          <p className="map-shades">
            <span><i className="is-round" />Addresses where the sewer backed up</span><span><i className="is-wash" />FEMA’s flood zones</span>
          </p>
          <p className="map-told no-print">
            {told ? <><strong>{getNeighborhood(told)!.name}:</strong> {count(storm.at[told] ?? 0)} {storm.at[told] === 1 ? 'address' : 'addresses'}</> : 'Point at or tap a neighborhood.'}
          </p>
        </figure>
      </div>
    </>
  );
}

function Yours({ nb }: { nb: string }) {
  const { name } = getNeighborhood(nb)!, [then, now] = backupsIn(nb);
  const at = (n: number) => (n === 0 ? 'no addresses' : n === 1 ? 'one address' : `${count(n)} addresses`);
  return (
    <div className="topic-words" style={{ marginTop: 20 }}>
      <p>
        {then + now === 0
          ? `The sewer district lists no backups from its own pipes in ${name} after either storm.`
          : `In ${name}, sewers backed up at ${at(now)} after the storm of July 17, 2026, and at ${at(then)} after the storm of August 28, 2016.`}
      </p>
      <p className="fine">
        {then + now === 0 ? 'Water can still have come in another way, or nobody called.' : 'The two storms rained hardest in different places, so a change here isn’t a sign of better or worse pipes.'}
      </p>
    </div>
  );
}

export default function Basements({ asked }: { asked?: string }) {
  const [key, setKey] = useState(getNeighborhood(asked ?? '')?.key ?? '');
  const best = CALLS.reduce((a, b) => (b.calls > a.calls ? b : a));
  return (
    <TopicPage topic={topicAt('climate', 'basements')!}>
      <div className="topic-words">
        <p>
          FEMA’s flood map shows where a river or creek can spill over. It doesn’t show where a storm can fill the sewers until they come up through a basement drain.
          Few people here live in one of its flood zones, about {IN_FLOOD_ZONES.toFixed(0)} in 100, so staying out of one says little about your basement.
        </p>
        <p>
          On July 17, 2026, <Out href={RAIN}>about five inches of rain fell in three hours</Out>. In the next 34 days the sewer district found
          its own pipes had probably backed up at {count(STORM_2026.city)} addresses in the city. After a storm in August 2016 it was {count(STORM_2016.city)}. And {count(BOTH)} addresses were hit both times.
        </p>
      </div>

      <section className="topic-part">
        <h2 className="heading">Two storms, and almost none of it in a flood zone</h2>
        <Storms chosen={key} onPick={setKey} />
      </section>

      <section className="topic-part picks-one">
        <h2 className="heading">What about your neighborhood?</h2>
        <PickPlace id="backup-neighborhood" value={key} onChange={setKey} />
        <div aria-live="polite">{key && <Yours nb={key} />}</div>
      </section>

      <section className="topic-part">
        <h2 className="heading">Is it getting worse?</h2>
        <div className="topic-split">
          <div className="topic-words">
            <p>Not steadily. The number of calls follows the big storms. The most in a year was {count(best.calls)}, in {best.year}.</p>
            <p>
              The district can also put in something that blocks the next backup. How many buildings get it goes up and down too:{' '}
              {protectedIn(2005)} in 2005, {protectedIn(2010)} in 2010, {protectedIn(2019)} in 2019, and {protectedIn(2026)} in the first eleven months of 2026.
            </p>
            <p className="fine">
              These are all calls in the county about a possible backup, including ones that turned out to be a private pipe. The district’s table shows the same number for 2025 as for 2026,
              so for 2025 we added up its four quarterly reports instead.
            </p>
          </div>
          <Columns title="Calls about a sewer backup, Hamilton County" unit="Calls" rows={CALLS.map((y) => ({ label: String(y.year), value: y.calls }))}
            unfinished={{ [CALLS_THROUGH.slice(0, 4)]: `to ${dayOf(CALLS_THROUGH)}` }} />
        </div>
      </section>

      <section className="topic-do">
        <h2>What you can do</h2>
        <ul className="labels">
          <li>
            <p className="labels-name">Call within 48 hours</p>
            <p>
              Call the sewer district at <a className="link whitespace-nowrap" href="tel:+15133524900">513-352-4900</a>, day or night. If its pipe caused the backup, it cleans up for free, whether you
              own or rent, and may pay for what you lost. Wait longer than 48 hours and it won’t consider paying. <Out href={SEWER_HELP}>What happens next</Out>.
            </p>
          </li>
          <li>
            <p className="labels-name">Hit twice? Ask for a device</p>
            <p>
              If the public sewer has backed up into your building twice in five years, you may qualify for something that blocks the next one, at no cost. Ask for the
              questionnaire at <a className="link whitespace-nowrap" href="tel:+15132445100">513-244-5100</a>. <Out href={PREVENTION}>Who qualifies</Out>.
            </p>
          </li>
          <li>
            <p className="labels-name">Check your insurance</p>
            <p>
              Many home policies leave out sewer backups. Flood insurance <Out href={FLOODSMART}>covers one only if a flood caused it</Out>. Ask your agent
              what it costs to add.
            </p>
          </li>
        </ul>
      </section>

      <section className="topic-aside">
        <h2 className="heading">What the count leaves out</h2>
        <p><strong>Everyone who didn’t call.</strong> The district only knows about the backups people report.</p>
        <p><strong>Water that came in another way.</strong> Rain through a window or a wall doesn’t count, and neither does a blocked private pipe.</p>
        <p><strong>The addresses.</strong> The district’s reports print every one. We show only the total for each neighborhood, and each circle sits in the middle of its neighborhood.</p>
      </section>

      <p className="sources topic-sources">
        Sources: Metropolitan Sewer District of Greater Cincinnati, reports to the federal court for <Out href={REPORT_2016}>July to September 2016</Out> and{' '}
        <Out href={REPORT_2026}>July to September 2026</Out>, and its <Out href={YEARLY}>yearly table</Out>. FEMA flood zones, from the county’s copy.{' '}
        <a className="link" href="#story/climate-haven">Is Cincinnati a climate haven?</a>
      </p>
    </TopicPage>
  );
}
