import { describe, expect, it } from 'vitest';
import { addDays, dayDate } from '../src/lib/dates';
import { buildAlerts, type FieldView, type GroupView } from '../src/lib/agenda';
import { scaledCrop } from '../src/lib/crops';
import { checkSpray, fieldSprays, harvestHold, harvestOpens, nearHarvest, safeFrom, type Spray } from '../src/lib/sprays';
import type { StockItem, StockMove } from '../src/lib/stock';
import type { Farm } from '../src/lib/types';

const today = '2026-11-24'; // a Tuesday
const cowpea = scaledCrop('cowpea', 'medium'); // harvest window opens at day 70

const spray = (s: Partial<Spray> & Pick<Spray, 'id' | 'date'>): Spray => ({ fieldId: 'f1', seasonId: 'S1', product: 'Lambda', phiDays: 7, ...s });

describe('harvest interval', () => {
  it('puts the safe day at the spray day plus the label days, and never guesses one', () => {
    expect(safeFrom({ date: '2026-11-21', phiDays: 7 })).toBe('2026-11-28');
    expect(safeFrom({ date: '2026-11-21', phiDays: 0 })).toBe('2026-11-21');
    expect(safeFrom({ date: '2026-11-21', phiDays: null })).toBeNull();
  });

  it('keeps a field to its own sprays this season, newest first', () => {
    const farm = { id: 'f1', seasonId: 'S1', plantingDate: '2026-09-15' };
    const all = [spray({ id: 'a', date: '2026-11-01' }), spray({ id: 'b', date: '2026-11-20' }), spray({ id: 'old', date: '2026-06-01', seasonId: 'S0' }), spray({ id: 'other', date: '2026-11-20', fieldId: 'f2' })];
    expect(fieldSprays(all, farm).map((s) => s.id)).toEqual(['b', 'a']);
    // A field without a season id uses its planting date as one.
    expect(fieldSprays([spray({ id: 'p', date: '2026-11-01', seasonId: '2026-09-15' })], { id: 'f1', plantingDate: '2026-09-15' })).toHaveLength(1);
  });

  it('holds the harvest until the last interval ends, and is safe on that day', () => {
    const sprays = [spray({ id: 'a', date: '2026-11-21', phiDays: 7 }), spray({ id: 'b', date: '2026-11-10', phiDays: 21, product: 'Cypermethrin' })];
    const hold = harvestHold(sprays, today);
    expect(hold.until).toBe('2026-12-01');
    expect(hold.running.map((r) => r.spray.id)).toEqual(['b', 'a']);
    expect(harvestHold(sprays, '2026-11-30').until).toBe('2026-12-01');
    expect(harvestHold(sprays, '2026-12-01').until).toBeNull();
    // A spray entered for a later day does not hold today's harvest.
    expect(harvestHold([spray({ id: 'f', date: '2026-11-26' })], today).until).toBeNull();
  });

  it('asks for the label when no interval was entered, for a month', () => {
    const s = spray({ id: 'u', date: '2026-11-20', phiDays: null });
    expect(harvestHold([s], today)).toEqual({ until: null, running: [], unknown: [s] });
    expect(harvestHold([s], addDays('2026-11-20', 30)).unknown).toEqual([]);
  });

  it('counts as near harvest from a week before the window opens', () => {
    expect(nearHarvest(cowpea, 62)).toBe(false);
    expect(nearHarvest(cowpea, 63)).toBe(true);
    expect(harvestOpens(cowpea, '2026-09-15')).toBe('2026-11-24');
  });

  it('checks the form', () => {
    expect(checkSpray('  ', '7')).toBe("Write the product's name.");
    expect(checkSpray('Lambda', '')).toBeNull();
    expect(checkSpray('Lambda', '0')).toBeNull();
    expect(checkSpray('Lambda', '120')).toBeNull();
    expect(checkSpray('Lambda', '121')).toBe('Check the days on the label.');
    expect(checkSpray('Lambda', '2.5')).toBe('Check the days on the label.');
    expect(checkSpray('Lambda', 'abc')).toBe('Check the days on the label.');
  });
});

describe('harvest interval alerts', () => {
  const farmAt = (dap: number): Farm => ({ id: 'f1', name: 'Bean plot', lat: 7.4, lng: 3.9, crop: 'cowpea', plantingDate: addDays(today, -dap), seasonId: 'S1', maturity: 'medium', sizeHa: 1, water: 'rainfed', createdAt: '2026-08-01T00:00:00Z' });
  const view = (dap: number): FieldView => ({ farm: farmAt(dap), plan: [], today, crop: cowpea, forecast: null });
  const base = { groups: [] as GroupView[], stock: [] as StockItem[], moves: [] as StockMove[], done: new Set<string>(), today, lastBackup: null, since: null };
  const phi = (dap: number, sprays: Spray[]) => buildAlerts({ ...base, fields: [view(dap)], sprays }).filter((a) => a.id.startsWith('phi'));

  it('warns in the harvest window while a label interval is running', () => {
    const [a] = phi(72, [spray({ id: 'a', date: '2026-11-21', phiDays: 7 })]);
    expect(a.severity).toBe('urgent');
    expect(a.title).toBe(`Not safe to harvest yet: wait until ${dayDate('2026-11-28')}`);
    expect(a.title).toBe('Not safe to harvest yet: wait until Sat 28 Nov');
    expect(a.detail).toBe('Lambda sprayed on 21 Nov, 7 days on the label.');
    expect(a.target).toEqual({ to: 'field', fieldId: 'f1', tab: 'today' });
  });

  it('warns less loudly in the week before the window, and not at all earlier', () => {
    expect(phi(65, [spray({ id: 'a', date: '2026-11-21' })])[0].severity).toBe('warn');
    expect(phi(40, [spray({ id: 'a', date: '2026-11-21' })])).toEqual([]);
    expect(phi(72, [spray({ id: 'a', date: '2026-11-10' })])).toEqual([]);
  });

  it('asks for the label near harvest when the interval is unknown', () => {
    const [a] = phi(72, [spray({ id: 'u', date: '2026-11-20', phiDays: null, product: 'Sniper' })]);
    expect(a.title).toBe('Read the label before you harvest');
    expect(a.detail).toBe('Sniper sprayed on 20 Nov with no harvest interval entered.');
  });
});
