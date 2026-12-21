import { useEffect, useMemo, useState } from 'react';
import { Plus, X } from '../components/icons';
import type { Budget, Farm } from '../lib/types';
import { CROPS } from '../lib/crops';
import { economics, sensitivity } from '../lib/engine/economics';
import { naira } from '../lib/format';
import { KEYS, load, save } from '../lib/storage';
import { NumberInput, Section, Segmented, Stat } from '../components/ui';
import type { Insights } from '../lib/useInsights';
import { ShoppingView } from './money/ShoppingView';
import { RecordsView } from './money/RecordsView';
import { StoreView } from './money/StoreView';
import { MarketPrice, useMarketPrice } from '../components/MarketPrice';
import type { FieldMoneyView } from '../lib/nav';

interface Stored extends Budget {
  edited: boolean;
}

const fresh = (farm: Farm): Stored => ({ ...structuredClone(CROPS[farm.crop].exampleBudget), edited: false });

type View = FieldMoneyView;

const VIEWS: { value: View; label: string }[] = [
  { value: 'budget', label: 'Budget' },
  { value: 'shop', label: 'Buy list' },
  { value: 'records', label: 'Record book' },
  { value: 'store', label: 'Sell or store' },
];

/**
 * A field's money, under Fields → Money: the season's budget, what to buy,
 * the record book and whether to sell at harvest or store. The whole farm's
 * money is in the Money section.
 */
export function FieldMoneyScreen({ farm, ins, initialView }: { farm: Farm; ins: Insights; initialView?: View }) {
  const [view, setView] = useState<View>(initialView ?? 'budget');
  return (
    <div className="space-y-7">
      <Segmented wrap label="Field money" value={view} onChange={setView} options={VIEWS} />
      <FieldMoney key={`${farm.id}:${view}`} farm={farm} ins={ins} view={view} setView={setView} />
    </div>
  );
}

function FieldMoney({ farm, ins, view, setView }: { farm: Farm; ins: Insights; view: View; setView: (v: View) => void }) {
  const storageKey = KEYS.budget(`${farm.id}:${farm.crop}`);
  const [b, setB] = useState<Stored>(() => load(storageKey, fresh(farm)));
  useEffect(() => { setB(load(storageKey, fresh(farm))); }, [storageKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const market = useMarketPrice(farm.crop, farm.lat, farm.lng);
  const update = (patch: Partial<Stored>) => {
    const next = { ...b, ...patch, edited: true };
    setB(next);
    save(storageKey, next);
  };
  const reset = () => {
    const f = fresh(farm);
    setB(f);
    save(storageKey, f);
  };
  return (
    <div className="">
      {view === 'budget' && <BudgetView farm={farm} b={b} update={update} reset={reset} market={market} />}
      {view === 'shop' && <ShoppingView farm={farm} ins={ins} onRecord={() => setView('records')} />}
      {view === 'records' && <RecordsView farm={farm} budget={b} />}
      {view === 'store' && <StoreView farm={farm} budget={b} market={market} />}
    </div>
  );
}

function BudgetView({ farm, b, update, reset, market }: { farm: Farm; b: Stored; update: (p: Partial<Stored>) => void; reset: () => void; market: ReturnType<typeof useMarketPrice> }) {

  const e = useMemo(() => economics(b, farm.sizeHa), [b, farm.sizeHa]);
  const grid = useMemo(() => sensitivity(b, farm.sizeHa), [b, farm.sizeHa]);
  const steps = [-30, -15, 0, 15, 30];
  const crop = CROPS[farm.crop];
  const profitable = e.profit >= 0;

  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <h1 className="text-title ">
          {profitable ? 'Expected profit ' : 'Expected loss '}
          <span className={`num ${profitable ? 'text-field' : 'text-danger'}`}>{naira(Math.abs(e.profit), true)}</span>
        </h1>
        {!b.edited && (
          <p className="rounded-lg bg-warning-tint px-3 py-2 text-label">
            These are <b>example figures</b> to show how the sums work. Prices change by the month and by market — enter what you actually pay and what buyers near you offer.
          </p>
        )}
      </header>

      <div className="card grid grid-cols-2 gap-x-6 gap-y-6 p-4 sm:grid-cols-3">
        <Stat label="Total cost" value={e.totalCost} format={(n: number) => naira(n, true)} note={`${naira(e.costPerHa, true)} per ha`} />
        <Stat label="Revenue" value={e.revenue} format={(n: number) => naira(n, true)} note={`${(b.yieldTHa * farm.sizeHa).toFixed(1)} t × ${naira(b.pricePerTon, true)}`} />
        <Stat label="Margin" value={e.marginPct != null ? Math.round(e.marginPct) : '–'} unit="%" tone={profitable ? 'field' : 'danger'} note="profit ÷ revenue" />
        <Stat label="Break-even yield" value={e.breakEvenYield ?? '–'} decimals={2} unit="t/ha" note={e.breakEvenYield != null ? `${Math.round((e.breakEvenYield / Math.max(b.yieldTHa, 0.01)) * 100)}% of your expected yield` : undefined} />
        <Stat label="Break-even price" value={e.breakEvenPrice ?? '–'} format={(n: number) => naira(n, true)} unit="/t" note={e.breakEvenPrice != null ? `₦${Math.round(e.breakEvenPrice / 1000)} per kg` : undefined} />
        <Stat label="Return per ₦1" value={e.returnPerNaira ?? '–'} decimals={2} note="revenue ÷ cost" />
      </div>

      <Section title="Market price near you" id="market">
        <MarketPrice state={market} cropName={crop.name} onUse={(p) => update({ pricePerTon: p })} usedPrice={b.pricePerTon} />
      </Section>

      <Section title="Your numbers" id="inputs">
        <div className="card divide-y divide-line-2">
          <div className="grid grid-cols-2 gap-3 p-4">
            <NumField label="Expected yield" unit="t/ha" value={b.yieldTHa} step={0.1} onChange={(v) => update({ yieldTHa: v })} />
            <NumField label="Selling price" unit="₦ per tonne" value={b.pricePerTon} step={5000} onChange={(v) => update({ pricePerTon: v })} />
          </div>
          <div className="p-4">
            <h3 className="mb-2 text-label font-medium">Costs per hectare</h3>
            <CostBar b={b} />
            <ul className="mt-3 space-y-2">
              {b.costs.map((c, i) => (
                <li key={c.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 sm:grid-cols-[1fr_9rem_auto]">
                  <input
                    aria-label="Cost item"
                    className="field min-w-0 py-2"
                    value={c.label}
                    onChange={(ev) => update({ costs: b.costs.map((x, j) => (j === i ? { ...x, label: ev.target.value } : x)) })}
                  />
                  <div className="relative w-32 sm:w-36">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3">₦</span>
                    <NumberInput
                      aria-label={`${c.label} amount`}
                      className="field num py-2 pl-7 text-right"
                      grouped
                      value={c.amount}
                      onChange={(n) => update({ costs: b.costs.map((x, j) => (j === i ? { ...x, amount: n } : x)) })}
                    />
                  </div>
                  <button type="button" aria-label={`Remove ${c.label}`} className="rounded-full p-2 text-ink-3 hover:bg-panel hover:text-danger" onClick={() => update({ costs: b.costs.filter((_, j) => j !== i) })}>
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-secondary px-3 py-1.5 text-label" onClick={() => update({ costs: [...b.costs, { id: `c${Date.now()}`, label: 'Other', amount: 0 }] })}>
                <Plus className="h-4 w-4" /> Add cost
              </button>
              {b.edited && (
                <button type="button" className="btn px-3 py-1.5 text-label text-ink-3 hover:text-ink" onClick={reset}>
                  Reset to example
                </button>
              )}
            </div>
          </div>
        </div>
      </Section>

      <Section title="What if yield or price moves?" id="sensitivity" aside={`profit for ${farm.sizeHa} ha`}>
        <div className="card overflow-x-auto p-4">
          <table className="w-full min-w-[440px] border-separate border-spacing-1 text-center text-label">
            <thead>
              <tr>
                <th className="stat-label text-left font-normal">Yield ↓ / Price →</th>
                {steps.map((s) => (
                  <th key={s} scope="col" className="stat-label font-normal">{s > 0 ? `+${s}` : s}%</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.map((row, i) => (
                <tr key={i}>
                  <th scope="row" className="stat-label text-left font-normal">
                    {steps[i] > 0 ? `+${steps[i]}` : steps[i]}% <span className="normal-case tracking-normal text-ink-3">({(b.yieldTHa * (1 + steps[i] / 100)).toFixed(1)} t)</span>
                  </th>
                  {row.map((p, j) => (
                    <td key={j} className={`num rounded-md px-1 py-2 text-caption ${i === 2 && j === 2 ? 'ring-2 ring-ink' : ''}`} style={{ background: heat(p, e.totalCost) }}>
                      {naira(p, true)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-label text-ink-2">
            A dry spell at flowering can easily cost 30% of yield, and harvest-time prices often sit 15–30% below lean-season prices. If the bottom-left corner is a loss, the plan carries real risk — storing grain to sell later or locking in an off-taker price narrows it.
          </p>
        </div>
      </Section>
    </div>
  );
}

function heat(profit: number, cost: number) {
  const t = Math.max(-1, Math.min(1, profit / Math.max(cost, 1)));
  return t >= 0 ? `color-mix(in srgb, var(--color-field) ${Math.round(8 + t * 40)}%, var(--color-paper))` : `color-mix(in srgb, var(--color-danger) ${Math.round(8 + -t * 45)}%, var(--color-paper))`;
}

/** Where the money per hectare goes, biggest cost first, in one colour. */
function CostBar({ b }: { b: Budget }) {
  const items = b.costs.filter((c) => c.amount > 0).sort((x, y) => y.amount - x.amount);
  const total = items.reduce((s, c) => s + c.amount, 0);
  if (!total) return null;
  const top = items[0].amount;
  return (
    <ul className="space-y-1.5" aria-label="Biggest costs">
      {items.slice(0, 5).map((c) => (
        <li key={c.id} className="grid grid-cols-[7rem_1fr_2.75rem] items-center gap-2 text-caption sm:grid-cols-[10rem_1fr_3rem]">
          <span className="truncate text-ink-2">{c.label}</span>
          <span className="h-2 rounded-full bg-line-2">
            <span className="block h-full rounded-full bg-soil" style={{ width: `${(c.amount / top) * 100}%` }} />
          </span>
          <span className="num text-right text-ink">{Math.round((c.amount / total) * 100)}%</span>
        </li>
      ))}
    </ul>
  );
}

function NumField({ label, unit, value, step, onChange }: { label: string; unit: string; value: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="text-label">
      <span className="mb-1 block text-ink-2">{label} <span className="text-ink-3">({unit})</span></span>
      <NumberInput className="field num" grouped={step >= 1000} value={value} onChange={onChange} />
    </label>
  );
}
