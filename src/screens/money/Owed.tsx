import { useState } from 'react';
import { HandCoins, Coins, PencilSimple, Trash } from '../../components/icons';
import type { Farm } from '../../lib/types';
import { useHub } from '../../lib/hub';
import { useNav } from '../../lib/nav';
import { localToday, relativeDay, shortDate } from '../../lib/dates';
import { naira } from '../../lib/format';
import { balanceOf, checkPayment, debtTotals, dueState, isSettled, openDebts, paidSoFar, type Debt, type DebtDir } from '../../lib/moni';
import { fileMoney, unfile, type SaleChip, type SpendChip } from '../../lib/fileMoney';
import { Day, Field, Naira } from '../Record';

/**
 * Sales on credit and inputs bought on credit. A debt is not money in or out:
 * each payment is, and it is filed once, in the same place a cash sale or
 * purchase would be, so the farm's books stay right.
 */
export function Owed({ farms }: { farms: Farm[] }) {
  const hub = useHub();
  const nav = useNav();
  const today = localToday();
  const t = debtTotals(hub.debts, today);
  const settled = hub.debts.filter(isSettled).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-10">
      <header className="space-y-4">
        <div>
          <h1 className="text-title">Money owed</h1>
          <p className="mt-1 max-w-prose text-ink-2">Sales on credit and inputs bought on credit. Nothing counts as money in or out until it is paid.</p>
        </div>
        <dl className="grid grid-cols-2 gap-3 sm:max-w-md">
          <div>
            <dt className="stat-label">Owed to you</dt>
            <dd className="num text-figure">{naira(t.owedToMe, true)}</dd>
          </div>
          <div>
            <dt className="stat-label">You owe</dt>
            <dd className="num text-figure">{naira(t.iOwe, true)}</dd>
          </div>
        </dl>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary press" onClick={() => nav.record('received', true)}>
            <HandCoins className="h-4 w-4" aria-hidden /> Sold on credit
          </button>
          <button type="button" className="btn btn-secondary press" onClick={() => nav.record('spent', true)}>
            <Coins className="h-4 w-4" aria-hidden /> Bought on credit
          </button>
        </div>
      </header>

      <DebtList title="Owed to you" dir="owed-to-me" farms={farms} empty="Nobody owes you money. When you sell on credit, record it here and tick off each payment." />
      <DebtList title="You owe" dir="i-owe" farms={farms} empty="You owe nobody. Inputs bought on credit go here, with the day they are due." />

      {settled.length > 0 && (
        <details>
          <summary className="cursor-pointer text-label font-medium text-ink-2 hover:text-ink">Paid off ({settled.length})</summary>
          <ul className="mt-3 space-y-3">
            {settled.map((d) => <DebtRow key={d.id} debt={d} farms={farms} />)}
          </ul>
        </details>
      )}
    </div>
  );
}

function DebtList({ title, dir, farms, empty }: { title: string; dir: DebtDir; farms: Farm[]; empty: string }) {
  const hub = useHub();
  const list = openDebts(hub.debts, dir);
  const id = dir === 'owed-to-me' ? 'owed-me' : 'owed-by-me';
  return (
    <section className="space-y-3" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="text-heading">
        {title} <span className="num text-ink-3">{list.length || ''}</span>
      </h2>
      {list.length === 0 ? <p className="text-ink-2">{empty}</p> : (
        <ul className="space-y-3" aria-label={title}>
          {list.map((d) => <DebtRow key={d.id} debt={d} farms={farms} />)}
        </ul>
      )}
    </section>
  );
}

function DebtRow({ debt, farms }: { debt: Debt; farms: Farm[] }) {
  const hub = useHub();
  const today = localToday();
  const [mode, setMode] = useState<'view' | 'pay' | 'edit'>('view');
  const left = balanceOf(debt);
  const paid = paidSoFar(debt);
  const st = dueState(debt, today);
  const partName = debt.part.startsWith('f:') ? farms.find((f) => f.id === debt.part.slice(2))?.name : debt.part.startsWith('g:') ? hub.groups.find((g) => g.id === debt.part.slice(2))?.name : 'The whole farm';

  const remove = () => {
    const n = debt.payments.length;
    const msg = n
      ? `Delete this debt and its ${n} payment${n === 1 ? '' : 's'}? The payments come out of the books too.`
      : `Delete this debt with ${debt.who}?`;
    if (!confirm(msg)) return;
    debt.payments.forEach((p) => p.filed && unfile(hub, farms, p.filed));
    const g = debt.part.startsWith('g:') ? debt.part.slice(2) : null;
    if (debt.soldEventId && g) hub.deleteEvent(g, debt.soldEventId);
    hub.deleteDebt(debt.id);
  };

  if (mode === 'edit') return <li><EditDebt debt={debt} onDone={() => setMode('view')} /></li>;

  return (
    <li className="rounded-card border border-line bg-paper">
      <div className="flex items-start gap-3 p-4">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{debt.who}</p>
          <p className="text-label text-ink-2">{debt.what}{partName ? `, ${partName}` : ''}</p>
          <p className={`mt-1 text-label ${st.kind === 'late' ? 'font-medium text-danger' : st.kind === 'due' && st.days <= 3 ? 'font-medium text-warning' : 'text-ink-2'}`}>
            {st.kind === 'settled' && `Paid off. ${naira(debt.amount)} from ${shortDate(debt.date)}`}
            {st.kind === 'late' && `${st.days} day${st.days === 1 ? '' : 's'} late`}
            {st.kind === 'due' && `Due ${relativeDay(debt.due!, today)}`}
            {st.kind === 'no-date' && `Since ${shortDate(debt.date)}, no due date`}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="num text-lead ink-biro">{naira(left)}</p>
          {paid > 0 && <p className="num text-caption text-ink-2">{naira(paid)} paid of {naira(debt.amount)}</p>}
        </div>
      </div>

      {mode === 'pay' && <PaymentForm debt={debt} farms={farms} onDone={() => setMode('view')} />}

      {mode === 'view' && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line-2 px-3 py-2">
          {left > 0 && (
            <button type="button" className="btn btn-primary btn-sm press" onClick={() => setMode('pay')}>
              Record a payment
            </button>
          )}
          <span className="flex-1" />
          <button type="button" onClick={() => setMode('edit')} className="rounded-full p-2 text-ink-3 hover:bg-panel hover:text-ink" aria-label={`Edit the debt with ${debt.who}`}>
            <PencilSimple className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" onClick={remove} className="rounded-full p-2 text-ink-3 hover:bg-danger-tint hover:text-danger" aria-label={`Delete the debt with ${debt.who}`}>
            <Trash className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}

      {debt.payments.length > 0 && (
        <ul className="ruled mx-3 mb-3 overflow-hidden" aria-label={`Payments, ${debt.who}`}>
          {[...debt.payments].sort((a, b) => b.date.localeCompare(a.date)).map((p) => (
            <li key={p.id} className="ruled-row pr-1">
              <span className="ruled-date">{shortDate(p.date)}</span>
              <span className="min-w-0 flex-1 truncate ink-biro">{debt.dir === 'owed-to-me' ? 'Paid to you' : 'You paid'}</span>
              <span className="num shrink-0 ink-biro">{naira(p.amount)}</span>
              <button
                type="button"
                onClick={() => {
                  if (p.filed) unfile(hub, farms, p.filed);
                  hub.deletePayment(debt.id, p.id);
                }}
                className="rounded-full p-2 text-ink-3 hover:text-danger"
                aria-label={`Delete the payment of ${naira(p.amount)}`}
              >
                <Trash className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function PaymentForm({ debt, farms, onDone }: { debt: Debt; farms: Farm[]; onDone: () => void }) {
  const hub = useHub();
  const [amount, setAmount] = useState(balanceOf(debt));
  const [date, setDate] = useState(localToday());
  const [error, setError] = useState<string | null>(null);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = checkPayment(debt, amount);
    if (!ok.ok) return setError(ok.reason);
    const dir = debt.dir === 'owed-to-me' ? 'in' : 'out';
    const groups = hub.groups;
    const filed = fileMoney(hub, farms, groups, {
      dir,
      part: debt.part,
      date,
      amount,
      spend: dir === 'out' ? (debt.kind as SpendChip) : undefined,
      sale: dir === 'in' ? (debt.kind as SaleChip) : undefined,
      label: dir === 'in' ? `Payment from ${debt.who}: ${debt.what}` : `Paid ${debt.who}: ${debt.what}`,
    });
    hub.addPayment(debt.id, { date, amount, filed: filed.ref });
    onDone();
  };
  return (
    <form onSubmit={submit} className="space-y-4 border-t border-line-2 bg-panel p-4" aria-label={`Payment, ${debt.who}`}>
      <Field label={debt.dir === 'owed-to-me' ? 'How much they paid' : 'How much you paid'} note={`Goes into the books as money ${debt.dir === 'owed-to-me' ? 'in' : 'out'} on the day you pick.`}>
        <Naira value={amount} onChange={setAmount} label="Payment in naira" />
      </Field>
      <Day value={date} onChange={setDate} />
      {error && <p role="alert" className="text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary press">Save payment</button>
        <button type="button" className="btn btn-secondary press" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

function EditDebt({ debt, onDone }: { debt: Debt; onDone: () => void }) {
  const hub = useHub();
  const [who, setWho] = useState(debt.who);
  const [what, setWhat] = useState(debt.what);
  const [amount, setAmount] = useState(debt.amount);
  const [due, setDue] = useState(debt.due ?? '');
  const [error, setError] = useState<string | null>(null);
  const paid = paidSoFar(debt);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!who.trim()) return setError('Say who it is.');
    if (!(amount > 0)) return setError('Enter the amount.');
    if (amount < paid) return setError(`${naira(paid)} has been paid already, so the debt cannot be less than that.`);
    if (due && due < debt.date) return setError('The day it is due cannot be before the day of the sale.');
    hub.saveDebt({ ...debt, who: who.trim().slice(0, 60), what: what.trim() || debt.what, amount, due: due || undefined });
    onDone();
  };
  return (
    <form onSubmit={submit} className="space-y-4 rounded-card border border-line bg-paper p-4" aria-label={`Edit the debt with ${debt.who}`}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={debt.dir === 'owed-to-me' ? 'Who owes you' : 'Who you owe'}>
          <input className="field" value={who} onChange={(e) => setWho(e.target.value)} maxLength={60} />
        </Field>
        <Field label="For">
          <input className="field" value={what} onChange={(e) => setWhat(e.target.value)} maxLength={80} />
        </Field>
        <Field label="Amount">
          <Naira value={amount} onChange={setAmount} label="Amount in naira" />
        </Field>
        <Field label="Due (optional)">
          <input className="field num" type="date" value={due} min={debt.date} onChange={(e) => setDue(e.target.value)} aria-label="Due date" />
        </Field>
      </div>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary press">Save changes</button>
        <button type="button" className="btn btn-secondary press" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}
