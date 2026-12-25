/**
 * What each Cincinnati zoning district is for, in plain words.
 *
 * Every line is a short version of the district's "specific purposes" in the
 * City's zoning code (Title XIV), read December 24, 2026. The county's map
 * writes a district as its code and up to two endings: "SF-4-MH" is SF-4 with
 * the 2024 Connected Communities designation MH.
 */

const CODE = 'https://library.municode.com/oh/cincinnati/codes/code_of_ordinances?nodeId=';

export interface Zone {
  /** As the county's map writes it. */
  code: string;
  /** A sentence that answers "What can be built here?" */
  allows: string;
  /** Only houses, or up to three homes, before the 2024 rules. */
  small: boolean;
  /** Which kind of 2024 area it is in, as a phrase after "because it's". */
  reform: string | null;
  chapter: { name: string; url: string };
}

const chapter = (name: string, node: string) => ({ name, url: CODE + node });
const HOUSES = chapter('Chapter 1403, single-family districts', 'xA25B1C2DDC5D');
const APARTMENTS = chapter('Chapter 1405, multi-family districts', 'xA25B1C2DE0C5');
const OFFICES = chapter('Chapter 1407, office districts', 'xA25B1C2DE685');
const SHOPS = chapter('Chapter 1409, commercial districts', 'xA25B1C2DEAB7');
const INDUSTRY = chapter('Chapter 1413, manufacturing districts', 'xA25B1C2E0126');
const RIVER = chapter('Chapter 1415, riverfront districts', 'xA25B1C2E0758');

const lots = (feet: string) => `Houses for one family, on lots of at least ${feet} square feet.`;

type Rule = [RegExp, string, Zone['chapter'], small?: true];
const RULES: Rule[] = [
  [/^SF-20/, lots('20,000'), HOUSES, true],
  [/^SF-10/, lots('10,000'), HOUSES, true],
  [/^SF-6/, lots('6,000'), HOUSES, true],
  [/^SF-4/, lots('4,000'), HOUSES, true],
  [/^SF-2/, 'Houses and rowhouses for one family, on small lots.', HOUSES, true],
  [/^RMX/, 'Buildings with one to three homes. Larger apartment buildings that are already here can stay.', APARTMENTS, true],
  [/^RM-2/, 'Duplexes and small apartment buildings, about the size of a large house.', APARTMENTS],
  [/^RM-1/, 'Apartment buildings and a mix of other homes, fairly close together.', APARTMENTS],
  [/^RM-0/, 'The densest housing the City allows, often tall apartment buildings.', APARTMENTS],
  [/^OL/, 'Offices, research space and a few shops, on a small scale. A building that mixes in homes is allowed.', OFFICES],
  [/^OG/, 'Large offices and research buildings, often on a campus. A building that mixes in homes is allowed.', OFFICES],
  [/^CN/, 'Shops, restaurants, offices and homes on a walkable neighborhood street.', SHOPS],
  [/^CC/, 'Shops, restaurants, car businesses and other services along a main road. Homes can be included.', SHOPS],
  [/^CG/, 'Big stores, offices and entertainment that draw people from across the region.', SHOPS],
  [/^UM/, 'A mix of homes, shops, offices and entertainment, close enough together to walk between.', chapter('Chapter 1410, urban mix district', 'xA25B1C2DF346')],
  [/^DD/, 'Downtown has rules of its own. They set how tall and how large a building can be.', chapter('Chapter 1411, downtown development districts', 'xA25B1C2DF81B')],
  [/^MA/, 'Farming, light manufacturing and houses for one family.', INDUSTRY],
  [/^ML/, 'Light manufacturing and the businesses that go with it.', INDUSTRY],
  [/^MG/, 'Industry, warehouses and shipping.', INDUSTRY],
  [/^ME/, 'Manufacturing only, including heavy industry.', INDUSTRY],
  [/^RF-R/, 'Homes, parks and recreation along the river.', RIVER],
  [/^RF-C/, 'Businesses and manufacturing that need the river.', RIVER],
  [/^RF-M/, 'Heavy industry that needs the river.', RIVER],
  [/^PR/, 'Parks, parkways, green space and recreation.', chapter('Chapter 1416, park and recreation district', 'xA25B1C2E0BEA')],
  [/^IR/, 'A large institution, with buffers between it and the homes around it.', chapter('Chapter 1417, institutional-residential district', 'xA25B1C2E0D60')],
  [/^PD/, 'Only what is in the plan the City approved for this site.', chapter('Chapter 1429, planned development districts', 'xA25B1C2E2CFD')],
  [/^T\d/, 'Buildings that follow the City’s form-based code, which looks more at a building’s shape and place on the street than at what goes on inside.', chapter('Title XVII, the form-based code', 'm229gaasei35e')],
];

const REFORMS: Array<[RegExp, string]> = [
  [/-MH$/, 'around a neighborhood business district'],
  [/-B$/, 'in a neighborhood business district'],
  [/-T$/, 'along a major transit corridor'],
];

/** Null for a code the City's zoning code doesn't have: the page then shows the code by itself. */
export function zoneOf(written: string): Zone | null {
  const code = written.trim();
  const rule = RULES.find(([re]) => re.test(code.toUpperCase()));
  if (!rule) return null;
  const formBased = /^T\d/i.test(code);
  return {
    code, allows: rule[1], chapter: rule[2], small: rule[3] ?? false,
    reform: formBased ? null : REFORMS.find(([re]) => re.test(code.toUpperCase()))?.[1] ?? null,
  };
}
