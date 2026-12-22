import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { count, parse } from '../lib/number';

interface Props {
  label: string;
  hint?: string;
  value: number | null;
  onChange: (n: number | null) => void;
  /** Shows ₦ inside the box. */
  money?: boolean;
  /** Bags can be halved; birds can't. */
  fraction?: boolean;
  invalid?: boolean;
  describedBy?: string;
  large?: boolean;
}

/**
 * One line of the notebook. While it's being typed in, the box shows what was
 * typed; afterwards it shows thousands separators.
 */
export function NumberField({ label, hint, value, onChange, money, fraction, invalid, describedBy, large }: Props) {
  const id = useId();
  const show = (n: number | null) => (n == null ? '' : count(n));
  const [text, setText] = useState(() => show(value));
  const typing = useRef(false);

  useEffect(() => {
    if (!typing.current) setText(show(value));
  }, [value]);

  return (
    <div className="row">
      <label htmlFor={id} className={large ? 'text-body' : 'text-label'}>
        {label}
        {hint && (
          <span id={`${id}-hint`} className="block text-ink-3">
            {hint}
          </span>
        )}
      </label>
      <div className="relative">
        {money && (
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-ink-3" aria-hidden>
            ₦
          </span>
        )}
        <input
          id={id}
          type="text"
          inputmode={fraction ? 'decimal' : 'numeric'}
          autocomplete="off"
          enterkeyhint="next"
          className={`field num text-right ${money ? 'pl-8' : ''}`}
          aria-invalid={invalid || undefined}
          aria-describedby={[hint && `${id}-hint`, describedBy].filter(Boolean).join(' ') || undefined}
          value={text}
          onFocus={() => {
            typing.current = true;
          }}
          onInput={(e) => {
            setText(e.currentTarget.value);
            onChange(parse(e.currentTarget.value, !fraction));
          }}
          onBlur={() => {
            typing.current = false;
            setText(show(value));
          }}
        />
      </div>
    </div>
  );
}
