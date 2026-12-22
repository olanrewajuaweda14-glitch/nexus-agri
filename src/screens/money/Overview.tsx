import { useMemo, useState } from 'react';
import { ArrowRight, Coins, HandCoins, PiggyBank, Printer } from '../../components/icons';
import type { Farm } from '../../lib/types';
import { allRecords } from '../../lib/records';
import { farmEntries, farmMoney, PERIODS, periodStart, type Period } from '../../lib/ledger';
import { byMonth, debtTotals, lastMonths, monthsStart, savedSoFar } from '../../lib/moni';
import { localToday, shortDate } from '../../lib/dates';
import { naira } from '../../lib/format';
import { useHub } from '../../lib/hub';
import { useNav } from '../../lib/nav';
import { Segmented } from '../../components/ui';
import { MonthChart } from '../../components/MonthChart';

/**
 * The whole farm's money: what came in, what went out, month by month, which
 * part of the farm pays its way and where the money goes. Only recorded
 * entries count; debts and savings are shown beside the books, not in them.
 */
export function MoneyOverview({ farms }: { farms: Farm[] }) {
  const hub = useHub();
  const nav = useNav();
  const today = localToday();
  const [period, setPeriod] = useState<Period>('year');
  const [all, setAll] = useState(false);
  const base = useMemo(
    () => ({ farms, recordsOf: allRecords, groups: hub.groups, events: hub.events, ledger: hub.ledger, stock: hub.stock, moves: hub.moves }),
    [farms, hub.groups, hub.events, hub.ledger, hub.stock, hub.moves],
  );
  const input = useMemo(() => ({ ...base, from: periodStart(period, today), to: today }), [base, period, today]);
  const m = useMemo(() => farmMoney(input), [input]);
  const lines = useMemo(() => farmEntries(input), [input]);
  const months = useMemo(() => byMonth(farmEntries({ ...base, from: monthsStart(today), to: today }), lastMonths(today)), [base, today]);
  const owed = debtTotals(hub.debts, today);
  const saved = hub.savings.reduce((s, g) => s + savedSoFar(g), 0);
  const max = Math.max(1, ...m.parts.map((p) => Math.max(p.in, p.out)));
  const shown = all ? lines : lines.slice(0, 8);
  const ahead = m.net >= 0;

  return (
    <div className="space-y-10">
      <div className="space-y-5">
        <header>
          <h1 className="text-title">Money</h1>
          <p className="mt-1 max-w-prose text-ink-2">From what you recorded. Nothing here is estimated.</p>
        </header>
        <Segmented wrap label="Period" value={period} onChange={setPeriod} options={PERIODS} />
        <dl className="grid grid-cols-3 gap-3">
          <div>
            <dt className="stat-label">Money in</dt>
            <dd className="num text-heading text-leaf sm:text-figure">{naira(m.in, true)}</dd>
          </div>
          <div>
            <dt className="stat-label">Money out</dt>
            <dd className="num text-heading sm:text-figure">{naira(m.out, true)}</dd>
          </div>
          <div>
            <dt className="stat-label">{ahead ? 'Ahead by' : 'Behind by'}</dt>
            <dd className={`num text-heading sm:text-figure ${ahead ? 'text-leaf' : 'text-danger'}`}>{naira(Math.abs(m.net), true)}</dd>
          </div>
        </dl>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary press" onClick={() => nav.record('spent')}>
            <Coins className="h-4 w-4" aria-hidden /> Money spent
          </button>
          <button type="button" className="btn btn-secondary press" onClick={() => nav.record('received')}>
            <HandCoins className="h-4 w-4" aria-hidden /> Money received
          </button>
          <button type="button" className="btn btn-quiet press" onClick={() => nav.go('statement')}>
            <Printer className="h-4 w-4" aria-hidden /> Farm statement
          </button>
        </div>
      </div>

      {/* Beside the books: what is owed and what is put aside. */}
      <ul className="grid gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-3" aria-label="Owed and saved">
        <MoniTile label="Owed to you" value={owed.owedToMe} note={owed.lateToMe ? `${naira(owed.lateToMe, true)} of it is late` : 'Sales not yet paid for'} tone={owed.lateToMe ? 'warning' : undefined} onOpen={() => nav.go('owed')} />
        <MoniTile label="You owe" value={owed.iOwe} note={owed.lateByMe ? `${naira(owed.lateByMe, true)} of it is late` : 'Bought on credit'} tone={owed.lateByMe ? 'danger' : undefined} onOpen={() => nav.go('owed')} />
        <MoniTile label="Saved" value={saved} note={hub.savings.length ? `Towards ${hub.savings.length} goal${hub.savings.length === 1 ? '' : 's'}` : 'Set a goal for next season'} onOpen={() => nav.go('savings')} icon />
      </ul>

      <MonthChart months={months} />

      {m.parts.length === 0 ? (
        <p className="rounded-card border border-line bg-paper p-5 text-lead">
          Nothing recorded for {PERIODS.find((p) => p.value === period)!.label.toLowerCase()}. Use Record to write down what you spend and sell; it adds up here by field and by animal group.
        </p>
      ) : (
        <>
          <section className="space-y-3" aria-labelledby="parts-h">
            <h2 id="parts-h" className="text-heading">Which part of the farm pays</h2>
            <ul className="divide-y divide-line-2 rounded-card border border-line bg-paper" aria-label="Money by part of the farm">
              {m.parts.map((p) => (
                <li key={p.id} className="space-y-2 px-4 py-3.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate font-medium">{p.name}</span>
                    <span className={`num shrink-0 font-medium ${p.net >= 0 ? 'text-leaf' : 'text-danger'}`}>{p.net >= 0 ? '+' : '−'}{naira(Math.abs(p.net), true)}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-0.5" aria-hidden>
                    <div className="flex h-2.5 justify-end rounded-l-full bg-line-2">
                      <div className="h-full rounded-l-full bg-chart-out" style={{ width: `${(p.out / max) * 100}%` }} />
                    </div>
                    <div className="flex h-2.5 rounded-r-full bg-line-2">
                      <div className="h-full rounded-r-full bg-chart-in" style={{ width: `${(p.in / max) * 100}%` }} />
                    </div>
                  </div>
                  <div className="flex justify-between text-caption text-ink-2">
                    <span>Out {naira(p.out, true)}</span>
                    <span>In {naira(p.in, true)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {m.costs.length > 0 && (
            <section className="space-y-3" aria-labelledby="costs-h">
              <h2 id="costs-h" className="text-heading">Where the money goes</h2>
              <ul className="space-y-3 rounded-card border border-line bg-paper p-4" aria-label="Spending by kind">
                {m.costs.map((c) => (
                  <li key={c.id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span>{c.label}</span>
                      <span className="num shrink-0 font-medium">
                        {naira(c.amount, true)} <span className="font-normal text-ink-2">{Math.round(c.share * 100)}%</span>
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-line-2" aria-hidden>
                      <div className="h-full rounded-full bg-soil" style={{ width: `${Math.max(2, c.share * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="space-y-3" aria-labelledby="lines-h">
            <h2 id="lines-h" className="text-heading">Latest entries</h2>
            {/* The record book: what was written down, in biro. */}
            <ul className="ruled overflow-hidden" aria-label="Latest money entries">
              {shown.map((l) => (
                <li key={l.key} className="ruled-row pr-3">
                  <span className="ruled-date">{shortDate(l.date)}</span>
                  <span className="min-w-0 flex-1 truncate">
                    <span>{l.label}</span>
                    <span className="text-caption text-ink-3"> · {l.part}</span>
                  </span>
                  <span className={`num shrink-0 ${l.dir === 'in' ? 'text-leaf' : 'text-ink'}`}>{l.dir === 'in' ? '+' : '−'}{naira(l.amount)}</span>
                </li>
              ))}
            </ul>
            {lines.length > shown.length && (
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => setAll(true)}>
                Show all {lines.length} entries
              </button>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function MoniTile({ label, value, note, tone, onOpen, icon = false }: { label: string; value: number; note: string; tone?: 'warning' | 'danger'; onOpen: () => void; icon?: boolean }) {
  return (
    <li className="bg-paper">
      <button type="button" onClick={onOpen} className="group flex h-full w-full items-start gap-3 p-4 text-left hover:bg-panel">
        <span className="min-w-0 flex-1">
          <span className="stat-label flex items-center gap-1.5">{icon && <PiggyBank className="h-4 w-4" aria-hidden />}{label}</span>
          <span className="num mt-1 block text-figure">{naira(value, true)}</span>
          <span className={`mt-0.5 block text-caption ${tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : 'text-ink-2'}`}>{note}</span>
        </span>
        <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-ink-3 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
      </button>
    </li>
  );
}
