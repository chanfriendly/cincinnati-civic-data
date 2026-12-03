/**
 * Address Lookup: public records and nearby services for one Cincinnati
 * address.
 *
 * Flow: the visitor types an address; Mapbox suggests matches (needs
 * VITE_GEOCODING_API_KEY); the chosen point is placed in one of the City's 50
 * neighborhoods using the City's own boundaries (utils/geo.ts), and each
 * section queries its source for that point.
 *
 * City-only sections (property records, reported crime, lead program
 * records) are hidden for points outside the city: suggestions also cover
 * suburbs and the separate cities inside Cincinnati (Norwood, St. Bernard,
 * Elmwood Place), where City records would wrongly read as "nothing found".
 *
 * Sources: Mapbox geocoding · City neighborhood boundaries (SNA 2020) ·
 * Cincinnati Open Data (crime t9kw-3jfx; code enforcement cncm-znd6;
 * inspections ivda-umw7; lot abatement pk9w-99n6; tax abatements tkp7-yf64;
 * GCWW lead records b4xq-u3su) · CAGIS zoning, historic districts, parks and
 * voting precincts · FEMA National Flood Hazard Layer · SORTA stops (GTFS) ·
 * schools (CAGIS) · health care (HRSA, OpenStreetMap) · OHGO (optional).
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  distanceMiles,
  fetchZoning, zoningFamily, fetchFloodZone, fetchHistoricDistrict, fetchNearbyParks,
  fetchVotingPrecinct, type VotingPrecinct,
  fetchOHGOIncidents, fetchOHGOCameras, fetchOHGOConstruction, ohgoEnabled,
} from '../../utils/api';
import type { OHGOIncident, OHGOCamera, OHGOConstruction, TabChange } from '../../types';
import { DataCard, EmptyState, DataAttribution, CivicCalendar } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';
import { neighborhoodAt } from '../../utils/geo';
import { escapeHtml } from '../../utils/address';
import { fmtDay } from '../../utils/soql';
import type { Neighborhood } from '../../data/neighborhoods';
import { useNearbyCrime, CrimeNearbyCard, NOT_PLACED, categoryLabel, CRIME_RADIUS_MILES } from './CrimeNearby';
import PropertyRecords from './PropertyRecords';
import LeadCard from './LeadCard';

const GEOCODING_KEY = import.meta.env.VITE_GEOCODING_API_KEY as string | undefined;

interface GeocodedAddress {
  lat: number;
  lng: number;
  formatted: string;
  /** Street line, e.g. "139 East 4th Street" */
  street: string;
}

interface TransitStop {
  stop_lat: number;
  stop_lon: number;
  stop_name: string;
  routes: string[];
}

interface NearbyStop {
  stop_name: string;
  distance: number;
  routes: string[];
}

interface SchoolRecord {
  name: string;
  type: string;   // "Elementary School", "Middle School", "High School", etc.
  grade: string;  // "K-6", "7-12", etc.
  fund: string;   // "Public" | "Private"
  district: string;
  address: string;
  lat: number;
  lon: number;
}

interface NearbySchool extends SchoolRecord {
  distance: number; // miles
}

// Healthcare facility record (from public/data/healthcare_facilities.json)
interface HealthcareFacilityRecord {
  name: string;
  type: string;   // 'fqhc' | 'hospital' | 'urgent_care' | 'clinic' | 'mental_health' | 'dentist' | 'pharmacy' | 'school_health'
  category: string;
  address: string;
  phone?: string;
  website?: string;
  lat: number;
  lon: number;
  source: string;
  fqhc: boolean;
}

interface NearbyFacility extends HealthcareFacilityRecord {
  distance: number; // miles
}

interface MapboxFeature {
  place_name: string;
  center: [number, number];
}

type Status = 'idle' | 'loading' | 'done' | 'error';
type SearchState = 'idle' | 'none' | 'error';

/** FEMA zones in the Special Flood Hazard Area (at least a 1% chance of flooding each year). */
const SFHA_ZONES = ['A', 'AE', 'AH', 'AO', 'AR', 'A99', 'V', 'VE'];

function floodSummary(zone: string, subtype: string): { label: string; text: string; high: boolean } {
  if (SFHA_ZONES.includes(zone)) {
    return {
      label: `Zone ${zone}`,
      high: true,
      text: 'Special Flood Hazard Area: at least a 1% chance of flooding in any year (the "100-year" flood area). Lenders require flood insurance here for mortgages that are federally backed or come from federally regulated lenders.',
    };
  }
  if (zone === 'X' && /0\.2 PCT/i.test(subtype)) {
    return {
      label: 'Zone X (shaded)',
      high: false,
      text: 'Moderate flood hazard: a 0.2% chance of flooding in any year (the "500-year" flood area). Flood insurance is optional here.',
    };
  }
  if (zone === 'D') {
    return { label: 'Zone D', high: false, text: 'Flood hazard not studied: FEMA has not mapped the risk here.' };
  }
  return { label: `Zone ${zone}`, high: false, text: 'Minimal flood hazard on FEMA\'s flood map.' };
}

const CARTO_TILES = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
const CARTO_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <h2 className="text-xs font-bold uppercase tracking-widest" style={{ color: C.muted }}>{children}</h2>
      <div className="flex-1 h-px" style={{ background: C.rule }} />
    </div>
  );
}

function GlanceChip({ icon, label, value, loading }: { icon: string; label: string; value: string; loading?: boolean }) {
  return (
    <div className="flex flex-col items-center rounded-md px-2 py-2.5 text-center" style={{ background: C.limestone }}>
      <span className="text-base mb-0.5" aria-hidden="true">{icon}</span>
      <span className="text-[10px] uppercase tracking-wide" style={{ color: C.muted }}>{label}</span>
      {loading ? (
        <span className="h-4 w-10 animate-pulse rounded mt-0.5" style={{ background: C.rule }} />
      ) : (
        <span className="text-xs font-bold mt-0.5 truncate max-w-full" style={{ color: C.riverDeep }}>{value}</span>
      )}
    </div>
  );
}

interface AddressLookupProps {
  onTabChange?: TabChange;
}

export default function AddressLookup({ onTabChange }: AddressLookupProps = {}) {
  const [selectedAddress, setSelectedAddress] = useState<GeocodedAddress | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [suggestions, setSuggestions] = useState<MapboxFeature[]>([]);
  const [searchState, setSearchState] = useState<SearchState>('idle');
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const mapLayer = useRef<L.LayerGroup | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Neighborhood (City boundaries, not the geocoder's own names) ─────────────
  const [nb, setNb] = useState<Neighborhood | null>(null);
  const [nbStatus, setNbStatus] = useState<Status>('idle');
  useEffect(() => {
    setNb(null);
    if (!selectedAddress) { setNbStatus('idle'); return; }
    let live = true;
    setNbStatus('loading');
    neighborhoodAt(selectedAddress.lat, selectedAddress.lng)
      .then((n) => { if (live) { setNb(n); setNbStatus('done'); } })
      .catch(() => { if (live) setNbStatus('error'); });
    return () => { live = false; };
  }, [selectedAddress]);
  /** Known to be outside the City's 50 neighborhoods. Unknown (lookup failed) counts as inside. */
  const outsideCity = nbStatus === 'done' && nb === null;
  const inCity = !!selectedAddress && !outsideCity;

  const crime = useNearbyCrime(selectedAddress);

  // ── Transit stops ────────────────────────────────────────────────────────────
  const [transitStops, setTransitStops] = useState<NearbyStop[]>([]);
  const [loadingTransit, setLoadingTransit] = useState(false);

  useEffect(() => {
    if (!selectedAddress) return;
    setLoadingTransit(true);
    fetch('/data/sorta_stops.json')
      .then((res) => res.json())
      .then((stops: TransitStop[]) => {
        const nearby = stops
          .map((stop) => ({
            stop_name: stop.stop_name,
            distance: distanceMiles(selectedAddress.lat, selectedAddress.lng, stop.stop_lat, stop.stop_lon),
            routes: stop.routes,
          }))
          .filter((s) => s.distance <= 0.5)
          .sort((a, b) => a.distance - b.distance);
        setTransitStops(nearby);
      })
      .catch(() => setTransitStops([]))
      .finally(() => setLoadingTransit(false));
  }, [selectedAddress]);

  // ── Nearby schools (static JSON) ─────────────────────────────────────────────
  const [nearbySchools, setNearbySchools] = useState<NearbySchool[]>([]);
  const [loadingSchools, setLoadingSchools] = useState(false);

  useEffect(() => {
    if (!selectedAddress) return;
    setLoadingSchools(true);
    fetch('/data/schools.json')
      .then((res) => res.json())
      .then((schools: SchoolRecord[]) => {
        const nearby = schools
          .map((school) => ({
            ...school,
            distance: distanceMiles(selectedAddress.lat, selectedAddress.lng, school.lat, school.lon),
          }))
          .filter((s) => s.distance <= 1.0)
          .sort((a, b) => a.distance - b.distance);
        setNearbySchools(nearby);
      })
      .catch(() => setNearbySchools([]))
      .finally(() => setLoadingSchools(false));
  }, [selectedAddress]);

  // ── Nearby healthcare facilities (static JSON) ───────────────────────────────
  const [nearbyHealthcare, setNearbyHealthcare] = useState<NearbyFacility[]>([]);
  const [loadingHealthcare, setLoadingHealthcare] = useState(false);

  useEffect(() => {
    if (!selectedAddress) return;
    setLoadingHealthcare(true);
    fetch('/data/healthcare_facilities.json')
      .then((res) => res.json())
      .then((facilities: HealthcareFacilityRecord[]) => {
        const nearby = facilities
          .map((f) => ({ ...f, distance: distanceMiles(selectedAddress.lat, selectedAddress.lng, f.lat, f.lon) }))
          .filter((f) => f.distance <= 1.0)
          .sort((a, b) => a.distance - b.distance);
        setNearbyHealthcare(nearby);
      })
      .catch(() => setNearbyHealthcare([]))
      .finally(() => setLoadingHealthcare(false));
  }, [selectedAddress]);

  // ── Voting precinct (CAGIS) ──────────────────────────────────────────────────
  const [votingPrecinct, setVotingPrecinct] = useState<VotingPrecinct | null>(null);
  const [precinctStatus, setPrecinctStatus] = useState<Status>('idle');

  useEffect(() => {
    setVotingPrecinct(null);
    if (!selectedAddress) { setPrecinctStatus('idle'); return; }
    let live = true;
    setPrecinctStatus('loading');
    fetchVotingPrecinct(selectedAddress.lat, selectedAddress.lng)
      .then((p) => { if (live) { setVotingPrecinct(p); setPrecinctStatus('done'); } })
      .catch(() => { if (live) setPrecinctStatus('error'); });
    return () => { live = false; };
  }, [selectedAddress]);

  // ── CAGIS / FEMA geographic context ──────────────────────────────────────────
  const [zoning, setZoning] = useState<Record<string, unknown>[]>([]);
  const [zoningStatus, setZoningStatus] = useState<Status>('idle');
  const [floodZone, setFloodZone] = useState<Record<string, unknown>[]>([]);
  const [floodStatus, setFloodStatus] = useState<Status>('idle');
  const [historicDistrict, setHistoricDistrict] = useState<Record<string, unknown>[]>([]);
  const [historicStatus, setHistoricStatus] = useState<Status>('idle');
  const [nearbyParks, setNearbyParks] = useState<Record<string, unknown>[]>([]);
  const [parksStatus, setParksStatus] = useState<Status>('idle');

  useEffect(() => {
    if (!selectedAddress) return;
    const { lat, lng } = selectedAddress;
    let live = true;
    const run = <T,>(p: Promise<T>, set: (v: T) => void, setStatus: (s: Status) => void) => {
      setStatus('loading');
      p.then((v) => { if (live) { set(v); setStatus('done'); } })
        .catch(() => { if (live) setStatus('error'); });
    };
    run(fetchZoning(lat, lng), setZoning, setZoningStatus);
    run(fetchFloodZone(lat, lng), setFloodZone, setFloodStatus);
    run(fetchHistoricDistrict(lat, lng), setHistoricDistrict, setHistoricStatus);
    run(fetchNearbyParks(lat, lng, 0.5), setNearbyParks, setParksStatus);
    return () => { live = false; };
  }, [selectedAddress]);

  // ── OHGO traffic data (only when an OHGO key is configured) ──────────────────
  const [ohgoIncidents, setOhgoIncidents] = useState<OHGOIncident[]>([]);
  const [ohgoCameras, setOhgoCameras] = useState<OHGOCamera[]>([]);
  const [ohgoConstruction, setOhgoConstruction] = useState<OHGOConstruction[]>([]);
  const [ohgoStatus, setOhgoStatus] = useState<Status>('idle');

  useEffect(() => {
    if (!selectedAddress || !ohgoEnabled) return;
    const { lat, lng } = selectedAddress;
    setOhgoStatus('loading');
    Promise.all([
      fetchOHGOIncidents(lat, lng, 1),
      fetchOHGOCameras(lat, lng, 1),
      fetchOHGOConstruction(lat, lng, 2),
    ]).then(([incidents, cameras, construction]) => {
      setOhgoIncidents(incidents);
      setOhgoCameras(cameras);
      setOhgoConstruction(construction);
      setOhgoStatus('done');
    }).catch(() => setOhgoStatus('error'));
  }, [selectedAddress]);

  // ── Geocoding ────────────────────────────────────────────────────────────────
  // Debounce: wait 300ms after the visitor stops typing before asking Mapbox.
  const handleSearchChange = useCallback((value: string) => {
    setSearchInput(value);
    setSearchState('idle');
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (value.trim().length < 3 || !GEOCODING_KEY) {
      setSuggestions([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(value)}.json` +
          `?country=US&bbox=-84.82,39.03,-84.26,39.35&types=address&access_token=${GEOCODING_KEY}`
        );
        if (!res.ok) throw new Error(`Geocoding HTTP ${res.status}`);
        const data = await res.json();
        const features = (data.features ?? []).slice(0, 6) as MapboxFeature[];
        setSuggestions(features);
        setSearchState(features.length ? 'idle' : 'none');
      } catch {
        setSuggestions([]);
        setSearchState('error');
      }
    }, 300);
  }, []);

  const handleAddressSelect = useCallback((feature: MapboxFeature) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setSelectedAddress({
      lat: feature.center[1],
      lng: feature.center[0],
      formatted: feature.place_name,
      street: feature.place_name.split(',')[0].trim(),
    });
    setSearchInput(feature.place_name);
    setSuggestions([]);
    setSearchState('idle');
  }, []);

  // Destroy the map when the tab is unmounted, so a remount gets a fresh one.
  useEffect(() => {
    return () => {
      map.current?.remove();
      map.current = null;
      mapLayer.current = null;
    };
  }, []);

  // Map: the address, the quarter-mile circle and nearby reported offenses.
  // The container is always in the DOM (outside any DataCard, which unmounts
  // its children while loading) so Leaflet never holds a discarded element.
  useEffect(() => {
    if (!selectedAddress || !mapContainer.current) return;
    if (map.current && map.current.getContainer() !== mapContainer.current) {
      map.current.remove();
      map.current = null;
    }
    const center = L.latLng(selectedAddress.lat, selectedAddress.lng);
    if (!map.current) {
      map.current = L.map(mapContainer.current, { scrollWheelZoom: false });
      L.tileLayer(CARTO_TILES, { attribution: CARTO_ATTRIBUTION, subdomains: 'abcd', maxZoom: 19 }).addTo(map.current);
      mapLayer.current = L.layerGroup().addTo(map.current);
    }
    const m = map.current;
    // Frame the whole quarter-mile circle (a little wider than its diameter).
    const frame = () => {
      m.invalidateSize();
      if (inCity) m.fitBounds(center.toBounds(CRIME_RADIUS_MILES * 1609.344 * 2.2));
      else m.setView(center, 16);
    };
    frame();
    requestAnimationFrame(frame);
    const layer = mapLayer.current!;
    layer.clearLayers();

    if (inCity && !crime.loading) {
      L.circle(center, {
        radius: CRIME_RADIUS_MILES * 1609.344, color: C.river, weight: 1, dashArray: '4 4', fill: false, interactive: false,
      }).addTo(layer);
      for (const o of crime.offenses) {
        if (NOT_PLACED.has(o.starscategory ?? '')) continue;
        const date = o.reportdate ? fmtDay(o.reportdate.slice(0, 10)) : 'date unknown';
        L.circleMarker([o.lat, o.lng], {
          radius: 4, fillColor: C.ochre, color: C.riverDeep, weight: 1, opacity: 0.7, fillOpacity: 0.55,
        })
          .bindPopup(
            `<strong>${escapeHtml(categoryLabel(o.starscategory))}</strong><br>${escapeHtml(date)}` +
            (o.addressx ? `<br>${escapeHtml(o.addressx)} block` : '')
          )
          .addTo(layer);
      }
    }
    // The address itself: drawn as a circle, not Leaflet's default pin, whose
    // image files the build does not bundle.
    L.circleMarker(center, { radius: 8, fillColor: C.riverDeep, color: '#fff', weight: 3, fillOpacity: 1 })
      .bindPopup(`<strong>${escapeHtml(selectedAddress.formatted)}</strong>`)
      .addTo(layer);
  }, [selectedAddress, inCity, crime.offenses, crime.loading]);

  // ── UI tab state ──────────────────────────────────────────────────────────────
  const [amenitiesTab, setAmenitiesTab] = useState<'parks' | 'schools' | 'transit' | 'healthcare'>('parks');

  const openNeighborhood = nb && onTabChange ? () => onTabChange('neighborhoods', { neighborhood: nb.key }) : undefined;
  const zoningCode = zoning[0] ? String(zoning[0].ZONING ?? '') : '';
  const flood = floodZone[0]
    ? floodSummary(String(floodZone[0].FLD_ZONE ?? ''), String(floodZone[0].ZONE_SUBTY ?? ''))
    : null;

  return (
    <div className="space-y-6">
      {/* Address Search */}
      <div className="rounded-md shadow-sm p-6" style={{ background: C.paper }}>
        <label htmlFor="address-search" className="block text-sm font-medium mb-2" style={{ color: C.ink }}>
          Enter a Cincinnati address
        </label>
        <div className="relative">
          <input
            id="address-search"
            type="text"
            value={searchInput}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="House number and street, e.g. 801 Plum St"
            autoComplete="off"
            disabled={!GEOCODING_KEY}
            aria-describedby="address-search-help"
            className="w-full px-4 py-3 rounded-md text-base focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-60"
            style={{ border: `1px solid ${C.rule}` }}
          />
          {suggestions.length > 0 && (
            <ul aria-label="Address suggestions" className="absolute z-[1000] top-full left-0 right-0 rounded-md shadow-lg mt-1 overflow-hidden" style={{ background: C.paper, border: `1px solid ${C.rule}` }}>
              {suggestions.map((feature, idx) => (
                <li key={idx}>
                  <button
                    type="button"
                    onClick={() => handleAddressSelect(feature)}
                    className="w-full text-left px-4 py-2.5 text-sm last:border-0 hover:underline focus:underline"
                    style={{ borderBottom: `1px solid ${C.rule}` }}
                  >
                    <span className="font-medium">{feature.place_name.split(',')[0]}</span>
                    <span className="ml-1 text-xs" style={{ color: C.muted }}>
                      {feature.place_name.split(',').slice(1).join(',').trim()}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p id="address-search-help" className="text-xs mt-1.5" style={{ color: C.muted }} aria-live="polite">
          {!GEOCODING_KEY
            ? 'Address search is not available right now.'
            : searchState === 'none'
            ? 'No matching addresses. Include the house number and street name.'
            : searchState === 'error'
            ? 'Address suggestions could not be loaded. Please try again.'
            : 'Type at least 3 characters. Suggestions include nearby suburbs; City records cover the City of Cincinnati only.'}
        </p>
      </div>

      {/* ── Empty state: what the page shows ────────────────────────────────── */}
      {!selectedAddress && (
        <div className="rounded-md p-6" style={{ background: C.riverDeep, color: '#fff' }}>
          <p className="text-base font-semibold mb-2">What you'll find for a Cincinnati address</p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5 text-sm" style={{ color: 'rgba(255,255,255,0.85)' }}>
            {[
              'City code enforcement and inspection records',
              'Lead service line program records',
              'Reported crime within ¼ mile (past 12 months)',
              'Zoning district and historic district',
              'FEMA flood zone',
              'Parks and bus stops within ½ mile',
              'Schools and health care within 1 mile',
              'Voting precinct and polling place',
              'Upcoming public meetings',
              ...(ohgoEnabled ? ['Traffic incidents on state roads'] : []),
            ].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="text-xs mt-4" style={{ color: 'rgba(255,255,255,0.7)' }}>
            From Cincinnati Open Data, Hamilton County CAGIS, FEMA, SORTA, HRSA and OpenStreetMap. Each section names
            its source; most City records update daily and crime data weekly.
          </p>
        </div>
      )}

      {/* Map container: always in the DOM so the ref is set; hidden until an address is chosen. */}
      <div className={selectedAddress ? 'rounded-md shadow-sm p-6' : 'hidden'} style={selectedAddress ? { background: C.paper } : {}}>
        <h2 className="text-lg font-semibold mb-4" style={{ color: C.ink }}>
          {inCity ? 'Location and reported crime nearby' : 'Location'}
        </h2>
        <div
          ref={mapContainer}
          role="region"
          aria-label={inCity ? 'Map of the address and offenses reported within a quarter mile' : 'Map of the address'}
          className="h-72 rounded-md"
          style={{ border: `1px solid ${C.rule}` }}
        />
        {inCity && (
          <p className="text-xs mt-2" style={{ color: C.muted }}>
            Dots are offenses reported within ¼ mile (dashed circle) in the past 12 months, at approximate block
            locations. Rape and strangulation reports are not mapped.
          </p>
        )}
      </div>

      {selectedAddress && (
        <>
          {/* ── At a glance ────────────────────────────────────────────────── */}
          <div className="rounded-md shadow-sm px-5 py-4" style={{ background: C.paper }}>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: C.muted }}>
              At a glance{nb ? ` · ${nb.name}` : ''}
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              <GlanceChip icon="🏙" label="Zoning" loading={zoningStatus === 'loading'}
                value={zoningStatus === 'error' ? 'Unavailable' : zoningCode || 'Not zoned by City'} />
              <GlanceChip icon="🌊" label="Flood zone" loading={floodStatus === 'loading'}
                value={floodStatus === 'error' ? 'Unavailable' : flood?.label ?? 'Not mapped'} />
              {inCity && (
                <GlanceChip icon="📋" label="Reported crime" loading={crime.loading}
                  value={crime.error ? 'Unavailable' : `${crime.offenses.length.toLocaleString()} offenses`} />
              )}
              <GlanceChip icon="🚌" label="Bus stops" loading={loadingTransit} value={`${transitStops.length} within ½ mi`} />
              <GlanceChip icon="🏫" label="Schools" loading={loadingSchools} value={`${nearbySchools.length} within 1 mi`} />
              <GlanceChip icon="🌳" label="Parks" loading={parksStatus === 'loading'}
                value={parksStatus === 'error' ? 'Unavailable' : `${nearbyParks.length} within ½ mi`} />
            </div>
            {inCity && (
              <p className="text-[11px] mt-2" style={{ color: C.muted }}>
                Reported crime: offenses within ¼ mile in the past 12 months. See the crime card below for what the count means.
              </p>
            )}
          </div>

          {outsideCity && (
            <div className="rounded-md p-4 text-sm" style={{ background: C.limestone, border: `1px solid ${C.rule}`, color: C.ink }}>
              <p className="font-semibold mb-1">This address is outside the City of Cincinnati</p>
              <p style={{ color: C.muted }}>
                It may be in a suburb or in one of the separate cities surrounded by Cincinnati, such as Norwood,
                St. Bernard or Elmwood Place. City property records, reported crime and lead program records cover
                the City of Cincinnati only, so they are not shown. Flood zone, nearby services and voting information
                below still apply.
              </p>
            </div>
          )}

          {/* ── This property ─────────────────────────────────────────────── */}
          {inCity && (
            <>
              <SectionHeading>This property</SectionHeading>
              <PropertyRecords lat={selectedAddress.lat} lng={selectedAddress.lng} street={selectedAddress.street} />
              <LeadCard street={selectedAddress.street} neighborhood={nb} />
            </>
          )}

          {/* ── Safety & environment ──────────────────────────────────────── */}
          <SectionHeading>Safety &amp; environment</SectionHeading>
          <div className={`grid grid-cols-1 ${inCity ? 'lg:grid-cols-2' : ''} gap-6`}>
            {inCity && <CrimeNearbyCard crime={crime} neighborhood={nb} onOpenNeighborhood={openNeighborhood} />}

            <DataCard
              title="FEMA flood zone"
              loading={floodStatus === 'loading'}
              error={floodStatus === 'error' ? "FEMA's flood map service did not respond. Please try again later." : null}
            >
              {floodStatus === 'done' && (
                <div className="space-y-3">
                  {flood ? (
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 px-2 py-0.5 rounded-md text-sm font-bold shrink-0 text-white"
                        style={{ background: flood.high ? C.brick : C.riverDeep }}>
                        {flood.label}
                      </span>
                      <p className="text-sm" style={{ color: C.ink }}>{flood.text}</p>
                    </div>
                  ) : (
                    <p className="text-sm" style={{ color: C.ink }}>FEMA's flood map has no flood zone at this point.</p>
                  )}

                  {flood?.high ? (
                    <div className="rounded-md p-3 space-y-2 text-xs" style={{ background: C.limestone, border: `1px solid ${C.rule}`, color: C.ink }}>
                      <p className="font-semibold">If you own or rent here</p>
                      <p>
                        Homeowners and renters insurance do not cover flooding. Flood insurance is sold through the
                        National Flood Insurance Program (<a href="https://www.floodsmart.gov" target="_blank" rel="noopener noreferrer" className="underline" style={{ color: C.river }}>NFIP</a>)
                        and private insurers; a new NFIP policy usually takes 30 days to start.
                      </p>
                      <p>
                        An elevation certificate shows how high the building sits compared with the expected flood
                        level, and can lower the premium. Ask your insurance agent.
                      </p>
                      <p>
                        If you think the map is wrong for your building, you can ask FEMA for a{' '}
                        <a href="https://hazards.fema.gov/femaportal/onlinelomc/signin" target="_blank" rel="noopener noreferrer" className="underline" style={{ color: C.river }}>
                          Letter of Map Amendment
                        </a>. FEMA does not charge to review one.
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs" style={{ color: C.muted }}>
                      Places outside high-risk zones can still flood from heavy rain and backed-up drains, and many
                      flood insurance claims come from outside them. Flood insurance is available through the{' '}
                      <a href="https://www.floodsmart.gov" target="_blank" rel="noopener noreferrer" className="underline" style={{ color: C.river }}>NFIP</a>.
                    </p>
                  )}
                </div>
              )}
              {floodZone[0]?.VIA_CAGIS === true && (
                <p className="text-[11px] mt-2" style={{ color: C.muted }}>
                  FEMA's map service did not respond, so this comes from Hamilton County's copy of FEMA's flood map.
                </p>
              )}
              <DataAttribution source="FEMA National Flood Hazard Layer (NFHL)" url="https://msc.fema.gov/portal/home" />
            </DataCard>
          </div>

          {/* ── Zoning & history ──────────────────────────────────────────── */}
          <SectionHeading>Zoning &amp; history</SectionHeading>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <DataCard
              title="Zoning district"
              loading={zoningStatus === 'loading'}
              error={zoningStatus === 'error' ? 'Zoning data is unavailable right now (CAGIS).' : null}
            >
              {zoningStatus === 'done' && (
                zoningCode ? (
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 px-2 py-0.5 rounded-md text-sm font-bold text-white shrink-0" style={{ background: C.riverDeep }}>
                      {zoningCode}
                    </span>
                    <div>
                      <p className="text-sm" style={{ color: C.ink }}>{zoningFamily(zoningCode) ?? 'Zoning district'}</p>
                      <p className="text-xs mt-1" style={{ color: C.muted }}>
                        The district sets what can be built or operated here. Cincinnati's Zoning Code defines what
                        each district allows.
                      </p>
                    </div>
                  </div>
                ) : (
                  <EmptyState message="Not on the City of Cincinnati zoning map" />
                )
              )}
              <DataAttribution source="Cincinnati Zoning — CAGIS" url="https://cagis.hamilton-co.org/" />
            </DataCard>

            <DataCard
              title="Historic district"
              loading={historicStatus === 'loading'}
              error={historicStatus === 'error' ? 'Historic district data is unavailable right now (CAGIS).' : null}
            >
              {historicStatus === 'done' && (
                historicDistrict.length > 0 ? (
                  <div className="space-y-2">
                    {historicDistrict.map((h, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <span className="text-lg shrink-0" style={{ color: C.ochre }} aria-hidden="true">🏛</span>
                        <div>
                          <p className="text-sm font-semibold" style={{ color: C.ink }}>{String(h.HD_NAME ?? 'Historic district')}</p>
                          <p className="text-xs mt-1" style={{ color: C.muted }}>
                            Exterior work here may need approval from the City's historic conservation staff before it starts.
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState message="Not in a Cincinnati historic district" />
                )
              )}
              <DataAttribution source="Cincinnati Historic Districts — CAGIS" url="https://cagis.hamilton-co.org/" />
            </DataCard>
          </div>

          {/* ── Amenities & access ────────────────────────────────────────── */}
          <SectionHeading>Amenities &amp; access</SectionHeading>

          <div className="rounded-md shadow-sm p-6" style={{ background: C.paper }}>
            <div className="flex flex-wrap gap-1 rounded-md p-1 mb-5 self-start w-fit" style={{ background: C.limestone }} role="tablist" aria-label="Nearby amenities">
              {(['parks', 'schools', 'transit', 'healthcare'] as const).map((tab) => {
                const counts = {
                  parks: nearbyParks.length,
                  schools: nearbySchools.length,
                  transit: transitStops.length,
                  healthcare: nearbyHealthcare.length,
                };
                const loading = {
                  parks: parksStatus === 'loading',
                  schools: loadingSchools,
                  transit: loadingTransit,
                  healthcare: loadingHealthcare,
                };
                const icons = { parks: '🌳', schools: '🏫', transit: '🚌', healthcare: '🏥' };
                const labels = { parks: 'Parks', schools: 'Schools', transit: 'Bus stops', healthcare: 'Health care' };
                return (
                  <button
                    key={tab}
                    role="tab"
                    aria-selected={amenitiesTab === tab}
                    onClick={() => setAmenitiesTab(tab)}
                    className="px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5"
                    style={amenitiesTab === tab
                      ? { background: C.paper, color: C.riverDeep, boxShadow: '0 1px 2px rgba(0,0,0,0.08)' }
                      : { color: C.muted }}
                  >
                    <span aria-hidden="true">{icons[tab]}</span>
                    {labels[tab]}
                    {!loading[tab] && !(tab === 'parks' && parksStatus === 'error') && (
                      <span className="text-[10px] rounded-full px-1.5 py-0.5 font-bold"
                        style={amenitiesTab === tab
                          ? { background: C.riverDeep, color: '#fff' }
                          : { background: C.rule, color: C.muted }}>
                        {counts[tab]}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {amenitiesTab === 'parks' && (
              <>
                {parksStatus === 'loading' ? (
                  <p className="text-sm" style={{ color: C.muted }}>Loading parks…</p>
                ) : parksStatus === 'error' ? (
                  <p className="text-sm" style={{ color: C.brick }}>Park data is unavailable right now (CAGIS).</p>
                ) : nearbyParks.length > 0 ? (
                  <div className="space-y-2">
                    {nearbyParks.slice(0, 8).map((p, i) => {
                      const name = String(p.PARK_NAME ?? `Park ${i + 1}`);
                      const acres = p.PARK_SIZE_ACRES != null ? `${Number(p.PARK_SIZE_ACRES).toFixed(1)} ac` : '';
                      const designation = String(p.PARK_DESIGNATION ?? '');
                      return (
                        <div key={i} className="flex items-center justify-between pb-1.5 last:border-0" style={{ borderBottom: `1px solid ${C.rule}` }}>
                          <div>
                            <p className="text-sm font-medium" style={{ color: C.ink }}>{name}</p>
                            {designation && <p className="text-xs" style={{ color: C.muted }}>{designation}</p>}
                          </div>
                          {acres && <span className="text-xs font-medium shrink-0 ml-2" style={{ color: C.riverDeep }}>{acres}</span>}
                        </div>
                      );
                    })}
                    {nearbyParks.length > 8 && (
                      <p className="text-[11px]" style={{ color: C.muted }}>and {nearbyParks.length - 8} more</p>
                    )}
                  </div>
                ) : (
                  <EmptyState message="No parks within about ½ mile" />
                )}
                <DataAttribution source="Parks and Green Spaces — CAGIS" url="https://cagis.hamilton-co.org/" />
              </>
            )}

            {amenitiesTab === 'schools' && (
              <>
                {loadingSchools ? (
                  <p className="text-sm" style={{ color: C.muted }}>Loading schools…</p>
                ) : nearbySchools.length > 0 ? (
                  <div className="space-y-3">
                    {nearbySchools.slice(0, 8).map((school, idx) => {
                      const isPublic = school.fund?.toLowerCase() === 'public';
                      return (
                        <div key={idx} className="pb-2 last:border-0" style={{ borderBottom: `1px solid ${C.rule}` }}>
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-medium leading-tight" style={{ color: C.ink }}>{school.name}</p>
                            <span className="text-xs shrink-0 mt-0.5" style={{ color: C.muted }}>{school.distance.toFixed(2)} mi</span>
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap text-[10px]" style={{ color: C.muted }}>
                            {school.type && <span className="font-semibold px-1.5 py-0.5 rounded-md" style={{ background: C.limestone }}>{school.type}</span>}
                            {school.grade && <span>Grades {school.grade}</span>}
                            <span>· {isPublic ? 'Public' : 'Private'}</span>
                          </div>
                          {school.district && <p className="text-[10px] mt-0.5 truncate" style={{ color: C.muted }}>{school.district}</p>}
                        </div>
                      );
                    })}
                    {nearbySchools.length > 8 && (
                      <p className="text-[11px]" style={{ color: C.muted }}>and {nearbySchools.length - 8} more within 1 mile</p>
                    )}
                  </div>
                ) : (
                  <EmptyState message="No schools within 1 mile" />
                )}
                <DataAttribution source="Countywide School Locations — CAGIS" url="https://cagis.hamilton-co.org/" />
              </>
            )}

            {amenitiesTab === 'transit' && (
              <>
                {loadingTransit ? (
                  <p className="text-sm" style={{ color: C.muted }}>Loading bus stops…</p>
                ) : transitStops.length > 0 ? (
                  <div className="space-y-3">
                    {transitStops.slice(0, 12).map((stop, idx) => (
                      <div key={idx} className="pb-2 last:border-b-0" style={{ borderBottom: `1px solid ${C.rule}` }}>
                        <div className="text-sm font-medium" style={{ color: C.ink }}>{stop.stop_name}</div>
                        <div className="text-xs" style={{ color: C.muted }}>
                          {stop.distance.toFixed(2)} mi{stop.routes.length > 0 ? ` · Routes: ${stop.routes.join(', ')}` : ''}
                        </div>
                      </div>
                    ))}
                    {transitStops.length > 12 && (
                      <p className="text-[11px]" style={{ color: C.muted }}>and {transitStops.length - 12} more within ½ mile</p>
                    )}
                  </div>
                ) : (
                  <EmptyState message="No bus stops within ½ mile" />
                )}
                <DataAttribution source="SORTA (Metro) GTFS bus stops" url="https://www.go-metro.com/" />
              </>
            )}

            {amenitiesTab === 'healthcare' && (() => {
              const TYPE_ORDER = ['fqhc', 'hospital', 'urgent_care', 'clinic', 'mental_health', 'dentist', 'pharmacy', 'school_health'];
              const TYPE_LABELS: Record<string, string> = {
                fqhc: 'Community health center (sliding fee)',
                school_health: 'School-based health center (mainly for students)',
                hospital: 'Hospital',
                urgent_care: 'Urgent care',
                clinic: 'Clinic / health center',
                mental_health: 'Mental health',
                dentist: 'Dental',
                pharmacy: 'Pharmacy',
              };
              const grouped = TYPE_ORDER
                .map((type) => ({ type, facilities: nearbyHealthcare.filter((f) => f.type === type) }))
                .filter((g) => g.facilities.length > 0);

              return (
                <>
                  {loadingHealthcare ? (
                    <p className="text-sm" style={{ color: C.muted }}>Loading health care…</p>
                  ) : nearbyHealthcare.length > 0 ? (
                    <div className="space-y-4">
                      {grouped.map(({ type, facilities }) => (
                        <div key={type}>
                          <div className="text-[10px] font-bold uppercase tracking-widest mb-1.5" style={{ color: C.muted }}>
                            {TYPE_LABELS[type] ?? type} ({facilities.length})
                          </div>
                          {type === 'fqhc' && (
                            <p className="text-[11px] mb-1.5" style={{ color: C.ink }}>
                              Federally qualified health centers see patients regardless of insurance, with fees on a sliding scale by income.
                            </p>
                          )}
                          <div className="space-y-2">
                            {facilities.slice(0, 6).map((f, idx) => (
                              <div key={idx} className="pb-2 last:border-b-0" style={{ borderBottom: `1px solid ${C.rule}` }}>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex-1 min-w-0">
                                    <div className="text-sm font-medium" style={{ color: C.ink }}>{f.name}</div>
                                    {f.address && <div className="text-[11px] truncate" style={{ color: C.muted }}>{f.address}</div>}
                                    {f.phone && (
                                      <a href={`tel:${f.phone}`} className="text-[11px] hover:underline" style={{ color: C.river }}>{f.phone}</a>
                                    )}
                                  </div>
                                  <div className="text-xs shrink-0" style={{ color: C.muted }}>{f.distance.toFixed(2)} mi</div>
                                </div>
                              </div>
                            ))}
                            {facilities.length > 6 && (
                              <p className="text-[10px] italic" style={{ color: C.muted }}>and {facilities.length - 6} more within 1 mile</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState message="No health care facilities within 1 mile" />
                  )}
                  <DataAttribution source="HRSA health center sites · OpenStreetMap contributors" url="https://data.hrsa.gov/data/download" />
                </>
              );
            })()}
          </div>

          {/* ── Voting ──────────────────────────────────────────────────── */}
          <SectionHeading>Voting</SectionHeading>

          <DataCard
            title="Your voting precinct"
            loading={precinctStatus === 'loading'}
            error={precinctStatus === 'error' ? 'Precinct data is unavailable right now (CAGIS).' : null}
          >
            {precinctStatus === 'done' && !votingPrecinct && (
              <p className="text-sm" style={{ color: C.muted }}>No Hamilton County voting precinct was found at this point.</p>
            )}
            {votingPrecinct && (
              <div className="space-y-3">
                <div>
                  <div className="text-sm font-semibold" style={{ color: C.ink }}>Precinct {votingPrecinct.name || votingPrecinct.code}</div>
                  {votingPrecinct.code && votingPrecinct.name && (
                    <div className="text-xs mt-0.5" style={{ color: C.muted }}>Board of Elections code {votingPrecinct.code}</div>
                  )}
                </div>
                {votingPrecinct.location && (
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-widest mb-0.5" style={{ color: C.muted }}>Polling place</div>
                    <div className="text-sm" style={{ color: C.ink }}>{votingPrecinct.location}</div>
                    {votingPrecinct.address && (
                      <div className="text-xs" style={{ color: C.muted }}>
                        {votingPrecinct.address}{votingPrecinct.city ? `, ${votingPrecinct.city}` : ''}{votingPrecinct.zip ? ` ${votingPrecinct.zip}` : ''}
                      </div>
                    )}
                    {votingPrecinct.entrance && (
                      <div className="text-xs" style={{ color: C.muted }}>Entrance: {votingPrecinct.entrance.toLowerCase()}</div>
                    )}
                  </div>
                )}
                <p className="text-xs" style={{ color: C.muted }}>
                  Polling places can change before an election. Confirm yours with the Board of Elections before you go.
                </p>
                <div className="pt-2 flex flex-wrap gap-3 text-xs" style={{ borderTop: `1px solid ${C.rule}` }}>
                  <a href="https://voterlookup.ohiosos.gov/voterlookup.aspx" target="_blank" rel="noopener noreferrer" className="hover:underline" style={{ color: C.river }}>
                    Check your registration and polling place →
                  </a>
                  <a href="https://www.votehamiltoncountyohio.gov/" target="_blank" rel="noopener noreferrer" className="hover:underline" style={{ color: C.river }}>
                    Hamilton County Board of Elections →
                  </a>
                </div>
              </div>
            )}
            <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${C.rule}` }}>
              <DataAttribution source="Hamilton County Voter Precincts — CAGIS" url="https://cagis.hamilton-co.org/" />
            </div>
          </DataCard>

          {/* ── Public meetings ─────────────────────────────────────────── */}
          <SectionHeading>Public meetings</SectionHeading>

          <div className="rounded-md shadow-sm p-6" style={{ background: C.paper }}>
            <div className="flex items-baseline justify-between mb-1">
              <h3 className="text-lg font-semibold" style={{ color: C.ink }}>Upcoming public meetings</h3>
              <a href="https://cincinnatioh.legistar.com/Calendar.aspx" target="_blank" rel="noopener noreferrer"
                className="text-xs hover:underline shrink-0 ml-3" style={{ color: C.river }}>
                Full calendar →
              </a>
            </div>
            <p className="text-xs mb-4" style={{ color: C.muted }}>
              City Council and its committees take public comment on zoning, development, policing, housing and the budget.
            </p>
            <CivicCalendar weeksAhead={8} />
          </div>

          {/* ── Traffic (only when an OHGO key is configured) ───────────── */}
          {ohgoEnabled && (
            <>
              <SectionHeading>Traffic on state roads</SectionHeading>
              <p className="text-xs -mt-3" style={{ color: C.muted }}>
                OHGO data comes from the Ohio Department of Transportation and covers state-managed roads only
                (interstates and state routes), not city streets.
              </p>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <DataCard
                  title="Active traffic incidents (1 mi)"
                  loading={ohgoStatus === 'loading'}
                  error={ohgoStatus === 'error' ? 'OHGO traffic data is unavailable right now.' : null}
                >
                  {ohgoStatus === 'done' && ohgoIncidents.length > 0 ? (
                    <div className="space-y-2">
                      {ohgoIncidents.slice(0, 6).map((inc) => {
                        const isBlock = /clos|block/i.test(inc.roadStatus);
                        return (
                          <div key={inc.id} className="pb-2 last:border-0" style={{ borderBottom: `1px solid ${C.rule}` }}>
                            <div className="text-sm font-medium" style={{ color: C.ink }}>
                              {inc.category || 'Incident'}{inc.routeName ? ` — ${inc.routeName}` : ''}
                            </div>
                            <div className="text-xs" style={{ color: C.muted }}>{inc.location}</div>
                            {inc.description && inc.description !== inc.location && (
                              <div className="text-xs italic" style={{ color: C.muted }}>{inc.description}</div>
                            )}
                            {isBlock && (
                              <span className="inline-block mt-1 text-xs text-white px-1.5 py-0.5 rounded-md" style={{ background: C.brick }}>Road affected</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : ohgoStatus === 'done' ? (
                    <EmptyState message="No active incidents within 1 mile" />
                  ) : null}
                  <DataAttribution source="OHGO — Ohio Dept. of Transportation" url="https://www.ohgo.com/" />
                </DataCard>

                <DataCard title="Construction and work zones (2 mi)" loading={ohgoStatus === 'loading'} error={null}>
                  {ohgoStatus === 'done' && ohgoConstruction.length > 0 ? (
                    <div className="space-y-2">
                      {ohgoConstruction.slice(0, 5).map((c) => (
                        <div key={c.id} className="pb-2 last:border-0" style={{ borderBottom: `1px solid ${C.rule}` }}>
                          <p className="text-sm font-medium" style={{ color: C.ink }}>{c.routeName || 'Work zone'}</p>
                          <p className="text-xs" style={{ color: C.muted }}>{c.location}</p>
                          {c.description && c.description !== c.location && (
                            <p className="text-xs" style={{ color: C.muted }}>{c.description}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : ohgoStatus === 'done' ? (
                    <EmptyState message="No active work zones within 2 miles" />
                  ) : null}
                  <DataAttribution source="OHGO — Ohio Dept. of Transportation" url="https://www.ohgo.com/" />
                </DataCard>

                <DataCard title="Nearby traffic cameras (1 mi)" loading={ohgoStatus === 'loading'} error={null}>
                  {ohgoStatus === 'done' && ohgoCameras.length > 0 ? (
                    <div className="space-y-3">
                      {ohgoCameras.slice(0, 3).map((cam) => {
                        const view = cam.views[0];
                        return (
                          <div key={cam.id}>
                            <p className="text-sm font-medium mb-1" style={{ color: C.ink }}>
                              {cam.location}{view?.direction ? ` — ${view.direction}` : ''}
                            </p>
                            {view?.smallUrl && view.smallUrl !== 'undefined' ? (
                              <a href={view.largeUrl || view.smallUrl} target="_blank" rel="noopener noreferrer">
                                <img src={view.smallUrl} alt={`Traffic camera: ${cam.location}`}
                                  className="w-full rounded-md hover:opacity-90 transition-opacity"
                                  style={{ border: `1px solid ${C.rule}` }} loading="lazy" />
                              </a>
                            ) : (
                              <p className="text-xs italic" style={{ color: C.muted }}>No snapshot available</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : ohgoStatus === 'done' ? (
                    <EmptyState message="No traffic cameras within 1 mile" />
                  ) : null}
                  <DataAttribution source="OHGO — Ohio Dept. of Transportation" url="https://www.ohgo.com/" />
                </DataCard>
              </div>
            </>
          )}
        </>
      )}

      {/* ── Sources footnote ─────────────────────────────────────────────────── */}
      <p className="serif italic text-[12px] pt-6" style={{ color: C.muted, borderTop: `1px solid ${C.rule}` }}>
        Sources: Mapbox geocoding; City of Cincinnati neighborhood boundaries (SNA 2020); Cincinnati Open Data —
        Reported Crime (t9kw-3jfx), Code Enforcement (cncm-znd6), Inspections &amp; Certificates (ivda-umw7), Private
        Lot Abatement Program (pk9w-99n6), Residential Tax Abatements (tkp7-yf64), GCWW Lead Service Line Replacement
        (b4xq-u3su); Hamilton County CAGIS — zoning, historic districts, parks, school locations, voter precincts; FEMA
        National Flood Hazard Layer; SORTA bus stops (GTFS); HRSA health center sites and OpenStreetMap
        {ohgoEnabled ? '; OHGO — Ohio Dept. of Transportation (state roads only)' : ''}. Map tiles © OpenStreetMap
        contributors, © CARTO.
      </p>
    </div>
  );
}
