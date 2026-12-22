import type { ReactNode } from 'react';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * The adire band: indigo cloth with a resist-dye pattern (see .band in
 * index.css), holding the day's number in gold. Used on Today, on the
 * landing page and, for the price that holds today, on Last price.
 */
export function Band({ children, className = '', as: Tag = 'div', ...rest }: { children: ReactNode; className?: string; as?: 'div' | 'header' | 'section'; 'aria-labelledby'?: string }) {
  return (
    <Tag className={`band ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

/** The date as the almanac prints it: a big gold day number, the weekday and month beside it. */
export function DayNumeral({ date, place }: { date: string; place?: string }) {
  const d = new Date(`${date}T12:00:00Z`);
  return (
    <p className="flex items-end gap-3">
      <span className="num text-numeral text-gold">{d.getUTCDate()}</span>
      <span className="pb-1.5 text-label leading-snug text-on-indigo-2">
        <span className="block font-medium text-paper">{WEEKDAYS[d.getUTCDay()]}</span>
        <span className="block">
          {MONTHS[d.getUTCMonth()]} {d.getUTCFullYear()}
          {place ? `, ${place}` : ''}
        </span>
      </span>
    </p>
  );
}
