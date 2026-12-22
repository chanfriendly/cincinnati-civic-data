/**
 * StrokeTopic — Stroke among adults ages 20–54 in Greater Cincinnati.
 *
 * REGIONAL DATA. The source covers a five-county region. Do not add
 * neighborhood breakdowns: no public source reports stroke by age at that level,
 * and the CDC PLACES stroke measure covers all adults with no age split.
 *
 * Source: /data/regional_young_stroke.json — hand-transcribed from Fisher et al.,
 * Neurology 2026 (see `_from` keys for the table or passage behind each value).
 * No build script; update when the study publishes a new period.
 */

import { useEffect, useRef, useState } from 'react';
import { C, Chip, CompareBar, Span } from '../../components/ui/DesignAtoms';
import Topic, { ExtLink } from './Topic';
import strokeData from '../../../public/data/regional_young_stroke.json';

const { incidence, ischemicAges20to54, patients20to54, caseFatality30DayAges20to39, ohioHighBloodPressure } = strokeData;
const { firstYear, latestYear } = strokeData;

const pctChange = (first: number, latest: number) => Math.round((latest / first - 1) * 100);
const oneIn = (ratePer100k: number) => (Math.round(100_000 / ratePer100k / 100) * 100).toLocaleString();
const whole = (x: number) => Math.round(x).toString();

const SHARED_BAR_MAX = 135; // both age bands share one scale so their lengths compare

const HEALTH_CENTERS_URL = 'https://www.cincinnati-oh.gov/health/contact-us/health-centers/';
const STROKE_SIGNS_URL = 'https://www.cdc.gov/stroke/signs-symptoms/index.html';
const RACE_STUDY_URL = 'https://doi.org/10.1212/WNL.0000000000208077';

// ── Sub-components ────────────────────────────────────────────────────────────

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h4 className="serif font-medium mt-1.5 mb-2" style={{ fontSize: 20, lineHeight: 1.3, color: C.ink, maxWidth: 680 }}>
      {children}
    </h4>
  );
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-7 pt-6" style={{ borderTop: `1px solid ${C.rule}` }}>
      <p className="smallcaps" style={{ color: C.muted }}>{label}</p>
      {children}
    </div>
  );
}

/**
 * Directly labelled trend line with a 95% CI band. Zero baseline, true time spacing.
 * Drawn at the card's own width (not a screen breakpoint) because the profile sidebar
 * can leave a narrow card on a wide screen, which would shrink the labels.
 */
function TrendLine() {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(230, Math.round(entry.contentRect.width))));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const { points } = ischemicAges20to54;
  const height = 210;
  const pad = { x: 24, top: 16, bottom: 30 };
  const labelSize = width < 320 ? 9 : 11;
  const yMax = 58;
  const x0 = points[0].year;
  const x1 = points[points.length - 1].year;
  const x = (year: number) => pad.x + ((year - x0) / (x1 - x0)) * (width - pad.x * 2);
  const y = (rate: number) => height - pad.bottom - (rate / yMax) * (height - pad.top - pad.bottom);
  const path = (coords: [number, number][]) => coords.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join(' L');

  const line = path(points.map(p => [x(p.year), y(p.rate)]));
  const band = path([
    ...points.map((p): [number, number] => [x(p.year), y(p.high)]),
    ...[...points].reverse().map((p): [number, number] => [x(p.year), y(p.low)]),
  ]);

  return (
    <div ref={boxRef} className="mt-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block w-full h-auto"
        role="img"
        aria-label={`Ischemic strokes per 100,000 residents ages 20 to 54: ${points.map(p => `${p.label}, ${whole(p.rate)}`).join('; ')}`}
      >
        <line x1={pad.x - 14} x2={width - pad.x + 14} y1={y(0)} y2={y(0)} stroke={C.rule} />
        <path d={`M${band} Z`} fill={C.river} opacity={0.13} />
        <path d={`M${line}`} fill="none" stroke={C.river} strokeWidth={2} strokeLinejoin="round" />
        {points.map(p => (
          <g key={p.label} textAnchor="middle">
            <circle cx={x(p.year)} cy={y(p.rate)} r={3.5} fill={C.river} />
            <text className="serif" x={x(p.year)} y={y(p.rate) + 23} fontSize={15} fontWeight={500} fill={C.riverDeep}>
              {whole(p.rate)}
            </text>
            <text x={x(p.year)} y={height - 9} fontSize={labelSize} fill={C.muted}>{p.label}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function StrokeTopic() {
  const { ages20to39, ages40to54, ages55plus } = incidence;
  const body = { color: C.ink, maxWidth: 680 };

  const more = (
    <details className="mt-6">
      <summary className="cursor-pointer select-none text-[14px] font-medium" style={{ color: C.riverDeep }}>
        More about stroke: the trend since 1993, who is affected, and blood pressure
      </summary>
      <Block label="Ischemic strokes per 100,000 residents ages 20–54">
        <Heading>Most of the increase came before 2010. The rate has stayed high since.</Heading>
        <p className="text-sm leading-relaxed" style={body}>
          Strokes caused by a blocked blood vessel, called ischemic strokes, account for the rise. Rates of bleeding
          strokes showed no clear trend.
        </p>
        <TrendLine />
        <p className="text-xs mt-2" style={{ color: C.muted }}>
          The study counted strokes in six separate years. Shading shows the 95% confidence range.
        </p>
      </Block>

      <Block label="Who is affected">
        <Heading>High blood pressure was the most common condition recorded.</Heading>
        <div className="text-sm leading-relaxed space-y-2.5" style={body}>
          <p>
            Among patients ages 20 to 54 in {latestYear},{' '}
            <Chip>{whole(patients20to54.hypertension.latest)}% had high blood pressure</Chip>,{' '}
            <Chip>{whole(patients20to54.tobacco.latest)}% used tobacco</Chip> and{' '}
            <Chip>{whole(patients20to54.diabetes.latest)}% had diabetes</Chip>. High blood pressure and diabetes became
            more common among patients over time. Tobacco use did not change significantly.
          </p>
          <p>
            Women and men each made up about half of patients. Earlier results from the same study, through 2015, found
            higher stroke rates among Black residents than white residents, with the widest gaps among young and
            middle-aged adults.
          </p>
          <p>
            More patients are surviving. Among those ages 20 to 39, deaths within 30 days fell from{' '}
            <Chip>{caseFatality30DayAges20to39.first}% in {firstYear}</Chip> to{' '}
            <Chip tone="good">{caseFatality30DayAges20to39.latest}% in {latestYear}</Chip>.
          </p>
        </div>
      </Block>

      <div className="mt-7">
        <div className="rounded-md p-5 text-[13px] leading-relaxed" style={{ background: C.riverLight, color: C.riverDeep }}>
          <p className="smallcaps">Check your blood pressure</p>
          <h4 className="serif font-medium mt-1.5 mb-2" style={{ fontSize: 19, lineHeight: 1.3 }}>
            High blood pressure is not only a condition of older age.
          </h4>
          <p className="mb-2.5">
            In a {ohioHighBloodPressure.year} survey, about {whole(ohioHighBloodPressure.ages25to34.value)}% of Ohio
            adults ages 25 to 34 said they had been told they have high blood pressure. For ages 35 to 44, it was
            about {whole(ohioHighBloodPressure.ages35to44.value)}%.
          </p>
          <p>
            The Cincinnati Health Department runs six{' '}
            <ExtLink href={HEALTH_CENTERS_URL}>primary care health centers</ExtLink>. For appointments, call{' '}
            <a href="tel:+15133577320" className="underline underline-offset-2">513-357-7320</a>.
          </p>
        </div>
      </div>
    </details>
  );

  return (
    <Topic
      id="stroke" name="Stroke in younger adults" area="Five counties around Cincinnati"
      headline={
        <>
          In {latestYear}, adults in their 20s and 30s had strokes about{' '}
          <Span color={C.brick}>{pctChange(ages20to39.first, ages20to39.latest)}% more often</Span>{' '}
          than in the early 1990s.
        </>
      }
      chart={
        <>
          <p className="smallcaps" style={{ color: C.muted }}>First strokes per 100,000 residents a year</p>
          <CompareBar
            label="Ages 20–39" value={ages20to39.latest} cityValue={ages20to39.first}
            max={SHARED_BAR_MAX} format={whole} tone="negative" baselineLabel="was"
          />
          <CompareBar
            label="Ages 40–54" value={ages40to54.latest} cityValue={ages40to54.first}
            max={SHARED_BAR_MAX} format={whole} baselineLabel="was"
          />
        </>
      }
      chartNote={<>Thick bar: {latestYear}. Thin grey bar: {firstYear}.</>}
      more={more}
      action={
        <>
          Call 911 right away, at any age, for sudden numbness or weakness on one side, trouble speaking, trouble seeing,
          loss of balance, or a severe headache with no known cause. Note the time it began. See{' '}
          <ExtLink href={STROKE_SIGNS_URL}>all the signs</ExtLink>.
        </>
      }
      limits={
        <>
          Why it is happening: the study could not identify a cause. It also stops at {latestYear}, and its results do not
          represent Hispanic, Asian or American Indian residents.
        </>
      }
      source={
        <>
          Fisher et al., <ExtLink href={strokeData.source.url}>&ldquo;Stroke in the Young,&rdquo;</ExtLink> Neurology, 2026
          (Greater Cincinnati/Northern Kentucky Stroke Study; hospitalized first-ever strokes). Madsen et al.,{' '}
          <ExtLink href={RACE_STUDY_URL}>Neurology, 2024</ExtLink> (race). CDC{' '}
          <ExtLink href={ohioHighBloodPressure.url}>BRFSS</ExtLink>, Ohio, {ohioHighBloodPressure.year} (blood pressure,
          self-reported). General information, not medical advice.
        </>
      }
    >
      <p>
        Hospitals recorded <Chip tone="warn">{whole(ages20to39.latest)} first strokes</Chip> for every 100,000 residents
        ages 20 to 39 that year, up from <Chip>{whole(ages20to39.first)} in {firstYear}</Chip>. Stroke at this age is still
        uncommon, about 1 person in {oneIn(ages20to39.latest)} each year.
      </p>
      <p>
        Over the same years the rate for people 55 and older{' '}
        <Chip tone="good">fell by {Math.abs(pctChange(ages55plus.first, ages55plus.latest))}%</Chip>.
      </p>
    </Topic>
  );
}
