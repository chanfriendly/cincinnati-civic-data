/**
 * The site's public address, used wherever the site points to itself:
 * citations and attribution links. The default is the site's own domain
 * (registered December 2026 through Vercel; the bare cincycivicdata.org redirects to www). To serve it
 * from another address, set VITE_SITE_URL in the hosting settings and rebuild.
 */
export const SITE_URL: string = (
  (import.meta.env.VITE_SITE_URL as string | undefined)?.trim() || 'https://www.cincycivicdata.org'
).replace(/\/+$/, '');

/** SITE_URL without the scheme, for running text ("example.org"). */
export const SITE_HOST: string = SITE_URL.replace(/^https?:\/\//, '');

/** The shortest way to say where a printed page came from. */
export const SITE_SHORT: string = SITE_HOST.replace(/^www\./, '');

/** Today, the way it reads on a printed page: "December 25, 2026". */
export const today = (): string => new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
