import { useState } from 'react';
import { MapPin, Plus, Truck, Warehouse, X } from 'lucide-react';
import { bookingSteps, RATE_UNITS, rateLabel, type BookingStep, type ServiceKind } from '../../lib/net/shared';
import { useAct, useList, useMe, useNet, type Booking, type Service } from '../../lib/net/client';
import { addDays, localToday, shortDate } from '../../lib/dates';
import { naira } from '../../lib/format';
import { NumberInput, Segmented } from '../../components/ui';
import { ActForm, Contact, Empty, Field, Loading, MoneyField, Pill, StatesPicker, StateSelect, statesText, StatusPill, Steps, TakeDown, ViewHead } from './parts';

type Tab = ServiceKind | 'bookings' | 'mine';
const LABEL: Record<Tab, string> = { transport: 'Transport', storage: 'Storage', bookings: 'My bookings', mine: 'My services' };

export function Services() {
  const me = useMe();
  const { draft, setDraft } = useNet();
  const provider = me.role === 'transporter' || me.role === 'storage';
  const [tab, setTab] = useState<Tab>(provider ? 'bookings' : 'transport');
  const [adding, setAdding] = useState(false);
  const tabs: Tab[] = me.role === 'admin' ? ['transport', 'storage'] : provider ? ['bookings', 'mine', 'transport', 'storage'] : ['transport', 'storage', 'bookings'];
  return (
    <div className="space-y-6">
      <ViewHead
        title="Transport and storage"
        aside={provider && !adding && (
          <button type="button" className="btn btn-primary press" onClick={() => setAdding(true)}><Plus className="h-4 w-4" aria-hidden /> {me.role === 'storage' ? 'Add a store' : 'Add a vehicle'}</button>
        )}
      >
        {provider ? 'Name your price for each request. Once the customer books, you can see each other’s phone number.' : 'Ask for a price first. Nothing is booked until you accept it.'}
      </ViewHead>
      {draft && !provider && (
        <p className="flex items-center gap-3 rounded-xl bg-leaf-soft px-4 py-3">
          <span className="flex-1">Looking for transport or storage for your <strong>{draft.goods.toLowerCase()}</strong> order.</span>
          <button type="button" className="rounded-full p-1" onClick={() => setDraft(null)} aria-label="Stop looking for this order"><X className="h-5 w-5" /></button>
        </p>
      )}
      {adding && <ServiceForm kind={me.role === 'storage' ? 'storage' : 'transport'} onDone={(saved) => { setAdding(false); if (saved) setTab('mine'); }} />}
      <Segmented wrap label="Transport and storage" value={tab} onChange={setTab} options={tabs.map((t) => ({ value: t, label: LABEL[t] }))} />
      {tab === 'bookings' ? <Bookings /> : tab === 'mine' ? <Mine /> : <Browse key={tab} kind={tab} onAsked={() => setTab('bookings')} />}
    </div>
  );
}

function ServiceForm({ kind, onDone }: { kind: ServiceKind; onDone: (saved: boolean) => void }) {
  const me = useMe();
  const [title, setTitle] = useState('');
  const [capacity, setCapacity] = useState(0);
  const [rate, setRate] = useState(0);
  const [rateUnit, setRateUnit] = useState(RATE_UNITS[kind][0].id);
  const [states, setStates] = useState<string[]>([me.state]);
  const [place, setPlace] = useState(me.place ?? '');
  const [details, setDetails] = useState('');
  return (
    <ActForm
      label={kind === 'storage' ? 'New store' : 'New vehicle'}
      action="service.add"
      submit="Add it"
      data={() => ({ title, capacity, rate, rateUnit, states, place, details })}
      check={() => (title.trim().length < 3 ? 'Give it a name.' : capacity <= 0 ? 'Enter how many tonnes it takes.' : rate <= 0 ? 'Enter your usual price.' : !states.length ? 'Choose at least one state.' : null)}
      onDone={() => onDone(true)}
      onCancel={() => onDone(false)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={kind === 'storage' ? 'Name of the store' : 'What vehicle'}><input className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder={kind === 'storage' ? 'e.g. Dry grain warehouse' : 'e.g. 10-tonne covered truck'} /></Field>
        <Field label={kind === 'storage' ? 'Holds, in tonnes' : 'Carries, in tonnes'}><NumberInput className="field num" value={capacity} onChange={setCapacity} aria-label="Tonnes" /></Field>
        <MoneyField label="Usual price" value={rate} onChange={setRate} />
        <Field label="Charged"><select className="field" value={rateUnit} onChange={(e) => setRateUnit(e.target.value)}>{RATE_UNITS[kind].map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></Field>
        <Field label={kind === 'storage' ? 'Where it is' : 'Where you are based'} optional><input className="field" value={place} onChange={(e) => setPlace(e.target.value)} maxLength={80} /></Field>
        <Field label="More details" optional><input className="field" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={600} /></Field>
      </div>
      <StatesPicker label={kind === 'storage' ? 'State it is in' : 'States you work in'} value={states} onChange={setStates} />
    </ActForm>
  );
}

const ServiceFacts = ({ s }: { s: Service }) => (
  <>
    <h3 className="flex items-start gap-2 text-lg font-bold leading-snug">
      {s.kind === 'storage' ? <Warehouse className="mt-0.5 h-5 w-5 shrink-0 text-leaf" aria-hidden /> : <Truck className="mt-0.5 h-5 w-5 shrink-0 text-leaf" aria-hidden />} {s.title}
    </h3>
    <p className="num mt-1"><strong className="text-leaf">{naira(s.rate)}</strong> <span className="text-ink-2">{rateLabel(s.kind, s.rateUnit)}</span></p>
    <p className="num text-[15px] text-ink-2">{s.kind === 'storage' ? `Holds ${s.capacity} tonnes${s.freeToday != null ? `, ${Math.round(s.freeToday * 100) / 100} free today` : ''}` : `Carries ${s.capacity} tonnes`}</p>
    {s.details && <p className="mt-1 whitespace-pre-line text-[15px] text-ink-2">{s.details}</p>}
    <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-3"><MapPin className="h-4 w-4 shrink-0" aria-hidden /> {s.place ? `${s.place}. ` : ''}{statesText(s.states)}</p>
  </>
);

function Browse({ kind, onAsked }: { kind: ServiceKind; onAsked: () => void }) {
  const me = useMe();
  const [state, setState] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const { data, error, reload } = useList<{ services: Service[] }>('service.browse', { kind, state: state || null });
  return (
    <div className="space-y-4">
      <div className="max-w-52"><StateSelect value={state} onChange={setState} any="Every state" label="Show state" /></div>
      {!data ? <Loading error={error} reload={reload} /> : !data.services.length ? <Empty>{state ? `Nobody has listed ${kind} in ${state} yet.` : `Nobody has listed ${kind} yet.`}</Empty> : (
        <ul className="grid gap-3 sm:grid-cols-2" aria-label={LABEL[kind]}>
          {data.services.map((s) => (
            <li key={s.id} className={`card flex flex-col gap-3 p-4 ${open === s.id ? 'sm:col-span-2' : ''}`}>
              <div className="flex-1"><ServiceFacts s={s} /><p className="text-sm text-ink-3">{s.ownerName}</p></div>
              {open === s.id ? <AskForm s={s} onDone={(sent) => { setOpen(null); if (sent) onAsked(); }} /> : (
                <div className="flex flex-wrap gap-2">
                  {me.role !== 'admin' && s.ownerId !== me.id && <button type="button" className="btn btn-primary press px-4 py-2" onClick={() => setOpen(s.id)}>Ask for a price</button>}
                  {s.ownerId === me.id && <Pill>Yours</Pill>}
                  {me.role === 'admin' && <TakeDown kind="service" id={s.id} title={s.title} />}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AskForm({ s, onDone }: { s: Service; onDone: (sent: boolean) => void }) {
  const { draft, setDraft } = useNet();
  const today = localToday();
  const storage = s.kind === 'storage';
  const [goods, setGoods] = useState(draft?.goods ?? '');
  const [tonnes, setTonnes] = useState(draft?.tonnes ?? 0);
  const [fromPlace, setFrom] = useState(draft?.fromPlace ?? '');
  const [toPlace, setTo] = useState(draft?.toPlace ?? '');
  const [fromDay, setFromDay] = useState(today);
  const [toDay, setToDay] = useState(storage ? addDays(today, 30) : today);
  const [note, setNote] = useState('');
  return (
    <ActForm
      label={`Ask ${s.ownerName} for a price`}
      action="booking.ask"
      submit="Ask for a price"
      data={() => ({ serviceId: s.id, orderId: draft?.orderId ?? null, goods, tonnes, fromPlace: storage ? null : fromPlace, toPlace: storage ? null : toPlace, fromDay, toDay: storage ? toDay : fromDay, note })}
      check={() => (goods.trim().length < 2 ? 'Say what the goods are.' : tonnes <= 0 ? 'Enter the weight in tonnes. 10 bags of 100 kg is 1 tonne.' : !storage && (!fromPlace.trim() || !toPlace.trim()) ? 'Say where to pick up and where to deliver.' : storage && toDay < fromDay ? 'The last day is before the first.' : null)}
      onDone={() => { setDraft(null); onDone(true); }}
      onCancel={() => onDone(false)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="What goods"><input className="field" value={goods} onChange={(e) => setGoods(e.target.value)} maxLength={80} placeholder="e.g. Maize in bags" /></Field>
        <Field label="Weight in tonnes" hint="10 bags of 100 kg is 1 tonne."><NumberInput className="field num" value={tonnes} onChange={setTonnes} aria-label="Weight in tonnes" /></Field>
        {!storage && <Field label="Pick up from"><input className="field" value={fromPlace} onChange={(e) => setFrom(e.target.value)} maxLength={100} /></Field>}
        {!storage && <Field label="Deliver to"><input className="field" value={toPlace} onChange={(e) => setTo(e.target.value)} maxLength={100} /></Field>}
        <Field label={storage ? 'First day' : 'Day'}><input className="field" type="date" min={today} value={fromDay} onChange={(e) => setFromDay(e.target.value)} /></Field>
        {storage && <Field label="Last day"><input className="field" type="date" min={fromDay} value={toDay} onChange={(e) => setToDay(e.target.value)} /></Field>}
        <Field label="Message" optional><input className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></Field>
      </div>
    </ActForm>
  );
}

function Mine() {
  const { data, error, reload } = useList<{ services: Service[] }>('service.mine');
  const { run, busy, error: failed } = useAct();
  if (!data) return <Loading error={error} reload={reload} />;
  if (!data.services.length) return <Empty>You have not listed anything yet.</Empty>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2" aria-label="My services">
      {data.services.map((s) => (
        <li key={s.id} className="card space-y-3 p-4">
          <div><ServiceFacts s={s} /></div>
          <div className="flex items-center gap-2">
            {s.status === 'removed' ? <Pill tone="bad">Taken down</Pill> : (
              <>
                {s.status === 'open' ? <Pill tone="good">Taking requests</Pill> : <Pill>Closed</Pill>}
                <button type="button" disabled={busy} className="btn btn-ghost px-3 py-1.5 text-sm" onClick={() => run('service.change', { id: s.id, status: s.status === 'open' ? 'closed' : 'open' })}>{s.status === 'open' ? 'Stop requests' : 'Open again'}</button>
              </>
            )}
          </div>
          {failed && <p role="alert" className="font-bold text-clay">{failed}</p>}
        </li>
      ))}
    </ul>
  );
}

function Bookings() {
  const me = useMe();
  const { data, error, reload } = useList<{ bookings: Booking[] }>('booking.list');
  if (!data) return <Loading error={error} reload={reload} />;
  if (!data.bookings.length) return <Empty>No bookings yet.</Empty>;
  return <ul className="space-y-3" aria-label="Bookings">{data.bookings.map((b) => <BookingCard key={b.id} b={b} me={me.id} />)}</ul>;
}

function BookingCard({ b, me }: { b: Booking; me: string }) {
  const provider = b.providerId === me;
  const storage = b.kind === 'storage';
  const [quoting, setQuoting] = useState(false);
  const [amount, setAmount] = useState(b.amount ?? 0);
  const labels: Record<BookingStep, string> = {
    quote: b.status === 'quoted' ? 'Change the price' : 'Give a price', decline: 'Cannot do it', confirm: `Book for ${naira(b.amount ?? 0)}`,
    start: storage ? 'Goods are in' : 'Picked up', finish: storage ? 'Goods are out' : 'Delivered', cancel: 'Cancel',
  };
  return (
    <li className="card space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="num text-lg font-bold leading-snug">{b.tonnes} tonne{b.tonnes === 1 ? '' : 's'} of {b.goods}</h3>
          <p className="text-ink-2">{b.title}, {provider ? 'for' : 'by'} {b.otherName}</p>
        </div>
        <StatusPill kind="booking" status={b.status} />
      </div>
      <p className="text-[15px] text-ink-2">
        {storage ? `${shortDate(b.fromDay)} to ${shortDate(b.toDay)}` : `${b.fromPlace} to ${b.toPlace}, ${shortDate(b.fromDay)}`}
      </p>
      {b.note && <p className="text-[15px] text-ink-2">“{b.note}”</p>}
      {b.amount != null && <p className="num">Price <strong>{naira(b.amount)}</strong></p>}
      <Contact name={b.otherName} phone={b.otherPhone} />
      {quoting ? (
        <ActForm label="Your price" action="booking.step" submit="Send the price" data={() => ({ id: b.id, step: 'quote', amount })} check={() => (amount <= 0 ? 'Enter your price.' : null)} onDone={() => setQuoting(false)} onCancel={() => setQuoting(false)}>
          <MoneyField label="Price for the whole job" value={amount} onChange={setAmount} hint={`You list ${naira(b.rate)} ${rateLabel(b.kind, b.rateUnit)}.`} />
        </ActForm>
      ) : (
        <Steps steps={bookingSteps(b, me)} labels={labels} action="booking.step" id={b.id} ask={{ cancel: 'Cancel this booking?' }} onForm={{ quote: () => setQuoting(true) }} />
      )}
    </li>
  );
}
