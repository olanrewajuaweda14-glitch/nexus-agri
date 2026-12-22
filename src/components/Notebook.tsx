import { useId } from 'preact/hooks';
import { birdsLeft, spent, toCover, type Batch, type Field, type Result } from '../lib/batch';
import { count, naira } from '../lib/number';
import { NumberField } from './NumberField';

function Sum({ label, note, value }: { label: string; note?: string; value: string }) {
  return (
    <div className={`row row-sum ${note ? 'text-lead' : ''}`}>
      <span className="text-label">
        {label}
        {note && <span className="block font-normal text-ink-3">{note}</span>}
      </span>
      <span className="num pr-3 text-right">{value}</span>
    </div>
  );
}

export function Notebook({ batch, result, set }: { batch: Batch; result: Result; set: (f: Field, n: number | null) => void }) {
  const errorId = useId();
  const tooMany = result.kind === 'too-many';
  const left = birdsLeft(batch);
  const hasMoney = batch.chicks != null || batch.feed != null || batch.other != null;
  const bird = { invalid: tooMany, describedBy: tooMany ? errorId : undefined };

  return (
    <section className="card p-4" aria-labelledby="notebook">
      <h2 id="notebook" className="text-heading">
        From your notebook
      </h2>

      <h3 className="mt-4 font-medium">Birds</h3>
      <div>
        <NumberField label="Chicks you bought" value={batch.bought} onChange={(n) => set('bought', n)} {...bird} />
        <NumberField label="Died" value={batch.died} onChange={(n) => set('died', n)} {...bird} />
        <NumberField label="Sold already" value={batch.sold} onChange={(n) => set('sold', n)} {...bird} />
        {left != null && left >= 0 && <Sum label="Birds left" value={count(left)} />}
      </div>
      {tooMany && (
        <p id={errorId} role="alert" className="mt-1 text-label text-danger">
          Died and sold come to more than you bought. Check the three numbers.
        </p>
      )}

      <h3 className="mt-6 font-medium">Money</h3>
      <div>
        <NumberField label="Chicks" money value={batch.chicks} onChange={(n) => set('chicks', n)} />
        <NumberField label="Feed so far" money value={batch.feed} onChange={(n) => set('feed', n)} />
        <NumberField label="Everything else" hint="Drugs, sawdust, transport" money value={batch.other} onChange={(n) => set('other', n)} />
        {hasMoney && <Sum label="Spent" value={naira(spent(batch))} />}
        {!!batch.sold && (
          <>
            <NumberField label="Received for birds sold" money value={batch.received} onChange={(n) => set('received', n)} />
            {hasMoney && batch.received != null && <Sum label="Still to get back" value={naira(toCover(batch))} />}
          </>
        )}
        {result.kind === 'price' && result.lastPrice > 0 && (
          <Sum label="Your last price" note={result.left === 1 ? 'for the 1 bird left' : `shared over ${count(result.left)} birds`} value={naira(result.lastPrice)} />
        )}
      </div>
    </section>
  );
}
