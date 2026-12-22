import { useEffect, useId, useState, type ReactNode } from 'react';
import { Band } from '../components/Band';
import { ArrowLeft, CheckCircle, Warning } from '../components/icons';
import { NumberField } from '../components/NumberField';
import { Segmented } from '../components/ui';
import { localToday, shortDate } from '../lib/dates';
import { naira } from '../lib/format';
import { useHub } from '../lib/hub';
import {
  birdsLeft, count, EMPTY, EXAMPLE, FIELDS, groupFigures, ladder, LAST_PRICE_KEY, NO_DEAL, profitAt, readSaved, result, soldByHead, spent, toCover, waitResult, weekBags,
  type Batch, type Deal, type Field, type GroupFigures, type Missing, type Result, type Rung, type Saved,
} from '../lib/lastPrice';
import { headCount, SPECIES, withdrawals, type AnimalGroup } from '../lib/livestock';
import { useNav } from '../lib/nav';
import { load, save } from '../lib/storage';

/** What one is called, and several: "goat", "goats". */
interface Names { one: string; many: string }
const BIRDS: Names = { one: 'bird', many: 'birds' };
const some = (n: number, names: Names) => `${count(n)} ${n === 1 ? names.one : names.many}`;

/**
 * The least to take for one animal, for the moment a buyer names a price, and
 * whether another week of feed would pay. A group's own records fill it in;
 * birds the app doesn't keep are copied from the notebook. Words: copy/last-price.md.
 */
export function LastPrice({ openGroup }: { openGroup?: string }) {
  const hub = useHub();
  const nav = useNav();
  const groups = hub.groups.filter((g) => !g.closed && soldByHead(g) && headCount(g, hub.events[g.id] ?? [], localToday()) > 0);
  const [kept, setKept] = useState<Saved>(() => {
    const s = readSaved(load<unknown>(LAST_PRICE_KEY, null), hub.groups.map((g) => g.id));
    return openGroup ? { ...s, source: openGroup } : s;
  });
  useEffect(() => { save(LAST_PRICE_KEY, kept); }, [kept]);

  const chosen = kept.source === 'notebook' ? undefined : (groups.find((g) => g.id === kept.source) ?? groups.find((g) => g.species === 'broiler') ?? groups[0]);
  const from = hub.groups.find((g) => g.id === openGroup);

  return (
    <div className="space-y-6">
      <header>
        <button type="button" onClick={() => nav.go('animals', from && { groupId: from.id })} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-indigo">
          <ArrowLeft className="h-4 w-4" aria-hidden /> {from ? from.name : 'All animals'}
        </button>
        <h1 className="mt-2 text-title leading-tight">Last price</h1>
        <p className="mt-1 max-w-prose text-ink-2">The least you can take for one, before you bargain.</p>
      </header>

      {groups.length > 0 && (
        <Segmented
          wrap
          label="Which animals?"
          value={chosen?.id ?? 'notebook'}
          onChange={(source) => setKept({ ...kept, source })}
          options={[...groups.map((g) => ({ value: g.id, label: g.name })), { value: 'notebook', label: 'Birds not in the app' }]}
        />
      )}

      {chosen ? (
        <FromRecords key={chosen.id} group={chosen} deal={kept.deals[chosen.id] ?? NO_DEAL} setDeal={(d) => setKept({ ...kept, deals: { ...kept.deals, [chosen.id]: d } })} />
      ) : (
        <FromNotebook kept={kept.notebook} keep={(notebook) => setKept((k) => ({ ...k, source: 'notebook', notebook }))} />
      )}
    </div>
  );
}

/** Price on top, then the offer; the sums beside them on a wide screen. */
const GRID = 'grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] xl:grid-rows-[auto_auto_1fr] xl:gap-5';
const LEFT = 'xl:col-start-1';
const RIGHT = 'xl:col-start-2 xl:row-span-3 xl:row-start-1';

/* ------------------------------ From the records ------------------------------ */

function FromRecords({ group, deal, setDeal }: { group: AnimalGroup; deal: Deal; setDeal: (d: Deal) => void }) {
  const hub = useHub();
  const nav = useNav();
  const today = localToday();
  const events = hub.events[group.id] ?? [];
  const names = SPECIES[group.species];
  const f = groupFigures(group, events, hub.debts, today);
  const wait = withdrawals(events, today).filter((w) => w.meatUntil);
  const bags = weekBags(group, events, today);

  return (
    <div className={GRID}>
      <div className={`${LEFT} space-y-4`}>
        <Band as="section" aria-label="Your last price" className="flex min-h-56 flex-col justify-center px-5 py-6">
          <div role="status">
            {f.lastPrice == null ? (
              <>
                <h2 className="text-title">No costs recorded yet</h2>
                <p className="mt-3 max-w-[46ch] text-on-indigo-2">Record what {group.name} has cost you, and the price that covers it shows here.</p>
              </>
            ) : (
              <Price lastPrice={f.lastPrice} left={f.left} names={names} />
            )}
          </div>
          {f.lastPrice == null && (
            <div className="mt-5"><button type="button" className="btn btn-gold press" onClick={() => nav.record('spent')}>Record money spent</button></div>
          )}
        </Band>
        {wait.map((w) => (
          <div key={w.event.id} role="alert" className="flex gap-3 rounded-card bg-danger-tint p-4">
            <Warning className="mt-1 h-5 w-5 shrink-0 text-danger" aria-hidden />
            <p><b>Don't sell for meat before {shortDate(w.meatUntil!)}.</b> {w.event.product || 'A treatment'} was given on {shortDate(w.event.date)} and its waiting time isn't over.</p>
          </div>
        ))}
        {f.lastPrice != null && f.gaps.length > 0 && (
          <div className="rounded-card bg-warning-tint p-4">
            <p><b>Your true last price is higher.</b> {gapText(f.gaps, names)}</p>
            <button type="button" className="btn btn-secondary press mt-3" onClick={() => nav.record('spent')}>Record money spent</button>
          </div>
        )}
      </div>
      {f.lastPrice != null && (
        <div className={LEFT}>
          <Offer deal={{ ...deal, bagsPerWeek: deal.bagsPerWeek ?? bags }} feedHint={bags != null ? `About ${count(bags)} bags of 25 kg at their age` : undefined} left={f.left} net={f.net} lastPrice={f.lastPrice} names={names} set={(k, n) => setDeal({ ...deal, [k]: n })}>
            <button type="button" className="btn btn-secondary press mt-5" onClick={() => nav.record('received')}>Sold some? Record it</button>
          </Offer>
        </div>
      )}
      <div className={RIGHT}><Records group={group} f={f} names={names} /></div>
      <div className={LEFT}><How names={names} /></div>
    </div>
  );
}

const gapText = (gaps: GroupFigures['gaps'], names: Names) =>
  gaps.length === 2 ? `Your records don't show what the ${names.many} or their feed cost.` : gaps[0] === 'feed' ? "Your records don't show any feed cost." : `Your records don't show what you paid for the ${names.many}.`;

function Records({ group, f, names }: { group: AnimalGroup; f: GroupFigures; names: Names }) {
  const nav = useNav();
  return (
    <section className="card p-4" aria-labelledby="records-h">
      <h2 id="records-h" className="text-heading">From your records</h2>
      <div className="mt-2">
        <Sum label="Spent so far" value={naira(f.spent)} />
        {f.owing > 0 && <Sum label="Bought on credit, not paid yet" value={naira(f.owing)} />}
        <Sum label="Received so far" value={f.received > 0 ? `−${naira(f.received)}` : naira(0)} />
        <Sum strong label={f.net > 0 ? 'Ahead by' : 'Still to get back'} value={naira(Math.abs(f.net))} />
        <Sum label={`${names.many[0].toUpperCase()}${names.many.slice(1)} left`} value={count(f.left)} />
        {!!f.lastPrice && <Sum strong label="Your last price" note={f.left === 1 ? `for the 1 ${names.one} left` : `shared over ${some(f.left, names)}`} value={naira(f.lastPrice)} />}
      </div>
      {f.owed > 0 && <p className="mt-3 text-label text-ink-2">Buyers still owe you {naira(f.owed)} for this group. It isn't counted until they pay.</p>}
      <button type="button" className="btn btn-quiet -ml-2 mt-2" onClick={() => nav.go('animals', { groupId: group.id })}>See every entry for {group.name}</button>
    </section>
  );
}

/* ------------------------------ From the notebook ----------------------------- */

const MISSING: Record<Missing, string> = { bought: 'chicks you bought', chicks: 'what the chicks cost', feed: 'feed so far', received: 'money received for birds sold' };
/** "a", "a and b", "a, b and c". */
const list = (items: string[]) => (items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

function FromNotebook({ kept, keep }: { kept: Batch; keep: (b: Batch) => void }) {
  const [example, setExample] = useState<Batch | null>(null);
  const [cleared, setCleared] = useState<Batch | null>(null);
  const batch = example ?? kept;
  const r = result(batch);
  // Settled when the page opens, so nothing moves while someone is typing. On a first
  // visit the answer appears just below the last number typed; later, a buyer is waiting.
  const [offerFirst, setOfferFirst] = useState(r.kind === 'price');

  const set = (f: Field, n: number | null) => {
    const next = { ...batch, [f]: n };
    setCleared(null);
    if (example) setExample(next);
    else keep(next);
  };
  const show = (b: Batch | null) => {
    setExample(b);
    setOfferFirst(result(b ?? kept).kind === 'price');
    setCleared(null);
  };
  const startAgain = () => {
    setCleared(kept);
    keep(EMPTY);
    setOfferFirst(false);
    window.scrollTo({ top: 0 });
  };
  const undo = () => {
    if (!cleared) return;
    keep(cleared);
    setOfferFirst(result(cleared).kind === 'price');
    setCleared(null);
  };

  const notebook = (
    <div key="notebook" className={RIGHT}>
      <Notebook batch={batch} result={r} set={set} />
      {!example && FIELDS.some((f) => kept[f] != null) && (
        <button type="button" className="btn btn-quiet mt-1" onClick={startAgain}>Start a new batch</button>
      )}
    </div>
  );
  const offer = r.kind === 'price' && (
    <div key="offer" className={LEFT}>
      <Offer deal={batch} left={r.left} net={r.net} lastPrice={r.lastPrice} names={BIRDS} set={set} />
    </div>
  );

  return (
    <div className={GRID}>
      <div key="band" className={LEFT}>
        <Band as="section" aria-label="Your last price" className="flex min-h-56 flex-col justify-center px-5 py-6">
          <div role="status">{notebookAnswer(r)}</div>
          {r.kind === 'empty' && !example && (
            <div className="mt-5"><button type="button" className="btn btn-gold press" onClick={() => show(EXAMPLE)}>See an example</button></div>
          )}
          {example && (
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
              <p className="text-label text-on-indigo-2">This is an example, not your farm.</p>
              <button type="button" className="btn btn-gold press" onClick={() => show(null)}>Clear and use my numbers</button>
            </div>
          )}
        </Band>
      </div>
      {offerFirst ? [offer, notebook] : [notebook, offer]}
      <div key="how" className={LEFT}><How names={BIRDS} /></div>
      {cleared && (
        <div role="status" className="motion-toast fixed inset-x-3 bottom-24 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-card bg-ink px-4 py-3 text-paper shadow-float lg:bottom-6 lg:left-[17.5rem]">
          <span>Numbers cleared.</span>
          <button type="button" className="min-h-11 px-2 font-medium underline" onClick={undo}>Undo</button>
        </div>
      )}
    </div>
  );
}

function notebookAnswer(r: Result) {
  if (r.kind === 'price') return <Price lastPrice={r.lastPrice} left={r.left} names={BIRDS} />;
  if (r.kind === 'sold-out') {
    return (
      <>
        <h2 className="text-title">{r.profit === 0 ? 'This batch broke even.' : `This batch ${r.profit > 0 ? 'made' : 'lost'} ${naira(Math.abs(r.profit))}.`}</h2>
        <p className="mt-3 text-on-indigo-2">
          {r.sold === 0 ? (r.died === 1 ? 'The only bird died.' : `All ${some(r.died, BIRDS)} died.`) : `From ${some(r.sold, BIRDS)} sold${r.died ? ` and ${count(r.died)} that died` : ''}.`}
        </p>
      </>
    );
  }
  return (
    <>
      <h2 className="max-w-[20ch] text-title">What's the least you can take for a bird?</h2>
      <p className="mt-3 max-w-[46ch] text-on-indigo-2">
        {r.kind === 'missing' ? `Still needed: ${list(r.missing.map((m) => MISSING[m]))}.` : r.kind === 'too-many' ? 'Check the bird numbers in your notebook below.' : 'Copy a few totals from your notebook to see the price that covers this batch.'}
      </p>
    </>
  );
}

function Notebook({ batch, result: r, set }: { batch: Batch; result: Result; set: (f: Field, n: number | null) => void }) {
  const errorId = useId();
  const tooMany = r.kind === 'too-many';
  const left = birdsLeft(batch);
  const hasMoney = batch.chicks != null || batch.feed != null || batch.other != null;
  const bird = { invalid: tooMany, describedBy: tooMany ? errorId : undefined };
  return (
    <section className="card p-4" aria-labelledby="notebook-h">
      <h2 id="notebook-h" className="text-heading">From your notebook</h2>
      <h3 className="mt-4 font-medium">Birds</h3>
      <div>
        <NumberField label="Chicks you bought" value={batch.bought} onChange={(n) => set('bought', n)} {...bird} />
        <NumberField label="Died" value={batch.died} onChange={(n) => set('died', n)} {...bird} />
        <NumberField label="Sold already" value={batch.sold} onChange={(n) => set('sold', n)} {...bird} />
        {left != null && left >= 0 && <Sum strong label="Birds left" value={count(left)} />}
      </div>
      {tooMany && <p id={errorId} role="alert" className="mt-1 text-label text-danger">Died and sold come to more than you bought. Check the three numbers.</p>}
      <h3 className="mt-6 font-medium">Money</h3>
      <div>
        <NumberField label="Chicks" money value={batch.chicks} onChange={(n) => set('chicks', n)} />
        <NumberField label="Feed so far" money value={batch.feed} onChange={(n) => set('feed', n)} />
        <NumberField label="Everything else" hint="Drugs, sawdust, transport" money value={batch.other} onChange={(n) => set('other', n)} />
        {hasMoney && <Sum strong label="Spent" value={naira(spent(batch))} />}
        {!!batch.sold && (
          <>
            <NumberField label="Received for birds sold" money value={batch.received} onChange={(n) => set('received', n)} />
            {hasMoney && batch.received != null && <Sum strong label="Still to get back" value={naira(toCover(batch))} />}
          </>
        )}
        {r.kind === 'price' && r.lastPrice > 0 && <Sum strong label="Your last price" note={r.left === 1 ? 'for the 1 bird left' : `shared over ${some(r.left, BIRDS)}`} value={naira(r.lastPrice)} />}
      </div>
    </section>
  );
}

/* ------------------------------------ Shared ---------------------------------- */

function Price({ lastPrice, left, names }: { lastPrice: number; left: number; names: Names }) {
  const covered = lastPrice === 0;
  const price = covered ? 'Covered' : naira(lastPrice);
  return (
    <>
      <h2 className="text-lead">Your last price</h2>
      {/* Longer prices step down a size so they fit a 320px phone. */}
      <p className={`num mt-2 text-gold ${price.length > 7 ? 'text-title' : price.length > 6 ? 'text-display' : 'text-numeral'}`}>{price}</p>
      <p className="mt-3 text-on-indigo-2">
        {covered
          ? `You've got back all you spent. Whatever the ${some(left, names)} left ${left === 1 ? 'brings' : 'bring'} in is profit.`
          : left === 1
            ? `for the 1 ${names.one} you have left`
            : `a ${names.one}, for the ${count(left)} you have left`}
      </p>
    </>
  );
}

function Sum({ label, note, value, strong }: { label: string; note?: string; value: string; strong?: boolean }) {
  return (
    <div className={`tally-row ${strong ? 'tally-sum' : 'min-h-11'} ${note ? 'text-lead' : ''}`}>
      <span className="text-label">
        {label}
        {note && <span className="block font-normal text-ink-3">{note}</span>}
      </span>
      <span className="num pr-3 text-right">{value}</span>
    </div>
  );
}

const RUNG: Record<Rung['id'], string> = { cost: 'Your last price', offer: 'Offer today', next: 'Next week, at least' };

function Offer({ deal, feedHint, left, net, lastPrice, names, set, children }: { deal: Deal; feedHint?: string; left: number; net: number; lastPrice: number; names: Names; set: (f: keyof Deal, n: number | null) => void; children?: ReactNode }) {
  const { offer, bagsPerWeek, bagPrice } = deal;
  const wait = offer != null && bagsPerWeek && bagPrice ? waitResult(offer, left, bagsPerWeek, bagPrice) : null;
  const total = offer == null ? null : Math.round(profitAt(offer, { left, net }));
  const loss = total != null && total < 0;
  const Icon = loss ? Warning : CheckCircle;

  return (
    <section className="card p-4" aria-labelledby="offer-h">
      <h2 id="offer-h" className="text-heading">What is the buyer offering?</h2>
      <div className="mt-2">
        <NumberField large label={`Price for one ${names.one}`} money value={offer} onChange={(n) => set('offer', n)} />
      </div>
      <div role="status">
        {offer != null && total != null && (
          <>
            <div className={`mt-3 flex gap-3 rounded-field p-3 ${loss ? 'bg-danger-tint' : 'bg-leaf-tint'}`}>
              <Icon className={`mt-1 h-5 w-5 shrink-0 ${loss ? 'text-danger' : 'text-leaf'}`} aria-hidden />
              <div>
                <p className={`text-lead font-medium ${loss ? 'text-danger' : 'text-leaf'}`}>{loss ? 'This is below your cost.' : total === 0 ? 'This just covers your cost.' : 'This covers your cost.'}</p>
                {total !== 0 && <p>{left === 1 ? 'Selling it' : `Selling all ${count(left)}`} at {naira(offer)} {loss ? 'loses' : 'leaves you'} {naira(Math.abs(total))}.</p>}
              </div>
            </div>
            {lastPrice > 0 && (
              <ol className="mt-4" aria-label={`Prices for one ${names.one}, highest first`}>
                {ladder(lastPrice, offer, wait?.nextWeek ?? null).map((r) => (
                  <li key={r.id} className={`flex min-h-11 items-center justify-between gap-3 px-3 py-2 ${r.id === 'offer' ? 'rounded-field bg-indigo-tint font-medium' : ''}`}>
                    <span>{RUNG[r.id]}</span>
                    <span className="num text-lead">{naira(r.price)}</span>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </div>

      {offer != null && (
        <>
          <h3 className="mt-6 text-heading">Or feed them one more week?</h3>
          <div className="mt-2">
            <NumberField label="Bags they finish in a week" hint={feedHint} fraction value={bagsPerWeek} onChange={(n) => set('bagsPerWeek', n)} />
            <NumberField label="Price of one bag" money value={bagPrice} onChange={(n) => set('bagPrice', n)} />
          </div>
          <div role="status">
            {wait && (
              <div className="mt-3 space-y-3">
                <p>
                  A week's feed costs {naira(wait.weekFeed)}. Waiting pays if you can get <strong>{naira(wait.nextWeek)} or more</strong> for {left === 1 ? `the ${names.one}` : `each ${names.one}`} next week.
                  {wait.ifOneDies != null && wait.ifOneDies >= 5 && ` If one ${names.one} dies that week, you'd need about ${naira(Math.round(wait.ifOneDies / 10) * 10)} more on ${left === 2 ? 'the other' : 'each of the rest'}.`}
                </p>
                {loss && <p>The money you've spent is gone whether you sell today or wait. Weigh this offer against what you expect next week.</p>}
              </div>
            )}
          </div>
        </>
      )}
      {children}
    </section>
  );
}

function How({ names }: { names: Names }) {
  return (
    <details className="px-1 text-ink-2">
      <summary className="cursor-pointer py-2 font-medium text-ink">How this is worked out</summary>
      <div className="mt-1 max-w-[62ch] space-y-3">
        <p><strong className="text-ink">Your last price</strong> is what you've spent, less what you've been paid, shared over the {names.many} you have left. It's rounded up to the next ₦50.</p>
        <p><strong className="text-ink">Next week's price</strong> is today's offer plus a week of feed shared over the same {names.many}. They also gain weight in that week, which is one reason a buyer may pay more. Your last price plays no part in it.</p>
        <p><strong className="text-ink">What it leaves out.</strong> Your own work, unless you record it as a cost. It treats every {names.one} as the same size, and it can't know next week's price.</p>
      </div>
    </details>
  );
}
