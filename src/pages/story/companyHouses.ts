/**
 * The figures behind the story of who owns the city's houses.
 * scripts/build_company_houses.py counts them, and says how. The story's
 * sentences are worked out from these, so they can't drift apart.
 */

import file from '../../../public/data/company_houses.json';
import ownerFile from '../../../public/data/house_owners.json';
import { NEIGHBORHOODS } from '../../data/neighborhoods';
import { MEASURE_BY_ID } from '../../facts/measures';

/** Whose house it is: a person who lives in it, a person with another address, or a company or an organization. */
export type Who = 'livesThere' | 'elsewhere' | 'company';

const shareOf = (part: number, all: number) => (part / all) * 100;
const { city, owners, cases, neighborhoods } = file;

export const AS_OF = file.meta.asOf;
export const HOUSES = city.houses;
export const COMPANY_HOUSES = city.company;
export const CITY_SHARE = shareOf(city.company, city.houses);
/** Of every 100 houses. Whole numbers that add up to 100, because each is drawn as a house. */
const company = Math.round(CITY_SHARE), elsewhere = Math.round(shareOf(city.elsewhere, city.houses));
export const OF_100: Record<Who, number> = { company, elsewhere, livesThere: 100 - company - elsewhere };
/** Company houses where the owner may live after all: the bills go there, or the county gives the credit for living in it. */
export const MAY_LIVE_THERE = shareOf(city.companyLivesThere, city.company);
export const TYPICAL_VALUE = file.typicalValue as Record<Who, number>;

const { one, two, three } = ownerFile.city.byKind;
/** The company share of houses with one, two and three homes. */
export const BY_SIZE = [one, two, three].map((k) => shareOf(k.company, k.houses));

interface Band { from: number; to: number | null; houses: number; company: number; share: number; /** Without Corryville and CUF. */ away: number }
export const BANDS: Band[] = file.byValue.map((b) => ({ from: b.from, to: b.to, houses: b.houses, company: b.company, share: shareOf(b.company, b.houses), away: shareOf(b.companyAway, b.housesAway) }));
/** Houses the county values at less than $100,000. */
const low = file.byValue.filter((b) => b.to !== null && b.to <= 100_000);
export const CHEAPEST = shareOf(low.reduce((n, b) => n + b.company, 0), low.reduce((n, b) => n + b.houses, 0));

/** Too few houses for a share to mean much. */
export const ENOUGH = 100;
export const PLACES = neighborhoods as Record<string, { name: string; houses: number; company: number; livesThere: number; elsewhere: number }>;
const rates = MEASURE_BY_ID.get('companyHouses')!;
export const shareIn = (key: string): number | null => (rates.notRanked!(key) ? null : (rates.values[key] as number));
/** The two next to the University of Cincinnati, which come first. */
export const CAMPUS = ['corryville', 'cuf'];
export const RANKED = NEIGHBORHOODS.map((n) => n.key).filter((k) => shareIn(k) !== null).sort((a, b) => shareIn(b)! - shareIn(a)!);

/** One entry for each address that gets the bills: how many of these houses it has, most first. */
export const SIZES: number[] = Object.entries(owners.sizes as Record<string, number>)
  .flatMap(([houses, addresses]) => Array<number>(addresses).fill(Number(houses))).sort((a, b) => b - a);
export const LARGEST = SIZES[0];
export const JUST_ONE = SIZES.filter((n) => n === 1).length;
const LARGE = SIZES.filter((n) => n >= 50);
export const FIFTY_OR_MORE = { addresses: LARGE.length, share: shareOf(LARGE.reduce((a, b) => a + b, 0), city.company) };
export const IN_CINCINNATI = shareOf(owners.inCincinnati, city.company);
export const IN_OHIO = shareOf(owners.inOhio, city.company);
/** The size at which a federal law stops investors from buying most others, and how many addresses here have that many one- and two-family houses. */
export const LAW_AT = 350;
export const OVER_LAW = owners.overLaw;

/** The share of houses with a case in three years, for owners who had the house all that time. "alike" compares houses of about the same value and size in the same neighborhood. */
export const CASES = { litter: cases.litter, building: cases.building } as Record<'litter' | 'building', Record<'all' | 'alike', Record<Who, number>>>;

/**
 * The Federal Reserve Bank of Cleveland's figures. The share of house purchases
 * made by investors, in seven large counties of Ohio and Pennsylvania together,
 * Hamilton County among them (September 2025). Copied by hand.
 */
export const PURCHASES = [{ year: 2018, share: 13 }, { year: 2021, share: 17 }, { year: 2024, share: 22 }];

/** Where the City inspects some rentals without waiting for a complaint: the first three, then the four Council added in December 2023. From the City's pages, checked 25 December 2026. */
export const INSPECTED = ['avondale', 'cuf', 'eastpricehill', 'collegehill', 'madisonville', 'westpricehill', 'westwood'];
