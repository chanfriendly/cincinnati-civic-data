/**
 * PublicSafetySection — reported crime and fire & EMS calls for one
 * neighborhood over the selected dates, as rates per 1,000 residents next to
 * the same rate for the whole city.
 *
 * Sources (both queried live and aggregated on the City's server, so every
 * figure counts all records, not a sample):
 *   - Reported crime: Cincinnati Open Data t9kw-3jfx (CPD, STARS categories).
 *     The City retired the older crime datasets (k59e-2pvf, 7aqy-xrv9) in
 *     June 2026. Each row is one offense; one police report can list several.
 *   - Fire & EMS: vnsz-a3wp (CFD incidents). Its call-type field is a
 *     dispatch code ("SICK - 26A2", "FALARM - 52B2"); codes are grouped into
 *     plain-language kinds of call below.
 *
 * Design choices (see the launch audit):
 *   - Violent and property crime are shown separately; "Part 2" offenses are
 *     shown on their own with a caveat, because many of them are recorded when
 *     police stop or arrest someone, so their counts track patrol activity.
 *   - Rates, not raw counts, for comparison with the city, with the daytime-
 *     population caveat that matters most for Downtown, OTR and Uptown.
 *   - Police and fire figures are never added together.
 */

import { useMemo } from 'react';
import { useSODA } from '../../hooks/useSODA';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';
import { soqlIn, deptPopulation, CITY_POPULATION_2020, DAYTIME_CENTERS, SMALL_POPULATION, type Neighborhood } from '../../data/neighborhoods';
import { soqlDateRange, num, per1000, fmtRate, fmtDay } from '../../utils/soql';

interface Props {
  nb: Neighborhood;
  startDate: string;
  endDate: string;
}

// ── Crime categories (STARS) ─────────────────────────────────────────────────

const VIOLENT = ['Homicide', 'Rape', 'Robbery', 'Aggravated Assault', 'Strangulation'];
const PROPERTY = ['Burglary/BE', 'Auto Theft', 'Theft from Auto', 'Personal/Other Theft'];
const CATEGORY_LABEL: Record<string, string> = {
  'Burglary/BE': 'Burglary / breaking and entering',
  'Auto Theft': 'Vehicle theft',
  'Theft from Auto': 'Theft from a vehicle',
  'Personal/Other Theft': 'Other theft',
};
const OUTSIDE_CITY = 'Unknown / Outside City Limits';
/** First day in the City's current crime file. */
const CRIME_START = '2020-01-01';

// ── Fire & EMS call kinds ────────────────────────────────────────────────────

type CallKind = 'medical' | 'crash' | 'fire' | 'alarm' | 'other';
const CALL_KINDS: { id: CallKind; label: string; color: string }[] = [
  { id: 'medical', label: 'Medical emergencies', color: C.river },
  { id: 'crash', label: 'Traffic crashes', color: C.ochre },
  { id: 'fire', label: 'Fires', color: C.brick },
  { id: 'alarm', label: 'Fire and CO alarms', color: '#c9a27a' },
  { id: 'other', label: 'Hazards, rescues, assists and other', color: '#b9b0a5' },
];

// Dispatch-code prefixes, checked against a year of CFD data (they cover
// ~99% of calls). Unlisted codes fall back to the national dispatch protocol
// number inside the code (1–37 medical, 29 traffic, 52 alarms, 67/69/71 fires).
const PREFIX_KIND: Record<string, CallKind> = {};
for (const p of ['SICK', 'BREATH', 'FALL', 'PERDWN', 'EMS', 'EMS1', 'EMS2', 'CHESTPN', 'FAINT', 'SEIZURE',
  'BLEED', 'ABDOM', 'LIFT', 'STROKE', 'OD', 'INJF', 'ARREST', 'DIABETIC', 'HEARTPRB', 'BACKPN', 'PREG',
  'HEADACHE', 'ALRGY', 'PSYCH', 'CUT', 'CHOKE', 'EYEPRB', 'HEAT/COLD', 'BURN', 'ANIMATK', 'SUIC', 'ASSLTI',
  'DOMINJ', 'SHOOT', 'STAB', 'TASER', 'ROBBI', 'RAPEI', 'WALKIN', 'UNCON', 'CARDIAC', 'DROWN']) PREFIX_KIND[p] = 'medical';
for (const p of ['ACCI', 'VEH', 'FTRACC', 'MVA']) PREFIX_KIND[p] = 'crash';
for (const p of ['STILL', 'OUTDR', 'OUTLET', 'STRUCT', 'FRO', 'APPF', 'BLDG', 'VEHF', 'FIRE']) PREFIX_KIND[p] = 'fire';
for (const p of ['FALARM', 'CALARM']) PREFIX_KIND[p] = 'alarm';
// Rescues, hazards and service calls whose codes carry a protocol number that
// would otherwise be read as medical (e.g. TRAP - 22B1 is an entrapment).
for (const p of ['INVEST', 'WIRES', 'FUMES', 'TRAP', 'STUCK', 'LOCK', 'SALV', 'DETAIL', 'INFOF', 'HYDR',
  'FUEL1', 'CBRNE', 'MUTUALF']) PREFIX_KIND[p] = 'other';

function callKind(code: string | undefined): CallKind {
  const raw = (code ?? '').replace(/^=/, '').trim().toUpperCase();
  const prefix = raw.split(/[\s-]/)[0];
  if (PREFIX_KIND[prefix]) return PREFIX_KIND[prefix];
  const m = raw.match(/\b(\d{1,2})[A-EO]\d/);
  if (m) {
    const protocol = Number(m[1]);
    if (protocol === 29) return 'crash';
    if (protocol >= 1 && protocol <= 37) return 'medical';
    if (protocol === 52) return 'alarm';
    if (protocol === 67 || protocol === 69 || protocol === 71) return 'fire';
  }
  return 'other';
}

// Places where far more people are present during the day than live there,
// so per-resident rates overstate the risk to any one person.

// ── Small pieces ─────────────────────────────────────────────────────────────

function RateTile({ label, count, rate, cityRate, unit }: {
  label: string; count: number; rate: number | null; cityRate: number | null; unit: string;
}) {
  return (
    <div className="rounded-md p-3" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
      <div className="smallcaps mb-1" style={{ color: C.muted }}>{label}</div>
      <div className="serif tnum font-medium" style={{ fontSize: 24, color: C.ink }}>{count.toLocaleString()}</div>
      <div className="text-[11px]" style={{ color: C.muted }}>{unit}</div>
      <div className="text-[12px] mt-2 tnum" style={{ color: C.ink }}>
        <strong>{fmtRate(rate)}</strong> per 1,000 residents
      </div>
      <div className="text-[11px] tnum" style={{ color: C.muted }}>City: {fmtRate(cityRate)} per 1,000</div>
    </div>
  );
}

function Bars({ items, color }: { items: { label: string; count: number }[]; color: string }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="space-y-2">
      {items.map(({ label, count }) => (
        <div key={label}>
          <div className="flex justify-between text-[12px] mb-0.5">
            <span style={{ color: C.ink }}>{label}</span>
            <span className="tnum" style={{ color: C.muted }}>{count.toLocaleString()}</span>
          </div>
          <div className="h-1.5 rounded-full" style={{ background: C.limestone }}>
            <div className="h-1.5 rounded-full" style={{ width: `${(count / max) * 100}%`, background: color }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

interface CatRow { starscategorytype?: string; starscategory?: string; n?: string }
interface TypeRow { starscategorytype?: string; n?: string }
interface CodeRow { incident_type_id?: string; n?: string }
interface CountRow { n?: string }

export default function PublicSafetySection({ nb, startDate, endDate }: Props) {
  const crimeRange = soqlDateRange('reportdate', startDate, endDate);
  const fireRange = soqlDateRange('create_time_incident', startDate, endDate);

  const crime = useSODA<CatRow>('t9kw-3jfx', {
    $select: 'starscategorytype, starscategory, count(*) as n',
    $where: `${soqlIn('snaneighborhood', nb)} AND ${crimeRange}`,
    $group: 'starscategorytype, starscategory',
    $limit: 100,
  });
  const cityCrime = useSODA<TypeRow>('t9kw-3jfx', {
    $select: 'starscategorytype, count(*) as n',
    $where: `snaneighborhood != '${OUTSIDE_CITY.replace(/'/g, "''")}' AND ${crimeRange}`,
    $group: 'starscategorytype',
    $limit: 20,
  });
  const fire = useSODA<CodeRow>('vnsz-a3wp', {
    $select: 'incident_type_id, count(*) as n',
    $where: `${soqlIn('neighborhood', nb)} AND ${fireRange}`,
    $group: 'incident_type_id',
    $limit: 5000,
  });
  const cityFire = useSODA<CountRow>('vnsz-a3wp', {
    $select: 'count(*) as n',
    $where: `neighborhood IS NOT NULL AND upper(neighborhood) != 'N/A' AND ${fireRange}`,
  });

  const c = useMemo(() => {
    const byCat = new Map<string, number>();
    let violent = 0, property = 0, part2 = 0;
    for (const r of crime.data) {
      const n = num(r.n);
      if (r.starscategorytype === 'Violent Crime') violent += n;
      else if (r.starscategorytype === 'Property Crime') property += n;
      else part2 += n;
      if (r.starscategory) byCat.set(r.starscategory, (byCat.get(r.starscategory) ?? 0) + n);
    }
    const cityBy = new Map(cityCrime.data.map((r) => [r.starscategorytype ?? '', num(r.n)]));
    const cityPart2 = [...cityBy.entries()]
      .filter(([k]) => k !== 'Violent Crime' && k !== 'Property Crime')
      .reduce((s, [, v]) => s + v, 0);
    const pop = nb.population2020;
    return {
      violent, property, part2,
      rate: { violent: per1000(violent, pop), property: per1000(property, pop), part2: per1000(part2, pop) },
      city: {
        violent: per1000(cityBy.get('Violent Crime') ?? 0, CITY_POPULATION_2020),
        property: per1000(cityBy.get('Property Crime') ?? 0, CITY_POPULATION_2020),
        part2: per1000(cityPart2, CITY_POPULATION_2020),
      },
      violentBars: VIOLENT.map((k) => ({ label: CATEGORY_LABEL[k] ?? k, count: byCat.get(k) ?? 0 })),
      propertyBars: PROPERTY.map((k) => ({ label: CATEGORY_LABEL[k] ?? k, count: byCat.get(k) ?? 0 })),
    };
  }, [crime.data, cityCrime.data, nb.population2020]);

  const f = useMemo(() => {
    const kinds = new Map<CallKind, number>();
    let total = 0;
    for (const r of fire.data) {
      const n = num(r.n);
      total += n;
      const k = callKind(r.incident_type_id);
      kinds.set(k, (kinds.get(k) ?? 0) + n);
    }
    const pop = deptPopulation(nb);
    return {
      total,
      rate: per1000(total, pop),
      cityRate: per1000(num(cityFire.data[0]?.n), CITY_POPULATION_2020),
      kinds: CALL_KINDS.map((k) => ({ ...k, count: kinds.get(k.id) ?? 0 })),
    };
  }, [fire.data, cityFire.data, nb]);

  const loading = crime.loading || cityCrime.loading || fire.loading || cityFire.loading;
  const error = crime.error || cityCrime.error || fire.error || cityFire.error;
  const period = `${fmtDay(startDate)} – ${fmtDay(endDate)}`;
  // No crime anywhere in the city means the file has no data for these dates.
  const noCrimeData = cityCrime.status === 'success' && !cityCrime.data.some((r) => num(r.n) > 0);
  const daytime = DAYTIME_CENTERS.has(nb.key);
  const small = nb.population2020 < SMALL_POPULATION;

  return (
    <DataCard title="Reported crime and fire & EMS calls" loading={loading} error={error}>
      <div className="space-y-6">
        <p className="text-[12px]" style={{ color: C.muted }}>{period}</p>

        {noCrimeData && (
          <p role="status" className="rounded-md p-3 text-[12px]" style={{ background: C.brickLight, border: `1px solid ${C.brickBorder}`, color: C.ink }}>
            Crime figures are not available for these dates. The City&rsquo;s crime file has no records for them
            anywhere in the city, which is a gap in the file and does not mean there was no crime.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {!noCrimeData && <>
          <RateTile label="Violent crime" count={c.violent} unit="offenses reported" rate={c.rate.violent} cityRate={c.city.violent} />
          <RateTile label="Property crime" count={c.property} unit="offenses reported" rate={c.rate.property} cityRate={c.city.property} />
          </>}
          <RateTile label="Fire & EMS calls" count={f.total} unit="calls answered" rate={f.rate} cityRate={f.cityRate} />
        </div>

        {!noCrimeData && <>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <div className="smallcaps mb-2" style={{ color: C.muted }}>Violent offenses</div>
            <Bars items={c.violentBars} color={C.brick} />
          </div>
          <div>
            <div className="smallcaps mb-2" style={{ color: C.muted }}>Property offenses</div>
            <Bars items={c.propertyBars} color={C.river} />
          </div>
        </div>

        <div className="rounded-md p-3 text-[12px]" style={{ background: C.limestone, border: `1px solid ${C.rule}`, color: C.ink }}>
          <strong>Part 2 offenses: {c.part2.toLocaleString()}</strong>{' '}
          <span className="tnum" style={{ color: C.muted }}>
            ({fmtRate(c.rate.part2)} per 1,000 residents; city {fmtRate(c.city.part2)})
          </span>
          <p className="mt-1" style={{ color: C.muted }}>
            Part 2 is a catch-all for less serious offenses, such as simple assault, vandalism, fraud,
            drug and weapons violations and disorderly conduct. Many of these are recorded when police stop
            or arrest someone, so the count says as much about where police patrol as about how often these
            things happen. That's why it's shown on its own.
          </p>
        </div>
        </>}

        <div>
          <div className="smallcaps mb-2" style={{ color: C.muted }}>What fire & EMS calls were for</div>
          {f.total > 0 ? (
            <>
              <div className="flex h-3 rounded-full overflow-hidden" role="img"
                aria-label={f.kinds.map((k) => `${k.label} ${Math.round((k.count / f.total) * 100)}%`).join(', ')}>
                {f.kinds.filter((k) => k.count > 0).map((k) => (
                  <div key={k.id} style={{ width: `${(k.count / f.total) * 100}%`, background: k.color }} />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[11px]" style={{ color: C.ink }}>
                {f.kinds.map((k) => (
                  <span key={k.id} className="inline-flex items-center gap-1.5 tnum">
                    <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: k.color }} />
                    {k.label} {Math.round((k.count / f.total) * 100)}%
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p className="text-[12px]" style={{ color: C.muted }}>No fire or EMS calls recorded for these dates.</p>
          )}
        </div>

        <ul className="text-[11px] space-y-1.5 list-disc pl-4" style={{ color: C.muted }}>
          <li>
            Crime figures count offenses in police reports, by the date reported. One report can list more
            than one offense, so these are not counts of incidents or of people.
            {startDate < CRIME_START && ' The City’s crime file starts January 1, 2020, so earlier dates add nothing to these counts.'}
          </li>
          <li>
            Only crimes reported to police appear here. Many are never reported, and how often people
            report differs between communities and between types of crime.
          </li>
          <li>
            Rates divide by the people who live here (2020 Census: {nb.population2020.toLocaleString()}).
            {daytime && ' Far more people work in, study in or visit this area each day than live here, so a per-resident rate overstates the risk to any one person.'}
            {small && ` Fewer than ${SMALL_POPULATION.toLocaleString()} people live here, so a handful of reports moves the rate a lot.`}
          </li>
          {nb.sharedDeptLabel && <li>Fire & EMS records list North Avondale and Paddock Hills together, so the fire & EMS figures cover both.</li>}
          <li>
            Fire & EMS calls are grouped by their dispatch codes. Most fire department calls in Cincinnati
            are medical emergencies.
          </li>
        </ul>

        <div className="flex flex-wrap gap-4 pt-3" style={{ borderTop: `1px solid ${C.rule}` }}>
          <DataAttribution source="Reported Crime (STARS), Cincinnati Police" uid="t9kw-3jfx" />
          <DataAttribution source="Fire & EMS Incidents, Cincinnati Fire" uid="vnsz-a3wp" />
        </div>
      </div>
    </DataCard>
  );
}
