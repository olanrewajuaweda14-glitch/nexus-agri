import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Warning as AlertTriangle, ArrowsClockwise as RefreshCw } from './icons';

export function Section({ title, aside, children, id }: { title: string; aside?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="space-y-3" id={id} aria-labelledby={id ? `${id}-h` : undefined}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={id ? `${id}-h` : undefined} className="text-heading leading-tight">
          {title}
        </h2>
        {aside && <div className="text-label text-ink-3">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

export function SourceTag({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center rounded-full border border-line px-2 py-0.5 text-caption leading-4 text-ink-3">{children}</span>;
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden />;
}

export function ErrorNote({ title, detail, onRetry }: { title: string; detail?: string | null; onRetry?: () => void }) {
  return (
    <div role="alert" className="card flex items-start gap-3 border-danger bg-danger-tint p-4">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-ink">{title}</p>
        {detail && <p className="mt-0.5 text-label text-ink-2">{detail}</p>}
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn btn-secondary shrink-0 px-3 py-1.5 text-label">
          <RefreshCw className="h-4 w-4" aria-hidden /> Retry
        </button>
      )}
    </div>
  );
}

export function Stat({ label, value, unit, note, tone, decimals = 0, format }: { label: string; value: ReactNode; unit?: string; note?: ReactNode; tone?: 'field' | 'water' | 'warning' | 'danger'; decimals?: number; format?: (n: number) => string }) {
  const color = tone ? { field: 'text-field', water: 'text-water', warning: 'text-warning', danger: 'text-danger' }[tone] : 'text-ink';
  if (typeof value === 'number') value = (format ?? ((n: number) => n.toFixed(decimals)))(value);
  return (
    <div className="min-w-0">
      <div className="stat-label">{label}</div>
      <div className={`mt-1 flex items-baseline gap-1 ${color}`}>
        <span className="num text-figure font-medium">{value}</span>
        {unit && <span className="text-label text-ink-3">{unit}</span>}
      </div>
      {note && <div className="mt-0.5 text-caption text-ink-3">{note}</div>}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label, wrap = false }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string; wrap?: boolean }) {
  if (wrap) {
    // Many options on a narrow phone: separate pills that wrap, never squashed labels.
    return (
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-label font-medium transition-colors ${value === o.value ? 'border-ink bg-ink text-paper' : 'border-line bg-paper text-ink-2 hover:text-ink'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    );
  }
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full border border-line bg-paper p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`whitespace-nowrap rounded-full px-3 py-1.5 text-label font-medium transition-colors ${value === o.value ? 'bg-ink text-paper' : 'text-ink-2 hover:text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Number box that lets people clear and retype freely (a plain controlled
 * <input type=number> snaps back to 0), and shows thousands separators when
 * not being edited so ₦495,000 is easy to read.
 */
export function NumberInput({ value, onChange, className = '', grouped = false, ...rest }: { value: number; onChange: (n: number) => void; className?: string; grouped?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>) {
  const fmt = (n: number) => (grouped ? n.toLocaleString('en-NG', { maximumFractionDigits: 2 }) : String(n));
  const [text, setText] = useState(() => fmt(value));
  const editing = useRef(false);
  // Follow outside changes (reset, other farm) but never rewrite the box while someone is typing in it.
  useEffect(() => {
    if (!editing.current) setText(fmt(value));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <input
      {...rest}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      className={className}
      value={text}
      onFocus={() => {
        editing.current = true;
      }}
      onBlur={() => {
        editing.current = false;
        setText(fmt(value));
      }}
      onChange={(e) => {
        setText(e.target.value);
        const n = parseFloat(e.target.value.replace(/[^\d.]/g, ''));
        onChange(Number.isFinite(n) && n >= 0 ? n : 0);
      }}
    />
  );
}

/**
 * The tabs inside a section (a field's Plan, Weather, Soil and water, Money;
 * Money's Overview, Savings, Owed, Store). Underlined, never pills, so they
 * read as places rather than filters.
 */
export function Tabs<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string; count?: number }[]; onChange: (v: T) => void }) {
  return (
    <div role="tablist" aria-label={label} className="-mb-px flex gap-5 overflow-x-auto [scrollbar-width:none]">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={`shrink-0 border-b-2 pb-2.5 pt-2 text-label font-medium transition-colors duration-150 ${on ? 'border-field text-ink' : 'border-transparent text-ink-2 hover:text-ink'}`}
          >
            {o.label}
            {!!o.count && <span className="num ml-1.5 rounded-full bg-danger-tint px-1.5 text-caption text-danger">{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
