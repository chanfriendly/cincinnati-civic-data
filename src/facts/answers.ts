/**
 * The short answer each question (questions.ts) shows while it is closed. The
 * answer is the finding: someone who never opens a question should still leave
 * with something true.
 */

import cityMap from '../data/cityMap.json';
import { getNeighborhood, type Neighborhood } from '../data/neighborhoods';
import { fact } from './facts';
import type { RequestType } from './live';
import { MEASURES } from './measures';
import type { Fact, QuestionId } from './types';
import { count, incomeMoney, list, pct, rentMoney, roughly } from './words';

/** The saved facts listed under a question, in order. */
export function factsUnder(question: QuestionId, nb: Neighborhood): Array<{ id: string; fact: Fact | null; missing: string | null }> {
  return MEASURES.filter((m) => m.question === question && m.listed).map((m) => {
    const f = fact(m.id, nb);
    return { id: m.id, fact: f, missing: f ? null : m.missing?.(nb) ?? `No figure is published for ${nb.name}.` };
  });
}

/** Whether a fact is solid enough to put in a one-line summary. */
const solid = (f: Fact | null): f is Fact => !!f && f.ranked && f.certainty !== 'rough';

export function shortAnswer(question: QuestionId, nb: Neighborhood, top?: RequestType[] | null, days?: number | null): string {
  switch (question) {
    case 'who': {
      const race = fact('race', nb)!, renters = fact('renters', nb)!, people = fact('people', nb)!;
      // Every group that is at least 15% of residents, so no one large group is left out.
      const groups = race.parts!.filter((p, i) => i === 0 || p.value >= 15)
        .map((p, i) => `${pct(p.value)} ${i === 0 ? 'are ' : ''}${p.label === 'White' ? 'white' : p.label}`);
      return `${count(people.value)} people. ${list(groups)}. ${pct(renters.value)} of homes are rented.`;
    }
    case 'health': {
      const life = fact('life', nb), diabetes = fact('diabetes', nb), flood = fact('flood', nb)!;
      const parts: string[] = [];
      if (flood.value >= 10) parts.push(`${pct(flood.value)} of people live in a high-risk flood zone.`);
      if (solid(life)) parts.push(`Life expectancy is about ${Math.round(life.value)} years; in the city it is ${life.measure.city}.`);
      if (solid(diabetes) && parts.length < 2) parts.push(`About ${pct(diabetes.value)} of adults have diabetes.`);
      if (parts.length < 2) {
        const lead = fact('lead', nb)!;
        parts.push(lead.value > 0
          ? `The Water Works has replaced lead pipes at ${count(lead.value)} ${lead.value === 1 ? 'property' : 'properties'}.`
          : 'There are no lead pipe replacements on record.');
      }
      return parts.slice(0, 2).join(' ');
    }
    case 'home': {
      const burden = fact('burden', nb), rent = fact('rent', nb), evictions = fact('evictions', nb);
      const parts: string[] = [];
      if (rent && rent.ranked) parts.push(`The typical rent is about ${rentMoney(rent.value)}.`);
      if (burden && burden.ranked) parts.push(`About ${pct(burden.value)} of renters pay 30% or more of their income.`);
      const cases = evictionCases(evictions);
      if (cases && cases >= 10 && parts.length < 3) parts.push(`Landlords file about ${roughly(cases)} eviction cases a year.`);
      if (parts.length) return parts.join(' ');
      const income = fact('income', nb);
      return income
        ? `The survey can’t see this neighborhood on its own. In the wider area, half of households make ${income.value >= 200_000 ? incomeMoney(income.value) : `less than about ${incomeMoney(income.value)}`} a year.`
        : 'The survey can’t see this neighborhood on its own.';
    }
    case 'calls': {
      if (!top?.length) return 'Requests to 311, calls to the Fire Department and reported crime, from the last 12 months.';
      const most = `Mostly ${list(top.slice(0, 3).map((t) => t.words))}.`;
      return days != null && days >= 1 ? `${most} Half of requests are closed within ${Math.round(days)} ${Math.round(days) === 1 ? 'day' : 'days'}.` : most;
    }
    case 'reach': {
      const bus = fact('bus', nb)!, park = fact('park', nb)!;
      const near = bus.value === 0 ? 'Nobody lives' : bus.value >= 99.5 ? 'Everyone lives' : `${pct(bus.value)} of people live`;
      return `${near} a short walk from a frequent bus. The average resident has ${count(park.value)} acres of park within half a mile.`;
    }
  }
}

function evictionCases(f: Fact | null): number | null {
  const n = f?.sentence.match(/about ([\d,]+) eviction cases/)?.[1];
  return n ? Number(n.replace(/,/g, '')) : null;
}

const MAP = cityMap.neighborhoods as unknown as Record<string, { next: string[] }>;

/** Bordering neighborhoods, longest shared border first. */
export function nextDoor(nb: Neighborhood): Neighborhood[] {
  return (MAP[nb.key]?.next ?? []).flatMap((k) => getNeighborhood(k) ?? []);
}

/** "11,345 people, next to Corryville, Evanston and Walnut Hills" */
export function oneLine(nb: Neighborhood): string {
  const next = nextDoor(nb).slice(0, 3).map((n) => n.name);
  const people = `${count(nb.population2020)} people`;
  return next.length ? `${people}, next to ${list(next)}` : people;
}
