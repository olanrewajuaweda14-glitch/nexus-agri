import { useId, useState } from 'react';
import type { MonthTotal } from '../lib/moni';
import { monthLong, monthShort } from '../lib/moni';
import { naira } from '../lib/format';

/**
 * Money in and out for each of the last 12 months: two thin columns a month,
 * green for in and tan for out (colours checked with the palette validator;
 * the tan is light, so the legend, the tooltip and the table carry the values
 * too). Hover or focus a month to read it.
 */
export function MonthChart({ months, title = 'Money in and out by month' }: { months: MonthTotal[]; title?: string }) {
  const [active, setActive] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const id = useId();
  const max = Math.max(1, ...months.map((m) => Math.max(m.in, m.out)));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, k) => k * step);
  const empty = months.every((m) => !m.in && !m.out);
  const a = active != null ? months[active] : null;

  return (
    <figure className="space-y-3" aria-labelledby={`${id}-t`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <figcaption id={`${id}-t`} className="text-heading">{title}</figcaption>
        <ul className="flex gap-4 text-label text-ink-2" aria-label="Legend">
          <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-chart-in" aria-hidden />Money in</li>
          <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-chart-out" aria-hidden />Money out</li>
        </ul>
      </div>

      <div className="relative rounded-card border border-line bg-paper px-3 pb-3 pt-4 sm:px-4">
        {empty && <p className="absolute inset-x-0 top-1/3 z-10 text-center text-ink-2">Nothing recorded in the last 12 months.</p>}
        <div className="flex gap-2">
          {/* y axis */}
          <div className="relative h-48 w-11 shrink-0 text-right text-caption text-ink-3 sm:h-56" aria-hidden>
            {ticks.map((t) => (
              <span key={t} className="num absolute right-0 -translate-y-1/2" style={{ bottom: `${(t / top) * 100}%` }}>
                {t === 0 ? '0' : naira(t, true).replace('₦', '')}
              </span>
            ))}
          </div>
          <div className="relative min-w-0 flex-1">
            {/* grid */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-48 sm:h-56" aria-hidden>
              {ticks.map((t) => (
                <span key={t} className={`absolute inset-x-0 h-px ${t === 0 ? 'bg-line' : 'bg-line-2'}`} style={{ bottom: `${(t / top) * 100}%` }} />
              ))}
            </div>
            <ol className="relative grid h-48 grid-cols-12 sm:h-56" aria-label={title} onMouseLeave={() => setActive(null)}>
              {months.map((m, i) => (
                <li key={m.month} className="relative flex h-full">
                  <button
                    type="button"
                    className={`flex h-full w-full items-end justify-center gap-0.5 rounded-sm outline-offset-0 ${active === i ? 'bg-panel' : ''}`}
                    onMouseEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                    onClick={() => setActive(active === i ? null : i)}
                    aria-label={`${monthLong(m.month)}: in ${naira(m.in)}, out ${naira(m.out)}`}
                  >
                    <span className="w-full max-w-3 rounded-t-[4px] bg-chart-in sm:max-w-4" style={{ height: `${(m.in / top) * 100}%` }} aria-hidden />
                    <span className="w-full max-w-3 rounded-t-[4px] bg-chart-out sm:max-w-4" style={{ height: `${(m.out / top) * 100}%` }} aria-hidden />
                  </button>
                </li>
              ))}
            </ol>
            <ol className="mt-1.5 grid grid-cols-12 text-center text-caption text-ink-3" aria-hidden>
              {months.map((m, i) => (
                <li key={m.month} className={active === i ? 'font-medium text-ink' : ''}>
                  <span className="sm:hidden">{monthShort(m.month).charAt(0)}</span>
                  <span className="hidden sm:inline">{monthShort(m.month)}</span>
                </li>
              ))}
            </ol>
            {a && (
              <div
                role="status"
                className="pointer-events-none absolute top-0 z-20 w-max min-w-36 -translate-x-1/2 rounded-field border border-line bg-paper px-3 py-2 text-label shadow-float"
                style={{ left: `clamp(4.5rem, ${((active! + 0.5) / 12) * 100}%, calc(100% - 4.5rem))` }}
              >
                <p className="font-medium text-ink">{monthLong(a.month)}</p>
                <p className="num mt-0.5 flex items-center gap-1.5 text-ink-2"><span className="h-2 w-2 rounded-sm bg-chart-in" aria-hidden />In <span className="ml-auto text-ink">{naira(a.in)}</span></p>
                <p className="num flex items-center gap-1.5 text-ink-2"><span className="h-2 w-2 rounded-sm bg-chart-out" aria-hidden />Out <span className="ml-auto text-ink">{naira(a.out)}</span></p>
                <p className={`num mt-0.5 border-t border-line-2 pt-0.5 ${a.net < 0 ? 'text-danger' : 'text-field'}`}>{a.net >= 0 ? 'Ahead ' : 'Behind '}{naira(Math.abs(a.net))}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <button type="button" className="btn btn-quiet btn-sm" aria-expanded={table} onClick={() => setTable((t) => !t)}>
        {table ? 'Hide the table' : 'Show as a table'}
      </button>
      {table && (
        <div className="overflow-x-auto rounded-card border border-line bg-paper">
          <table className="w-full text-label">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr className="border-b border-line text-left text-ink-2">
                <th scope="col" className="px-3 py-2 font-medium">Month</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">In</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Out</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Ahead or behind</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-2">
              {months.map((m) => (
                <tr key={m.month}>
                  <th scope="row" className="px-3 py-2 text-left font-normal">{monthLong(m.month)}</th>
                  <td className="num px-3 py-2 text-right">{naira(m.in)}</td>
                  <td className="num px-3 py-2 text-right">{naira(m.out)}</td>
                  <td className={`num px-3 py-2 text-right ${m.net < 0 ? 'text-danger' : ''}`}>{m.net < 0 ? '−' : ''}{naira(Math.abs(m.net))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}

/** A round step for the y axis: 1, 2 or 5 times a power of ten, about four lines. */
function niceStep(max: number) {
  const raw = max / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}
