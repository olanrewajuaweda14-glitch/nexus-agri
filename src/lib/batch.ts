/**
 * The sums behind Last Price. Rules and their reasons are in docs/product.md.
 * A field the farmer hasn't filled in is null, which is not the same as zero.
 */
export const FIELDS = ['bought', 'died', 'sold', 'chicks', 'feed', 'other', 'received', 'offer', 'bagsPerWeek', 'bagPrice'] as const;
export type Field = (typeof FIELDS)[number];
export type Batch = Record<Field, number | null>;

export const EMPTY: Batch = { bought: null, died: null, sold: null, chicks: null, feed: null, other: null, received: null, offer: null, bagsPerWeek: null, bagPrice: null };

/**
 * An invented batch at prices reported in Nigeria in late 2026: chicks at
 * ₦2,200 and feed at ₦25,800 a bag (docs/research.md). Always labelled an example.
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
