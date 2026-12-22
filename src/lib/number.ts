export const count = (n: number) => n.toLocaleString('en-NG', { maximumFractionDigits: 2 });
export const naira = (n: number) => `${n < 0 ? '−' : ''}₦${Math.round(Math.abs(n)).toLocaleString('en-NG')}`;

/** Largest number a field takes: a billion naira is past any small batch. */
export const MAX = 999_999_999;

/**
 * Reads what was typed. Blank or unreadable is null, never zero. Birds are
 * whole; money and bags may have a decimal part ("3.5 bags").
 */
export function parse(text: string, whole: boolean): number | null {
  const cleaned = text.replace(/[₦,\s]/g, '');
  if (!/^\d*\.?\d*$/.test(cleaned) || !/\d/.test(cleaned)) return null;
  const n = Math.min(MAX, Number(cleaned));
  return whole ? Math.floor(n) : n;
}
