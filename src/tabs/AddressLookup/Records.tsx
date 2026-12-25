/**
 * What the City has on record at one address: code enforcement cases,
 * inspections, City lot clean-ups and tax breaks.
 *
 * Records are matched on the house number, direction and main street word
 * inside a small box around the point (utils/address.ts), never by distance
 * alone: that would show a house its neighbors' cases.
 *
 * Sources (Cincinnati Open Data, updated daily): cncm-znd6 Code Enforcement,
 * ivda-umw7 Inspections & Certificates, pk9w-99n6 Private Lot Abatement
 * Program, tkp7-yf64 Residential Tax Abatements (Current), 6ck4-ukva
 * Residential Tax Abatements. "Current" means approved since November 2023: a
 * tax break from before then is only in the older file, even if it runs to 2038.
 */

import { useState } from 'react';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import { lotCleanupLabel } from '../../data/lotCleanup';
import { count, list } from '../../facts/words';
import { addressKey, matchesAddress, soqlAddress, soqlBox, type AddressKey } from '../../utils/address';
import { fetchSODA } from '../../utils/api';
import { fmtDay, uniqueBy } from '../../utils/soql';
import { useLoad } from '../../utils/useLoad';
import type { Place } from './geocode';
import Question from './Question';
import { caseStatus, kindOfRecord } from './recordWords';

/** Half the width of the box a record's point must fall in, in meters. */
const BOX_M = 150;
const MOST = 200;
const FIRST = 5;

interface Item { what: string; when: string; status: string; url?: string }
interface Group {
  id: 'cases' | 'inspections' | 'lots' | 'breaks';
  title: string;
  one: string;
  many: string;
  items: Item[];
  open: number;
  /** The City's file didn't answer. */
  failed: boolean;
}

interface CaseRow { number_key?: string; full_address?: string; comp_type_desc?: string; entered_date?: string; data_status_display?: string; status_class?: string; url?: string }
interface LotRow { sr_number_key?: string; full_address?: string; sr_sub_type?: string; sr_recd_date?: string; url_cagis_activity_rpt?: string }
interface BreakRow { address?: string; city_approval_date?: string; abatement_term_length?: string; yn_new_construction?: string; yn_addition?: string; yn_remodel?: string }
interface OlderBreakRow { address?: string; application_date?: string; abatement_qualifying_term?: string; construction_type?: string; city_determination?: string }

/** A date that never breaks across lines: "Dec 24, 2018". */
const day = (s: string | undefined) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? fmtDay(s.slice(0, 10)) : 'No date').replace(/ /g, '\u00a0');
/** tkp7-yf64 writes dates as 20240305. */
const compactDay = (s: string | undefined) => day(s?.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3'));

/** The kinds of work a tax break was for. An addition and a remodel are often approved together. */
function workOf(r: BreakRow): string {
  const kinds = [
    r.yn_new_construction === 'Yes' && 'a new building',
    r.yn_addition === 'Yes' && 'an addition',
    r.yn_remodel === 'Yes' && 'a remodel',
  ].filter((k): k is string => !!k);
  return kinds.length ? list(kinds) : 'improvements';
}
const OLDER_WORK: Record<string, string> = { NEW: 'a new building', ADDITION: 'an addition', REHAB: 'a remodel' };

const taxBreak = (years: string | undefined, work: string) => `${Number(years) > 0 ? `${Number(years)}-year t` : 'T'}ax break for ${work}`;

async function loadRecords(key: AddressKey, at: { lat: number; lng: number }): Promise<Group[]> {
  const here = (field: string, longitude = 'longitude') => `${soqlAddress(field, key)} AND ${soqlBox('latitude', longitude, at.lat, at.lng, BOX_M)}`;
  // The City's search matches part of a word, so keep only rows that are this address word for word.
  const ask = async <T,>(uid: string, fields: string, address: keyof T & string, newest: string, where = here(address)) =>
    (await fetchSODA<T>(uid, { $select: fields, $where: where, $order: `${newest} DESC`, $limit: MOST })).data
      .filter((r) => matchesAddress(r[address] as string | undefined, key));

  const [cases, inspections, lots, breaks, older] = await Promise.allSettled([
    ask<CaseRow>('cncm-znd6', 'number_key, full_address, comp_type_desc, entered_date, data_status_display, status_class, url', 'full_address', 'entered_date'),
    ask<CaseRow>('ivda-umw7', 'number_key, full_address, comp_type_desc, entered_date, status_class, url', 'full_address', 'entered_date'),
    ask<LotRow>('pk9w-99n6', 'sr_number_key, full_address, sr_sub_type, sr_recd_date, url_cagis_activity_rpt', 'full_address', 'sr_recd_date'),
    ask<BreakRow>('tkp7-yf64', 'address, city_approval_date, abatement_term_length, yn_new_construction, yn_addition, yn_remodel', 'address', 'city_approval_date'),
    // Longitude is text in this file. A row without a number of years never became a tax break.
    ask<OlderBreakRow>('6ck4-ukva', 'address, application_date, abatement_qualifying_term, construction_type, city_determination', 'address', 'application_date',
      `${here('address', 'longitude::number')} AND abatement_qualifying_term > 0`),
  ]);
  const rows = <T,>(r: PromiseSettledResult<T[]>) => (r.status === 'fulfilled' ? r.value : []);
  if ([cases, inspections, lots, breaks, older].every((r) => r.status === 'rejected')) throw new Error('No answer from the City');

  // The City's file repeats some cases word for word, and lists a lot once for every clean-up it led to.
  const caseRows = uniqueBy(rows(cases), (r) => r.number_key);
  const inspectionRows = uniqueBy(rows(inspections), (r) => r.number_key);
  const lotRows = uniqueBy(rows(lots), (r) => r.sr_number_key);
  return [
    {
      id: 'cases', title: 'Code enforcement cases', one: 'code enforcement case', many: 'code enforcement cases',
      failed: cases.status === 'rejected', open: caseRows.filter((r) => r.status_class === 'OPEN').length,
      items: caseRows.map((r) => ({ what: kindOfRecord(r.comp_type_desc, 'Code enforcement case'), when: day(r.entered_date), status: caseStatus(r.data_status_display, r.status_class), url: r.url })),
    },
    {
      id: 'inspections', title: 'Inspections and certificates', one: 'inspection or certificate', many: 'inspections and certificates',
      failed: inspections.status === 'rejected', open: 0,
      items: inspectionRows.map((r) => ({ what: kindOfRecord(r.comp_type_desc, 'Inspection'), when: day(r.entered_date), status: caseStatus(undefined, r.status_class), url: r.url })),
    },
    {
      id: 'lots', title: 'City lot clean-up cases', one: 'City lot clean-up case', many: 'City lot clean-up cases',
      failed: lots.status === 'rejected', open: 0,
      items: lotRows.map((r) => ({ what: lotCleanupLabel(r.sr_sub_type), when: day(r.sr_recd_date), status: '', url: r.url_cagis_activity_rpt })),
    },
    {
      id: 'breaks', title: 'Tax breaks on the building', one: 'tax break', many: 'tax breaks',
      failed: breaks.status === 'rejected' || older.status === 'rejected', open: 0,
      items: [
        ...rows(breaks).map((r) => ({ what: taxBreak(r.abatement_term_length, workOf(r)), when: compactDay(r.city_approval_date), status: 'Approved' })),
        ...rows(older).map((r) => ({
          what: taxBreak(r.abatement_qualifying_term, OLDER_WORK[r.construction_type ?? ''] ?? 'improvements'),
          when: `Applied ${day(r.application_date)}`, status: r.city_determination ? 'Approved' : 'Not listed',
        })),
      ],
    },
  ];
}

const howMany = (g: Group) => (g.items.length >= MOST ? `${MOST} or more ${g.many}` : `${count(g.items.length)} ${g.items.length === 1 ? g.one : g.many}`);
const stillOpen = (g: Group) => (g.open === 0 ? '' : g.items.length === 1 ? 'still open' : `${g.open === g.items.length ? 'all' : count(g.open)} of them still open`);

function answer(groups: Group[]): string {
  const some = groups.filter((g) => g.items.length);
  const none = groups.filter((g) => !g.items.length && !g.failed);
  const parts = some.map((g) => `${howMany(g)}${stillOpen(g) && ` (${stillOpen(g)})`}`);
  const absent = none.map((g) => g.many);
  const last = absent.pop();
  const nothing = last ? `${absent.length ? `${absent.join(', ')} or ` : ''}${last}` : '';
  const said = parts.length
    ? `${list(parts)}.${nothing ? ` No ${nothing}.` : ''}`
    : `Nothing we can match to this address: no ${nothing}.`;
  const failed = groups.filter((g) => g.failed);
  return failed.length ? `${said} The City’s list of ${list(failed.map((g) => g.many))} didn’t load, so this isn’t everything.` : said;
}

function Rows({ group }: { group: Group }) {
  const [all, setAll] = useState(false);
  const { items } = group;
  const shown = all ? items : items.slice(0, FIRST);
  return (
    <tbody>
      <tr className="count-group">
        <th colSpan={3} scope="rowgroup">{group.title}{items.length > 0 && `: ${items.length >= MOST ? `${MOST} or more` : count(items.length)}`}</th>
      </tr>
      {!items.length && <tr><td colSpan={3} className="addr-none">{group.failed ? 'The City’s file didn’t answer.' : 'None on record.'}</td></tr>}
      {shown.map((it, i) => (
        <tr key={i}>
          <th scope="row">{it.url ? <Out href={it.url}>{it.what}</Out> : it.what}</th>
          <td>{it.when}</td>
          <td>{it.status}</td>
        </tr>
      ))}
      {items.length > FIRST && !all && (
        <tr>
          <td colSpan={3}>
            <button type="button" className="link" onClick={() => setAll(true)}>
              Show {items.length >= MOST ? `the latest ${MOST}` : `all ${count(items.length)}`}
            </button>
          </td>
        </tr>
      )}
    </tbody>
  );
}

function Details({ groups }: { groups: Group[] }) {
  const has = (id: Group['id']) => groups.some((g) => g.id === id && g.items.length > 0);
  return (
    <>
      <div className="table-scroll">
        <table className="source-table record-plain count-table addr-records">
          <thead><tr><th scope="col">What</th><th scope="col">When</th><th scope="col">Where it stands</th></tr></thead>
          {groups.map((g) => <Rows key={g.id} group={g} />)}
        </table>
      </div>
      <div className="addr-part addr-fix">
        <h4 className="topic-sub">Does something here need fixing?</h4>
        <p>
          Report it to the City at 311 or <a className="link whitespace-nowrap" href="tel:513-765-1212">513-765-1212</a>. That is how
          a code enforcement case starts. If you rent and the landlord won’t act, the{' '}
          <Out href="https://lascinti.org/">Legal Aid Society</Out> helps people with low incomes for free:{' '}
          <a className="link whitespace-nowrap" href="tel:513-241-9400">513-241-9400</a>.
        </p>
      </div>
      <div className="addr-part">
        {has('cases') && (
          <Point title="A case isn’t proof that something is wrong">
            <p>
              A code enforcement case opens when someone complains or an inspector sees a possible problem. Many close with
              no violation found. The last column says how each one ended.
            </p>
          </Point>
        )}
        {has('inspections') && (
          <Point title="Many inspections are routine">
            <p>Fire safety, elevators and rental homes are checked on a schedule. An inspection doesn’t mean anyone complained.</p>
          </Point>
        )}
        {has('lots') && (
          <Point title="What a City lot clean-up is">
            <p>
              When the owner of a private lot hasn’t answered repeated citations for tall grass, litter or dumping, the
              City cleans the lot and bills the owner.
            </p>
          </Point>
        )}
        {has('breaks') && (
          <Point title="Whether a tax break is still running">
            <p>
              For the number of years shown, the owner pays no property tax on the value the work added, up to a limit. The City’s
              files don’t say when those years began. On the <Out href="https://hcauditor.org/">county auditor’s site</Out>,
              the page for the property has a line called “Abated Value.” If it isn’t zero, the tax break is still running.
            </p>
          </Point>
        )}
        <Point title="Why something you know about might be missing">
          <p>
            We match records by house number and street, back to the 1990s. One filed under another spelling or a unit
            number may not appear, and a building with several addresses may show only some of its records.
          </p>
        </Point>
      </div>
      <p className="source-line">
        Source: the City of Cincinnati’s files of{' '}
        <Out href="https://data.cincinnati-oh.gov/d/cncm-znd6">code enforcement</Out>,{' '}
        <Out href="https://data.cincinnati-oh.gov/d/ivda-umw7">inspections and certificates</Out>,{' '}
        <Out href="https://data.cincinnati-oh.gov/d/pk9w-99n6">private lot clean-ups</Out> and{' '}
        residential tax abatements, <Out href="https://data.cincinnati-oh.gov/d/tkp7-yf64">since November 2023</Out> and{' '}
        <Out href="https://data.cincinnati-oh.gov/d/6ck4-ukva">before then</Out>. All are updated daily.
      </p>
    </>
  );
}

export default function Records({ place }: { place: Place }) {
  const from = useLoad(`records:${place.street}:${place.lat}`, () => {
    const key = addressKey(place.street);
    if (!key) throw new Error('No house number');
    return loadRecords(key, place);
  });
  return (
    <Question
      text="What has the City recorded here?" from={from}
      asking="Asking the City for its records of this address…" missing="The City’s records"
      answer={answer}
      more={(groups) => (groups.some((g) => g.items.length) ? 'See the records' : 'What we checked')}
    >
      {(groups) => <Details groups={groups} />}
    </Question>
  );
}
