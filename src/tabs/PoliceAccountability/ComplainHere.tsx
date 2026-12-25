/**
 * How to complain about a police officer, at the end of the pages on stops and
 * force. From the Citizen Complaint Authority's own pages and its 2023 annual
 * report, read December 2026.
 */

import { Out } from '../../components/v2/Evidence';

export const COMPLAINT_FORM = 'https://www.cincinnati-oh.gov/ccia/citizen-complaint-authority-complaint-form/';
export const COMPLAINT_PHONE = '513-352-1600';

export function ComplainHere({ title }: { title: string }) {
  return (
    <section className="topic-do">
      <h2>{title}</h2>
      <p>
        You can complain to the Citizen Complaint Authority, which is separate from the police. Call{' '}
        <a className="link whitespace-nowrap" href={`tel:+1${COMPLAINT_PHONE.replace(/-/g, '')}`}>{COMPLAINT_PHONE}</a> or
        fill in <Out href={COMPLAINT_FORM}>its form</Out> within a year of what happened. You don’t have to give your name, and you can
        do it for someone else.
      </p>
      <p><a className="link" href="#police/complaints">What happens when someone complains</a></p>
    </section>
  );
}
