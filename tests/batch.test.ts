import { describe, expect, it } from 'vitest';
import { EMPTY, EXAMPLE, ladder, profitAt, result, roundUp, waitResult, type Batch } from '../src/lib/batch';
import { naira, parse } from '../src/lib/number';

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
  it('writes naira', () => {
    expect([naira(7100), naira(-25_000), naira(0)]).toEqual(['₦7,100', '−₦25,000', '₦0']);
  });
});
