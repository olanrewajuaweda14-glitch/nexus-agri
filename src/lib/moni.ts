/**
 * Agric money ("moni"): what the farm is saving towards and who owes whom.
 *
 * Savings are money set aside, not money spent, so they never enter the
 * books. A debt is a promise: nothing counts as money in or out until a
 * payment is recorded, and each payment is filed once, in the same place a
 * cash sale or purchase would be (a field's record book, a group's log or
 * the farm ledger).
 */
import { addDays, daysBetween } from './dates';
import { naira } from './format';

export interface Deposit {
  id: string;
  date: string;
  /** Positive puts money aside; negative takes some out. */
  amount: number;
  note?: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target: number;
  /** The day the money is needed by. */
  by: string;
  createdAt: string;
  deposits: Deposit[];
}

/** Where a payment was filed, so it can be taken back out if the payment is deleted. */
export type FiledRef =
  | { to: 'field'; farmId: string; recordId: string }
  | { to: 'group'; groupId: string; eventId: string }
  | { to: 'ledger'; id: string };

export interface Payment {
  id: string;
  date: string;
  amount: number;
  filed?: FiledRef;
}

export type DebtDir = 'owed-to-me' | 'i-owe';

export interface Debt {
  id: string;
  dir: DebtDir;
  /** The buyer, supplier, lender or neighbour. */
  who: string;
  what: string;
  amount: number;
  /** When the credit was given or taken. */
  date: string;
  due?: string;
  /** Which part of the farm the payments belong to: "f:<id>", "g:<id>" or "farm". */
  part: string;
  /** What was bought or sold, in the Record form's terms (feed, fert, crop, animals…). */
  kind: string;
  /** Animals handed over on credit: the "sold" entry that took them off the count. */
  soldEventId?: string;
  payments: Payment[];
  createdAt: string;
}

export const SAVINGS_KEY = 'na:savings';
export const DEBTS_KEY = 'na:debts';

/* --------------------------------- Savings -------------------------------- */

export type GoalStatus =
  | { kind: 'done'; saved: number }
  | { kind: 'late'; saved: number; left: number }
  | { kind: 'on-track' | 'behind'; saved: number; left: number; perWeek: number; weeks: number };

export const savedSoFar = (g: SavingsGoal) => g.deposits.reduce((s, d) => s + d.amount, 0);

/**
 * How a goal stands today. The weekly amount is what is left, spread over
 * the whole weeks still to go (at least one). "Behind" means less is saved
 * than an even pace from the start would have put aside by now.
 */
export function goalStatus(g: SavingsGoal, today: string): GoalStatus {
  const saved = savedSoFar(g);
  const left = Math.max(0, g.target - saved);
  if (left === 0) return { kind: 'done', saved };
  const daysLeft = daysBetween(today, g.by);
  if (daysLeft < 0) return { kind: 'late', saved, left };
  const weeks = Math.max(1, Math.ceil(daysLeft / 7));
  const perWeek = Math.ceil(left / weeks / 50) * 50;
  const start = g.createdAt.slice(0, 10);
  const span = Math.max(1, daysBetween(start, g.by));
  const expected = (g.target * Math.min(span, Math.max(0, daysBetween(start, today)))) / span;
  return { kind: saved + 0.5 >= expected ? 'on-track' : 'behind', saved, left, perWeek, weeks };
}

/* ---------------------------------- Debts --------------------------------- */

export const paidSoFar = (d: Debt) => d.payments.reduce((s, p) => s + p.amount, 0);
export const balanceOf = (d: Debt) => Math.max(0, d.amount - paidSoFar(d));
export const isSettled = (d: Debt) => balanceOf(d) === 0;

export type DueState = { kind: 'settled' } | { kind: 'no-date' } | { kind: 'late'; days: number } | { kind: 'due'; days: number };

export function dueState(d: Debt, today: string): DueState {
  if (isSettled(d)) return { kind: 'settled' };
  if (!d.due) return { kind: 'no-date' };
  const days = daysBetween(today, d.due);
  return days < 0 ? { kind: 'late', days: -days } : { kind: 'due', days };
}

export interface DebtTotals {
  owedToMe: number;
  iOwe: number;
  /** Outstanding amounts already past their due date. */
  lateToMe: number;
  lateByMe: number;
}

export function debtTotals(debts: Debt[], today: string): DebtTotals {
  const t: DebtTotals = { owedToMe: 0, iOwe: 0, lateToMe: 0, lateByMe: 0 };
  for (const d of debts) {
    const b = balanceOf(d);
    if (!b) continue;
    const late = dueState(d, today).kind === 'late';
    if (d.dir === 'owed-to-me') {
      t.owedToMe += b;
      if (late) t.lateToMe += b;
    } else {
      t.iOwe += b;
      if (late) t.lateByMe += b;
    }
  }
  return t;
}

/** Outstanding debts, the ones due soonest (or longest late) first; undated ones last. */
export function openDebts(debts: Debt[], dir: DebtDir): Debt[] {
  return debts
    .filter((d) => d.dir === dir && !isSettled(d))
    .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.date.localeCompare(b.date));
}

/** Debts worth an alert: past due, or due in the next three days. */
export function debtsNeedingAttention(debts: Debt[], today: string): { debt: Debt; state: DueState }[] {
  const soon = addDays(today, 3);
  return debts
    .filter((d) => !isSettled(d) && d.due && d.due <= soon)
    .map((d) => ({ debt: d, state: dueState(d, today) }))
    .sort((a, b) => a.debt.due!.localeCompare(b.debt.due!));
}

/** What a payment of `amount` would leave, and whether it is more than is owed. */
export function checkPayment(d: Debt, amount: number): { ok: true; leaves: number } | { ok: false; reason: string } {
  if (!(amount > 0)) return { ok: false, reason: 'Enter the amount paid.' };
  const b = balanceOf(d);
  if (amount > b + 0.5) return { ok: false, reason: `Only ${naira(b)} is still owed.` };
  return { ok: true, leaves: Math.max(0, b - amount) };
}

/* ------------------------------- By the month ------------------------------ */

export interface MonthTotal {
  /** "YYYY-MM" */
  month: string;
  in: number;
  out: number;
  net: number;
}

/** The `n` calendar months that end with today's month, oldest first. */
export function lastMonths(today: string, n = 12): string[] {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7)) - 1;
  return Array.from({ length: n }, (_, k) => {
    const d = new Date(Date.UTC(y, m - (n - 1 - k), 1));
    return d.toISOString().slice(0, 7);
  });
}

/** First day of the oldest of those months. */
export const monthsStart = (today: string, n = 12) => `${lastMonths(today, n)[0]}-01`;

/** Money in and out for each month, from the same entries the Money overview lists. */
export function byMonth(lines: { date: string; dir: 'in' | 'out'; amount: number }[], months: string[]): MonthTotal[] {
  const at = new Map(months.map((m) => [m, { month: m, in: 0, out: 0, net: 0 }]));
  for (const l of lines) {
    const t = at.get(l.date.slice(0, 7));
    if (!t) continue;
    t[l.dir] += l.amount;
  }
  return months.map((m) => {
    const t = at.get(m)!;
    return { ...t, net: t.in - t.out };
  });
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthShort = (ym: string) => MONTH_SHORT[Number(ym.slice(5, 7)) - 1];
export const monthLong = (ym: string) => `${MONTH_LONG[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
