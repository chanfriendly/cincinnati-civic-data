/** One topic on the Citywide tab: a finding, its chart, what to do, limits and source. */

import { C, Tag } from '../../components/ui/DesignAtoms';

interface TopicProps {
  id: string;
  name: string;
  /** The place the numbers cover, in plain words. */
  area: string;
  headline: React.ReactNode;
  children: React.ReactNode;
  chart: React.ReactNode;
  chartNote?: React.ReactNode;
  action: React.ReactNode;
  limits: React.ReactNode;
  source: React.ReactNode;
  /** Longer material below the summary. */
  more?: React.ReactNode;
}

export function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
      {children}
    </a>
  );
}

export function Phone({ number }: { number: string }) {
  return <a href={`tel:+1${number.replace(/\D/g, '')}`} className="underline underline-offset-2 whitespace-nowrap">{number}</a>;
}

export const topicElementId = (id: string) => `citywide-${id}`;

export default function Topic({
  id, name, area, headline, children, chart, chartNote, action, limits, source, more,
}: TopicProps) {
  return (
    <article
      id={topicElementId(id)}
      className="scroll-mt-20 py-10 first:pt-2"
      style={{ borderBottom: `1px solid ${C.rule}` }}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mb-3">
        <span className="smallcaps" style={{ color: C.muted }}>{name}</span>
        <Tag>{area}</Tag>
      </div>
      <div className="grid gap-x-12 gap-y-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
        <div>
          <h3 className="serif font-medium leading-tight mb-3" style={{ fontSize: 26, color: C.ink, letterSpacing: '-0.01em' }}>
            {headline}
          </h3>
          <div className="text-[15px] leading-relaxed space-y-3" style={{ color: C.ink, maxWidth: 640 }}>{children}</div>
        </div>
        <div>
          {chart}
          {chartNote && <p className="text-xs leading-relaxed mt-3" style={{ color: C.muted }}>{chartNote}</p>}
        </div>
      </div>
      {more}
      <div className="grid gap-x-12 gap-y-4 mt-7 md:grid-cols-2 text-[13px] leading-relaxed" style={{ color: C.ink }}>
        <div className="rounded-md p-4" style={{ background: C.riverLight, color: C.riverDeep }}>
          <p className="font-semibold mb-1">What you can do</p>
          {action}
        </div>
        <div className="p-4">
          <p className="font-semibold mb-1">What this doesn&rsquo;t tell us</p>
          {limits}
        </div>
      </div>
      <p className="serif italic text-xs leading-relaxed mt-4" style={{ color: C.muted }}>Source: {source}</p>
    </article>
  );
}
