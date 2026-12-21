/**
 * The farm statement: twelve months of the farm's own records on one page,
 * for a bank, a lender or a cooperative. It adds up only what was recorded;
 * debts and savings are listed beside the books, never mixed into them.
 */
import { farmEntries, farmMoney, type Part } from './ledger';
import { balanceOf, byMonth, debtTotals, lastMonths, monthLong, monthsStart, openDebts, savedSoFar, type Debt, type DebtTotals, type MonthTotal, type SavingsGoal } from './moni';
import { naira } from './format';
import { esc } from './printPage';
import { shortDate } from './dates';

export interface Statement {
  farmName: string;
  farmerName?: string;
  place?: string;
  from: string;
  to: string;
  months: MonthTotal[];
  totals: { in: number; out: number; net: number };
  parts: Part[];
  owed: DebtTotals;
  owedToMe: Debt[];
  iOwe: Debt[];
  savings: { name: string; target: number; saved: number; by: string }[];
  /** Months with at least one entry: a lender reads twelve empty months differently from twelve busy ones. */
  activeMonths: number;
}

type Books = Omit<Parameters<typeof farmMoney>[0], 'from' | 'to'>;

export function buildStatement(opts: Books & {
  today: string;
  farmName?: string;
  farmerName?: string;
  place?: string;
  debts: Debt[];
  savings: SavingsGoal[];
}): Statement {
  const from = monthsStart(opts.today);
  const input = { ...opts, from, to: opts.today };
  const m = farmMoney(input);
  const months = byMonth(farmEntries(input), lastMonths(opts.today));
  return {
    farmName: opts.farmName || 'My farm',
    farmerName: opts.farmerName,
    place: opts.place,
    from,
    to: opts.today,
    months,
    totals: { in: m.in, out: m.out, net: m.net },
    parts: m.parts,
    owed: debtTotals(opts.debts, opts.today),
    owedToMe: openDebts(opts.debts, 'owed-to-me'),
    iOwe: openDebts(opts.debts, 'i-owe'),
    savings: opts.savings.map((g) => ({ name: g.name, target: g.target, saved: savedSoFar(g), by: g.by })),
    activeMonths: months.filter((x) => x.in || x.out).length,
  };
}

const money = (n: number) => `${n < 0 ? '−' : ''}${naira(Math.abs(n))}`;
const fullDate = (d: string) => `${shortDate(d)} ${d.slice(0, 4)}`;

/** The statement as a printable page body (see printPage.openPrint). */
export function statementHtml(s: Statement, printedOn: string): string {
  const who = [s.farmerName, s.place].filter(Boolean).map((x) => esc(x!)).join(', ');
  const monthRows = s.months.map((m) => `<tr><td>${monthLong(m.month)}</td><td class="n">${naira(m.in)}</td><td class="n">${naira(m.out)}</td><td class="n${m.net < 0 ? ' neg' : ''}">${money(m.net)}</td></tr>`).join('');
  const partRows = s.parts.map((p) => `<tr><td>${esc(p.name)}</td><td class="n">${naira(p.in)}</td><td class="n">${naira(p.out)}</td><td class="n${p.net < 0 ? ' neg' : ''}">${money(p.net)}</td></tr>`).join('');
  const debtRows = (list: Debt[]) =>
    list.map((d) => `<tr><td>${esc(d.who)}</td><td>${esc(d.what)}</td><td>${d.due ? fullDate(d.due) : '–'}</td><td class="n">${naira(balanceOf(d))}</td></tr>`).join('');
  const saveRows = s.savings.map((g) => `<tr><td>${esc(g.name)}</td><td>${fullDate(g.by)}</td><td class="n">${naira(g.saved)}</td><td class="n">${naira(g.target)}</td></tr>`).join('');
  return [
    `<h1>${esc(s.farmName)}</h1>`,
    `<p>Farm statement, ${monthLong(s.months[0].month)} to ${monthLong(s.months[s.months.length - 1].month)}${who ? `. ${who}` : ''}</p>`,
    `<div class="sum"><div>Money in<b>${naira(s.totals.in)}</b></div><div>Money out<b>${naira(s.totals.out)}</b></div><div>${s.totals.net >= 0 ? 'Ahead by' : 'Behind by'}<b>${naira(Math.abs(s.totals.net))}</b></div><div>Months with records<b>${s.activeMonths} of 12</b></div></div>`,
    `<h2>By month</h2><table><thead><tr><th>Month</th><th class="n">In</th><th class="n">Out</th><th class="n">Ahead or behind</th></tr></thead><tbody>${monthRows}</tbody>`,
    `<tfoot><tr><td>Total</td><td class="n">${naira(s.totals.in)}</td><td class="n">${naira(s.totals.out)}</td><td class="n${s.totals.net < 0 ? ' neg' : ''}">${money(s.totals.net)}</td></tr></tfoot></table>`,
    s.parts.length ? `<h2>By part of the farm</h2><table><thead><tr><th>Part</th><th class="n">In</th><th class="n">Out</th><th class="n">Ahead or behind</th></tr></thead><tbody>${partRows}</tbody></table>` : '',
    `<h2>Money owed</h2><p>Owed to the farm: ${naira(s.owed.owedToMe)}. Owed by the farm: ${naira(s.owed.iOwe)}. Not counted above until paid.</p>`,
    s.owedToMe.length ? `<table><thead><tr><th>Owed to the farm by</th><th>For</th><th>Due</th><th class="n">Still owed</th></tr></thead><tbody>${debtRows(s.owedToMe)}</tbody></table>` : '',
    s.iOwe.length ? `<table><thead><tr><th>Owed by the farm to</th><th>For</th><th>Due</th><th class="n">Still owed</th></tr></thead><tbody>${debtRows(s.iOwe)}</tbody></table>` : '',
    s.savings.length ? `<h2>Savings</h2><table><thead><tr><th>Goal</th><th>Needed by</th><th class="n">Saved</th><th class="n">Target</th></tr></thead><tbody>${saveRows}</tbody></table>` : '',
    `<footer>Printed ${fullDate(printedOn)} from Nexus Agri. Figures are the farm's own records; nothing is estimated.</footer>`,
  ].join('\n');
}
