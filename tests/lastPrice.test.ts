import { describe, expect, it } from 'vitest';
import { collectBackup } from '../src/lib/backup';
import { addDays } from '../src/lib/dates';
import {
  EMPTY, EXAMPLE, groupFigures, ladder, LAST_PRICE_KEY, parse, profitAt, readSaved, result, roundUp, soldByHead, waitResult, weekBags, type Batch,
} from '../src/lib/lastPrice';
import type { AnimalEvent, AnimalGroup } from '../src/lib/livestock';
import type { Debt } from '../src/lib/moni';

const batch = (b: Partial<Batch>): Batch => ({ ...EMPTY, ...b });
const full = { bought: 100, chicks: 220_000, feed: 400_000 };

describe('last price', () => {
  it('works the example by hand: 677,800 over 96 birds is 7,060.42, so 7,100', () => {
    expect(result(EXAMPLE)).toEqual({ kind: 'price', left: 96, net: -677_800, lastPrice: 7100 });
  });

  it('never shows a price that would lose money', () => {
    for (let left = 1; left <= 300; left++) {
      const r = result(batch({ ...full, bought: left }));
      if (r.kind !== 'price') throw new Error(r.kind);
      expect(r.lastPrice * left).toBeGreaterThanOrEqual(620_000 - 0.01);
      expect((r.lastPrice - 50) * left).toBeLessThan(620_000);
    }
  });

  it('rounds up to fifty and leaves exact fifties alone', () => {
    expect([roundUp(0), roundUp(7050), roundUp(7050.01), roundUp((0.1 + 0.2) * 500)]).toEqual([0, 7050, 7100, 150]);
  });

  it('goes up when birds die and takes off money already received', () => {
    expect(result(batch({ ...full, died: 10 }))).toMatchObject({ left: 90, lastPrice: 6900 });
    expect(result(batch({ ...full, sold: 50, received: 400_000 }))).toMatchObject({ left: 50, net: -220_000, lastPrice: 4400 });
  });

  it('is zero once the batch has paid for itself, and keeps the surplus', () => {
    const r = result(batch({ ...full, sold: 80, received: 700_000 }));
    expect(r).toEqual({ kind: 'price', left: 20, net: 80_000, lastPrice: 0 });
    expect(profitAt(5000, { left: 20, net: 80_000 })).toBe(180_000);
  });
});

describe('what is missing', () => {
  it('asks instead of treating a blank as zero', () => {
    expect(result(EMPTY)).toEqual({ kind: 'empty' });
    expect(result(batch({ offer: 5000 }))).toEqual({ kind: 'empty' });
    expect(result(batch({ bought: 100 }))).toEqual({ kind: 'missing', missing: ['chicks', 'feed'] });
    expect(result(batch({ ...full, sold: 10 }))).toEqual({ kind: 'missing', missing: ['received'] });
    expect(result(batch({ died: 3 }))).toEqual({ kind: 'missing', missing: ['bought', 'chicks', 'feed'] });
    expect(result(batch({ ...full, bought: 0 }))).toEqual({ kind: 'missing', missing: ['bought'] });
  });

  it('accepts a typed zero for costs (chicks given free)', () => {
    expect(result(batch({ ...full, chicks: 0 }))).toMatchObject({ kind: 'price', lastPrice: 4000 });
  });

  it('refuses more birds gone than bought', () => {
    expect(result(batch({ ...full, died: 60, sold: 50 }))).toEqual({ kind: 'too-many' });
  });

  it('ignores money received if no birds are marked sold', () => {
    expect(result(batch({ ...full, received: 500_000 }))).toMatchObject({ net: -620_000 });
  });
});

describe('all sold', () => {
  it('gives the profit or loss on the batch', () => {
    expect(result(batch({ ...full, died: 5, sold: 95, received: 700_000 }))).toEqual({ kind: 'sold-out', profit: 80_000, sold: 95, died: 5 });
    expect(result(batch({ ...full, died: 100 }))).toEqual({ kind: 'sold-out', profit: -620_000, sold: 0, died: 100 });
  });
});

describe('waiting a week', () => {
  it('works the example by hand: 6,800 plus 103,200 over 96 birds is 7,875, so 7,900', () => {
    const w = waitResult(6800, 96, 4, 25_800);
    expect(w).toMatchObject({ weekFeed: 103_200, nextWeek: 7900 });
    expect(w.ifOneDies).toBeCloseTo(82.89, 1);
  });

  it('at next week’s price, waiting is never worse than taking the offer today', () => {
    for (const left of [1, 7, 96, 480]) {
      const w = waitResult(6300, left, 3.5, 24_750);
      expect(w.nextWeek * left - w.weekFeed).toBeGreaterThanOrEqual(6300 * left - 0.01);
    }
  });

  it('has no "if one dies" for the last bird', () => {
    expect(waitResult(6000, 1, 1, 25_000).ifOneDies).toBeNull();
  });
});

describe('ladder', () => {
  it('puts the highest price first and the cost above an equal offer', () => {
    expect(ladder(7100, 6800, 7900).map((r) => r.id)).toEqual(['next', 'cost', 'offer']);
    expect(ladder(7100, 7500, null).map((r) => r.id)).toEqual(['offer', 'cost']);
    expect(ladder(7100, 7100, 8000).map((r) => r.id)).toEqual(['next', 'cost', 'offer']);
  });
});

describe('typed numbers', () => {
  it('reads naira, commas and spaces, and never turns a blank into zero', () => {
    expect(parse('₦412,800', true)).toBe(412_800);
    expect(parse(' 1 000 ', true)).toBe(1000);
    expect(parse('3.5', false)).toBe(3.5);
    expect(parse('3.5', true)).toBe(3);
    for (const bad of ['', '.', '-5', 'abc', '1.2.3']) expect(parse(bad, true)).toBeNull();
    expect(parse('99999999999999', true)).toBe(999_999_999);
  });
});

const today = '2026-12-22';
let n = 0;
const ev = (e: Omit<AnimalEvent, 'id' | 'date'>): AnimalEvent => ({ id: `e${n++}`, date: addDays(today, -7), ...e });
const pen = (over: Partial<AnimalGroup> = {}): AnimalGroup => ({ id: 'g1', species: 'broiler', name: 'Pen B', startDate: addDays(today, -42), ageAtStart: 0, startCount: 100, createdAt: '2026-01-01', ...over });
const debt = (over: Partial<Debt>): Debt => ({ id: `d${n++}`, dir: 'i-owe', who: 'Dealer', what: 'Feed', amount: 0, date: today, part: 'g:g1', kind: 'feed', payments: [], createdAt: today, ...over });
const costs = [ev({ kind: 'cost', category: 'animals', amount: 220_000 }), ev({ kind: 'cost', category: 'feed', amount: 412_800 }), ev({ kind: 'cost', category: 'other', amount: 45_000 }), ev({ kind: 'died', count: 4 })];

describe('from a group’s records', () => {
  it('gives the same price as the same batch typed from a notebook', () => {
    expect(groupFigures(pen(), costs, [], today)).toMatchObject({ left: 96, spent: 677_800, net: -677_800, lastPrice: 7100, gaps: [] });
  });

  it('takes off birds eaten at home and money received', () => {
    const f = groupFigures(pen(), [...costs, ev({ kind: 'eaten', count: 6 }), ev({ kind: 'sold', count: 40, amount: 300_000 })], [], today);
    expect(f).toMatchObject({ left: 50, received: 300_000, lastPrice: 7600 });
  });

  it('counts what is still owed for the group, and not what buyers still owe', () => {
    const debts = [
      debt({ amount: 96_000, payments: [{ id: 'p', date: today, amount: 48_000 }] }),
      debt({ dir: 'owed-to-me', kind: 'animals', amount: 70_000 }),
      debt({ amount: 999_000, part: 'g:other' }),
    ];
    expect(groupFigures(pen(), costs, debts, today)).toMatchObject({ owing: 48_000, owed: 70_000, net: -725_800, lastPrice: 7600 });
  });

  it('shows no price before any cost is recorded, and says which usual costs are missing', () => {
    expect(groupFigures(pen(), [], [], today)).toMatchObject({ lastPrice: null, gaps: ['animals', 'feed'] });
    expect(groupFigures(pen(), [costs[0]], [], today)).toMatchObject({ lastPrice: 2200, gaps: ['feed'] });
    expect(groupFigures(pen(), [costs[0]], [debt({ amount: 1000 })], today).gaps).toEqual([]);
    expect(groupFigures(pen({ species: 'goat' }), [costs[0]], [], today).gaps).toEqual([]);
  });

  it('is zero, not blank, once the group has paid for itself', () => {
    expect(groupFigures(pen(), [...costs, ev({ kind: 'sold', count: 80, amount: 900_000 })], [], today)).toMatchObject({ left: 16, net: 222_200, lastPrice: 0 });
  });

  it('is for animals sold one by one', () => {
    expect((['broiler', 'goat', 'sheep', 'pig', 'cattle', 'layer', 'catfish'] as const).map((species) => soldByHead(pen({ species })))).toEqual([true, true, true, true, true, false, false]);
  });

  it('starts the week’s feed from number and age, to the half bag', () => {
    const bags = weekBags(pen(), costs, today)!;
    expect(bags * 2).toBe(Math.round(bags * 2));
    expect(bags).toBeGreaterThan(4);
    expect(bags).toBeLessThan(6.5);
    expect(weekBags(pen({ species: 'goat' }), [], today)).toBeNull();
  });
});

describe('what is kept', () => {
  it('drops deals for groups that are gone and anything that is not a number', () => {
    const s = readSaved({ source: 'old', notebook: { bought: 100, feed: 'x' }, deals: { old: { offer: 1 }, g1: { offer: 6800, bagPrice: -1 } } }, ['g1']);
    expect(s).toEqual({ source: null, notebook: { ...EMPTY, bought: 100 }, deals: { g1: { offer: 6800, bagsPerWeek: null, bagPrice: null } } });
    for (const bad of [null, 'x', 5, []]) expect(readSaved(bad, ['g1'])).toEqual({ source: null, notebook: EMPTY, deals: {} });
  });

  it('is part of a backup', () => {
    const m = new Map([[LAST_PRICE_KEY, '{"source":"notebook"}']]);
    const store = { get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null, setItem: () => {}, removeItem: () => {} };
    expect(collectBackup(store).data).toEqual({ [LAST_PRICE_KEY]: { source: 'notebook' } });
  });
});
