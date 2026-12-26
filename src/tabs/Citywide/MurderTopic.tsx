/** Murders: how many cases close, what happens after an arrest, the sentences, and who is killed. */

import { C } from '../../components/ui/DesignAtoms';
import trends from '../../../public/data/citywide_trends.json';
import manual from '../../../public/data/citywide_manual.json';
import Topic, { ExtLink, Phone } from './Topic';
import { Bars, ChartTitle, Columns, useWidth } from './charts';

const { county, victims, motives2022, thisYear, parole2025 } = manual.murders;
const pct = (part: number, whole: number) => Math.round((part / whole) * 100);

/** Arrests on the left, convictions on the right: the two charges trade places. */
function Crossing() {
  const { ref, width } = useWidth();
  const height = 330, top = 58, base = height - 34, left = 108, right = width - 62;
  const y = (n: number) => base - (n / 1300) * (base - top);
  const lines = [
    { name: 'Manslaughter', ...county.manslaughter, color: C.river },
    { name: 'Murder', ...county.murder, color: C.brick },
  ];
  const title = `People in Hamilton County, ${county.from} to ${county.through}`;
  return (
    <figure ref={ref}>
      <ChartTitle>{title}</ChartTitle>
      <svg viewBox={`0 0 ${width} ${height}`} className="block w-full h-auto" role="img"
        aria-label={`${title}. ${lines.map((l) => `${l.name}: ${l.arrested.toLocaleString()} arrested, ${l.convicted.toLocaleString()} convicted`).join('. ')}.`}>
        {[{ x: left, label: 'Arrested for it' }, { x: right, label: 'Convicted of it' }].map(({ x, label }, i) => (
          <g key={label}>
            <line x1={x} x2={x} y1={top - 18} y2={base} stroke={C.rule} strokeWidth={1.5} />
            <text x={i ? right + 58 : left} y={top - 32} textAnchor={i ? 'end' : 'middle'} fontSize={14} fill={C.muted}>{label}</text>
          </g>
        ))}
        {lines.map((l) => (
          <g key={l.name}>
            <path d={`M${left} ${y(l.arrested)} L${right} ${y(l.convicted)}`} stroke={l.color} strokeWidth={3} />
            {[[left, l.arrested], [right, l.convicted]].map(([x, n]) => (
              <circle key={x} cx={x} cy={y(n)} r={6} fill={l.color} stroke={C.limestone} strokeWidth={2} />
            ))}
            <text x={left - 14} y={y(l.arrested) - 9} textAnchor="end" fontSize={14} fontWeight={600} fill={C.ink}>{l.name}</text>
            <text className="serif tnum" x={left - 14} y={y(l.arrested) + 13} textAnchor="end" fontSize={22} fontWeight={500} fill={C.ink}>{l.arrested.toLocaleString()}</text>
            <text className="serif tnum" x={right + 14} y={y(l.convicted) + 7} fontSize={22} fontWeight={500} fill={C.ink}>{l.convicted.toLocaleString()}</text>
          </g>
        ))}
      </svg>
    </figure>
  );
}

/** Ohio's shortest sentences, on one scale of years. The paler part is time that depends on the judge or the Parole Board. */
function Terms() {
  const { ref, width } = useWidth();
  const rows = [
    { name: 'Aggravated murder', note: 'At least 20 years, up to life or death', from: 20, to: null },
    { name: 'Murder', note: 'At least 15 years, up to life', from: 15, to: null },
    { name: 'Manslaughter, first degree', note: 'At least 3 to 11 years. The judge chooses.', from: 3, to: 11 },
  ];
  const x = (years: number) => (years / 26) * width;
  const rowHeight = 66, height = rows.length * rowHeight + 22;
  return (
    <figure ref={ref}>
      <ChartTitle>Years in prison before release is possible</ChartTitle>
      <svg viewBox={`0 0 ${width} ${height}`} className="block w-full h-auto" role="img"
        aria-label={`Years in prison before release is possible. ${rows.map((r) => `${r.name}: ${r.note}`).join('. ')}.`}>
        <defs>
          <linearGradient id="to-life"><stop offset="0" stopColor="#9fb7b9" /><stop offset="1" stopColor="#9fb7b9" stopOpacity="0" /></linearGradient>
        </defs>
        {[0, 5, 10, 15, 20, 25].map((year) => (
          <g key={year}>
            <line x1={x(year)} x2={x(year)} y1={0} y2={height - 20} stroke={C.rule} />
            <text x={x(year)} y={height - 4} fontSize={13} fill={C.muted} textAnchor={year ? 'middle' : 'start'}>{year}</text>
          </g>
        ))}
        {rows.map((r, i) => (
          <g key={r.name}>
            <text x={0} y={i * rowHeight + 15} fontSize={14} fill={C.ink} stroke={C.limestone} strokeWidth={5} paintOrder="stroke">
              <tspan fontWeight={600}>{r.name}</tspan>
            </text>
            <text x={0} y={i * rowHeight + 32} fontSize={13} fill={C.muted} stroke={C.limestone} strokeWidth={5} paintOrder="stroke">{r.note}</text>
            <rect x={0} y={i * rowHeight + 40} width={x(r.from)} height={13} fill={C.river} />
            <rect x={x(r.from)} y={i * rowHeight + 40} width={x(r.to ?? 26) - x(r.from)} height={13} fill={r.to ? '#9fb7b9' : 'url(#to-life)'} />
          </g>
        ))}
      </svg>
    </figure>
  );
}

export default function Murders() {
  const { years, periods } = trends.murders;
  const [decade, recent] = periods;
  const span = years.filter((y) => y.year >= 2021);
  const sum = (key: 'murders' | 'cleared') => span.reduce((n, y) => n + y[key], 0);
  const peak = years.reduce((a, b) => (b.murders > a.murders ? b : a));
  const latest = years[years.length - 1];
  const other = motives2022.murders - motives2022.domestic - motives2022.argument;
  return (
    <Topic
      id="murders"
      chart={<Crossing />}
      chartNote="Adults only. Someone convicted of two kinds of manslaughter counts twice. Deaths caused by driving are left out."
      more={
        <>
          <section className="topic-part">
            <h2 className="heading">Do people serve their time?</h2>
            <div className="topic-split">
              <div className="topic-words">
                <p>
                  <b>For murder, yes: at least 15 years.</b> Ohio gives no time off for good behavior on a life sentence.
                  After that the state Parole Board decides. In 2025 it said yes to {parole2025.granted} people and no
                  to {parole2025.denied}, counting every kind of crime.
                </p>
                <p>
                  Across the country, people let out in 2018 after a murder sentence had served about 17 and a half years.
                  We found no figure for Hamilton County: the State&rsquo;s file leaves the sentence blank in most of its murder cases.
                </p>
              </div>
              <Terms />
            </div>
          </section>
          <section className="topic-part">
            <h2 className="heading">Are convictions overturned?</h2>
            <div className="topic-words" style={{ marginTop: 10 }}>
              <p>
                <b>A few are, and nobody publishes a count.</b> Between 2022 and early 2024, four men convicted of murder here
                had their convictions thrown out. The prosecutor&rsquo;s office opened a unit in 2024 that looks for wrongful
                convictions. In December 2025 prosecutors dropped a case from 1994 that had put a man on death row.
              </p>
            </div>
          </section>
          <section className="topic-part">
            <h2 className="heading">Who is killed, and why?</h2>
            <div className="topic-split">
              <div className="topic-words">
                <p>
                  <b>Most are Black men, and most are shot.</b> Of the {victims.people} people killed from {victims.from} to {victims.through},{' '}
                  {pct(victims.black, victims.people)}% were Black and {pct(victims.male, victims.people)}% were men or boys.
                  Guns killed {pct(victims.shot, victims.people)}%. More than half were in their 20s or 30s.
                </p>
                <p>
                  The reason is often missing. The last breakdown we found from police is for 2022,
                  when violence at home was the most common one: {motives2022.domestic} of {motives2022.murders} killings.
                  In the reports police send the FBI, the reason is blank for {pct(victims.reasonBlank, victims.people)}% of the murders since {victims.from}.
                </p>
                <p>
                  Nobody has published a recent count of gang killings. Around 2007, University of Cincinnati researchers found
                  that street groups making up 0.3% of the city were involved in about three in four killings, as the offender
                  or the victim.
                </p>
              </div>
              <Bars title={`Why people were killed in 2022, out of ${motives2022.murders}`} max={40} rows={[
                { label: 'Violence at home, by a partner or relative', value: motives2022.domestic, display: String(motives2022.domestic) },
                { label: 'A sudden argument', value: motives2022.argument, display: String(motives2022.argument) },
                { label: 'Every other reason, or none known', value: other, display: String(other), color: C.muted },
              ]} />
            </div>
          </section>
          <section className="topic-part">
            <h2 className="heading">Are there fewer murders now?</h2>
            <div className="topic-split">
              <div className="topic-words">
                <p>
                  <b>Yes.</b> There were {peak.murders} in {peak.year} and {latest.murders} in {latest.year}. In {thisYear.year},
                  police had counted {thisYear.murders} by {thisYear.through}, down from {thisYear.yearBefore} by the same day a year
                  earlier. The City says {thisYear.year} could be one of the lowest years in two decades.
                </p>
              </div>
              <Columns title="Murders in Cincinnati, as reported to the FBI" unit="Murders"
                rows={years.map((y) => ({ label: String(y.year), value: y.murders }))} />
            </div>
          </section>
        </>
      }
      action={
        <>
          If you know something about an open case, Crime Stoppers takes anonymous tips: <Phone number="513-352-3040" />. If
          someone at home is hurting you, Women Helping Women answers at any hour: <Phone number="513-381-5610" />.
        </>
      }
      source={
        <>
          FBI, <ExtLink href="https://cde.ucr.cjis.gov/">Crime Data Explorer</ExtLink> (cases closed, who was killed);
          Ohio Attorney General, <ExtLink href="https://ocsd.ohioattorneygeneral.gov/convictions">Ohio Crime Statistics Dashboard</ExtLink>{' '}
          (arrests and convictions). Sentences: Ohio law on <ExtLink href="https://codes.ohio.gov/ohio-revised-code/section-2929.02">murder</ExtLink>,{' '}
          <ExtLink href="https://codes.ohio.gov/ohio-revised-code/section-2929.14">manslaughter</ExtLink>{' '}
          and <ExtLink href="https://codes.ohio.gov/ohio-revised-code/section-2967.13">parole</ExtLink>;{' '}
          <ExtLink href="https://dam.assets.ohio.gov/image/upload/drc.ohio.gov/Forms/2026_Annual_Report_FINAL.pdf">Ohio prisons&rsquo; annual report</ExtLink>;{' '}
          <ExtLink href="https://bjs.ojp.gov/document/tssp18st.pdf">Bureau of Justice Statistics</ExtLink>. Overturned
          convictions: <ExtLink href="https://www.yahoo.com/news/overturned-convictions-county-prosecutor-launches-233003337.html">Enquirer</ExtLink>,{' '}
          <ExtLink href="https://www.wosu.org/2025-12-12/prosecutors-drop-elwood-jones-case">WOSU</ExtLink>. Reasons:{' '}
          <ExtLink href="https://www.wcpo.com/news/local-news/hamilton-county/cincinnati/despite-rough-start-2022-saw-first-drop-in-cincinnati-homicides-since-pandemic">police figures, via WCPO</ExtLink>;{' '}
          <ExtLink href="https://web.archive.org/web/20140806092245/http://www.uc.edu/News/NR.aspx?ID=8150">University of Cincinnati</ExtLink>.{' '}
          {thisYear.year}: <ExtLink href="https://www.wlwt.com/article/over-the-rhine-cincinnati-homicides-data-police/74763911">WLWT</ExtLink>{' '}
          and <ExtLink href="https://www.cincinnati-oh.gov/cityofcincinnati/display-objects/banners/cincinnati-on-track-for-20-year-low-in-homicides-as-act-for-cincy-delivers-results/">the City</ExtLink>.
        </>
      }
    >
      <p>
        From {recent.label}, Cincinnati police reported {sum('murders')} murders and closed <b>{sum('cleared')} cases</b>, or{' '}
        {recent.city} for every 100. In the 2010s it was {decade.city}, a smaller share than in the country as a whole.
        The city now closes a larger one.
      </p>
      <p>
        Most people arrested for murder aren&rsquo;t convicted of murder. In Hamilton County, <b>{county.murder.arrested.toLocaleString()} people were arrested for murder</b> from {county.from} to{' '}
        {county.through}, and <b>{county.murder.convicted} were convicted of it</b>.
      </p>
      <p>
        With manslaughter, a lesser charge, it&rsquo;s the other way around: {county.manslaughter.arrested} arrests and{' '}
        {county.manslaughter.convicted} convictions. That fits with charges being lowered on the way to a verdict or a plea.
        The State doesn&rsquo;t publish what happened in each case, so its numbers can&rsquo;t say how many charges were lowered
        and how many were dropped.
      </p>
    </Topic>
  );
}
