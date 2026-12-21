/**
 * Figures for the landing page, worked out by the app's own engines from the
 * sample farm. Every number the landing page shows comes from here, and
 * "Try a sample farm" opens the same records, so a visitor can check them.
 */
import { SAMPLE_FARM, sampleHub } from './sample';
import { farmMoney } from './ledger';
import { balanceOf, goalStatus, type GoalStatus } from './moni';
import { addDays, localToday } from './dates';
import type { AnimalEvent, AnimalGroup } from './livestock';

export interface SampleFacts {
  /** Entries for the record-book picture, newest first. */
  book: { date: string; text: string; amount?: number }[];
  /** Money by part of the farm over the last 30 days. */
  parts: { name: string; in: number; out: number; net: number }[];
  week: { eggs: number; in: number; out: number };
  goal: { name: string; target: number; status: GoalStatus };
  owed: { who: string; what: string; left: number };
}

export function sampleFacts(): SampleFacts {
  const today = localToday();
  const hub = sampleHub();
  const books = { farms: [SAMPLE_FARM()], recordsOf: () => [], groups: hub.groups, events: hub.events, ledger: [], stock: hub.stock, moves: hub.moves };
  const month = farmMoney({ ...books, from: addDays(today, -29), to: today });
  const week = farmMoney({ ...books, from: addDays(today, -6), to: today });

  const latest = (g: AnimalGroup | undefined, kind: AnimalEvent['kind']) =>
    (g ? hub.events[g.id] ?? [] : []).filter((e) => e.kind === kind).sort((a, b) => b.date.localeCompare(a.date))[0];
  const layers = hub.groups.find((g) => g.species === 'layer');
  const goats = hub.groups.find((g) => g.species === 'goat');
  const eggs = latest(layers, 'eggs');
  const sale = latest(layers, 'income');
  const sold = latest(goats, 'sold');
  const died = latest(layers, 'died');
  const book = [
    eggs && { date: eggs.date, text: `${eggs.count} eggs collected` },
    sale && { date: sale.date, text: sale.note ?? 'Eggs sold', amount: sale.amount },
    sold && { date: sold.date, text: `Sold ${sold.count} goats`, amount: sold.amount },
    died && { date: died.date, text: `${died.count} birds died` },
  ].filter((x): x is SampleFacts['book'][number] => !!x);

  const goal = hub.savings[0];
  const debt = hub.debts.find((d) => d.dir === 'owed-to-me')!;
  const weekStart = addDays(today, -6);
  return {
    book,
    parts: month.parts.map((p) => ({ name: p.name.replace(/^Sample (.)/, (_, c: string) => c.toUpperCase()), in: p.in, out: p.out, net: p.net })),
    week: {
      eggs: Object.values(hub.events).flat().filter((e) => e.kind === 'eggs' && e.date >= weekStart && e.date <= today).reduce((s, e) => s + (e.count ?? 0), 0),
      in: week.in,
      out: week.out,
    },
    goal: { name: goal.name, target: goal.target, status: goalStatus(goal, today) },
    owed: { who: debt.who, what: debt.what, left: balanceOf(debt) },
  };
}
