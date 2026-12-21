import { describe, expect, it } from 'vitest';
import { addDays } from '../src/lib/dates';
import {
  ageOn, ageText, catfishRation, coverPrices, eggStats, feedNeed, headCount, healthSchedule, heatDays, lossRate, money, SPECIES, withdrawals,
  type AnimalEvent, type AnimalGroup,
} from '../src/lib/livestock';

const today = '2026-11-24';
let n = 0;
const ev = (e: Omit<AnimalEvent, 'id'>): AnimalEvent => ({ id: `e${n++}`, ...e });
const group = (over: Partial<AnimalGroup> = {}): AnimalGroup => ({
  id: 'g1', species: 'layer', name: 'Pen A', startDate: addDays(today, -20), ageAtStart: 0, startCount: 200, createdAt: '2026-01-01', ...over,
});

describe('livestock: counting', () => {
  it('works out age from the age on arrival', () => {
    const g = group({ startDate: addDays(today, -10), ageAtStart: 126 });
    expect(ageOn(g, today)).toBe(136);
    expect(ageText(5)).toBe('5 days');
    expect(ageText(136)).toBe('19 weeks');
    expect(ageText(400)).toBe('13 months');
    expect(ageText(1100)).toBe('3 years');
  });

  it('keeps a running head count from additions, losses, sales and home use', () => {
    const g = group({ startCount: 100 });
    const events = [
      ev({ date: addDays(today, -5), kind: 'died', count: 3 }),
      ev({ date: addDays(today, -4), kind: 'added', count: 10, amount: 15000 }),
      ev({ date: addDays(today, -2), kind: 'sold', count: 20, amount: 120000 }),
      ev({ date: addDays(today, -1), kind: 'eaten', count: 2 }),
      ev({ date: addDays(today, 3), kind: 'died', count: 50 }), // future entry: not counted yet
    ];
    expect(headCount(g, events, today)).toBe(85);
    expect(headCount(g, events, addDays(today, -3))).toBe(107);
    expect(money(events)).toEqual({ spent: 15000, received: 120000, net: 105000 });
  });

  it('measures losses against the animals there at the start of the period', () => {
    const g = group({ startCount: 200 });
    const events = [ev({ date: addDays(today, -1), kind: 'died', count: 4 }), ev({ date: today, kind: 'died', count: 2 })];
    const week = lossRate(g, events, today, 7);
    expect(week.deaths).toBe(6);
    expect(week.rate).toBeCloseTo(0.03);
    expect(lossRate(g, events, today, 1)).toMatchObject({ deaths: 2 });
  });
});

describe('livestock: eggs', () => {
  it('gives lay rate per hen and compares this week with last', () => {
    const g = group({ startCount: 100, ageAtStart: 200 });
    const events: AnimalEvent[] = [];
    for (let d = 13; d >= 7; d--) events.push(ev({ date: addDays(today, -d), kind: 'eggs', count: 90 }));
    for (let d = 6; d >= 0; d--) events.push(ev({ date: addDays(today, -d), kind: 'eggs', count: 72 }));
    const s = eggStats(g, events, today);
    expect(s.ratePrev7).toBeCloseTo(0.9);
    expect(s.rate7).toBeCloseTo(0.72);
    expect(s.today).toBe(72);
    expect(s.days).toHaveLength(14);
  });

  it('needs at least three logged days before it gives a rate', () => {
    const g = group({ startCount: 100 });
    const s = eggStats(g, [ev({ date: today, kind: 'eggs', count: 80 }), ev({ date: addDays(today, -1), kind: 'eggs', count: 80 })], today);
    expect(s.rate7).toBeNull();
  });
});

describe('livestock: health schedule', () => {
  it('lays out chick vaccines by age and marks what is due', () => {
    const g = group({ species: 'broiler', startDate: addDays(today, -10), ageAtStart: 0 });
    const s = healthSchedule(g, [], today);
    const by = Object.fromEntries(s.map((x) => [x.step.id, x.status]));
    expect(by.nd1).toBe('due'); // day 7–14
    expect(by.ibd1).toBe('upcoming'); // day 12–16
    expect(by.hatchery).toBe('missed'); // day 0–1, past day 7 with no record
    expect(s[0].status).toBe('due'); // most pressing first
  });

  it('counts a repeat from the day it was actually done', () => {
    const g = group({ species: 'goat', startDate: addDays(today, -400), ageAtStart: 730 });
    const done = ev({ date: addDays(today, -100), kind: 'health', stepId: 'ppr' });
    const ppr = healthSchedule(g, [done], today).find((x) => x.step.id === 'ppr')!;
    expect(ppr.status).toBe('upcoming');
    expect(ppr.start).toBe(addDays(today, 265));
    expect(ppr.doneOn).toBe(done.date);
  });

  it('treats an unrecorded repeating vaccine as due on arrival, and one-off chick doses as the seller’s', () => {
    const g = group({ species: 'layer', startDate: today, ageAtStart: 126 });
    const s = healthSchedule(g, [], today);
    const by = Object.fromEntries(s.map((x) => [x.step.id, x]));
    expect(by.worms.status).toBe('due');
    expect(by.worms.start).toBe(today);
    expect(by.nd1.status).toBe('before');
    expect(by.kom2.status).toBe('due'); // booster window 112–126 days still open on arrival day
  });

  it('marks a late one-off vaccine as missed, not overdue forever', () => {
    const g = group({ species: 'pig', startDate: addDays(today, -20), ageAtStart: 0 });
    const iron = healthSchedule(g, [], today).find((x) => x.step.id === 'iron')!;
    expect(iron.status).toBe('missed');
  });

  it('stops a repeating step after its last age', () => {
    const g = group({ species: 'catfish', startDate: addDays(today, -200), ageAtStart: 28 });
    expect(healthSchedule(g, [], today).some((x) => x.step.id === 'sort')).toBe(false);
  });

  it('only cites NVRI where the timing really comes from it, and flags the rest for the vet', () => {
    for (const sp of Object.values(SPECIES)) {
      for (const step of sp.health) {
        expect(step.fromDay).toBeLessThanOrEqual(step.toDay);
        if (step.source.includes('confirm with your vet')) expect(step.checkWithVet || step.kind === 'check' || step.kind === 'care').toBe(true);
      }
    }
    expect(SPECIES.goat.health.find((s) => s.id === 'ppr')!.source).toMatch(/NVRI/);
  });
});

describe('livestock: medicine, feed and heat', () => {
  it('tracks withdrawal periods copied from the label', () => {
    const t = ev({ date: addDays(today, -3), kind: 'health', product: 'Oxytetracycline', meatDays: 7, eggDays: 2 });
    const w = withdrawals([t], today);
    expect(w).toHaveLength(1);
    expect(w[0].meatUntil).toBe(addDays(today, 4));
    expect(w[0].eggsUntil).toBeNull(); // egg withdrawal already over
    expect(withdrawals([t], addDays(today, 4))).toHaveLength(0);
  });

  it('works out a week of feed for the flock in 25 kg bags', () => {
    const g = group({ species: 'broiler', startDate: addDays(today, -21), ageAtStart: 0, startCount: 100 });
    const f = feedNeed(g, [], today)!;
    expect(f.feed).toBe('Broiler starter');
    expect(f.gPerDay).toBe(135); // week 4
    expect(f.kgTotal).toBeCloseTo(94.5);
    expect(f.bags25).toBeCloseTo(3.78, 2);
    const layers = feedNeed(group({ ageAtStart: 200, startCount: 300 }), [], today)!;
    expect(layers.feed).toBe('Layer mash');
    expect(layers.kgPerDay).toBeCloseTo(34.5);
  });

  it('feeds catfish by their weighed average, and asks for a weight first', () => {
    const g = group({ species: 'catfish', ageAtStart: 28, startCount: 1000 });
    expect(feedNeed(g, [], today)).toBeNull();
    const f = feedNeed(g, [ev({ date: today, kind: 'weight', kg: 0.05 })], today)!;
    expect(catfishRation(50)).toEqual({ rate: 0.035, pelletMm: '3' });
    expect(f.kgPerDay).toBeCloseTo(1.75);
    expect(f.feed).toBe('3 mm floating pellets');
  });

  it('flags forecast days hot enough to stress the animals', () => {
    const daily = { time: [today, addDays(today, 1), addDays(today, 2), addDays(today, 3)], tMax: [33, 35.5, null, 40] };
    expect(heatDays(group({ species: 'layer' }), daily, today)).toEqual([{ date: addDays(today, 1), tMax: 35.5 }]);
    expect(heatDays(group({ species: 'goat' }), daily, today)).toEqual([]);
    expect(heatDays(group({ species: 'catfish' }), daily, today)).toEqual([]);
  });
});

describe('prices that cover the costs', () => {
  const T = '2026-11-24';
  const ev = (x: Omit<AnimalEvent, 'id'>, i: number): AnimalEvent => ({ id: `c${i}`, ...x });
  const layers: AnimalGroup = { id: 'L', species: 'layer', name: 'Layers', startDate: addDays(T, -90), ageAtStart: 126, startCount: 100, createdAt: '' };
  const daily = (days: number, count: number, from = 0) => Array.from({ length: days }, (_, k) => ev({ date: addDays(T, -from - k), kind: 'eggs', count }, 100 + from + k));

  it('works out a crate from the costs and eggs since egg records began, leaving out the hens', () => {
    const events = [
      ev({ date: addDays(T, -90), kind: 'cost', amount: 400_000, category: 'animals' }, 1),
      ev({ date: addDays(T, -40), kind: 'cost', amount: 99_000, category: 'feed' }, 2), // before the egg records
      ev({ date: addDays(T, -20), kind: 'cost', amount: 150_000, category: 'feed' }, 3),
      ev({ date: addDays(T, -5), kind: 'health', amount: 18_000, stepId: 'worms' }, 4),
      ...daily(30, 90),
    ];
    const c = coverPrices(layers, events, T);
    // 30 days × 90 eggs = 90 crates; ₦168,000 of feed and medicine.
    expect(c.perCrate).toEqual({ amount: 168_000 / 90, since: addDays(T, -29), crates: 90 });
    expect(c.cratesPending).toBe(false);
    // Laying flocks are sold by the crate, not by the kilogram.
    expect(c.perKg).toBeNull();
    expect(c.perHead).toBeCloseTo((400_000 + 99_000 + 150_000 + 18_000) / 100);
  });

  it('waits for four weeks of steady egg records', () => {
    const cost = ev({ date: addDays(T, -10), kind: 'cost', amount: 50_000, category: 'feed' }, 1);
    expect(coverPrices(layers, [cost, ...daily(20, 90)], T)).toMatchObject({ perCrate: null, cratesPending: true });
    // Thirty days, but eggs written down on only half of them.
    const gappy = daily(30, 90).filter((_, k) => k % 2 === 0);
    expect(coverPrices(layers, [cost, ...gappy], T)).toMatchObject({ perCrate: null, cratesPending: true });
    expect(coverPrices(layers, [cost], T)).toMatchObject({ perCrate: null, cratesPending: false });
  });

  it('spreads what is not yet covered over the animals still here, and per kg from the last weighing', () => {
    const broilers: AnimalGroup = { id: 'B', species: 'broiler', name: 'Broilers', startDate: addDays(T, -40), ageAtStart: 0, startCount: 100, createdAt: '' };
    const events = [
      ev({ date: addDays(T, -40), kind: 'cost', amount: 90_000, category: 'animals' }, 1),
      ev({ date: addDays(T, -30), kind: 'cost', amount: 210_000, category: 'feed' }, 2),
      ev({ date: addDays(T, -12), kind: 'died', count: 4 }, 3),
      ev({ date: addDays(T, -2), kind: 'sold', count: 16, amount: 60_000 }, 4),
      ev({ date: addDays(T, -9), kind: 'weight', kg: 1.6 }, 5),
      ev({ date: addDays(T, -3), kind: 'weight', kg: 2 }, 6),
    ];
    const c = coverPrices(broilers, events, T);
    expect(c.head).toBe(80);
    expect(c.toCover).toBe(240_000);
    expect(c.perHead).toBe(3_000);
    expect(c.perKg).toEqual({ amount: 1_500, weighedOn: addDays(T, -3), kg: 2 });
    expect(c.perCrate).toBeNull();
  });

  it('says nothing is left to cover once sales pass costs', () => {
    const goats: AnimalGroup = { id: 'G', species: 'goat', name: 'Goats', startDate: addDays(T, -200), ageAtStart: 365, startCount: 4, createdAt: '' };
    const c = coverPrices(goats, [ev({ date: addDays(T, -200), kind: 'cost', amount: 200_000, category: 'animals' }, 1), ev({ date: T, kind: 'sold', count: 2, amount: 260_000 }, 2)], T);
    expect(c).toMatchObject({ toCover: 0, perHead: null, perKg: null });
  });
});
