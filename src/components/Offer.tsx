import { ladder, profitAt, waitResult, type Batch, type Field } from '../lib/batch';
import { count, naira } from '../lib/number';
import { CheckCircle, Warning } from './icons';
import { Ladder } from './Ladder';
import { NumberField } from './NumberField';

function Verdict({ profit, left, offer }: { profit: number; left: number; offer: number }) {
  const total = Math.round(profit);
  const loss = total < 0;
  const Icon = loss ? Warning : CheckCircle;
  const selling = left === 1 ? `Selling it at ${naira(offer)}` : `Selling all ${count(left)} at ${naira(offer)}`;
  return (
    <div className={`mt-3 flex gap-3 rounded-field p-3 ${loss ? 'bg-danger-tint' : 'bg-leaf-tint'}`}>
      <Icon className={`mt-1 h-5 w-5 shrink-0 ${loss ? 'text-danger' : 'text-leaf'}`} />
      <div>
        <p className={`text-lead font-medium ${loss ? 'text-danger' : 'text-leaf'}`}>{loss ? 'This is below your cost.' : total === 0 ? 'This just covers your cost.' : 'This covers your cost.'}</p>
        {total !== 0 && (
          <p>
            {selling} {loss ? 'loses' : 'leaves you'} {naira(Math.abs(total))}.
          </p>
        )}
      </div>
    </div>
  );
}

export function Offer({ batch, left, net, lastPrice, set }: { batch: Batch; left: number; net: number; lastPrice: number; set: (f: Field, n: number | null) => void }) {
  const { offer, bagsPerWeek, bagPrice } = batch;
  const wait = offer != null && bagsPerWeek && bagPrice ? waitResult(offer, left, bagsPerWeek, bagPrice) : null;
  const profit = offer == null ? null : profitAt(offer, { left, net });

  return (
    <section className="card p-4" aria-labelledby="offer">
      <h2 id="offer" className="text-heading">
        What is the buyer offering?
      </h2>
      <div className="mt-2">
        <NumberField large label="Price for one bird" money value={offer} onChange={(n) => set('offer', n)} />
      </div>
      <div role="status">
        {offer != null && profit != null && (
          <>
            <Verdict profit={profit} left={left} offer={offer} />
            {lastPrice > 0 && <Ladder rungs={ladder(lastPrice, offer, wait?.nextWeek ?? null)} />}
          </>
        )}
      </div>

      {offer != null && (
        <>
          <h3 className="mt-6 text-heading">Or feed them one more week?</h3>
          <div className="mt-2">
            <NumberField label="Bags they finish in a week" fraction value={bagsPerWeek} onChange={(n) => set('bagsPerWeek', n)} />
            <NumberField label="Price of one bag" money value={bagPrice} onChange={(n) => set('bagPrice', n)} />
          </div>
          <div role="status">
            {wait && (
              <div className="mt-3 space-y-3">
                <p>
                  A week's feed costs {naira(wait.weekFeed)}. Waiting pays if you can get <strong>{naira(wait.nextWeek)} or more</strong> for {left === 1 ? 'the bird' : 'each bird'} next week.
                  {wait.ifOneDies != null && wait.ifOneDies >= 5 && ` If one bird dies that week, you'd need about ${naira(Math.round(wait.ifOneDies / 10) * 10)} more on ${left === 2 ? 'the other' : 'each of the rest'}.`}
                </p>
                {profit != null && Math.round(profit) < 0 && <p>The money you've spent is gone whether you sell today or wait. Weigh this offer against what you expect next week.</p>}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
