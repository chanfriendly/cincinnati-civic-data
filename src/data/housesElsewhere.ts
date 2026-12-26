/**
 * How many one-family houses belong to a company or an organization in other
 * cities and in the country, to set beside Cincinnati's.
 */

import others from '../../public/data/company_cities.json';

/**
 * Nine large cities, Cincinnati among them, counted the same way by
 * scripts/build_company_cities.py, highest share first. Run by hand each year.
 */
export const CITIES = others.cities.map((c) => ({ id: c.id, name: c.name, url: c.url, share: (100 * c.company) / c.houses, business: (100 * c.business) / c.houses }));
export const CITIES_READ = others.meta.readOn;
/**
 * The share for the whole country, copied by hand from two data companies that count
 * county records: DealMachine, 6.2% (September 2026; leaves out trusts, banks and
 * government), and Scout Data, 6.3% (November 2026; includes them). Checked 26 December 2026.
 */
export const NATION = {
  share: 6,
  counts: [
    { name: 'DealMachine', url: 'https://www.dealmachine.com/blog/corporate-landlords-property-ownership-index-2026' },
    { name: 'Scout Data', url: 'https://scoutdata.com/guides/corporate-ownership-of-single-family-homes' },
  ],
};
