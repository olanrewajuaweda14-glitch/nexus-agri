import { useState } from 'preact/hooks';
import { How } from './components/How';
import { Logo } from './components/Logo';
import { Notebook } from './components/Notebook';
import { Offer } from './components/Offer';
import { PriceBand } from './components/PriceBand';
import { EMPTY, EXAMPLE, FIELDS, result, type Batch, type Field } from './lib/batch';
import { loadBatch, saveBatch } from './lib/storage';

/** Shares the app and none of the numbers: a last price that reaches the buyer is no use. */
const invite = () => `https://wa.me/?text=${encodeURIComponent(`Selling broilers? This works out the least you can take for a bird, and whether another week of feed would pay: ${location.origin}`)}`;

export function App() {
  const [batch, setBatch] = useState<Batch>(loadBatch);
  const [example, setExample] = useState(false);
  const [cleared, setCleared] = useState<Batch | null>(null);
  const [saved, setSaved] = useState(true);
  const r = result(batch);
  // Settled when the page opens, so nothing moves while someone is typing. On a first
  // visit the answer appears just below the last number typed; on later visits a buyer is waiting.
  const [offerFirst, setOfferFirst] = useState(r.kind === 'price');

  const store = (b: Batch) => {
    setBatch(b);
    setSaved(saveBatch(b));
  };
  const set = (f: Field, n: number | null) => {
    const next = { ...batch, [f]: n };
    setCleared(null);
    if (example) setBatch(next);
    else store(next);
  };
  const showExample = () => {
    setExample(true);
    setBatch(EXAMPLE);
    setOfferFirst(true);
    setCleared(null);
  };
  const leaveExample = () => {
    setExample(false);
    setBatch(EMPTY);
    setOfferFirst(false);
  };
  const newBatch = () => {
    setCleared(batch);
    store(EMPTY);
    setOfferFirst(false);
    window.scrollTo(0, 0);
  };
  const undo = () => {
    if (!cleared) return;
    store(cleared);
    setOfferFirst(result(cleared).kind === 'price');
    setCleared(null);
  };

  const notebook = (
    <div key="notebook" className="lg:col-start-2 lg:row-span-3 lg:row-start-1">
      <Notebook batch={batch} result={r} set={set} />
    </div>
  );
  const offer = r.kind === 'price' && (
    <div key="offer" className="lg:col-start-1 lg:row-start-2">
      <Offer batch={batch} left={r.left} net={r.net} lastPrice={r.lastPrice} set={set} />
    </div>
  );
  const hasNumbers = FIELDS.some((f) => batch[f] != null);

  return (
    <div className="mx-auto max-w-[1040px] px-3 pb-16 lg:px-6">
      <header className="px-1 py-3 lg:py-5">
        <Logo />
      </header>
      <main className="grid gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-5">
        <div key="band" className="lg:col-start-1 lg:row-start-1">
          <PriceBand result={r} example={example} onExample={showExample} onClear={leaveExample} />
        </div>
        {offerFirst ? [offer, notebook] : [notebook, offer]}
        <div key="how" className="mt-5 lg:col-start-1 lg:row-start-3 lg:mt-0">
          <How />
        </div>
      </main>
      <footer className="mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line px-4 pt-4 text-label text-ink-2">
        <p>{saved ? 'Your numbers stay on this device.' : "This device isn't saving your numbers. They'll be gone when you close the page."}</p>
        <div className="-mx-2 flex flex-wrap gap-x-2">
          <a className="btn btn-quiet" href={invite()} target="_blank" rel="noreferrer">
            Send to another farmer
          </a>
          {hasNumbers && !example && (
            <button type="button" className="btn btn-quiet" onClick={newBatch}>
              Start a new batch
            </button>
          )}
        </div>
      </footer>
      {cleared && (
        <div className="motion-toast card fixed inset-x-3 bottom-3 mx-auto flex max-w-sm items-center justify-between gap-3 px-4 py-2 shadow-float" role="status">
          <p>Numbers cleared.</p>
          <button type="button" className="btn btn-quiet" onClick={undo}>
            Undo
          </button>
        </div>
      )}
    </div>
  );
}
