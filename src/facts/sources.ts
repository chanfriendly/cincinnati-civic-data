/**
 * Where the figures come from: who publishes them, what period they cover and
 * when this site last took a copy. Dates are read from the data files, so a
 * refresh updates them.
 */

import acs from '../../public/data/neighborhood_acs.json';
import census from '../../public/data/neighborhood_census2020.json';
import evictions from '../../public/data/neighborhood_evictions.json';
import food from '../../public/data/neighborhood_food_access.json';
import health from '../../public/data/neighborhood_health_outcomes.json';
import air from '../../public/data/neighborhood_ejscreen.json';
import hud from '../../public/data/hud_affordable_housing.json';
import lead from '../../public/data/lead_service_lines.json';
import life from '../../public/data/neighborhood_life_expectancy.json';
import proximity from '../../public/data/neighborhood_proximity.json';
import centers from '../../public/data/recreation_centers.json';
import breaks from '../../public/data/tax_breaks.json';
import companies from '../../public/data/company_houses.json';
import transit from '../../public/data/neighborhood_transit_equity.json';

export interface Source {
  /** Who made it and what it is called. */
  name: string;
  /** A few words, for tight places: "2020 Census" */
  short: string;
  /** What period it covers, in words. */
  years: string;
  url: string;
  /** The day this site last took a copy (YYYY-MM-DD); 'live' when read as you look. */
  copied: string;
}

const acsYears = `${acs.meta.year - 4} to ${acs.meta.year}`;
const evictionYears = evictions.meta.rateYears;
const metro = transit[0];
const day = (yyyymmdd: string) => `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
const month = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
const [feedStart, feedEnd] = metro.feedPeriod.split('-');

const CITY_DATA = 'https://data.cincinnati-oh.gov/d/';

export const SOURCES = {
  census2020: {
    name: 'U.S. Census Bureau, 2020 Census',
    short: '2020 Census',
    years: 'April 1, 2020',
    url: census.meta.sourceUrl,
    copied: census.meta.asOf,
  },
  acs: {
    name: 'U.S. Census Bureau, American Community Survey',
    short: `Census survey, ${acsYears}`,
    years: `${acsYears}, five years of surveys combined`,
    url: 'https://www.census.gov/programs-surveys/acs',
    copied: acs.meta.asOf,
  },
  life: {
    name: 'CDC, National Center for Health Statistics, U.S. Small-area Life Expectancy Estimates Project',
    short: `CDC, ${life.avondale.dataYears.replace('-', ' to ')}`,
    years: `Deaths from ${life.avondale.dataYears.replace('-', ' through ')}, the only years published`,
    url: 'https://www.cdc.gov/nchs/nvss/usaleep/usaleep.html',
    copied: life.avondale.asOf,
  },
  places: {
    name: 'CDC PLACES: Local Data for Better Health',
    short: 'CDC model',
    years: `Survey answers from ${health.avondale.dataYears.join(' and ')}`,
    url: 'https://www.cdc.gov/places/',
    copied: health.avondale.asOf,
  },
  lead: {
    name: 'Greater Cincinnati Water Works, lead service line replacement records',
    short: 'Water Works records',
    years: `2018 to ${month(lead.avondale.asOf)}`,
    url: `${CITY_DATA}b4xq-u3su`,
    copied: lead.avondale.asOf,
  },
  air: {
    name: 'U.S. Environmental Protection Agency, AirToxScreen',
    short: `EPA model, ${air.avondale.dataYear}`,
    years: `Air pollution in ${air.avondale.dataYear}`,
    url: 'https://www.epa.gov/AirToxScreen',
    copied: air.avondale.asOf,
  },
  flood: {
    name: 'FEMA flood map for Hamilton County, with residents from the 2020 Census',
    short: 'FEMA flood map',
    years: 'The flood map in force, and April 2020 residents',
    url: 'https://msc.fema.gov/portal/home',
    copied: proximity.meta.asOf,
  },
  evictions: {
    name: 'Peter Hepburn et al., Eviction Tracking System: Version 3.0, Princeton University, 2026',
    short: 'Eviction Lab',
    years: `${evictionYears[0]} through ${evictionYears[evictionYears.length - 1]}, averaged per year`,
    url: 'https://evictionlab.org/eviction-tracking/',
    copied: evictions.meta.asOf,
  },
  hud: {
    name: 'U.S. Department of Housing and Urban Development, assisted multifamily properties',
    short: 'HUD list',
    years: `HUD’s list as of ${month(hud.avondale.asOf)}`,
    url: 'https://www.hud.gov/hud-partners/multifamily',
    copied: hud.avondale.asOf,
  },
  taxBreaks: {
    name: 'City of Cincinnati, residential tax abatements, with houses and condos from the Hamilton County Auditor',
    short: 'City tax break records',
    years: `Applications from ${month(breaks.meta.appliedFrom)} through ${month(breaks.meta.appliedThrough)}`,
    url: breaks.meta.url,
    copied: breaks.meta.generatedAt,
  },
  companyHouses: {
    name: 'Hamilton County Auditor’s records, published by CAGIS',
    short: 'County list of owners',
    years: `The county’s list as of ${month(companies.meta.asOf)}`,
    url: companies.meta.url,
    copied: companies.meta.generatedAt,
  },
  metro: {
    name: 'Metro (SORTA) bus schedule, with residents from the 2020 Census',
    short: 'Metro schedule',
    years: `The schedule for ${month(day(feedStart))} through ${month(day(feedEnd))}`,
    url: 'https://www.go-metro.com/about-metro/developer-data/',
    copied: metro.asOf,
  },
  parks: {
    name: 'Hamilton County CAGIS, Parks and Green Spaces, with residents from the 2020 Census',
    short: 'County parks map',
    years: `The parks map as of ${month(proximity.meta.asOf)}, and April 2020 residents`,
    url: 'https://data-cagisportal.opendata.arcgis.com/',
    copied: proximity.meta.asOf,
  },
  food: {
    name: 'U.S. Department of Agriculture, Food Access Research Atlas',
    short: `USDA, ${food.meta.dataYear}`,
    years: `${food.meta.dataYear}, the newest edition`,
    url: food.meta.sourceUrl,
    copied: food.meta.asOf,
  },
  recreation: {
    name: 'Cincinnati Recreation Commission, list of recreation centers',
    short: 'Recreation Commission',
    years: `The Commission’s list as of ${month(centers[0].asOf)}`,
    url: 'https://www.cincinnati-oh.gov/crc/find-a-facility/recreation-center/',
    copied: centers[0].asOf,
  },
  requests311: {
    name: 'City of Cincinnati, 311 service requests',
    short: 'City 311 records',
    years: 'The last 12 months',
    url: `${CITY_DATA}gcej-gmiw`,
    copied: 'live',
  },
  lots: {
    name: 'City of Cincinnati, Private Lot Abatement Program',
    short: 'City records',
    years: 'The last 12 months',
    url: `${CITY_DATA}pk9w-99n6`,
    copied: 'live',
  },
  crime: {
    name: 'Cincinnati Police Department, reported crime (STARS categories)',
    short: 'Police reports',
    years: 'The last 12 months',
    url: `${CITY_DATA}t9kw-3jfx`,
    copied: 'live',
  },
  fire: {
    name: 'Cincinnati Fire Department, fire incidents including medical calls',
    short: 'Fire Department records',
    years: 'The last 12 months',
    url: `${CITY_DATA}vnsz-a3wp`,
    copied: 'live',
  },
} satisfies Record<string, Source>;

export type SourceId = keyof typeof SOURCES;
