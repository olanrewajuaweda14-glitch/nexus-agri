import { useState } from 'react';
import { PiggyBank, Plus, Trash, PencilSimple } from '../../components/icons';
import { useHub } from '../../lib/hub';
import { addDays, localToday, shortDate } from '../../lib/dates';
import { naira } from '../../lib/format';
import { newId } from '../../lib/stock';
import { goalStatus, savedSoFar, type SavingsGoal } from '../../lib/moni';
import { Day, Field, Naira } from '../Record';

/**
 * Money put aside for something the farm needs: next season's fertilizer, a
 * new flock, a water pump. Savings are not spending, so they never touch the
 * books; this only keeps count and says how much a week finishes the goal.
 */
export function Savings({ startAdding = false }: { startAdding?: boolean }) {
  const hub = useHub();
  const today = localToday();
  const [adding, setAdding] = useState(startAdding);
  const open = hub.savings.filter((g) => goalStatus(g, today).kind !== 'done');
  const reached = hub.savings.filter((g) => goalStatus(g, today).kind === 'done');

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-title">Savings</h1>
          <p className="mt-1 max-w-prose text-ink-2">Put money aside for the next season's inputs or for new animals.</p>
        </div>
        {!adding && (
          <button type="button" className="btn btn-primary press" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" aria-hidden /> Add a goal
          </button>
        )}
      </header>

      {adding && <GoalForm onDone={() => setAdding(false)} />}

      {!hub.savings.length && !adding && (
        <div className="rounded-card border border-line bg-paper p-5">
          <PiggyBank className="h-7 w-7 text-indigo" aria-hidden />
          <p className="mt-3 max-w-prose text-lead">Say what you are saving for, how much it costs and when you need it. The app works out how much to put aside each week.</p>
        </div>
      )}

      <ul className="space-y-4" aria-label="Savings goals">
        {open.map((g) => <GoalCard key={g.id} goal={g} />)}
      </ul>

      {reached.length > 0 && (
        <section className="space-y-3" aria-labelledby="reached-h">
          <h2 id="reached-h" className="text-heading">Reached</h2>
          <ul className="space-y-4">
            {reached.map((g) => <GoalCard key={g.id} goal={g} />)}
          </ul>
        </section>
      )}
    </div>
  );
}

function GoalForm({ initial, onDone }: { initial?: SavingsGoal; onDone: () => void }) {
  const hub = useHub();
  const today = localToday();
  const [name, setName] = useState(initial?.name ?? '');
  const [target, setTarget] = useState(initial?.target ?? 0);
  const [by, setBy] = useState(initial?.by ?? addDays(today, 120));
  const [error, setError] = useState<string | null>(null);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Say what the money is for.');
    if (!(target > 0)) return setError('Enter how much it costs.');
    if (!by || by <= today) return setError('Pick a day after today.');
    hub.saveGoal({ id: initial?.id ?? newId('goal'), name: name.trim().slice(0, 60), target, by, createdAt: initial?.createdAt ?? new Date().toISOString(), deposits: initial?.deposits ?? [] });
    onDone();
  };
  return (
    <form onSubmit={submit} className="space-y-4 rounded-card border border-line bg-paper p-4 sm:p-5" aria-label={initial ? `Edit ${initial.name}` : 'New savings goal'}>
      <Field label="What it is for">
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Fertilizer for the rainy season" autoFocus={!initial} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="How much it costs">
          <Naira value={target} onChange={setTarget} label="Target in naira" />
        </Field>
        <Field label="Needed by">
          <input className="field num" type="date" value={by} min={addDays(today, 1)} onChange={(e) => setBy(e.target.value)} aria-label="Needed by" />
        </Field>
      </div>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary press">{initial ? 'Save changes' : 'Save goal'}</button>
        <button type="button" className="btn btn-secondary press" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

function GoalCard({ goal }: { goal: SavingsGoal }) {
  const hub = useHub();
  const today = localToday();
  const [mode, setMode] = useState<'view' | 'in' | 'out' | 'edit'>('view');
  const st = goalStatus(goal, today);
  const saved = savedSoFar(goal);
  const share = Math.min(1, saved / goal.target);

  if (mode === 'edit') return <li><GoalForm initial={goal} onDone={() => setMode('view')} /></li>;

  return (
    <li className="rounded-card border border-line bg-paper">
      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <h3 className="min-w-0 flex-1 text-lead font-medium">{goal.name}</h3>
          <button type="button" onClick={() => setMode('edit')} className="rounded-full p-2 text-ink-3 hover:bg-panel hover:text-ink" aria-label={`Edit ${goal.name}`}>
            <PencilSimple className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => confirm(`Delete the goal "${goal.name}"? The amounts you put aside stay with you; only this list is removed.`) && hub.deleteGoal(goal.id)}
            className="rounded-full p-2 text-ink-3 hover:bg-danger-tint hover:text-danger"
            aria-label={`Delete ${goal.name}`}
          >
            <Trash className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <p className="num flex flex-wrap items-baseline gap-x-2">
          <span className="text-figure">{naira(saved)}</span>
          <span className="text-ink-2">of {naira(goal.target)}, by {shortDate(goal.by)}</span>
        </p>
        <div className="h-2.5 rounded-full bg-line-2" role="img" aria-label={`${Math.round(share * 100)}% saved`}>
          <div className="h-full rounded-full bg-leaf" style={{ width: `${Math.max(share > 0 ? 2 : 0, share * 100)}%` }} />
        </div>
        <p className={st.kind === 'behind' || st.kind === 'late' ? 'font-medium text-warning' : st.kind === 'done' ? 'font-medium text-leaf' : 'text-ink-2'}>
          {st.kind === 'done' && 'Goal reached.'}
          {st.kind === 'on-track' && <>To finish by {shortDate(goal.by)}, save <b className="num text-ink">{naira(st.perWeek)}</b> a week.</>}
          {st.kind === 'behind' && <><span className="num">{naira(st.perWeek)}</span> a week from now on to finish by {shortDate(goal.by)}.</>}
          {st.kind === 'late' && <>The date has passed with <span className="num">{naira(st.left)}</span> still to save. Move the date or keep going.</>}
        </p>
        {mode === 'view' && (
          <div className="flex flex-wrap gap-2 pt-1">
            {st.kind !== 'done' && (
              <button type="button" className="btn btn-primary btn-sm press" onClick={() => setMode('in')}>
                <Plus className="h-4 w-4" aria-hidden /> Put money aside
              </button>
            )}
            {saved > 0 && (
              <button type="button" className="btn btn-secondary btn-sm press" onClick={() => setMode('out')}>
                Take some out
              </button>
            )}
          </div>
        )}
        {(mode === 'in' || mode === 'out') && <DepositForm goal={goal} out={mode === 'out'} max={saved} onDone={() => setMode('view')} />}
      </div>

      {goal.deposits.length > 0 && (
        <details className="border-t border-line-2">
          <summary className="cursor-pointer px-4 py-3 text-label font-medium text-ink-2 hover:text-ink sm:px-5">
            {goal.deposits.length} entr{goal.deposits.length === 1 ? 'y' : 'ies'}
          </summary>
          <ul className="ruled mx-3 mb-3 overflow-hidden" aria-label={`Money put aside for ${goal.name}`}>
            {[...goal.deposits].sort((a, b) => b.date.localeCompare(a.date)).map((d) => (
              <li key={d.id} className="ruled-row pr-1">
                <span className="ruled-date">{shortDate(d.date)}</span>
                <span className="min-w-0 flex-1 truncate">{d.note || (d.amount >= 0 ? 'Put aside' : 'Taken out')}</span>
                <span className={`num shrink-0 ${d.amount >= 0 ? 'text-leaf' : 'text-ink'}`}>{d.amount >= 0 ? '+' : '−'}{naira(Math.abs(d.amount))}</span>
                <button type="button" onClick={() => hub.deleteDeposit(goal.id, d.id)} className="rounded-full p-2 text-ink-3 hover:text-danger" aria-label="Delete this entry">
                  <Trash className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

function DepositForm({ goal, out, max, onDone }: { goal: SavingsGoal; out: boolean; max: number; onDone: () => void }) {
  const hub = useHub();
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(localToday());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!(amount > 0)) return setError('Enter the amount.');
    if (out && amount > max) return setError(`Only ${naira(max)} is saved.`);
    hub.addDeposit(goal.id, { date, amount: out ? -amount : amount, note: note.trim() || undefined });
    onDone();
  };
  return (
    <form onSubmit={submit} className="space-y-4 rounded-field bg-panel p-4" aria-label={out ? 'Take money out' : 'Put money aside'}>
      <Field label={out ? 'How much you took out' : 'How much you put aside'}>
        <Naira value={amount} onChange={setAmount} label="Amount in naira" />
      </Field>
      <Field label="Note (optional)">
        <input className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={60} placeholder={out ? 'e.g. paid the tractor' : 'e.g. from egg sales, with the esusu'} />
      </Field>
      <Day value={date} onChange={setDate} />
      {error && <p role="alert" className="text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary press">Save</button>
        <button type="button" className="btn btn-secondary press" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}
