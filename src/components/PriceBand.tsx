import type { Missing, Result } from '../lib/batch';
import { count, naira } from '../lib/number';

const MISSING: Record<Missing, string> = {
  bought: 'chicks you bought',
  chicks: 'what the chicks cost',
  feed: 'feed so far',
  received: 'money received for birds sold',
};

/** "a", "a and b", "a, b and c". */
export const list = (items: string[]) => (items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

const birds = (n: number) => (n === 1 ? '1 bird' : `${count(n)} birds`);

export function PriceBand({ result, example, onExample, onClear }: { result: Result; example: boolean; onExample: () => void; onClear: () => void }) {
  return (
    <section className="band flex min-h-64 flex-col justify-center px-5 py-6" aria-label="Your last price">
      <div role="status">{body(result)}</div>
      {result.kind === 'empty' && (
        <div className="mt-5">
          <button type="button" className="btn btn-gold" onClick={onExample}>
            See an example
          </button>
        </div>
      )}
      {example && (
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
          <p className="text-label text-on-indigo-2">This is an example, not your farm.</p>
          <button type="button" className="btn btn-gold" onClick={onClear}>
            Clear and use my numbers
          </button>
        </div>
      )}
    </section>
  );
}

function body(r: Result) {
  if (r.kind === 'price') {
    const covered = r.lastPrice === 0;
    const price = covered ? 'Covered' : naira(r.lastPrice);
    return (
      <>
        <h1 className="text-lead">Your last price</h1>
        {/* Past ₦99,999 a bird the full size no longer fits a small phone. */}
        <p className={`num mt-1 text-gold ${price.length > 7 ? 'text-title' : 'text-numeral'}`}>{price}</p>
        <p className="mt-2 text-on-indigo-2">
          {covered
            ? `You've got back all you spent. Whatever the ${birds(r.left)} left ${r.left === 1 ? 'brings' : 'bring'} in is profit.`
            : r.left === 1
              ? 'for the 1 bird you have left'
              : `a bird, for the ${count(r.left)} you have left`}
        </p>
      </>
    );
  }
  if (r.kind === 'sold-out') {
    return (
      <>
        <h1 className="text-title">{r.profit === 0 ? 'This batch broke even.' : `This batch ${r.profit > 0 ? 'made' : 'lost'} ${naira(Math.abs(r.profit))}.`}</h1>
        <p className="mt-3 text-on-indigo-2">
          {r.sold === 0 ? (r.died === 1 ? 'The only bird died.' : `All ${birds(r.died)} died.`) : `From ${birds(r.sold)} sold${r.died ? ` and ${count(r.died)} that died` : ''}.`}
        </p>
      </>
    );
  }
  return (
    <>
      <h1 className="max-w-[20ch] text-title">What's the least you can take for a bird?</h1>
      <p className="mt-3 max-w-[46ch] text-on-indigo-2">
        {r.kind === 'missing'
          ? `Still needed: ${list(r.missing.map((m) => MISSING[m]))}.`
          : r.kind === 'too-many'
            ? 'Check the bird numbers in your notebook below.'
            : "Copy a few totals from your notebook. You'll see the price that covers this batch, and whether another week of feed would pay."}
      </p>
    </>
  );
}
