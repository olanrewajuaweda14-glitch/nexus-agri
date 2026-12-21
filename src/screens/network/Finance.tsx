import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import type { Farm } from '../../lib/types';
import { loanCost, loanSteps, type FarmSnapshot, type LoanStep } from '../../lib/net/shared';
import { useAct, useList, useMe, type Loan, type LoanProduct } from '../../lib/net/client';
import { farmMoney, periodStart } from '../../lib/ledger';
import { headCount, SPECIES } from '../../lib/livestock';
import { allRecords } from '../../lib/records';
import { CROPS } from '../../lib/crops';
import { localToday, shortDate } from '../../lib/dates';
import { naira } from '../../lib/format';
import { isSample, useHub, type Hub } from '../../lib/hub';
import { NumberInput } from '../../components/ui';
import { ActForm, Contact, dayOf, Empty, Field, Loading, MoneyField, Pill, StatusPill, Steps, TakeDown, ViewHead } from './parts';

/** The farm's own records, added up. The sample farm is left out: a lender must only see real records. */
export function farmSnapshot(farms: Farm[], hub: Pick<Hub, 'groups' | 'events' | 'ledger' | 'stock' | 'moves'>, today: string): FarmSnapshot {
  const real = farms.filter((f) => !isSample(f.id));
  const groups = hub.groups.filter((g) => !isSample(g.id));
  const stock = hub.stock.filter((i) => !isSample(i.id));
  const m = farmMoney({
    farms: real, recordsOf: allRecords, groups, events: hub.events, ledger: hub.ledger, stock, moves: hub.moves.filter((x) => stock.some((i) => i.id === x.itemId)), from: periodStart('year', today), to: today,
  });
  return {
    fields: real.slice(0, 50).map((f) => ({ name: f.name.slice(0, 80), crop: CROPS[f.crop].name, sizeHa: f.sizeHa, planted: f.plantingDate })),
    animals: groups.filter((g) => !g.closed).slice(0, 50).map((g) => ({ name: g.name.slice(0, 80), kind: SPECIES[g.species].name, count: headCount(g, hub.events[g.id] ?? []) })),
    seasons: real.flatMap((f) => f.history ?? []).slice(-50).map((s) => ({ crop: CROPS[s.crop].name, planted: s.plantingDate, sizeHa: s.sizeHa, spent: Math.max(0, s.spent), sales: Math.max(0, s.sales), harvestedKg: Math.max(0, s.harvestedKg) })),
    moneyYear: { in: m.in, out: m.out },
  };
}

function Snapshot({ s }: { s: FarmSnapshot }) {
  const none = !s.fields.length && !s.animals.length && !s.seasons.length;
  return (
    <div className="space-y-2 rounded-xl bg-paper p-3 text-[15px]">
      {none && <p className="text-ink-2">No fields, animals or finished seasons are recorded yet.</p>}
      {s.fields.length > 0 && <p><strong>Fields:</strong> {s.fields.map((f) => `${f.name}, ${f.crop.toLowerCase()} on ${f.sizeHa} ha`).join('; ')}</p>}
      {s.animals.length > 0 && <p><strong>Animals:</strong> {s.animals.map((a) => `${a.name}, ${a.count} ${a.kind.toLowerCase()}`).join('; ')}</p>}
      {s.seasons.length > 0 && (
        <ul className="space-y-0.5"><li><strong>Past seasons:</strong></li>
          {s.seasons.map((x, i) => <li key={i} className="num">{x.crop}, planted {shortDate(x.planted)} {x.planted.slice(0, 4)}, {x.sizeHa} ha: spent {naira(x.spent)}, sold {naira(x.sales)}{x.harvestedKg ? `, harvested ${x.harvestedKg.toLocaleString('en-NG')} kg` : ''}</li>)}
        </ul>
      )}
      <p className="num"><strong>This year:</strong> {naira(s.moneyYear.in)} in, {naira(s.moneyYear.out)} out</p>
    </div>
  );
}

export function Finance({ farms }: { farms: Farm[] }) {
  const me = useMe();
  const bank = me.role === 'bank';
  const [adding, setAdding] = useState(false);
  const loans = useList<{ loans: Loan[] }>('loan.list');
  const products = useList<{ products: LoanProduct[] }>('loan.products');
  const shown = products.data?.products.filter((p) => !bank || p.ownerId === me.id);
  return (
    <div className="space-y-8">
      <ViewHead title="Loans" aside={bank && !adding && <button type="button" className="btn btn-primary press" onClick={() => setAdding(true)}><Plus className="h-4 w-4" aria-hidden /> Add a loan</button>}>
        {bank ? 'Publish what you lend, decide on applications and record repayments. Money moves through your own channels.' : 'The full cost is shown before you apply. You owe nothing until you accept an offer and the money is paid to you.'}
      </ViewHead>
      {adding && <ProductForm onDone={() => setAdding(false)} />}
      {me.role !== 'admin' && (
        <section className="space-y-3" aria-label={bank ? 'Applications' : 'My loans'}>
          <h3 className="text-[19px] font-bold">{bank ? 'Applications and loans' : 'My loans'}</h3>
          {!loans.data ? <Loading error={loans.error} reload={loans.reload} /> : !loans.data.loans.length ? <Empty>{bank ? 'No applications yet.' : 'You have not applied for a loan.'}</Empty> : <ul className="space-y-3">{loans.data.loans.map((l) => <LoanCard key={l.id} l={l} />)}</ul>}
        </section>
      )}
      <section className="space-y-3" aria-label="Loans on offer">
        <h3 className="text-[19px] font-bold">{bank ? 'What you offer' : 'Loans on offer'}</h3>
        {!shown ? <Loading error={products.error} reload={products.reload} /> : !shown.length ? <Empty>{bank ? 'Add your first loan so farmers can apply.' : 'No lender has published a loan yet.'}</Empty> : (
          <ul className="space-y-3">{shown.map((p) => <ProductCard key={p.id} p={p} farms={farms} />)}</ul>
        )}
      </section>
    </div>
  );
}

function ProductForm({ onDone }: { onDone: () => void }) {
  const [title, setTitle] = useState('');
  const [minAmount, setMin] = useState(0);
  const [maxAmount, setMax] = useState(0);
  const [rate, setRate] = useState(0);
  const [maxMonths, setMonths] = useState(12);
  const [needs, setNeeds] = useState('');
  return (
    <ActForm label="New loan" action="loan.addProduct" submit="Publish the loan" data={() => ({ title, minAmount, maxAmount, rate, maxMonths: Math.round(maxMonths), needs })}
      check={() => (title.trim().length < 3 ? 'Give the loan a name.' : minAmount <= 0 || maxAmount < minAmount ? 'Enter the smallest and largest amount.' : rate > 30 ? 'The interest cannot be more than 30% a month.' : maxMonths < 1 || maxMonths > 60 ? 'The longest time is 1 to 60 months.' : null)}
      onDone={onDone} onCancel={onDone}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><input className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="e.g. Season input loan" /></Field>
        <Field label="Interest, % a month" hint="Flat: charged on the full amount every month."><NumberInput className="field num" value={rate} onChange={setRate} aria-label="Interest, % a month" /></Field>
        <MoneyField label="Smallest amount" value={minAmount} onChange={setMin} />
        <MoneyField label="Largest amount" value={maxAmount} onChange={setMax} />
        <Field label="Longest time, in months"><NumberInput className="field num" value={maxMonths} onChange={setMonths} aria-label="Longest time, in months" /></Field>
      </div>
      <Field label="What the farmer needs" optional><textarea className="field" rows={2} value={needs} onChange={(e) => setNeeds(e.target.value)} maxLength={600} placeholder="e.g. BVN, a guarantor, a cooperative letter" /></Field>
    </ActForm>
  );
}

function Cost({ amount, rate, months }: { amount: number; rate: number; months: number }) {
  const c = loanCost(amount, rate, Math.max(1, Math.round(months)));
  return (
    <p className="num rounded-xl bg-paper p-3">
      You pay back <strong>{naira(c.total)}</strong> in all: {naira(amount)} plus {naira(c.interest)} interest. That is about <strong>{naira(c.monthly)}</strong> a month.
    </p>
  );
}

function ProductCard({ p, farms }: { p: LoanProduct; farms: Farm[] }) {
  const me = useMe();
  const { run, busy, error } = useAct();
  const [open, setOpen] = useState(false);
  return (
    <li className="card space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-lg font-bold leading-snug">{p.title}</h4>
          <p className="text-ink-2">{p.ownerName}</p>
        </div>
        {p.status === 'removed' ? <Pill tone="bad">Taken down</Pill> : p.status === 'closed' && <Pill>Closed</Pill>}
      </div>
      <p className="num">{naira(p.minAmount)} to {naira(p.maxAmount)}, up to {p.maxMonths} months, <strong>{p.rate}% a month</strong></p>
      {p.needs && <p className="text-[15px] text-ink-2">You need: {p.needs}</p>}
      {me.role === 'farmer' && (open ? <ApplyForm p={p} farms={farms} onDone={() => setOpen(false)} /> : <button type="button" className="btn btn-primary press px-4 py-2" onClick={() => setOpen(true)}>Apply</button>)}
      {p.ownerId === me.id && p.status !== 'removed' && <button type="button" disabled={busy} className="btn btn-ghost px-3 py-1.5 text-sm" onClick={() => run('loan.changeProduct', { id: p.id, status: p.status === 'open' ? 'closed' : 'open' })}>{p.status === 'open' ? 'Stop new applications' : 'Open again'}</button>}
      {me.role === 'admin' && <TakeDown kind="loan" id={p.id} title={p.title} />}
      {error && <p role="alert" className="font-bold text-clay">{error}</p>}
    </li>
  );
}

function ApplyForm({ p, farms, onDone }: { p: LoanProduct; farms: Farm[]; onDone: () => void }) {
  const hub = useHub();
  const [amount, setAmount] = useState(p.minAmount);
  const [months, setMonths] = useState(Math.min(6, p.maxMonths));
  const [purpose, setPurpose] = useState('');
  const [share, setShare] = useState(false);
  const snapshot = useMemo(() => farmSnapshot(farms, hub, localToday()), [farms, hub]);
  return (
    <ActForm label={`Apply for ${p.title}`} action="loan.apply" submit="Send the application" data={() => ({ productId: p.id, amount, months: Math.round(months), purpose, snapshot: share ? snapshot : null })}
      check={() => (amount < p.minAmount || amount > p.maxAmount ? `Ask for between ${naira(p.minAmount)} and ${naira(p.maxAmount)}.` : months < 1 || months > p.maxMonths ? `Choose 1 to ${p.maxMonths} months.` : purpose.trim().length < 5 ? 'Say what the money is for.' : null)}
      onDone={onDone} onCancel={onDone}>
      <div className="grid gap-4 sm:grid-cols-2">
        <MoneyField label="How much" value={amount} onChange={setAmount} />
        <Field label="Over how many months"><NumberInput className="field num" value={months} onChange={setMonths} aria-label="Over how many months" /></Field>
      </div>
      <Cost amount={amount} rate={p.rate} months={months} />
      <Field label="What it is for"><textarea className="field" rows={2} value={purpose} onChange={(e) => setPurpose(e.target.value)} maxLength={500} placeholder="e.g. Fertilizer and seed for 2 hectares of maize" /></Field>
      <label className="flex items-start gap-3">
        <input type="checkbox" className="mt-1.5 h-5 w-5 accent-leaf" checked={share} onChange={(e) => setShare(e.target.checked)} />
        <span><span className="font-bold">Show {p.ownerName} my farm records</span><span className="block text-[15px] text-ink-2">Your choice. It can help them decide. Only what you see below is sent, and only to them.</span></span>
      </label>
      {share && <Snapshot s={snapshot} />}
      <p className="text-sm text-ink-3">{p.ownerName} will see your name, area and phone number.</p>
    </ActForm>
  );
}

const STEP_LABELS: Record<LoanStep, string> = { review: 'Start checking', offer: 'Make an offer', decline: 'Decline', accept: 'Accept the offer', withdraw: 'Withdraw', disburse: 'I have paid it out', repayment: 'Record a repayment' };

function LoanCard({ l }: { l: Loan }) {
  const me = useMe();
  const bank = l.bankId === me.id;
  const [form, setForm] = useState<LoanStep | null>(null);
  const [records, setRecords] = useState(false);
  const cost = loanCost(l.amount, l.rate, l.months);
  const running = l.status === 'disbursed' || l.status === 'repaid';
  const steps = loanSteps(l, me.id);
  return (
    <li className="card space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="num text-lg font-bold leading-snug">{naira(l.amount)} over {l.months} month{l.months === 1 ? '' : 's'}</h4>
          <p className="text-ink-2">{l.title}, {bank ? `${l.otherName} in ${[l.otherPlace, l.otherState].filter(Boolean).join(', ')}` : l.otherName}</p>
        </div>
        <StatusPill kind="loan" status={l.status} />
      </div>
      <p className="text-[15px] text-ink-2">For: {l.purpose}</p>
      {l.note && <p className="text-[15px] text-ink-2">{bank ? 'Your note' : 'Note from the lender'}: {l.note}</p>}
      {running ? (
        <div className="space-y-1.5">
          <div className="h-2.5 overflow-hidden rounded-full bg-line-2" role="img" aria-label={`${Math.round((l.repaid / cost.total) * 100)}% repaid`}><div className="h-full rounded-full bg-leaf" style={{ width: `${Math.min(100, (l.repaid / cost.total) * 100)}%` }} /></div>
          <p className="num">{naira(l.repaid)} repaid of {naira(cost.total)}{l.paidOutOn ? `, paid out ${shortDate(l.paidOutOn)}` : ''}</p>
          {l.repayments.length > 0 && <ul className="num text-[15px] text-ink-2" aria-label="Repayments">{l.repayments.slice(0, 12).map((r, i) => <li key={i}>{shortDate(r.day)}: {naira(r.amount)}</li>)}</ul>}
        </div>
      ) : bank ? <p className="num text-[15px] text-ink-2">{l.rate}% a month: {naira(cost.total)} to repay in all</p> : !['declined', 'withdrawn'].includes(l.status) && <Cost amount={l.amount} rate={l.rate} months={l.months} />}
      {bank && (l.snapshot ? (
        <div className="space-y-2">
          <button type="button" className="font-bold text-leaf hover:underline" aria-expanded={records} onClick={() => setRecords(!records)}>{records ? 'Hide the farm records' : 'See the farm records they shared'}</button>
          {records && <><Snapshot s={l.snapshot} /><p className="text-sm text-ink-3">From the farmer’s own record book on {dayOf(l.createdAt)}. Agromoni has not checked it.</p></>}
        </div>
      ) : <p className="text-sm text-ink-3">They did not share farm records.</p>)}
      <Contact name={l.otherName} phone={l.otherPhone} />
      {form ? <LoanForm l={l} step={form} onDone={() => setForm(null)} /> : (
        <Steps steps={steps} labels={STEP_LABELS} action="loan.step" id={l.id}
          ask={{ withdraw: 'Withdraw this application?', accept: `Accept this loan? You will have to pay back ${naira(cost.total)} over ${l.months} months.` }}
          onForm={{ offer: () => setForm('offer'), decline: () => setForm('decline'), disburse: () => setForm('disburse'), repayment: () => setForm('repayment') }} />
      )}
    </li>
  );
}

function LoanForm({ l, step, onDone }: { l: Loan; step: LoanStep; onDone: () => void }) {
  const today = localToday();
  const total = loanCost(l.amount, l.rate, l.months);
  const [amount, setAmount] = useState(step === 'repayment' ? Math.min(total.monthly, total.total - l.repaid) : l.amount);
  const [months, setMonths] = useState(l.months);
  const [rate, setRate] = useState(l.rate);
  const [day, setDay] = useState(today);
  const [note, setNote] = useState('');
  const data = () => ({ id: l.id, step, ...(step === 'offer' ? { amount, months: Math.round(months), rate, note } : step === 'decline' ? { note } : step === 'repayment' ? { amount, day } : { day }) });
  return (
    <ActForm label={STEP_LABELS[step]} action="loan.step" submit={{ offer: 'Send the offer', decline: 'Decline', disburse: 'Record it', repayment: 'Record it' }[step as 'offer'] ?? 'Save'} data={data} check={() => ((step === 'offer' || step === 'repayment') && amount <= 0 ? 'Enter the amount.' : null)} onDone={onDone} onCancel={onDone}>
      <div className="grid gap-4 sm:grid-cols-3">
        {(step === 'offer' || step === 'repayment') && <MoneyField label={step === 'offer' ? 'Amount you will lend' : 'Amount repaid'} value={amount} onChange={setAmount} />}
        {step === 'offer' && <Field label="Months"><NumberInput className="field num" value={months} onChange={setMonths} aria-label="Months" /></Field>}
        {step === 'offer' && <Field label="Interest, % a month" hint={`Not above ${l.rate}%.`}><NumberInput className="field num" value={rate} onChange={setRate} aria-label="Interest, % a month" /></Field>}
        {(step === 'disburse' || step === 'repayment') && <Field label={step === 'disburse' ? 'Day you paid it out' : 'Day it was repaid'}><input className="field" type="date" max={today} value={day} onChange={(e) => setDay(e.target.value)} /></Field>}
      </div>
      {(step === 'offer' || step === 'decline') && <Field label={step === 'decline' ? 'Reason' : 'Note to the farmer'} optional hint="The farmer will see this."><input className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} /></Field>}
    </ActForm>
  );
}
