import type { Rung } from '../lib/batch';
import { naira } from '../lib/number';

const NAME: Record<Rung['id'], string> = { cost: 'Your last price', offer: 'Offer today', next: 'Next week, at least' };

/** The prices from highest to lowest, so where the offer stands is the answer. */
export function Ladder({ rungs }: { rungs: Rung[] }) {
  return (
    <ol className="mt-4" aria-label="Prices for one bird, highest first">
      {rungs.map((r) => (
        <li key={r.id} className={`flex min-h-11 items-center justify-between gap-3 px-3 py-2 ${r.id === 'offer' ? 'rounded-field bg-indigo-tint font-medium' : ''}`}>
          <span>{NAME[r.id]}</span>
          <span className="num text-lead">{naira(r.price)}</span>
        </li>
      ))}
    </ol>
  );
}
