/**
 * Sale-day plan: pick a day people buy (Christmas, New Year, Easter, the two
 * Eids, or a date of one's own) and the animals, and work back from it.
 *
 * Broilers reach market weight at 6 to 8 weeks; before Christmas, hatcheries
 * can be booked out for up to three months, so chicks are booked 12 weeks
 * before they arrive. Rams and goats in Nigerian fattening trials were mostly
 * fed for about 90 days after 14 days to settle in. Animals are aimed to be
 * ready 3 days before the day, when buyers come.
 */
import { addDays } from './dates';
import { SPECIES } from './livestock';

export type SaleEvent = 'christmas' | 'newyear' | 'easter' | 'eid-fitr' | 'eid-adha' | 'custom';
export type SaleAnimal = 'broiler' | 'sheep' | 'goat';

export const SALE_EVENTS: { id: SaleEvent; label: string }[] = [
  { id: 'christmas', label: 'Christmas' },
  { id: 'newyear', label: 'New Year' },
  { id: 'easter', label: 'Easter' },
  { id: 'eid-fitr', label: 'Eid-el-Fitr' },
  { id: 'eid-adha', label: 'Eid-el-Kabir' },
  { id: 'custom', label: 'Another day' },
];

export const READY_BEFORE_DAYS = 3;
export const BOOK_AHEAD_DAYS = 84;
export const SETTLE_DAYS = 14;
export const FATTEN_DAYS = 90;
export const BAG_KG = 25;

/**
 * Expected Eid days. The real day follows the moon and is announced in
 * Nigeria by the Sultan of Sokoto, so these can move by a day or two.
 */
const EID_FITR: Record<number, string> = { 2026: '2026-03-20', 2027: '2027-03-09', 2028: '2028-02-26', 2029: '2029-02-14', 2030: '2030-02-04' };
const EID_ADHA: Record<number, string> = { 2026: '2026-05-27', 2027: '2027-05-16', 2028: '2028-05-05', 2029: '2029-04-24', 2030: '2030-04-13' };

const pad = (n: number) => String(n).padStart(2, '0');

/** Easter Sunday (Western), by the anonymous Gregorian computus. */
export function easter(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** The day itself in a given year, or null where the app has no date for it. */
export function eventDate(event: Exclude<SaleEvent, 'custom'>, year: number): string | null {
  switch (event) {
    case 'christmas': return `${year}-12-25`;
    case 'newyear': return `${year}-01-01`;
    case 'easter': return easter(year);
    case 'eid-fitr': return EID_FITR[year] ?? null;
    case 'eid-adha': return EID_ADHA[year] ?? null;
  }
}

export const isMoonDay = (event: SaleEvent) => event === 'eid-fitr' || event === 'eid-adha';

export interface SaleStep {
  date: string;
  /** Last day of a window, for vaccines given over a few days. */
  until?: string;
  title: string;
  note?: string;
  kind: 'book' | 'start' | 'vaccine' | 'care' | 'feed' | 'sell' | 'day';
}

export interface SalePlan {
  /** The day's name, e.g. Christmas. */
  name: string;
  /** With the year, for tasks and reminders: Christmas 2027. */
  label: string;
  day: string;
  /** The Eid days are expected dates, not fixed ones. */
  expected: boolean;
  /** The nearest such day was too close; the plan is for the one after. */
  skipped?: { label: string; day: string; start: string; startTitle: string };
  steps: SaleStep[];
  /** Broilers: 25 kg bags for the whole run. */
  feed?: { starterBags: number; finisherBags: number; starterKg: number; finisherKg: number };
}

export type SalePlanResult = { ok: true; plan: SalePlan } | { ok: false; reason: 'too-soon'; start: string; startTitle: string } | { ok: false; reason: 'no-date' };

const ANIMAL_WORD: Record<'sheep' | 'goat', [one: string, many: string]> = { sheep: ['ram', 'rams'], goat: ['goat', 'goats'] };

/** The steps for one sale day, without checking whether the start has passed. */
export function stepsFor(animal: SaleAnimal, day: string, label: string, weeks: number, head: number): { steps: SaleStep[]; start: string; startTitle: string; feed?: SalePlan['feed'] } {
  const ready = addDays(day, -READY_BEFORE_DAYS);
  if (animal === 'broiler') {
    const days = weeks * 7;
    const start = addDays(ready, -days);
    const steps: SaleStep[] = [
      { date: addDays(start, -BOOK_AHEAD_DAYS), kind: 'book', title: `Book ${head} day-old ${head === 1 ? 'chick' : 'chicks'}`, note: 'Before Christmas, hatcheries can be booked out for up to three months, so book early whatever the day. Ask for the vaccination record when you collect.' },
      { date: start, kind: 'start', title: 'Chicks arrive', note: 'Have the brooder warm and dry a day before, with water ready.' },
    ];
    for (const h of SPECIES.broiler.health) {
      if (h.fromDay >= days) continue;
      steps.push({ date: addDays(start, h.fromDay), until: h.toDay > h.fromDay ? addDays(start, Math.min(h.toDay, days - 1)) : undefined, kind: h.kind === 'vaccine' ? 'vaccine' : 'care', title: h.title });
    }
    if (days > 28) steps.push({ date: addDays(start, 28), kind: 'feed', title: 'Switch to broiler finisher' });
    steps.push({ date: ready, kind: 'sell', title: 'Ready to sell', note: `${weeks} weeks old. Broilers usually reach market weight at 6 to 8 weeks.` });
    steps.push({ date: day, kind: 'day', title: label });
    let starterG = 0;
    let finisherG = 0;
    for (let age = 0; age < days; age++) {
      const g = SPECIES.broiler.feed?.(age)?.gPerDay ?? 0;
      if (age < 28) starterG += g;
      else finisherG += g;
    }
    const starterKg = (starterG * head) / 1000;
    const finisherKg = (finisherG * head) / 1000;
    const feed = { starterKg, finisherKg, starterBags: Math.ceil(starterKg / BAG_KG), finisherBags: Math.ceil(finisherKg / BAG_KG) };
    return { steps: steps.sort((a, b) => a.date.localeCompare(b.date)), start, startTitle: 'the chicks had to arrive', feed };
  }
  const [one, many] = ANIMAL_WORD[animal];
  const buy = addDays(ready, -(SETTLE_DAYS + FATTEN_DAYS));
  const steps: SaleStep[] = [
    { date: buy, kind: 'start', title: `Buy ${head} lean ${head === 1 ? one : many}`, note: 'Pick young, healthy animals with bright eyes and room to fill out. Keep them apart from your other animals for the first two weeks.' },
    { date: buy, until: addDays(buy, 6), kind: 'vaccine', title: 'Deworm and give PPR vaccine', note: 'Ask the seller for any vaccine record; if there is none, ask the vet for PPR vaccine. Deworm at the dose on the label for their weight.' },
    { date: addDays(buy, SETTLE_DAYS), kind: 'feed', title: 'Start fattening', note: `About ${FATTEN_DAYS} days on good feed and clean water every day.` },
    { date: ready, kind: 'sell', title: 'Ready to sell' },
    { date: day, kind: 'day', title: label },
  ];
  return { steps, start: buy, startTitle: `the ${many} had to be bought` };
}

/**
 * The plan for the next such day whose start has not passed. For a day of the
 * farmer's own choosing, a start in the past is an error to show, not a move.
 */
export function salePlan(o: { event: SaleEvent; custom?: string; animal: SaleAnimal; weeks?: number; head: number; today: string }): SalePlanResult {
  const weeks = o.animal === 'broiler' ? Math.max(6, Math.min(8, o.weeks ?? 7)) : 0;
  const head = Math.max(1, Math.round(o.head || 1));
  const name = SALE_EVENTS.find((e) => e.id === o.event)!.label;
  if (o.event === 'custom') {
    if (!o.custom) return { ok: false, reason: 'no-date' };
    const s = stepsFor(o.animal, o.custom, 'Sale day', weeks, head);
    if (s.start < o.today) return { ok: false, reason: 'too-soon', start: s.start, startTitle: s.startTitle };
    return { ok: true, plan: { name: 'Sale day', label: 'Sale day', day: o.custom, expected: false, steps: s.steps, feed: s.feed } };
  }
  const year = Number(o.today.slice(0, 4));
  let skipped: SalePlan['skipped'];
  for (let y = year; y <= year + 3; y++) {
    const day = eventDate(o.event, y);
    if (!day || day < o.today) continue;
    const label = `${name} ${y}`;
    const s = stepsFor(o.animal, day, label, weeks, head);
    if (s.start < o.today) {
      skipped ??= { label, day, start: s.start, startTitle: s.startTitle };
      continue;
    }
    return { ok: true, plan: { name, label, day, expected: isMoonDay(o.event), skipped, steps: s.steps, feed: s.feed } };
  }
  return { ok: false, reason: 'no-date' };
}

