/**
 * The site's public address, used wherever the site points to itself:
 * citations, attribution links and the pre-written email to the Clerk of
 * Council. The default is the site's own domain (registered December 2026
 * through Vercel; the bare cincycivicdata.org redirects to www). To serve it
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

/**
 * Pre-written email asking the City to open the Legistar Web API (Council's
 * legislation and votes as a data feed). Used by CouncilPanel and CivicCalendar.
 * It asks for public benefit and makes no promise that this site will use the feed.
 */
export const LEGISTAR_REQUEST_MAILTO: string =
  'mailto:clerkofcouncil@cincinnati-oh.gov' +
  '?subject=' + encodeURIComponent('Request: public access to the Legistar Web API') +
  '&body=' + encodeURIComponent(
    'Dear Clerk of Council,\n\n' +
    'I am writing to ask that the City turn on public access to the Legistar Web API ' +
    '(webapi.legistar.com) for Cincinnati City Council’s legislative records.\n\n' +
    'Council’s legislation and votes are already public on the Legistar website. A public data ' +
    'feed would let residents, journalists, researchers and civic tools, such as the Cincinnati ' +
    `Civic Data Platform (${SITE_HOST}), place council decisions next to data about the ` +
    'neighborhoods they affect. Many cities that use Legistar already offer this feed.\n\n' +
    'Thank you for your consideration.'
  );
