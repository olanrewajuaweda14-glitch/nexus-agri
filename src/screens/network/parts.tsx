/** Small pieces every Agromoni screen shares. */
import { useState, type FormEvent, type ReactNode } from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import { NET_UNITS, showPhone, STATES, STATUS, unitName, type Tone } from '../../lib/net/shared';
import { useAct } from '../../lib/net/client';
import { shortDate } from '../../lib/dates';
import { ErrorNote, NumberInput, Skeleton } from '../../components/ui';

const TONES: Record<Tone, string> = {
  wait: 'bg-sun-soft text-sun',
  good: 'bg-leaf-soft text-leaf-deep',
  bad: 'bg-clay-soft text-clay',
  plain: 'bg-line-2 text-ink-2',
};
export function Pill({ tone = 'plain', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[13px] font-bold ${TONES[tone]}`}>{children}</span>;
}
export function StatusPill({ kind, status }: { kind: keyof typeof STATUS; status: string }) {
  const [label, tone] = STATUS[kind]?.[status] ?? [status, 'plain' as Tone];
  return <Pill tone={tone}>{label}</Pill>;
}

export function ViewHead({ title, children, aside }: { title: string; children?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-[26px] font-bold leading-tight">{title}</h2>
        {children && <p className="mt-1 max-w-prose text-ink-2">{children}</p>}
      </div>
      {aside}
    </header>
  );
}

export function Field({ label, optional, hint, children, className = '' }: { label: string; optional?: boolean; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block font-bold">
        {label} {optional && <span className="font-normal text-ink-3">(optional)</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-sm text-ink-3">{hint}</span>}
    </label>
  );
}
export function MoneyField({ label, value, onChange, optional, hint, className }: { label: string; value: number; onChange: (n: number) => void; optional?: boolean; hint?: ReactNode; className?: string }) {
  return (
    <Field label={label} optional={optional} hint={hint} className={className}>
      <span className="relative block">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3">₦</span>
        <NumberInput className="field num pl-7" grouped value={value} onChange={(n) => onChange(Math.round(n))} aria-label={label} />
      </span>
    </Field>
  );
}
export function StateSelect({ value, onChange, any, label = 'State' }: { value: string; onChange: (s: string) => void; any?: string; label?: string }) {
  return (
    <select className="field" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      {any && <option value="">{any}</option>}
      {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
    </select>
  );
}
/** Several states, as pills to tap on and off. */
export function StatesPicker({ value, onChange, label }: { value: string[]; onChange: (s: string[]) => void; label: string }) {
  const all = value.length === STATES.length;
  return (
    <fieldset>
      <legend className="mb-1 font-bold">{label}</legend>
      <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-line bg-card p-2">
        <button type="button" aria-pressed={all} onClick={() => onChange(all ? [] : [...STATES])} className={`rounded-full border px-3 py-1 text-sm font-bold ${all ? 'border-forest bg-forest text-forest-ink' : 'border-line text-ink-2'}`}>All states</button>
        {STATES.map((s) => {
          const on = value.includes(s);
          return (
            <button key={s} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== s) : [...value, s])} className={`rounded-full border px-3 py-1 text-sm ${on ? 'border-forest bg-forest font-bold text-forest-ink' : 'border-line text-ink-2'}`}>
              {s}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export const qtyWords = (qty: number, unit: string) => `${qty.toLocaleString('en-NG', { maximumFractionDigits: 2 })} ${unitName(unit, qty)}`;
export const UnitOptions = () => <>{NET_UNITS.map((u) => <option key={u.id} value={u.id}>{u.many}</option>)}</>;
/** A server timestamp as a short local date. */
export const dayOf = (iso: string) => shortDate(new Date(Date.parse(iso) + 3600_000).toISOString().slice(0, 10));
export const statesText = (s: string[]) => (s.length >= STATES.length ? 'All states' : s.length > 5 ? `${s.slice(0, 4).join(', ')} and ${s.length - 4} more` : s.join(', '));

/** Call or WhatsApp the other person, once numbers are shared. */
export function Contact({ name, phone }: { name: string; phone: string | null }) {
  if (!phone) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <a href={`tel:${phone}`} className="inline-flex items-center gap-1.5 font-bold text-leaf hover:underline" aria-label={`Call ${name}`}>
        <Phone className="h-4 w-4" aria-hidden /> <span className="num">{showPhone(phone)}</span>
      </a>
      <a href={`https://wa.me/${phone.slice(1)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-bold text-leaf hover:underline" aria-label={`WhatsApp ${name}`}>
        <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
      </a>
    </p>
  );
}

export function Loading({ error, reload }: { error: string | null; reload: () => void }) {
  if (error) return <ErrorNote title="This could not be loaded" detail={error} onRetry={reload} />;
  return <div className="space-y-3" role="status" aria-label="Loading"><Skeleton className="h-24" /><Skeleton className="h-24" /></div>;
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-ink-2">{children}</p>;
}

/** A form that runs one action, shows why it was refused, and closes when it worked. */
export function ActForm({ label, action, data, submit, onDone, onCancel, check, children }: {
  label: string;
  action: string;
  data: () => unknown;
  submit: string;
  onDone?: (result: any) => void;
  onCancel?: () => void;
  /** Returns what is missing, or null when the form is ready. */
  check?: () => string | null;
  children: ReactNode;
}) {
  const { run, busy, error, setError } = useAct();
  const send = async (e: FormEvent) => {
    e.preventDefault();
    const missing = check?.();
    if (missing) return setError(missing);
    const r = await run(action, data());
    if (r) onDone?.(r);
  };
  return (
    <form onSubmit={send} aria-label={label} className="space-y-4 rounded-xl border border-line bg-card p-4" noValidate>
      {children}
      {error && <p role="alert" className="font-bold text-clay">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="btn btn-primary press">{busy ? 'Sending…' : submit}</button>
        {onCancel && <button type="button" className="btn btn-ghost press" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

/** Buttons for the steps open to this person now. `ask` steps are confirmed first. */
export function Steps<S extends string>({ steps, labels, action, id, ask = {}, onForm }: {
  steps: S[];
  labels: Partial<Record<S, string>>;
  action: string;
  id: string;
  ask?: Partial<Record<S, string>>;
  /** Steps that need more than a tap open a form instead. */
  onForm?: Partial<Record<S, () => void>>;
}) {
  const { run, busy, error } = useAct();
  const quiet = ['decline', 'cancel', 'withdraw', 'drop'];
  const shown = steps.filter((s) => labels[s]);
  if (!shown.length) return error ? <p role="alert" className="font-bold text-clay">{error}</p> : null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {shown.map((s) => (
          <button
            key={s}
            type="button"
            disabled={busy}
            className={`btn press px-4 py-2 text-[15px] ${quiet.includes(s) ? 'btn-ghost' : 'btn-primary'}`}
            onClick={() => (onForm?.[s] ? onForm[s]!() : (!ask[s] || confirm(ask[s])) && run(action, { id, step: s }))}
          >
            {labels[s]}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="font-bold text-clay">{error}</p>}
    </div>
  );
}

/** For administrators: take something down, with the reason its owner will read. */
export function TakeDown({ kind, id, title }: { kind: 'listing' | 'service' | 'loan' | 'programme'; id: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  if (!open) return <button type="button" className="btn btn-ghost px-3 py-1.5 text-sm text-clay" onClick={() => setOpen(true)}>Take down</button>;
  return (
    <ActForm label={`Take down ${title}`} action="admin.remove" data={() => ({ kind, id, note })} submit="Take it down" onCancel={() => setOpen(false)}>
      <Field label="Reason" hint="The owner will see this."><input className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} autoFocus /></Field>
    </ActForm>
  );
}
