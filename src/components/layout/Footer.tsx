/** The foot of every page: whose site this is, where its numbers come from, and how to correct one. */

import { CORRECTION_FORM } from '../../config/correction';

const REPO = 'https://github.com/chanfriendly/cincinnati-civic-data';

const Ext = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
);

export default function Footer() {
  return (
    <footer className="site-footer no-print">
      <div className="wrap site-footer-grid">
        <div>
          <p className="wordmark" style={{ whiteSpace: 'normal' }}><span>Cincinnati <i>Civic Data</i></span></p>
          <p style={{ maxWidth: '30ch', marginTop: 8 }}>
            Public records on Cincinnati’s 50 neighborhoods. An independent project, not run by the City of Cincinnati.
          </p>
        </div>
        <div>
          <h2>See something wrong?</h2>
          <ul>
            <li><Ext href={CORRECTION_FORM}>Tell us and we’ll check it</Ext></li>
            <li><a href="#about">How the numbers are made, and what they miss</a></li>
          </ul>
        </div>
        <div>
          <h2>Where most of it comes from</h2>
          <ul>
            <li><Ext href="https://data.cincinnati-oh.gov">The City’s open data portal</Ext></li>
            <li><Ext href="https://www.census.gov/programs-surveys/acs">The U.S. Census Bureau</Ext></li>
            <li><Ext href="https://www.cdc.gov/places/">The CDC</Ext></li>
            <li><Ext href="https://cagis.hamilton-co.org">Hamilton County’s map service</Ext></li>
          </ul>
        </div>
        <div>
          <h2>Who made it</h2>
          <ul>
            <li><Ext href="https://christianglass.vercel.app/">Christian Glass</Ext></li>
            <li><Ext href={REPO}>The code is on GitHub</Ext></li>
          </ul>
          <p style={{ marginTop: 10 }}>
            You may reuse the code (<Ext href={`${REPO}/blob/main/LICENSE`}>MIT</Ext>) and the text{' '}
            (<Ext href={`${REPO}/blob/main/LICENSE-CONTENT.md`}>CC BY 4.0</Ext>). Data keeps its source’s terms.
          </p>
        </div>
      </div>
    </footer>
  );
}
