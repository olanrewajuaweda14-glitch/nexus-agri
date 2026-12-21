import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays } from '../src/lib/dates';
import {
  balanceOf, byMonth, checkPayment, debtTotals, debtsNeedingAttention, dueState, goalStatus, lastMonths, monthLong, monthShort, monthsStart, openDebts, savedSoFar,
  type Debt, type SavingsGoal,
} from '../src/lib/moni';
import { buildAlerts } from '../src/lib/agenda';
import { buildStatement, statementHtml } from '../src/lib/statement';
import { fileMoney, unfile } from '../src/lib/fileMoney';
import { addRecord, allRecords, loadRecords, recordsKey, type FarmRecord } from '../src/lib/records';
import type { AnimalEvent, AnimalGroup } from '../src/lib/livestock';
import type { LedgerEntry } from '../src/lib/ledger';
import type { StockItem, StockMove } from '../src/lib/stock';
import type { Farm } from '../src/lib/types';

const today = '2026-12-21';
const d = (n: number) => addDays(today, n);

const goal = (over: Partial<SavingsGoal> = {}): SavingsGoal => ({
  id: 'g1', name: 'Seed and fertilizer for April', target: 120_000, by: d(90), createdAt: `${d(-30)}T08:00:00.000Z`, deposits: [], ...over,
});

const debt = (over: Partial<Debt> = {}): Debt => ({
  id: 'd1', dir: 'owed-to-me', who: 'Mama Bisi', what: '20 crates of eggs', amount: 50_000, date: d(-10), part: 'farm', kind: 'eggs', payments: [], createdAt: `${d(-10)}T08:00:00.000Z`, ...over,
});

describe('savings goals', () => {
  it('spreads what is left over the whole weeks to go, rounded up to ₦50', () => {
    const s = goalStatus(goal({ deposits: [{ id: 'a', date: d(-20), amount: 30_000 }] }), today);
    // 90 days left is 13 weeks; ₦90,000 / 13 = ₦6,923, rounded up to ₦6,950.
    expect(s).toEqual({ kind: 'on-track', saved: 30_000, left: 90_000, perWeek: 6_950, weeks: 13 });
  });

  it('is behind when less is saved than an even pace would have put aside', () => {
    // A third of the way in (30 of 120 days), an even pace has ₦30,000 saved.
    expect(goalStatus(goal({ deposits: [{ id: 'a', date: d(-20), amount: 29_000 }] }), today).kind).toBe('behind');
    expect(goalStatus(goal({ deposits: [{ id: 'a', date: d(-20), amount: 30_000 }] }), today).kind).toBe('on-track');
  });

  it('counts money taken out', () => {
    const g = goal({ deposits: [{ id: 'a', date: d(-20), amount: 40_000 }, { id: 'b', date: d(-2), amount: -15_000 }] });
    expect(savedSoFar(g)).toBe(25_000);
  });

  it('is done at the target, and late once the day has passed', () => {
    expect(goalStatus(goal({ deposits: [{ id: 'a', date: d(-1), amount: 120_000 }] }), today)).toEqual({ kind: 'done', saved: 120_000 });
    expect(goalStatus(goal({ by: d(-1), deposits: [{ id: 'a', date: d(-5), amount: 100_000 }] }), today)).toEqual({ kind: 'late', saved: 100_000, left: 20_000 });
  });

  it('asks for the whole amount this week when the goal is due today', () => {
    const s = goalStatus(goal({ by: today, deposits: [{ id: 'a', date: d(-5), amount: 100_010 }] }), today);
    expect(s.kind === 'on-track' || s.kind === 'behind' ? [s.weeks, s.perWeek] : null).toEqual([1, 20_000]);
  });
});

describe('money owed', () => {
  const paid = (amount: number, id = 'p1') => ({ id, date: d(-1), amount });

  it('keeps a balance that never goes below nothing', () => {
    expect(balanceOf(debt({ payments: [paid(20_000)] }))).toBe(30_000);
    expect(balanceOf(debt({ payments: [paid(60_000)] }))).toBe(0);
  });

  it('says when a debt is due or how late it is', () => {
    expect(dueState(debt(), today)).toEqual({ kind: 'no-date' });
    expect(dueState(debt({ due: d(-4) }), today)).toEqual({ kind: 'late', days: 4 });
    expect(dueState(debt({ due: d(2) }), today)).toEqual({ kind: 'due', days: 2 });
    expect(dueState(debt({ due: d(-4), payments: [paid(50_000)] }), today)).toEqual({ kind: 'settled' });
  });

  it('adds up both ways and the late part of each', () => {
    const t = debtTotals(
      [
        debt({ id: 'a', due: d(-3), payments: [paid(10_000)] }),
        debt({ id: 'b', due: d(5) }),
        debt({ id: 'c', dir: 'i-owe', amount: 80_000, due: d(-1) }),
        debt({ id: 'e', dir: 'i-owe', amount: 9_000, payments: [paid(9_000)] }),
      ],
      today,
    );
    expect(t).toEqual({ owedToMe: 90_000, iOwe: 80_000, lateToMe: 40_000, lateByMe: 80_000 });
  });

  it('lists open debts soonest first, undated last, settled ones left out', () => {
    const list = openDebts(
      [debt({ id: 'none' }), debt({ id: 'later', due: d(9) }), debt({ id: 'late', due: d(-2) }), debt({ id: 'paid', due: d(-9), payments: [paid(50_000)] }), debt({ id: 'mine', dir: 'i-owe', due: d(1) })],
      'owed-to-me',
    );
    expect(list.map((x) => x.id)).toEqual(['late', 'later', 'none']);
  });

  it('flags debts that are late or due within three days', () => {
    const flagged = debtsNeedingAttention([debt({ id: 'late', due: d(-1) }), debt({ id: 'soon', due: d(3) }), debt({ id: 'week', due: d(4) }), debt({ id: 'none' })], today);
    expect(flagged.map((x) => x.debt.id)).toEqual(['late', 'soon']);
  });

  it('refuses a payment of nothing or of more than is owed', () => {
    const b = debt({ payments: [paid(20_000)] });
    expect(checkPayment(b, 0)).toEqual({ ok: false, reason: 'Enter the amount paid.' });
    expect(checkPayment(b, 30_001)).toEqual({ ok: false, reason: 'Only ₦30,000 is still owed.' });
    expect(checkPayment(b, 30_000)).toEqual({ ok: true, leaves: 0 });
  });
});

describe('debt alerts', () => {
  const alerts = (debts: Debt[]) =>
    buildAlerts({ fields: [], groups: [], stock: [], moves: [], debts, done: new Set(), today, lastBackup: null, since: null }).filter((a) => a.id.startsWith('debt:'));

  it('names who, how much and when, and opens the Owed page', () => {
    const [late, soon] = alerts([debt({ id: 'a', due: d(-4), payments: [{ id: 'p', date: d(-2), amount: 10_000 }] }), debt({ id: 'b', dir: 'i-owe', who: 'Agro dealer', what: 'Urea, 4 bags', amount: 92_000, due: d(1) })]);
    expect(late).toMatchObject({ severity: 'warn', title: 'Mama Bisi owes you ₦40,000, 4 days late', detail: '20 crates of eggs', target: { to: 'owed' } });
    expect(soon).toMatchObject({ severity: 'warn', title: 'Pay Agro dealer ₦92,000, due tomorrow' });
  });

  it('is urgent when the farm itself is late paying', () => {
    expect(alerts([debt({ dir: 'i-owe', who: 'Agro dealer', due: d(-1) })])[0]).toMatchObject({ severity: 'urgent', title: 'Pay Agro dealer ₦50,000, 1 day late' });
  });

  it('comes back after a payment, and goes once the debt is paid', () => {
    const before = alerts([debt({ due: d(-1) })])[0].id;
    const after = alerts([debt({ due: d(-1), payments: [{ id: 'p', date: today, amount: 5_000 }] })])[0].id;
    expect(after).not.toBe(before);
    expect(alerts([debt({ due: d(-1), payments: [{ id: 'p', date: today, amount: 50_000 }] })])).toEqual([]);
  });
});

describe('by the month', () => {
  it('lists the months that end with this one, across the new year', () => {
    expect(lastMonths(today)).toHaveLength(12);
    expect(lastMonths(today)[0]).toBe('2026-01');
    expect(lastMonths(today).at(-1)).toBe('2026-12');
    expect(lastMonths('2026-02-10', 3)).toEqual(['2025-12', '2026-01', '2026-02']);
    expect(monthsStart(today)).toBe('2026-01-01');
    expect([monthShort('2026-03'), monthLong('2026-03')]).toEqual(['Mar', 'March 2026']);
  });

  it('adds money in and out per month and leaves out older entries', () => {
    const totals = byMonth(
      [
        { date: '2026-11-03', dir: 'in', amount: 40_000 },
        { date: '2026-11-28', dir: 'out', amount: 15_000 },
        { date: '2026-12-01', dir: 'out', amount: 7_000 },
        { date: '2025-12-31', dir: 'in', amount: 999_000 },
      ],
      ['2026-11', '2026-12'],
    );
    expect(totals).toEqual([
      { month: '2026-11', in: 40_000, out: 15_000, net: 25_000 },
      { month: '2026-12', in: 0, out: 7_000, net: -7_000 },
    ]);
  });
});

describe('farm statement', () => {
  const field: Farm = { id: 'f1', name: 'Back plot', lat: 7, lng: 3, crop: 'maize', plantingDate: d(-60), maturity: 'medium', sizeHa: 1, water: 'rainfed', createdAt: '' };
  const records: FarmRecord[] = [
    { id: 'r1', date: d(-50), kind: 'expense', category: 'fert', label: 'NPK', amount: 64_000 },
    { id: 'r2', date: d(-3), kind: 'sale', label: 'Green maize', amount: 150_000, kg: 300 },
    { id: 'r3', date: d(-2), kind: 'harvest', label: 'Green maize', kg: 300 },
    { id: 'r4', date: d(-400), kind: 'expense', category: 'seed', label: 'Seed two years back', amount: 99_000 },
  ];
  const pen: AnimalGroup = { id: 'L', species: 'layer', name: 'Pen A', startDate: d(-200), ageAtStart: 140, startCount: 100, createdAt: '' };
  const events: Record<string, AnimalEvent[]> = {
    L: [
      { id: 'e1', date: d(-20), kind: 'cost', amount: 130_000, category: 'feed' },
      { id: 'e2', date: d(-8), kind: 'income', amount: 90_000, note: '20 crates' },
      { id: 'e3', date: d(-8), kind: 'sold', count: 10, amount: 0, note: 'On credit to Mama Bisi' },
      { id: 'e4', date: d(-1), kind: 'eggs', count: 85 },
    ],
  };
  const ledger: LedgerEntry[] = [{ id: 'l1', date: d(-100), kind: 'out', amount: 25_000, category: 'transport', note: 'Lorry to market' }];
  const stock: StockItem[] = [{ id: 'u', name: 'Urea', category: 'fertilizer', unit: 'bag50', createdAt: '' }];
  const moves: StockMove[] = [
    { id: 'm1', itemId: 'u', date: d(-70), kind: 'in', qty: 4, amount: 92_000 },
    { id: 'm2', itemId: 'u', date: d(-60), kind: 'in', qty: 2, amount: 46_000, filed: true },
  ];
  const s = buildStatement({
    farms: [field], recordsOf: () => records, groups: [pen], events, ledger, stock, moves, today, farmName: 'Ade & Sons <Farm>', farmerName: 'Ade', place: 'Ogbomoso',
    debts: [debt({ due: d(-2) }), debt({ id: 'd2', dir: 'i-owe', who: 'Agro dealer', amount: 46_000 })],
    savings: [goal({ deposits: [{ id: 'a', date: d(-5), amount: 30_000 }] })],
  });

  it('adds the months up to the same totals it prints', () => {
    const sum = (k: 'in' | 'out') => s.months.reduce((t, m) => t + m[k], 0);
    expect(s.totals).toEqual({ in: 240_000, out: 311_000, net: -71_000 });
    expect([sum('in'), sum('out')]).toEqual([s.totals.in, s.totals.out]);
    expect(s.parts.reduce((t, p) => t + p.net, 0)).toBe(s.totals.net);
  });

  it('lists debts and savings beside the books, never inside them', () => {
    expect(s.owed).toMatchObject({ owedToMe: 50_000, iOwe: 46_000, lateToMe: 50_000 });
    expect(s.owedToMe.map((x) => x.id)).toEqual(['d1']);
    expect(s.iOwe.map((x) => x.id)).toEqual(['d2']);
    expect(s.savings).toEqual([{ name: 'Seed and fertilizer for April', target: 120_000, saved: 30_000, by: d(90) }]);
  });

  it('counts the months that have records', () => {
    expect(s.activeMonths).toBe(new Set([d(-50), d(-3), d(-20), d(-8), d(-100), d(-70)].map((x) => x.slice(0, 7))).size);
  });

  it('escapes what the farmer typed when it prints', () => {
    const html = statementHtml(s, today);
    expect(html).toContain('<h1>Ade &amp; Sons &lt;Farm&gt;</h1>');
    expect(html).not.toContain('<Farm>');
    expect(html).toContain('Mama Bisi');
  });
});

/** In-memory stand-in for localStorage, for the record books. */
function memStore() {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  };
}

describe('filing money once', () => {
  afterEach(() => vi.unstubAllGlobals());
  const fakeHub = () => ({
    addEvent: vi.fn((_g: string, e: Omit<AnimalEvent, 'id'>) => ({ id: 'ev1', ...e }) as AnimalEvent),
    deleteEvent: vi.fn(),
    addLedger: vi.fn((e: Omit<LedgerEntry, 'id'>) => ({ id: 'l1', ...e })),
    deleteLedger: vi.fn(),
  });
  const field: Farm = { id: 'f1', name: 'Back plot', lat: 7, lng: 3, crop: 'maize', plantingDate: '2026-06-01', seasonId: 's2', maturity: 'medium', sizeHa: 1, water: 'rainfed', createdAt: '' };
  const pen: AnimalGroup = { id: 'L', species: 'goat', name: 'Goats', startDate: '2026-01-01', ageAtStart: 200, startCount: 12, createdAt: '' };

  it('puts a field payment in its record book and takes it out again, even after a new season', () => {
    vi.stubGlobal('localStorage', memStore());
    const hub = fakeHub();
    const filed = fileMoney(hub, [field], [], { dir: 'in', part: 'f:f1', date: today, amount: 70_000, sale: 'crop', label: 'Payment from Iya Oja: maize' });
    expect(filed.where).toBe('Back plot');
    expect(loadRecords(field).map((r) => [r.kind, r.amount])).toEqual([['sale', 70_000]]);
    // A new season starts: the old book moves into the field's history.
    const next: Farm = { ...field, seasonId: 's3', history: [{ seasonId: 's2' } as NonNullable<Farm['history']>[number]] };
    addRecord(next, { date: today, kind: 'expense', category: 'seed', label: 'Seed', amount: 20_000 });
    expect(allRecords(next)).toHaveLength(2);
    unfile(hub, [next], filed.ref);
    expect(allRecords(next).map((r) => r.label)).toEqual(['Seed']);
    expect(localStorage.getItem(recordsKey(next, 's2'))).toBe('[]');
  });

  it('takes animals off the count only when a number is given', () => {
    const hub = fakeHub();
    fileMoney(hub, [], [pen], { dir: 'in', part: 'g:L', date: today, amount: 170_000, sale: 'animals', count: 2, label: 'Animals sold' });
    // A payment for animals already handed over on credit is money in, not another sale.
    fileMoney(hub, [], [pen], { dir: 'in', part: 'g:L', date: today, amount: 85_000, sale: 'animals', label: 'Payment from Musa: 2 goats' });
    expect(hub.addEvent.mock.calls.map(([, e]) => e.kind)).toEqual(['sold', 'income']);
  });

  it('files whole-farm money in the ledger and can take it back', () => {
    const hub = fakeHub();
    const filed = fileMoney(hub, [], [], { dir: 'out', part: 'farm', date: today, amount: 25_000, spend: 'transport', label: 'Paid the driver' });
    expect(hub.addLedger).toHaveBeenCalledWith({ date: today, kind: 'out', amount: 25_000, category: 'transport', note: 'Paid the driver' });
    unfile(hub, [], filed.ref);
    expect(hub.deleteLedger).toHaveBeenCalledWith('l1');
  });
});
