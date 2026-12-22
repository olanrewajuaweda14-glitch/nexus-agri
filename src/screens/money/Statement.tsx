import { useMemo } from 'react';
import { Printer } from '../../components/icons';
import type { Farm } from '../../lib/types';
import { allRecords } from '../../lib/records';
import { useHub } from '../../lib/hub';
import { localToday, shortDate } from '../../lib/dates';
import { naira } from '../../lib/format';
import { balanceOf, monthLong } from '../../lib/moni';
import { buildStatement, statementHtml } from '../../lib/statement';
import { openPrint } from '../../lib/printPage';

/**
 * Twelve months of the farm's own records on one page, laid out for a bank, a
 * lender or a cooperative, and printable (or saved as a PDF from the print
 * dialog) without an account or a server.
 */
export function Statement({ farms }: { farms: Farm[] }) {
  const hub = useHub();
  const today = localToday();
  const s = useMemo(
    () =>
      buildStatement({
        farms, recordsOf: allRecords, groups: hub.groups, events: hub.events, ledger: hub.ledger, stock: hub.stock, moves: hub.moves,
        today, farmName: hub.profile.farmName, farmerName: hub.profile.farmerName, place: farms.find((f) => f.placeName)?.placeName ?? undefined,
        debts: hub.debts, savings: hub.savings,
      }),
    [farms, hub.groups, hub.events, hub.ledger, hub.stock, hub.moves, hub.profile, hub.debts, hub.savings, today],
  );
  const print = () => {
    if (!openPrint(`${s.farmName}: farm statement`, statementHtml(s, today))) alert('Allow pop-ups for this site to print the statement.');
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-title">Farm statement</h1>
          <p className="mt-1 max-w-prose text-ink-2">For a bank, a lender or your cooperative. Only what you recorded is counted.</p>
        </div>
        <button type="button" className="btn btn-primary press" onClick={print}>
          <Printer className="h-4 w-4" aria-hidden /> Print or save as PDF
        </button>
      </header>

      <article className="space-y-6 rounded-card border border-line bg-paper p-4 sm:p-6" aria-label="Statement">
        <div>
          <h2 className="text-heading">{s.farmName}</h2>
          <p className="text-ink-2">
            {monthLong(s.months[0].month)} to {monthLong(s.months[s.months.length - 1].month)}
            {s.farmerName ? `. ${s.farmerName}` : ''}{s.place ? `, ${s.place}` : ''}
          </p>
          {!hub.profile.farmName && <p className="mt-1 text-label text-warning">Add your farm's name in the menu so it prints on the statement.</p>}
        </div>

        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Figure label="Money in" value={naira(s.totals.in)} />
          <Figure label="Money out" value={naira(s.totals.out)} />
          <Figure label={s.totals.net >= 0 ? 'Ahead by' : 'Behind by'} value={naira(Math.abs(s.totals.net))} danger={s.totals.net < 0} />
          <Figure label="Months with records" value={`${s.activeMonths} of 12`} />
        </dl>

        <Table caption="By month" head={['Month', 'In', 'Out', 'Ahead or behind']}>
          {s.months.map((m) => (
            <tr key={m.month}>
              <th scope="row" className="py-2 pr-3 text-left font-normal">{monthLong(m.month)}</th>
              <td className="num py-2 pl-3 text-right">{naira(m.in)}</td>
              <td className="num py-2 pl-3 text-right">{naira(m.out)}</td>
              <td className={`num py-2 pl-3 text-right ${m.net < 0 ? 'text-danger' : ''}`}>{m.net < 0 ? '−' : ''}{naira(Math.abs(m.net))}</td>
            </tr>
          ))}
        </Table>

        {s.parts.length > 0 && (
          <Table caption="By part of the farm" head={['Part', 'In', 'Out', 'Ahead or behind']}>
            {s.parts.map((p) => (
              <tr key={p.id}>
                <th scope="row" className="py-2 pr-3 text-left font-normal">{p.name}</th>
                <td className="num py-2 pl-3 text-right">{naira(p.in)}</td>
                <td className="num py-2 pl-3 text-right">{naira(p.out)}</td>
                <td className={`num py-2 pl-3 text-right ${p.net < 0 ? 'text-danger' : ''}`}>{p.net < 0 ? '−' : ''}{naira(Math.abs(p.net))}</td>
              </tr>
            ))}
          </Table>
        )}

        <section className="space-y-2" aria-labelledby="st-owed">
          <h3 id="st-owed" className="font-medium">Money owed</h3>
          <p className="text-ink-2">
            Owed to the farm: <b className="num text-ink">{naira(s.owed.owedToMe)}</b>. Owed by the farm: <b className="num text-ink">{naira(s.owed.iOwe)}</b>. Not counted above until paid.
          </p>
          {[...s.owedToMe.map((d) => ({ d, to: true })), ...s.iOwe.map((d) => ({ d, to: false }))].length > 0 && (
            <ul className="divide-y divide-line-2 rounded-field border border-line-2 text-label">
              {[...s.owedToMe.map((d) => ({ d, to: true })), ...s.iOwe.map((d) => ({ d, to: false }))].map(({ d, to }) => (
                <li key={d.id} className="flex items-baseline gap-3 px-3 py-2">
                  <span className="min-w-0 flex-1 truncate">{to ? `${d.who} owes the farm` : `The farm owes ${d.who}`}: {d.what}</span>
                  <span className="shrink-0 text-ink-2">{d.due ? `due ${shortDate(d.due)}` : ''}</span>
                  <span className="num shrink-0">{naira(balanceOf(d))}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {s.savings.length > 0 && (
          <section className="space-y-2" aria-labelledby="st-save">
            <h3 id="st-save" className="font-medium">Savings</h3>
            <ul className="divide-y divide-line-2 rounded-field border border-line-2 text-label">
              {s.savings.map((g) => (
                <li key={g.name + g.by} className="flex items-baseline gap-3 px-3 py-2">
                  <span className="min-w-0 flex-1 truncate">{g.name}</span>
                  <span className="num shrink-0">{naira(g.saved)} of {naira(g.target)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </div>
  );
}

function Figure({ label, value, danger = false }: { label: string; value: string; danger?: boolean }) {
  return (
    <div>
      <dt className="stat-label">{label}</dt>
      <dd className={`num text-lead font-medium ${danger ? 'text-danger' : ''}`}>{value}</dd>
    </div>
  );
}

function Table({ caption, head, children }: { caption: string; head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] text-label">
        <caption className="mb-1 text-left font-medium text-body">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-ink-2">
            {head.map((h, i) => (
              <th key={h} scope="col" className={`py-2 font-medium ${i ? 'pl-3 text-right' : 'pr-3 text-left'}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line-2">{children}</tbody>
      </table>
    </div>
  );
}
