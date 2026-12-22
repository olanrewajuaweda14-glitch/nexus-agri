import { EMPTY, FIELDS, type Batch } from './batch';

/** Nexus Agri kept its records under `na:` keys on this same address. They are left alone. */
export const KEY = 'last-price:batch';

/** Reads the saved batch. Anything that isn't a sensible number becomes blank. */
export function loadBatch(): Batch {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return EMPTY;
    const saved = raw as Record<string, unknown>;
    return Object.fromEntries(FIELDS.map((f) => [f, typeof saved[f] === 'number' && Number.isFinite(saved[f]) && saved[f] >= 0 ? saved[f] : null])) as Batch;
  } catch {
    return EMPTY;
  }
}

/** Returns false when the phone refused to save (private mode, full storage). */
export function saveBatch(b: Batch): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(b));
    return true;
  } catch {
    return false;
  }
}
