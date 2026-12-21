import { useState } from 'react';
import { BookCheck, MapPin, Plus, Truck, Warehouse } from 'lucide-react';
import type { Farm } from '../../lib/types';
import { CAN_LIST, INPUTS, orderSteps, PRODUCE, ROLES, toKg, unitName, type ListingKind, type OrderStep } from '../../lib/net/shared';
import { useAct, useList, useMe, useNet, type Listing, type Order } from '../../lib/net/client';
import { addRecord } from '../../lib/records';
import { newId, type StockCategory, type StockItem, type UnitId } from '../../lib/stock';
import { load, save } from '../../lib/storage';
import { localToday, shortDate } from '../../lib/dates';
import { naira } from '../../lib/format';
import { useHub } from '../../lib/hub';
import { NumberInput, Segmented } from '../../components/ui';
import { ActForm, Contact, dayOf, Empty, Field, Loading, MoneyField, Pill, qtyWords, StateSelect, StatusPill, Steps, TakeDown, UnitOptions, ViewHead } from './parts';

type Tab = ListingKind | 'orders' | 'mine';
const KIND_LABEL: Record<ListingKind, string> = { produce: 'Produce for sale', input: 'Farm inputs', wanted: 'Buyers looking' };

export function Market({ farms }: { farms: Farm[] }) {
  const me = useMe();
  const canList = CAN_LIST[me.role];
  const [tab, setTab] = useState<Tab>(me.role === 'farmer' ? 'wanted' : 'produce');
  const [adding, setAdding] = useState(false);
  const tabs: Tab[] = me.role === 'admin' ? ['produce', 'input', 'wanted'] : ['produce', 'input', 'wanted', 'orders', ...(canList ? (['mine'] as const) : [])];
  const label = (t: Tab) => (t === 'orders' ? 'My orders' : t === 'mine' ? (me.role === 'buyer' ? 'My requests' : 'My listings') : KIND_LABEL[t]);

  return (
    <div className="space-y-6">
      <ViewHead
        title="Market"
        aside={canList && !adding && (
          <button type="button" className="btn btn-primary press" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" aria-hidden /> {{ produce: 'Sell something', input: 'List an input', wanted: 'Say what you need' }[canList]}
          </button>
        )}
      >
        You agree the deal here and pay each other directly. Agromoni does not hold money, so check the goods before you pay.
      </ViewHead>
      {adding && canList && <ListingForm kind={canList} onDone={(saved) => { setAdding(false); if (saved) setTab('mine'); }} />}
      <Segmented wrap label="Market" value={tab} onChange={setTab} options={tabs.map((t) => ({ value: t, label: label(t) }))} />
      {tab === 'orders' ? <Orders farms={farms} /> : tab === 'mine' ? <Mine /> : <Browse key={tab} kind={tab} onOrdered={() => setTab('orders')} />}
    </div>
  );
}

function ListingForm({ kind, onDone }: { kind: ListingKind; onDone: (saved: boolean) => void }) {
  const me = useMe();
  const items = kind === 'input' ? INPUTS : PRODUCE;
  const [item, setItem] = useState(items[0]);
  const [title, setTitle] = useState('');
  const [qty, setQty] = useState(0);
  const [unit, setUnit] = useState(kind === 'input' ? 'bag50' : kind === 'wanted' ? 'tonne' : 'bag100');
  const [price, setPrice] = useState(0);
  const [state, setState] = useState(me.state);
  const [place, setPlace] = useState(me.place ?? '');
  const [details, setDetails] = useState('');
  const [readyOn, setReadyOn] = useState('');
  const wanted = kind === 'wanted';
  return (
    <ActForm
      label={wanted ? 'What you need' : 'New listing'}
      action="listing.add"
      submit={wanted ? 'Post the request' : 'Put it on the market'}
      data={() => ({ item, title: title.trim() || item, qty, unit, price, state, place, details, readyOn: readyOn || null })}
      check={() => (qty <= 0 ? 'Enter how much.' : price <= 0 ? 'Enter a price.' : null)}
      onDone={() => onDone(true)}
      onCancel={() => onDone(false)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={wanted ? 'What you want to buy' : 'What it is'}>
          <select className="field" value={item} onChange={(e) => setItem(e.target.value)}>{items.map((i) => <option key={i}>{i}</option>)}</select>
        </Field>
        <Field label="Short description" optional><input className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder={wanted ? 'e.g. Dry yellow maize for feed' : kind === 'input' ? 'e.g. NPK 15-15-15' : 'e.g. Dry white maize, new harvest'} /></Field>
        <Field label="How much">
          <span className="flex gap-2">
            <NumberInput className="field num w-28" value={qty} onChange={setQty} aria-label="How much" />
            <select className="field" value={unit} onChange={(e) => setUnit(e.target.value)} aria-label="Unit"><UnitOptions /></select>
          </span>
        </Field>
        <MoneyField label={`Price for one ${unitName(unit, 1)}`} value={price} onChange={setPrice} hint={wanted ? 'What you are ready to pay.' : undefined} />
        <Field label="State"><StateSelect value={state} onChange={setState} /></Field>
        <Field label={wanted ? 'Deliver to' : 'Where it is'} optional><input className="field" value={place} onChange={(e) => setPlace(e.target.value)} maxLength={80} /></Field>
        <Field label={wanted ? 'Needed by' : 'Ready from'} optional><input className="field" type="date" value={readyOn} onChange={(e) => setReadyOn(e.target.value)} /></Field>
      </div>
      <Field label="More details" optional><textarea className="field" rows={2} value={details} onChange={(e) => setDetails(e.target.value)} maxLength={600} placeholder="Quality, moisture, packing, how to collect" /></Field>
    </ActForm>
  );
}

function Browse({ kind, onOrdered }: { kind: ListingKind; onOrdered: () => void }) {
  const [state, setState] = useState('');
  const [item, setItem] = useState('');
  const { data, error, reload } = useList<{ listings: Listing[] }>('listing.browse', { kind, state: state || null, item });
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <StateSelect value={state} onChange={setState} any="Every state" label="Show state" />
        <select className="field" value={item} onChange={(e) => setItem(e.target.value)} aria-label="Show item">
          <option value="">Everything</option>
          {(kind === 'input' ? INPUTS : PRODUCE).map((i) => <option key={i}>{i}</option>)}
        </select>
      </div>
      {!data ? <Loading error={error} reload={reload} /> : data.listings.length === 0 ? (
        <Empty>{state || item ? 'Nothing matches. Try every state, or everything.' : 'Nothing here yet.'}</Empty>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2" aria-label={KIND_LABEL[kind]}>
          {data.listings.map((l) => <ListingCard key={l.id} l={l} onOrdered={onOrdered} />)}
        </ul>
      )}
    </div>
  );
}

function ListingCard({ l, onOrdered }: { l: Listing; onOrdered: () => void }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  const wanted = l.kind === 'wanted';
  const canOrder = me.role !== 'admin' && l.ownerId !== me.id && (!wanted || me.role === 'farmer');
  return (
    <li className={`card flex flex-col gap-3 p-4 ${open ? 'sm:col-span-2' : ''}`}>
      <div className="flex-1">
        <h3 className="text-lg font-bold leading-snug">{l.title}</h3>
        <p className="num mt-0.5"><span className="text-xl font-bold text-leaf">{naira(l.price)}</span> <span className="text-ink-2">for one {unitName(l.unit, 1)}</span></p>
        <p className="mt-1 text-[15px] text-ink-2">{wanted ? 'Wants' : 'Has'} {qtyWords(l.qtyLeft, l.unit)}{l.readyOn ? `, ${wanted ? 'by' : 'ready'} ${shortDate(l.readyOn)}` : ''}</p>
        {l.details && <p className="mt-1 whitespace-pre-line text-[15px] text-ink-2">{l.details}</p>}
        <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-3"><MapPin className="h-4 w-4 shrink-0" aria-hidden /> {l.place ? `${l.place}, ` : ''}{l.state}</p>
        <p className="text-sm text-ink-3">{l.ownerName}, {ROLES[l.ownerRole].label.toLowerCase()}</p>
      </div>
      {open ? <OrderForm l={l} onDone={(sent) => { setOpen(false); if (sent) onOrdered(); }} /> : (
        <div className="flex flex-wrap gap-2">
          {canOrder && <button type="button" className="btn btn-primary press px-4 py-2" onClick={() => setOpen(true)}>{wanted ? 'Offer yours' : 'Order'}</button>}
          {l.ownerId === me.id && <Pill>Yours</Pill>}
          {me.role === 'admin' && <TakeDown kind="listing" id={l.id} title={l.title} />}
        </div>
      )}
    </li>
  );
}

function OrderForm({ l, onDone }: { l: Listing; onDone: (sent: boolean) => void }) {
  const me = useMe();
  const wanted = l.kind === 'wanted';
  const [qty, setQty] = useState(0);
  const [price, setPrice] = useState(l.price);
  const [deliverTo, setDeliverTo] = useState(wanted ? [l.place, l.state].filter(Boolean).join(', ') : [me.place, me.state].filter(Boolean).join(', '));
  const [note, setNote] = useState('');
  return (
    <ActForm
      label={wanted ? `Offer for ${l.title}` : `Order ${l.title}`}
      action="order.place"
      submit={wanted ? 'Send the offer' : 'Send the order'}
      data={() => ({ listingId: l.id, qty, price, deliverTo, note })}
      check={() => (qty <= 0 ? 'Enter how many.' : price <= 0 ? 'Enter a price.' : null)}
      onDone={() => onDone(true)}
      onCancel={() => onDone(false)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`How many ${unitName(l.unit, 2)}`} hint={`Up to ${l.qtyLeft.toLocaleString('en-NG')}`}><NumberInput className="field num" value={qty} onChange={setQty} aria-label={`How many ${unitName(l.unit, 2)}`} /></Field>
        <MoneyField label={`Your price for one ${unitName(l.unit, 1)}`} value={price} onChange={setPrice} hint={price !== l.price ? `The listing says ${naira(l.price)}.` : 'Change it to bargain.'} />
        <Field label="Deliver to" optional><input className="field" value={deliverTo} onChange={(e) => setDeliverTo(e.target.value)} maxLength={120} /></Field>
        <Field label="Message" optional><input className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></Field>
      </div>
      <p className="num text-lg">Total <strong>{naira(price * qty)}</strong></p>
    </ActForm>
  );
}

function Mine() {
  const { data, error, reload } = useList<{ listings: Listing[] }>('listing.mine');
  if (!data) return <Loading error={error} reload={reload} />;
  if (!data.listings.length) return <Empty>You have not posted anything yet.</Empty>;
  return <ul className="space-y-3" aria-label="My listings">{data.listings.map((l) => <MyListing key={l.id} l={l} />)}</ul>;
}

function MyListing({ l }: { l: Listing }) {
  const { run, busy, error } = useAct();
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(l.price);
  const [left, setLeft] = useState(l.qtyLeft);
  return (
    <li className="card space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold leading-snug">{l.title}</h3>
          <p className="num text-ink-2">{naira(l.price)} for one {unitName(l.unit, 1)}, {qtyWords(l.qtyLeft, l.unit)} left of {l.qty.toLocaleString('en-NG')}</p>
        </div>
        {l.status === 'removed' ? <Pill tone="bad">Taken down</Pill> : l.status === 'closed' ? <Pill>Closed</Pill> : l.qtyLeft <= 0 ? <Pill>All gone</Pill> : <Pill tone="good">Open</Pill>}
      </div>
      {editing ? (
        <ActForm label={`Change ${l.title}`} action="listing.change" submit="Save" data={() => ({ id: l.id, price, qtyLeft: left })} check={() => (price <= 0 || left <= 0 ? 'Enter a price and how much is left. To stop selling, close the listing.' : null)} onDone={() => setEditing(false)} onCancel={() => setEditing(false)}>
          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyField label={`Price for one ${unitName(l.unit, 1)}`} value={price} onChange={setPrice} />
            <Field label="How much is left"><NumberInput className="field num" value={left} onChange={setLeft} aria-label="How much is left" /></Field>
          </div>
        </ActForm>
      ) : l.status !== 'removed' && (
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost px-3 py-1.5 text-sm" onClick={() => { setPrice(l.price); setLeft(l.qtyLeft); setEditing(true); }}>Change</button>
          <button type="button" disabled={busy} className="btn btn-ghost px-3 py-1.5 text-sm" onClick={() => run('listing.change', { id: l.id, status: l.status === 'open' ? 'closed' : 'open' })}>{l.status === 'open' ? 'Close' : 'Open again'}</button>
        </div>
      )}
      {error && <p role="alert" className="font-bold text-clay">{error}</p>}
    </li>
  );
}

const STEP_LABELS: Record<OrderStep, string> = { accept: 'Accept', decline: 'Decline', cancel: 'Cancel the order', send: 'I have sent it', receive: 'I have received it', paid: 'I have been paid' };

function Orders({ farms }: { farms: Farm[] }) {
  const me = useMe();
  const { data, error, reload } = useList<{ orders: Order[] }>('order.list');
  if (!data) return <Loading error={error} reload={reload} />;
  if (!data.orders.length) return <Empty>No orders yet. When you order something, or someone orders from you, it shows here.</Empty>;
  const over = (o: Order) => ['declined', 'cancelled'].includes(o.status) || (o.status === 'received' && !!o.paidAt);
  return (
    <div className="space-y-8">
      {[data.orders.filter((o) => !over(o)), data.orders.filter(over)].map((list, i) => list.length > 0 && (
        <section key={i} className="space-y-3" aria-label={i ? 'Finished orders' : 'Orders under way'}>
          <h3 className="text-[19px] font-bold">{i ? 'Finished' : 'Under way'}</h3>
          <ul className="space-y-3">{list.map((o) => <OrderCard key={o.id} o={o} me={me.id} farms={farms} />)}</ul>
        </section>
      ))}
    </div>
  );
}

function OrderCard({ o, me, farms }: { o: Order; me: string; farms: Farm[] }) {
  const net = useNet();
  const { role } = useMe();
  const selling = o.sellerId === me;
  const steps = orderSteps(o, me);
  const findHelp = () => {
    const kg = toKg(o.unit, o.qty);
    // A request is posted from the buyer's place, so the pick-up place is left for the farmer to fill in.
    net.setDraft({ orderId: o.id, goods: o.item, tonnes: kg ? kg / 1000 : null, fromPlace: o.kind === 'wanted' ? '' : [o.fromPlace, o.fromState].filter(Boolean).join(', '), toPlace: o.deliverTo ?? '' });
    net.go('services');
  };
  const shipping = o.status === 'accepted';
  return (
    <li className="card space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-lg font-bold leading-snug">{o.title}</h4>
          <p className="text-ink-2">{selling ? 'You are selling to' : 'You are buying from'} {o.otherName}, {o.otherState}</p>
        </div>
        <span className="flex flex-wrap gap-1.5">
          <StatusPill kind="order" status={o.status} />
          {o.paidAt && <Pill tone="good">Paid</Pill>}
        </span>
      </div>
      <p className="num">
        {qtyWords(o.qty, o.unit)} at {naira(o.price)}, <strong>{naira(o.total)}</strong> in all
        {o.price !== o.listPrice && <span className="text-ink-3"> (the listing says {naira(o.listPrice)})</span>}
      </p>
      {o.deliverTo && <p className="text-[15px] text-ink-2">Deliver to {o.deliverTo}</p>}
      {o.note && <p className="text-[15px] text-ink-2">“{o.note}”</p>}
      <Contact name={o.otherName} phone={o.otherPhone} />
      <Steps steps={steps} labels={STEP_LABELS} action="order.step" id={o.id} ask={{ cancel: 'Cancel this order?', paid: `Mark ${naira(o.total)} as received? Do this only when the money has reached you.` }} />
      {shipping && (
        <button type="button" className="inline-flex items-center gap-1.5 font-bold text-leaf hover:underline" onClick={findHelp}>
          <Truck className="h-4 w-4" aria-hidden /> Find transport or storage for this
        </button>
      )}
      {role === 'farmer' && selling && o.paidAt && <FileSale o={o} farms={farms} />}
      {role === 'farmer' && !selling && o.kind === 'input' && o.status === 'received' && <FileInput o={o} />}
      <p className="text-sm text-ink-3">Last change {dayOf(o.updatedAt)}</p>
    </li>
  );
}

/* ---------- Bringing a finished deal into the farm's own records ---------- */

/** Under "na:" so a restored backup still knows which deals were already written down. */
const FILED_KEY = 'na:net-filed';
const wasFiled = (id: string) => load<string[]>(FILED_KEY, []).includes(id);
const markFiled = (id: string) => save(FILED_KEY, [...load<string[]>(FILED_KEY, []), id].slice(-1000));
const Filed = ({ children }: { children: string }) => <p className="flex items-center gap-1.5 text-[15px] font-bold text-leaf"><BookCheck className="h-4 w-4" aria-hidden /> {children}</p>;

function FileSale({ o, farms }: { o: Order; farms: Farm[] }) {
  const hub = useHub();
  const [filed, setFiled] = useState(() => wasFiled(o.id));
  const [to, setTo] = useState(farms[0]?.id ?? '');
  if (filed) return <Filed>In your farm records</Filed>;
  return (
    <div className="flex flex-wrap items-end gap-2 border-t border-line-2 pt-3">
      <label className="block">
        <span className="mb-1 block text-sm font-bold">Write this sale down under</span>
        <select className="field py-1.5" value={to} onChange={(e) => setTo(e.target.value)}>
          {farms.map((f) => <option key={f.id} value={f.id}>{f.name} record book</option>)}
          <option value="">The whole farm</option>
        </select>
      </label>
      <button
        type="button"
        className="btn btn-ghost px-3 py-2 text-sm"
        onClick={() => {
          const farm = farms.find((f) => f.id === to);
          const label = `${o.title}: ${qtyWords(o.qty, o.unit)} to ${o.otherName}`;
          if (farm) addRecord(farm, { date: localToday(), kind: 'sale', label, amount: o.total, kg: toKg(o.unit, o.qty) ?? undefined, note: 'Agromoni' });
          else hub.addLedger({ date: localToday(), kind: 'in', amount: o.total, category: 'other', note: label });
          markFiled(o.id);
          setFiled(true);
        }}
      >
        Add to my records
      </button>
    </div>
  );
}

const STORE_CATEGORY: Record<string, StockCategory> = { Fertilizer: 'fertilizer', Seed: 'seed', Herbicide: 'chemical', Insecticide: 'chemical', Fungicide: 'chemical', 'Animal feed': 'feed', 'Vaccines and medicine': 'medicine' };
/** The store counts tonnes in kg, and has no unit of its own for crates of inputs. */
const STORE_UNIT: Record<string, [UnitId, number]> = { tonne: ['kg', 1000], bag100: ['bag100', 1], bag50: ['bag50', 1], bag25: ['bag25', 1], kg: ['kg', 1], litre: ['litre', 1] };

function FileInput({ o }: { o: Order }) {
  const hub = useHub();
  const [filed, setFiled] = useState(() => wasFiled(o.id));
  if (filed) return <Filed>In your store</Filed>;
  return (
    <button
      type="button"
      className="btn btn-ghost px-3 py-2 text-sm"
      onClick={() => {
        const [unit, times] = STORE_UNIT[o.unit] ?? ['piece', 1];
        const had = hub.stock.find((i) => i.name.toLowerCase() === o.title.toLowerCase() && i.unit === unit);
        const item: StockItem = had ?? { id: newId('s'), name: o.title.slice(0, 50), category: STORE_CATEGORY[o.item] ?? 'other', unit, createdAt: new Date().toISOString() };
        if (!had) hub.saveItem(item);
        hub.addMove({ itemId: item.id, date: localToday(), kind: 'in', qty: o.qty * times, amount: o.total, note: `From ${o.otherName}`.slice(0, 60) });
        markFiled(o.id);
        setFiled(true);
      }}
    >
      <Warehouse className="h-4 w-4" aria-hidden /> Add to my store
    </button>
  );
}
