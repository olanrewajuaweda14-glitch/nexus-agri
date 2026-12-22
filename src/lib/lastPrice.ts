import { feedNeed, headCount, money, SPECIES, type AnimalEvent, type AnimalGroup } from './livestock';
import { balanceOf, type Debt } from './moni';

/**
 * The sums behind the Last price page. Rules: PRD.md; words: copy/last-price.md.
 * A field the farmer hasn't filled in is null, which is not the same as zero.
 */
export const FIELDS = ['bought', 'died', 'sold', 'chicks', 'feed', 'other', 'received', 'offer', 'bagsPerWeek', 'bagPrice'] as const;
export type Field = (typeof FIELDS)[number];
export type Batch = Record<Field, number | null>;

export const EMPTY: Batch = { bought: null, died: null, sold: null, chicks: null, feed: null, other: null, received: null, offer: null, bagsPerWeek: null, bagPrice: null };

/**
 * An invented batch at prices reported in Nigeria in late 2026: chicks at
 * ₦2,200 and feed at ₦25,800 a bag. Always labelled an example.
 */
export const EXAMPLE: Batch = { bought: 100, died: 4, sold: null, chicks: 220_000, feed: 412_800, other: 45_000, received: null, offer: 6_800, bagsPerWeek: 4, bagPrice: 25_800 };

/** Prices are bargained in fifties, and rounding up keeps the price at or above cost. */
export const STEP = 50;
// The small allowance stops floating-point dust from adding a whole step.
export const roundUp = (n: number) => Math.max(0, Math.ceil(n / STEP - 1e-9) * STEP);

export type Missing = 'bought' | 'chicks' | 'feed' | 'received';

export type Result =
  | { kind: 'empty' }
  | { kind: 'missing'; missing: Missing[] }
  | { kind: 'too-many' }
  | { kind: 'sold-out'; profit: number; sold: number; died: number }
  | { kind: 'price'; left: number; net: number; lastPrice: number };

export const birdsLeft = (b: Batch) => (b.bought == null ? null : b.bought - (b.died ?? 0) - (b.sold ?? 0));
export const spent = (b: Batch) => (b.chicks ?? 0) + (b.feed ?? 0) + (b.other ?? 0);
/** Money received counts only while the notebook says some birds are sold. */
const received = (b: Batch) => (b.sold ? (b.received ?? 0) : 0);
/** Money in less money out so far: below zero until the batch has paid for itself. */
export const net = (b: Batch) => received(b) - spent(b);
export const toCover = (b: Batch) => Math.max(0, -net(b));

export function result(b: Batch): Result {
  const notebook: Field[] = ['bought', 'died', 'sold', 'chicks', 'feed', 'other', 'received'];
  if (notebook.every((f) => b[f] == null)) return { kind: 'empty' };

  const left = birdsLeft(b);
  if (left != null && left < 0) return { kind: 'too-many' };

  const missing: Missing[] = [];
  if (!b.bought) missing.push('bought');
  if (b.chicks == null) missing.push('chicks');
  if (b.feed == null) missing.push('feed');
  if (b.sold && b.received == null) missing.push('received');
  if (missing.length || left == null) return { kind: 'missing', missing };

  if (left === 0) return { kind: 'sold-out', profit: net(b), sold: b.sold ?? 0, died: b.died ?? 0 };
  return { kind: 'price', left, net: net(b), lastPrice: roundUp(toCover(b) / left) };
}

/** What the whole batch makes (or loses, below zero) if every bird left goes at the offer. */
export const profitAt = (offer: number, r: { left: number; net: number }) => offer * r.left + r.net;

export interface WaitResult {
  weekFeed: number;
  /** Price per bird next week that matches taking the offer today. */
  nextWeek: number;
  /** How much higher that goes if one bird dies in the week; null for the last bird. */
  ifOneDies: number | null;
}

export function waitResult(offer: number, left: number, bagsPerWeek: number, bagPrice: number): WaitResult {
  const weekFeed = bagsPerWeek * bagPrice;
  const need = offer * left + weekFeed;
  return { weekFeed, nextWeek: roundUp(need / left), ifOneDies: left > 1 ? need / (left - 1) - need / left : null };
}

export type Rung = { id: 'next' | 'cost' | 'offer'; price: number };

/** Highest price first. On a tie the cost comes first, then next week, then the offer. */
export function ladder(lastPrice: number, offer: number, nextWeek: number | null): Rung[] {
  const rungs: Rung[] = [{ id: 'cost', price: lastPrice }];
  if (nextWeek != null) rungs.push({ id: 'next', price: nextWeek });
  rungs.push({ id: 'offer', price: offer });
  return rungs.sort((a, b) => b.price - a.price);
}

/* ---------------------------- From the app's records --------------------------- */

/** Animals sold one by one. Laying flocks sell crates and catfish sell by weight; both have their own prices on the group's page. */
export const soldByHead = (g: AnimalGroup) => !SPECIES[g.species].eggs && g.species !== 'catfish';

export interface GroupFigures {
  left: number;
  spent: number;
  /** Bought on credit for this group and not paid yet: a cost all the same. */
  owing: number;
  received: number;
  /** Sold on credit and not paid yet. Left out of the price until the money comes. */
  owed: number;
  net: number;
  /** Null until some cost is recorded. */
  lastPrice: number | null;
  /** Costs this kind of animal always has and the records don't show, so the true price is higher. */
  gaps: ('animals' | 'feed')[];
}

export function groupFigures(g: AnimalGroup, events: AnimalEvent[], debts: Debt[], today: string): GroupFigures {
  const left = headCount(g, events, today);
  const m = money(events);
  const mine = debts.filter((d) => d.part === `g:${g.id}`);
  const sum = (dir: Debt['dir']) => mine.filter((d) => d.dir === dir).reduce((s, d) => s + balanceOf(d), 0);
  const owing = sum('i-owe');
  const netSoFar = m.received - m.spent - owing;
  const has = (category: 'animals' | 'feed') =>
    events.some((e) => !!e.amount && ((e.kind === 'cost' && e.category === category) || (category === 'animals' && e.kind === 'added'))) ||
    mine.some((d) => d.dir === 'i-owe' && d.kind === category);
  const gaps: GroupFigures['gaps'] = [];
  if (!has('animals')) gaps.push('animals');
  // Goats, sheep and cattle mostly graze, so no feed is no gap.
  if ((g.species === 'broiler' || g.species === 'pig') && !has('feed')) gaps.push('feed');
  const known = left > 0 && m.spent + owing > 0;
  return { left, spent: m.spent, owing, received: m.received, owed: sum('owed-to-me'), net: netSoFar, lastPrice: known ? roundUp(Math.max(0, -netSoFar) / left) : null, gaps };
}

/** 25 kg bags for the coming week, to the half bag, from the animals' number and age. */
export function weekBags(g: AnimalGroup, events: AnimalEvent[], today: string): number | null {
  const f = feedNeed(g, events, today);
  return f ? Math.max(0.5, Math.round(f.bags25 * 2) / 2) : null;
}

/* ------------------------------------ Kept ------------------------------------ */

export type Deal = Pick<Batch, 'offer' | 'bagsPerWeek' | 'bagPrice'>;
export const NO_DEAL: Deal = { offer: null, bagsPerWeek: null, bagPrice: null };

export interface Saved {
  /** The group last looked at, or 'notebook'. */
  source: string | null;
  notebook: Batch;
  deals: Record<string, Deal>;
}

/** Starts with "na:", so backups carry it. */
export const LAST_PRICE_KEY = 'na:last-price';

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const pick = <K extends Field>(fields: readonly K[], v: unknown) => Object.fromEntries(fields.map((f) => [f, num((v as Record<string, unknown> | null)?.[f])])) as Record<K, number | null>;

/** Reads what was kept, dropping anything that isn't a number and deals for groups that are gone. */
export function readSaved(v: unknown, groupIds: string[]): Saved {
  const s = (v && typeof v === 'object' ? v : {}) as { source?: unknown; notebook?: unknown; deals?: Record<string, unknown> };
  const deals = Object.fromEntries(groupIds.filter((id) => s.deals?.[id]).map((id) => [id, pick(['offer', 'bagsPerWeek', 'bagPrice'] as const, s.deals![id])]));
  return { source: typeof s.source === 'string' && (s.source === 'notebook' || groupIds.includes(s.source)) ? s.source : null, notebook: pick(FIELDS, s.notebook), deals };
}

/* ------------------------------------ Typed ----------------------------------- */

export const count = (n: number) => n.toLocaleString('en-NG', { maximumFractionDigits: 2 });

/** Largest number a field takes: a billion naira is past any small batch. */
const MAX = 999_999_999;

/**
 * Reads what was typed. Blank or unreadable is null, never zero. Animals are
 * whole; bags may have a decimal part ("3.5 bags").
 */
export function parse(text: string, whole: boolean): number | null {
  const cleaned = text.replace(/[₦,\s]/g, '');
  if (!/^\d*\.?\d*$/.test(cleaned) || !/\d/.test(cleaned)) return null;
  const n = Math.min(MAX, Number(cleaned));
  return whole ? Math.floor(n) : n;
}
