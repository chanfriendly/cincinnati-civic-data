/**
 * City records for one property: code enforcement cases, inspections and
 * certificates, City lot clean-ups and residential tax abatements.
 *
 * Records are matched on the house number, direction and main street word
 * inside a small box around the geocoded point (src/utils/address.ts). The
 * earlier version counted every record within 200 m and labelled them as
 * this address's, so a house could show its neighbors' violations.
 *
 * Sources (Cincinnati Open Data, all updated daily):
 *   cncm-znd6 Code Enforcement · ivda-umw7 Inspections & Certificates ·
 *   pk9w-99n6 Private Lot Abatement Program · tkp7-yf64 Residential Tax
 *   Abatements (Current)
 */

import { useSODA } from '../../hooks/useSODA';
import { DataCard, DataAttribution, CivicOrgsPanel } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';
import { addressKey, soqlAddress, soqlBox, matchesAddress, type AddressKey } from '../../utils/address';
import { fmtDay } from '../../utils/soql';

/** Half-width of the box a record's coordinates must fall in, metres. */
const BOX_M = 150;
const LIMIT = 200;
const SHOWN = 5;

interface CodeRow {
  full_address?: string;
  comp_type_desc?: string;
  entered_date?: string;
  data_status_display?: string;
  status_class?: string;
  url?: string;
}
interface InspectionRow {
  full_address?: string;
  comp_type_desc?: string;
  entered_date?: string;
  status_class?: string;
  url?: string;
}
interface LotRow {
  full_address?: string;
  sr_sub_type?: string;
  sr_recd_date?: string;
  url_cagis_activity_rpt?: string;
}
interface AbatementRow {
  address?: string;
  city_approval_date?: string;
  abatement_term_length?: string;
  yn_new_construction?: string;
  yn_addition?: string;
  yn_remodel?: string;
}

/** Plain names for the lot clean-up program's request codes. */
const LOT_LABEL: Record<string, string> = {
  'TLGR-PRV': 'Tall grass or weeds',
  'LITR-PRV': 'Litter',
  'DUMP-PVS': 'Dumping',
  'TRASH-I': 'Trash',
  'SW ENCUM': 'Sidewalk blocked',
};

function day(ts: string | undefined): string {
  return ts && /^\d{4}-\d{2}-\d{2}/.test(ts) ? fmtDay(ts.slice(0, 10)) : 'date unknown';
}

/** tkp7-yf64 stores dates as YYYYMMDD text. */
function compactDay(s: string | undefined): string {
  return s && /^\d{8}$/.test(s) ? fmtDay(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`) : 'date unknown';
}

function openClosed(statusClass: string | undefined): string {
  return statusClass === 'OPEN' ? 'Open' : statusClass === 'CLOS' ? 'Closed' : '';
}

function exact<T>(rows: T[], address: (r: T) => string | undefined, key: AddressKey | null): T[] {
  return key ? rows.filter((r) => matchesAddress(address(r), key)) : [];
}

interface Item {
  title: string;
  detail: string;
  url?: string;
}

function RecordList({ heading, items, total, empty }: { heading: string; items: Item[]; total: number; empty: string }) {
  return (
    <div>
      <div className="smallcaps mb-1.5" style={{ color: C.muted }}>{heading}</div>
      {total === 0 ? (
        <p className="text-[12px]" style={{ color: C.muted }}>{empty}</p>
      ) : (
        <ul className="space-y-1.5">
          {items.slice(0, SHOWN).map((it, i) => (
            <li key={i} className="text-[12px] pb-1.5" style={{ borderBottom: `1px solid ${C.rule}` }}>
              <span style={{ color: C.ink }}>{it.title}</span>
              <span style={{ color: C.muted }}> · {it.detail}</span>
              {it.url && (
                <>
                  {' '}
                  <a href={it.url} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: C.river }}>
                    case record
                  </a>
                </>
              )}
            </li>
          ))}
          {total > SHOWN && (
            <li className="text-[11px]" style={{ color: C.muted }}>
              and {total >= LIMIT ? `${LIMIT - SHOWN}+` : (total - SHOWN).toLocaleString()} older
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

interface Props {
  lat: number;
  lng: number;
  /** Street line from the geocoder, e.g. "139 East 4th Street" */
  street: string | undefined;
}

export default function PropertyRecords({ lat, lng, street }: Props) {
  const key = addressKey(street);
  const where = (field: string) =>
    key ? `${soqlAddress(field, key)} AND ${soqlBox('latitude', 'longitude', lat, lng, BOX_M)}` : '';

  const code = useSODA<CodeRow>('cncm-znd6', key ? {
    $select: 'full_address, comp_type_desc, entered_date, data_status_display, status_class, url',
    $where: where('full_address'),
    $order: 'entered_date DESC',
    $limit: LIMIT,
  } : null, !key);
  const inspections = useSODA<InspectionRow>('ivda-umw7', key ? {
    $select: 'full_address, comp_type_desc, entered_date, status_class, url',
    $where: where('full_address'),
    $order: 'entered_date DESC',
    $limit: LIMIT,
  } : null, !key);
  const lots = useSODA<LotRow>('pk9w-99n6', key ? {
    $select: 'full_address, sr_sub_type, sr_recd_date, url_cagis_activity_rpt',
    $where: where('full_address'),
    $order: 'sr_recd_date DESC',
    $limit: LIMIT,
  } : null, !key);
  const abatements = useSODA<AbatementRow>('tkp7-yf64', key ? {
    $select: 'address, city_approval_date, abatement_term_length, yn_new_construction, yn_addition, yn_remodel',
    $where: where('address'),
    $order: 'city_approval_date DESC',
    $limit: 20,
  } : null, !key);

  // The SoQL LIKE is a substring match; keep only rows that are this address word for word.
  const codeRows = exact(code.data, (r) => r.full_address, key);
  const inspectionRows = exact(inspections.data, (r) => r.full_address, key);
  const lotRows = exact(lots.data, (r) => r.full_address, key);
  const abatementRows = exact(abatements.data, (r) => r.address, key);

  const all = [code, inspections, lots, abatements];
  const loading = !!key && all.some((q) => q.loading || q.status === 'idle');
  const failed = all.filter((q) => q.error).length;
  const openCases = codeRows.filter((r) => r.status_class === 'OPEN').length;

  const codeItems: Item[] = codeRows.map((r) => ({
    title: r.comp_type_desc ?? 'Code enforcement case',
    detail: [day(r.entered_date), r.data_status_display || openClosed(r.status_class)].filter(Boolean).join(' · '),
    url: r.url,
  }));
  const inspectionItems: Item[] = inspectionRows.map((r) => ({
    title: r.comp_type_desc ?? 'Inspection',
    detail: [day(r.entered_date), openClosed(r.status_class)].filter(Boolean).join(' · '),
    url: r.url,
  }));
  const lotItems: Item[] = lotRows.map((r) => ({
    title: LOT_LABEL[r.sr_sub_type ?? ''] ?? 'Lot clean-up',
    detail: day(r.sr_recd_date),
    url: r.url_cagis_activity_rpt,
  }));
  const abatementItems: Item[] = abatementRows.map((r) => {
    // Flags are "Yes"/"No"; an addition and a remodel are often approved together.
    const kinds = [
      r.yn_new_construction === 'Yes' && 'new construction',
      r.yn_addition === 'Yes' && 'an addition',
      r.yn_remodel === 'Yes' && 'a remodel',
    ].filter(Boolean);
    const kind = kinds.length ? kinds.join(' and ') : 'improvements';
    const term = Number(r.abatement_term_length);
    return {
      title: `${term > 0 ? `${term}-year` : 'Property'} tax abatement for ${kind}`,
      detail: `approved ${compactDay(r.city_approval_date)}`,
    };
  });

  const tiles = [
    { label: 'Code enforcement cases', n: codeRows.length },
    { label: 'Inspections & certificates', n: inspectionRows.length },
    { label: 'City lot clean-ups', n: lotRows.length },
    { label: 'Tax abatements', n: abatementRows.length },
  ];

  return (
    <DataCard
      title={key ? `City records for ${key.label}` : 'City property records'}
      loading={loading}
      error={failed === all.length ? 'City property records are unavailable right now.' : null}
    >
      {!key ? (
        <p className="text-sm" style={{ color: C.ink }}>
          Property records are matched by house number. Choose a suggestion that includes a house number to see them.
        </p>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {tiles.map((t) => (
              <div key={t.label} className="rounded-md px-2 py-3 text-center" style={{ background: C.limestone }}>
                <div className="text-xl font-semibold tnum" style={{ color: C.ink }}>
                  {t.n >= LIMIT ? `${LIMIT}+` : t.n.toLocaleString()}
                </div>
                <div className="text-[10px] uppercase tracking-wide mt-0.5" style={{ color: C.muted }}>{t.label}</div>
              </div>
            ))}
          </div>
          {failed > 0 && (
            <p className="text-[12px]" style={{ color: C.brick }}>
              Some City record sources did not respond, so counts may be incomplete. Try again later.
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <RecordList heading="Code enforcement" items={codeItems} total={codeRows.length}
              empty="No code enforcement cases on record." />
            <RecordList heading="Inspections & certificates" items={inspectionItems} total={inspectionRows.length}
              empty="No inspections or certificates on record." />
            <RecordList heading="City lot clean-ups" items={lotItems} total={lotRows.length}
              empty="No City lot clean-ups on record." />
            <RecordList heading="Residential tax abatement" items={abatementItems} total={abatementRows.length}
              empty="No current residential tax abatement." />
          </div>

          <ul className="text-[11px] space-y-1.5 list-disc pl-4" style={{ color: C.muted }}>
            <li>
              A code enforcement case opens when someone complains or an inspector sees a possible problem.
              Many close with no violation found, so the number of cases is not the number of violations.
              The status shows how each case ended.
            </li>
            <li>
              The City cleans a private lot when the owner has not responded to repeated citations, and bills
              the owner. Inspections include routine ones, such as fire safety, elevators and rental units.
            </li>
            <li>
              Records are matched by house number and street, and go back to the 1990s. A record entered with a
              different spelling or a unit number may not appear, and a building with several addresses may
              show only some of its records.
            </li>
          </ul>

          {openCases > 0 && (
            <div className="pt-4" style={{ borderTop: `1px solid ${C.rule}` }}>
              <p className="smallcaps mb-2" style={{ color: C.muted }}>If you rent here</p>
              <CivicOrgsPanel
                compact
                categories={['housing-eviction']}
                intro="Organizations working on housing and tenant issues in Cincinnati."
              />
            </div>
          )}

          <div className="flex flex-wrap gap-4 pt-3" style={{ borderTop: `1px solid ${C.rule}` }}>
            <DataAttribution source="Code Enforcement" uid="cncm-znd6" />
            <DataAttribution source="Inspections & Certificates" uid="ivda-umw7" />
            <DataAttribution source="Private Lot Abatement Program" uid="pk9w-99n6" />
            <DataAttribution source="Residential Tax Abatements" uid="tkp7-yf64" />
          </div>
        </div>
      )}
    </DataCard>
  );
}
