/**
 * ForceSection — when Cincinnati police use force, what kind, and where.
 *
 * Source: CPD Use of Force Incidents (Cincinnati Open Data 7mnm-yh6m), which
 * replaced the City's earlier use-of-force, force-subject and firearm-discharge
 * datasets in mid-2026 (those now return "authentication required").
 *
 * Counting: incidents are distinct report numbers, as the City's methodology
 * directs. The public table currently has one row per incident and the most
 * severe force used; it does not include the race, sex or age of the people
 * force was used on, although the City's methodology document describes those
 * fields. Records begin in late August 2019, so the yearly view starts in 2020.
 * A few records carry impossible future dates; every query stops at today.
 *
 * On 8 December 2026 the City cut the file to 7 records, none with a date. It
 * still answers normally, so every dated query returned nothing and this page
 * said "0 incidents". When the file has too few dated records to be the real
 * one, the section shows yearly totals copied from the City's dashboard
 * (src/data/forceDashboard.ts) and says the map and neighborhood list are
 * unavailable; those come back on their own if the City restores the file.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { addBasemap } from '../../config/basemap';
import 'leaflet/dist/leaflet.css';
import { useSODA } from '../../hooks/useSODA';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';
import { fetchSODA } from '../../utils/api';
import { getNeighborhood } from '../../data/neighborhoods';
import { num, fmtDay } from '../../utils/soql';
import { FORCE_DASHBOARD, FORCE_DASHBOARD_COPIED, FORCE_DASHBOARD_URL } from '../../data/forceDashboard';
import ForceByRace from './ForceByRace';
import {
  CURRENT_YEAR, yearsSince, yearWhere, yearNote, yearPhrase, throughToday, fmtTimestamp, pct, fmtPct,
  YearSelect, Tile, HBars, YearColumns, Notes, DataUnavailable,
} from './shared';

const UID = '7mnm-yh6m';
const FIRST_YEAR = 2020;
const OUTSIDE = 'Unknown or Outside of City Limits';
/** Fewer dated incidents than this since FIRST_YEAR means the file is broken, not that force is rare. */
const MIN_DATED_INCIDENTS = 100;

/** Plain-language glosses for the City's force categories. */
const FORCE_GLOSS: Record<string, string> = {
  'Taser': 'electric stun weapon',
  'Hard Hands': 'physical control without strikes',
  'Chemical Irritant': 'such as pepper spray',
  'Physical Strikes': 'such as punches or kicks',
  'Other Projectile Weapon': 'such as beanbag or foam rounds',
  'Impact Weapon': 'such as a baton',
};

interface CountRow { t?: string; n?: string }
interface YearRow { y?: string; n?: string }
interface Point { lat_x?: string; lon_x?: string }

/**
 * Map of approximate incident locations. It lives outside DataCard because
 * DataCard unmounts its children while loading, which would leave Leaflet
 * attached to a discarded element (the map then shows blank).
 */
function IncidentMap({ year, latest }: { year: number; latest?: string }) {
  const where = yearWhere('eventdate', year);
  const mapRef = useRef<HTMLDivElement>(null);
  const [mapCount, setMapCount] = useState<number | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  useEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    let live = true;
    const map = L.map(el, { zoomControl: true, scrollWheelZoom: false }).setView([39.135, -84.51], 11);
    addBasemap(map);
    const layer = L.layerGroup().addTo(map);
    setMapCount(null);
    setMapFailed(false);
    fetchSODA<Point>(UID, {
      $select: 'lat_x, lon_x',
      $where: `${where} AND lat_x IS NOT NULL AND lon_x IS NOT NULL`,
      $limit: 5000,
    })
      .then(({ data }) => {
        if (!live) return;
        let n = 0;
        for (const p of data) {
          const lat = Number(p.lat_x);
          const lon = Number(p.lon_x);
          if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat === 0 || lon === 0) continue;
          L.circleMarker([lat, lon], {
            radius: 4, fillColor: C.brick, color: '#fff', weight: 0.5, fillOpacity: 0.6,
          }).addTo(layer);
          n++;
        }
        setMapCount(n);
      })
      .catch(() => { if (live) setMapFailed(true); });
    // Leaflet measures its container on creation; re-measure after layout settles.
    const raf = requestAnimationFrame(() => map.invalidateSize());
    return () => {
      live = false;
      cancelAnimationFrame(raf);
      map.remove();
    };
  }, [where]);

  return (
    <div className="page-paper rounded-md p-6 space-y-3">
      <h3 className="smallcaps" style={{ color: C.muted }}>Map of incidents, {yearPhrase(year, latest)}</h3>
      <div
        ref={mapRef}
        role="region"
        aria-label={`Map of approximate locations of use-of-force incidents in ${year}. The list above gives the same information by neighborhood.`}
        style={{ height: 380, width: '100%', position: 'relative', borderRadius: 6, overflow: 'hidden', border: `1px solid ${C.rule}` }}
      />
      {mapFailed && (
        <p role="status" className="text-[12px]" style={{ color: C.brick }}>
          Incident locations could not be loaded right now. An empty map does not mean there were no incidents.
        </p>
      )}
      <Notes>
        <li>
          Each dot is one incident at an approximate location: the City moves points to the block level
          and shifts them to protect privacy.{mapCount != null && ` ${mapCount.toLocaleString()} incidents have a location.`}
        </li>
      </Notes>
      <DataAttribution source="CPD Use of Force Incidents" uid={UID} />
    </div>
  );
}

export default function ForceSection() {
  const [year, setYear] = useState(CURRENT_YEAR - 1);
  const where = yearWhere('eventdate', year);

  const trend = useSODA<YearRow>(UID, {
    $select: 'date_extract_y(eventdate) as y, count(distinct reportnumber) as n',
    $where: throughToday('eventdate', `${FIRST_YEAR}-01-01`),
    $group: 'y',
    $order: 'y',
    $limit: 30,
  });
  const latest = useSODA<{ mx?: string }>(UID, {
    $select: 'max(eventdate) as mx',
    $where: throughToday('eventdate', '2019-01-01'),
  });
  const fileSize = useSODA<{ n?: string; dated?: string }>(UID, {
    $select: 'count(*) as n, count(eventdate) as dated',
  });
  const severity = useSODA<CountRow>(UID, {
    $select: 'highestseverityforcetypeused as t, count(distinct reportnumber) as n',
    $where: where,
    $group: 't',
    $order: 'n DESC',
    $limit: 30,
  });
  const places = useSODA<CountRow>(UID, {
    $select: 'snaneighborhood as t, count(distinct reportnumber) as n',
    $where: where,
    $group: 't',
    $order: 'n DESC',
    $limit: 100,
  });

  const years = useMemo(
    () => trend.data.map((r) => ({ year: num(r.y), value: num(r.n) })).filter((r) => r.year >= FIRST_YEAR),
    [trend.data],
  );
  const total = severity.data.reduce((s, r) => s + num(r.n), 0);
  const firearm = num(severity.data.find((r) => r.t === 'Firearm')?.n);
  const severityItems = severity.data.map((r) => ({
    label: r.t || 'Not recorded',
    value: num(r.n),
    note: FORCE_GLOSS[r.t ?? ''],
  }));
  const outside = num(places.data.find((r) => r.t === OUTSIDE || !r.t)?.n);
  const topPlaces = places.data
    .filter((r) => r.t && r.t !== OUTSIDE)
    .slice(0, 10)
    .map((r) => ({ label: getNeighborhood(r.t)?.name ?? r.t!, value: num(r.n) }));
  const latestTs = latest.data[0]?.mx;
  const latestDay = fmtTimestamp(latestTs);
  const latestMs = latestTs ? Date.parse(latestTs.slice(0, 10)) : NaN;
  const staleDays = Number.isFinite(latestMs) ? Math.floor((Date.now() - latestMs) / 86400000) : 0;

  const unusable = trend.status === 'success'
    && years.reduce((s, r) => s + r.value, 0) < MIN_DATED_INCIDENTS;
  if (unusable) {
    const size = fileSize.data[0];
    const last = FORCE_DASHBOARD[FORCE_DASHBOARD.length - 1];
    const before = FORCE_DASHBOARD[FORCE_DASHBOARD.length - 2];
    return (
      <div className="space-y-5">
      <DataCard title="Use of force">
        <div className="space-y-5">
          <p className="serif text-[18px] leading-snug" style={{ color: C.ink }}>
            Police recorded <strong>{before.incidents.toLocaleString()} use-of-force incidents</strong> in {before.year},
            and {last.incidents.toLocaleString()} in {yearPhrase(last.year, FORCE_DASHBOARD_COPIED)}.
          </p>
          <div>
            <div className="smallcaps mb-2" style={{ color: C.muted }}>Incidents per year</div>
            <YearColumns rows={FORCE_DASHBOARD.map((r) => ({ year: r.year, value: r.incidents }))} color={C.brick}
              unit="incidents" latest={FORCE_DASHBOARD_COPIED} />
          </div>
          <DataUnavailable title="Neighborhood figures and the map are not available right now">
            <p>
              The City&rsquo;s public use-of-force file no longer has the records needed to count incidents.
              {size && ` It now holds ${num(size.n).toLocaleString()} record${num(size.n) === 1 ? '' : 's'}, ${num(size.dated) === 0 ? 'none' : `only ${num(size.dated).toLocaleString()}`} with a date.`}
              {' '}The yearly totals here were copied from the City&rsquo;s dashboard on {fmtDay(FORCE_DASHBOARD_COPIED)} instead.
            </p>
            <p>
              The map and neighborhood list will return if the City restores the file. Until then,{' '}
              <a href={FORCE_DASHBOARD_URL} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: C.river }}>the
              City&rsquo;s dashboard</a> has its own map.
            </p>
          </DataUnavailable>
          <Notes>
            <li>
              An incident is one police report, and can involve more than one person. The City&rsquo;s records do
              not say whether force was within policy.
            </li>
            <li>
              The City no longer publishes its separate file on police shootings. Its Reported Shootings file does
              not say whether an officer fired, so it is not used here.
            </li>
            <li>
              The Citizen Complaint Authority reviews police shootings and deaths in custody. Its closed cases
              are under Complaints.
            </li>
          </Notes>
          <DataAttribution source="City of Cincinnati, CincyInsights Use of Force dashboard" url={FORCE_DASHBOARD_URL} />
        </div>
      </DataCard>
      <ForceByRace />
      </div>
    );
  }

  const noneThisYear = severity.status === 'success' && total === 0;

  return (
    <div className="space-y-5">
      <YearSelect id="force-year" label="Year" years={yearsSince(FIRST_YEAR)} value={year} onChange={setYear} />

      {staleDays > 45 && latestDay && (
        <div className="rounded-md p-3 text-[12px]" style={{ background: C.brickLight, border: `1px solid ${C.brickBorder}`, color: C.ink }}>
          The City's use-of-force data has not been updated since its latest record on {latestDay}, although
          the City describes it as updated daily. Recent months may be missing.
        </div>
      )}

      <DataCard title="Use of force" loading={severity.loading || trend.loading || latest.loading} error={severity.error || trend.error || latest.error}>
        <div className="space-y-5">
          {noneThisYear ? (
            <DataUnavailable title={`The City's file has no records for ${year}`}>
              <p>That is a gap in the file. It does not mean police used no force that year.</p>
            </DataUnavailable>
          ) : (
          <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Tile label="Incidents" value={total.toLocaleString()}
              note={yearNote(year, latestTs)} />
            <Tile label="Most often" value={severityItems[0]?.label ?? '—'}
              note={severityItems[0] ? `most severe force in ${fmtPct(pct(severityItems[0].value, total))} of incidents` : undefined} />
            <Tile label="Incidents involving a firearm" value={firearm.toLocaleString()}
              note="as the most severe force recorded" />
          </div>

          <div>
            <div className="smallcaps mb-2" style={{ color: C.muted }}>Most severe force used in each incident</div>
            <HBars items={severityItems} color={C.brick} />
          </div>
          </>
          )}

          <div>
            <div className="smallcaps mb-2" style={{ color: C.muted }}>Incidents per year</div>
            <YearColumns rows={years} color={C.brick} selected={year} unit="incidents" latest={latestTs} />
          </div>

          <Notes>
            <li>
              An incident is one police report. When officers use more than one kind of force, the City records
              the most severe; force used on several people in one incident counts once.
            </li>
            <li>
              This file does not say who force was used on; the City&rsquo;s dashboard does (see below). The
              City&rsquo;s separate file on police shootings is no longer public.
            </li>
            <li>
              The City's records do not say whether force was within policy. Police shootings and deaths in
              custody are reviewed by the Citizen Complaint Authority (see Complaints).
            </li>
          </Notes>
        </div>
      </DataCard>

      <ForceByRace />

      {!noneThisYear && <DataCard title="Where force was used" loading={places.loading || latest.loading} error={places.error || latest.error}>
        <div className="space-y-4">
          <p className="text-[12px]" style={{ color: C.muted }}>
            Neighborhoods with the most incidents, {yearPhrase(year, latestTs)}. Counts are not
            adjusted for population.
          </p>
          <HBars items={topPlaces} color={C.brick} />
          <Notes>
            <li>
              Force is used where officers work, including downtown and nightlife areas that draw people
              from across the region. It describes police actions, not the people who live there.
            </li>
            {outside > 0 && <li>{outside} incidents have no neighborhood or were outside city limits.</li>}
          </Notes>
          <DataAttribution source="CPD Use of Force Incidents" uid={UID} />
        </div>
      </DataCard>}

      {!noneThisYear && <IncidentMap year={year} latest={latestTs} />}
    </div>
  );
}
