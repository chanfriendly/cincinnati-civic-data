/**
 * "How this site works" (#about): how the numbers are made, what they leave
 * out, and where to push back. Kept by hand; re-read each January
 * (YEARLY_UPDATES.md). The list of sources is in sourceList.ts.
 */

import CouncilPanel from '../../components/ui/CouncilPanel';
import { CERTAINTY_WORDS, CertaintyMark } from '../../components/v2/Certainty';
import { Out } from '../../components/v2/Evidence';
import { CORRECTION_FORM } from '../../config/correction';
import { SITE_URL } from '../../config/site';
import { NEIGHBORHOODS, tractFiguresFit } from '../../data/neighborhoods';
import Point from '../../components/v2/Point';
import { SOURCE_ROWS } from './sourceList';

const GITHUB = 'https://github.com/chanfriendly/cincinnati-civic-data';

const SECTIONS: Array<[id: string, heading: string]> = [
  ['why', 'Why it exists'],
  ['sure', 'How sure are we?'],
  ['lines', 'Neighborhood lines'],
  ['gaps', 'What we can’t show, and why'],
  ['sources', 'Where every number comes from'],
  ['taxes', 'The tax figures'],
  ['council', 'City Council'],
  ['students', 'For students and researchers'],
  ['site', 'About the site itself'],
  ['wrong', 'Tell us what’s wrong'],
];

const names = (list: string[]) => `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
const MISFITS = names(NEIGHBORHOODS.filter((n) => !tractFiguresFit(n, '2020')).map((n) => n.name));

/** The app keeps the page in the address after "#", so these links scroll instead of changing it. */
const jump = (id: string) => {
  const heading = document.getElementById(`about-${id}`);
  heading?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  heading?.focus({ preventScroll: true });
};

function Part({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <section className="about-part">
      <h2 id={`about-${id}`} tabIndex={-1} className="heading">{SECTIONS.find((s) => s[0] === id)![1]}</h2>
      {children}
    </section>
  );
}

export default function Limitations() {
  return (
    <div className="about">
      <nav className="about-nav no-print" aria-label="On this page">
        <ul>
          {SECTIONS.map(([id, heading]) => (
            <li key={id}><button type="button" className="link" onClick={() => jump(id)}>{heading}</button></li>
          ))}
        </ul>
      </nav>

      <div className="about-text">
        <Part id="why">
          <p>
            Most of Cincinnati’s public records are open, but they’re scattered across dozens of websites, in formats that take technical skill to
            use. This site puts them in one place, for residents, community councils, organizers, journalists and students.
          </p>
          <p>
            Many of the questions here involve tradeoffs, such as new housing and who can afford to stay. The site gives you the numbers and leaves
            the choice to you.
          </p>
        </Part>

        <Part id="sure">
          <p>Most findings on this site carry one of three labels.</p>
          <dl className="about-labels">
            {CERTAINTY_WORDS.map((c) => (
              <div key={c.level}>
                <dt className="sure"><CertaintyMark level={c.level} /> {c.name}</dt>
                <dd>{c.means}</dd>
              </div>
            ))}
          </dl>
          <p>
            We call a neighborhood’s figure rough when its possible error is bigger than the usual difference between
            neighborhoods, or when the census areas behind it mostly hold people who live somewhere else.
          </p>
        </Part>

        <Part id="lines">
          <p>
            Cincinnati draws its neighborhoods two ways, and the lines don’t match. Read this before you quote a
            number from this site.
          </p>
          <p>
            We use the City’s 50 statistical neighborhoods, which it draws for reporting things like crime, permits and
            census counts. For decisions, the City mostly goes by community council boundaries: who speaks for a block, who
            has a say in development, how neighborhood money is shared.
          </p>
          <Point title="Near the edge of a neighborhood, our numbers can differ from the ones at City Hall.">
            <p>
              Oakley’s two outlines differ noticeably, for example, and some areas are claimed by more than one council. If
              you’re using a figure to argue about funding or development, check the block on the City’s{' '}
              <Out href="https://data.cincinnati-oh.gov/d/6aci-7ivg">community council map</Out> first.
            </p>
          </Point>
          <Point title="We split census figures between neighborhoods by where people live.">
            <p>
              Census areas don’t line up with neighborhoods. When one covers parts of two, we divide its figures by how many of
              its residents live in each, block by block. Areas outside the city are left out. The same goes for the CDC’s
              health and life expectancy figures, mortgages, evictions, air toxics and grocery access.
            </p>
            <p>That assumes people are alike across a census area, which isn’t always true.</p>
          </Point>
          <Point title="A few neighborhoods’ census figures mostly describe people who live somewhere else.">
            <p>{MISFITS}. The site says so next to the figure, and doesn’t rank them on it.</p>
          </Point>
        </Part>

        <Part id="gaps">
          <Point title="Use of force has no neighborhood figures right now, and police shootings are only yearly counts.">
            <p>
              In 2026 the City closed public access to its older police files, including the one on police shootings. It cut
              the file that replaced the use-of-force records to 7 undated rows on December 8, 2026. So we copy the yearly
              totals, and the race of the people force was used on, from the City’s own dashboard.
            </p>
            <p>
              The City’s newer file on shootings doesn’t say whether an officer fired, so we don’t use it.{' '}
              <a className="link" href="#story/police-reform">The story of the police reform</a> counts the people police killed each
              year, from national databases and news reports. Closed{' '}
              <a className="link" href="#police/complaints">Citizen Complaint Authority cases</a> include shootings where nobody died.
            </p>
          </Point>
          <Point title="Eviction filings are estimates by neighborhood, and a filing doesn’t always end in an eviction.">
            <p>
              The Eviction Lab counts cases by census area. The counts don’t show how a case ended, who filed it or which
              building it was for, and one household can have several cases in a year. We leave out 2020, because about 40% of
              that year’s cases had no usable address.
            </p>
            <p>
              The Lab also lists the 100 buildings in the county with the most cases. <a className="link" href="#story/evictions">Our
              story</a> gives the number of cases at each and its neighborhood. It leaves out addresses and the names of private landlords.
            </p>
          </Point>
          <Point title="Strokes by age are only known for the whole region, and only through 2020.">
            <p>
              They come from a study of five counties that looked at six separate years. We found no public source by
              neighborhood or for later years. The CDC withholds most of its Ohio figures for adults under 35 because too few
              cases are reported, and the City’s Fire &amp; EMS records don’t include age.
            </p>
          </Point>
          <Point title="Nobody publishes sleep apnea or hospital readmission figures by neighborhood.">
            <p>
              The CDC does estimate how many adults sleep under seven hours a night, but that isn’t the same as sleep apnea.
              Medicare publishes readmissions <Out href="https://data.cms.gov/provider-data/dataset/9n3s-kdb3">by hospital</Out>{' '}
              and <Out href="https://data.cms.gov/mmd-population/map.html">by county</Out>, and neither describes a
              neighborhood. Both would have to come from hospital or insurance records.
            </p>
          </Point>
          <Point title="The crime map is only accurate to the block.">
            <p>For privacy, the City hides the last two digits of an address and moves each point to a random spot on the block.</p>
          </Point>
          <Point title="Air toxics figures are from 2019.">
            <p>
              The EPA has published 2020 estimates too. They come by census block instead of census tract, and we haven’t switched yet. Its EJScreen
              tool, which combined air toxics with other burdens, has been offline since February 2025.
            </p>
          </Point>
          <Point title="The City’s resident survey can’t be broken down by neighborhood.">
            <p>
              It groups answers into six numbered districts, but neither the data nor the{' '}
              <Out href="https://www.cincinnati-oh.gov/manager/community-survey/">survey report</Out> says where they are.
            </p>
          </Point>
          <Point title="We can’t show the odds that one property floods.">
            <p>
              Companies sell those estimates. We use FEMA’s flood zones, which are public. They leave out sewers that back up in a storm, and{' '}
              <a className="link" href="#climate/basements">almost all of the backups we counted</a> were outside them. The sewer district’s
              reports print the addresses. We only show totals for each neighborhood.
            </p>
          </Point>
          <Point title="Live traffic leaves out City streets.">
            <p>It comes from the Ohio Department of Transportation, which reports on interstates and state routes.</p>
          </Point>
        </Part>

        <Part id="sources">
          <p>
            “As you look” means your browser reads the publisher’s file when you open the page. The rest are copies kept with
            the site. Most are rebuilt and checked each month.
          </p>
          <details className="point">
            <summary>See all {SOURCE_ROWS.length} sources</summary>
            <table className="source-table">
              <thead>
                <tr><th scope="col">Source</th><th scope="col">Where it’s used</th><th scope="col">Years</th><th scope="col">Updated</th><th scope="col">Good to know</th></tr>
              </thead>
              <tbody>
                {SOURCE_ROWS.map((r) => (
                  <tr key={r.source}>
                    <th scope="row">{r.source}</th>
                    <td data-label="Where it’s used">{r.usedIn}</td>
                    <td data-label="Years">{r.years}</td>
                    <td data-label="Updated">{r.updated}</td>
                    <td data-label="Good to know">{r.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </Part>

        <Part id="taxes">
          <p>The <a className="link" href="#tax">tax page</a> mixes facts with one model, and labels each.</p>
          <Point title="Measured: the City’s income tax rate, what the City collects and spends, and household incomes.">
            <p>
              The rate has been 1.8% since October 2020, and was 2.1% before that. It’s the same at every income. What the City collects is after
              refunds, without loans or money moved between City funds. What it spends is what it paid out in fiscal years that are over, which
              can differ from the budget. We sort both into groups by the City’s own account codes.
            </p>
            <p>Incomes come from a Census survey, so they have a margin of error, and public figures stop where the top 5% begins.</p>
          </Point>
          <Point title="Modeled: how much of their income people pay in state and local taxes.">
            <p>
              The Institute on Taxation and Economic Policy (ITEP) models how Ohio’s sales, property and income taxes fall on
              each income group across the whole state. No Cincinnati household pays exactly that share. If you need a figure to
              cite, cite ITEP.
            </p>
            <p>We show it because the City’s flat rate alone would make taxes here look more even than they are.</p>
          </Point>
        </Part>

        <Part id="council">
          <p>
            Cincinnati has no council districts. All nine members are elected by the whole city, so all nine represent you, and
            you can write to any of them.
          </p>
          <CouncilPanel />
        </Part>

        <Part id="students">
          <Point title="Some of a community assessment can’t come from here.">
            <p>
              Community health assessments ask about a neighborhood’s history, what residents value and how they see where they
              live. No public record holds that. It has to come from walking around, going to a community council meeting and
              talking with people.
            </p>
          </Point>
          <Point title="Cite the original source for a figure, and this site for its neighborhood estimates.">
            <p>Every figure names its source. For the splits and rankings we work out, you could write:</p>
            <p className="about-cite">
              Cincinnati Civic Data. “[Question or page name].” {SITE_URL}, read [date]. Underlying data: [source and years as
              shown on the page].
            </p>
            <p>Our census figures can differ from ones that use whole census areas or council boundaries.</p>
          </Point>
          <Point title="Health figures are estimates, and our rankings aren’t clinical or policy tools.">
            <p>
              The CDC’s model is fine for comparing neighborhoods, not for claims about patients. The rankings on Compare and
              the scores on Rising costs only place Cincinnati’s neighborhoods against each other. Nobody has validated them as
              predictions.
            </p>
          </Point>
        </Part>

        <Part id="site">
          <Point title="The City doesn’t run this site.">
            <p>
              It’s an independent project, and its code is <Out href={GITHUB}>public</Out>. Nothing here is a legal or financial
              record, so check the source before you act on a figure.
            </p>
          </Point>
          <Point title="No AI writes, scores or ranks anything while you use it.">
            <p>
              Claude, an AI made by Anthropic, helped write the code and the text. The numbers come from the public files.
              Rankings and scores are fixed calculations, and each page explains its own. Earlier versions had AI summaries and
              a question box. We took them out in July 2026, because nobody was paid to check what they said.
            </p>
          </Point>
          <Point title="It’s only in English for now.">
            <p>
              Software translated part of an earlier version into Spanish. Nobody fluent had reviewed it, so it was never switched on. If you’d
              like to help with a full one, use the form below.
            </p>
          </Point>
        </Part>

        <Part id="wrong">
          <p>
            Found a wrong number, a broken link or a source we’ve missed? The form takes about two minutes, and you don’t need
            an account. One person looks after this site, so it can be a while before a report is read.
          </p>
          <p className="no-print"><a className="btn btn-main" href={CORRECTION_FORM} target="_blank" rel="noopener noreferrer">Open the form</a></p>
          <p>
            If you’d like to take this project over, or build on it, <Out href={`${GITHUB}/issues`}>open an issue on GitHub</Out>.
            The code is free to reuse under the MIT License, and the site’s own text under CC BY 4.0. The data stays under each
            source’s terms.
          </p>
        </Part>

        <p className="fine">Last read through in December 2026.</p>
      </div>
    </div>
  );
}
