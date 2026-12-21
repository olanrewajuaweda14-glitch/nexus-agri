/**
 * Files money where the rest of the app looks for it: a field's record book,
 * a group's log, or the farm ledger. Used by the Record page and by debt
 * payments, so a payment lands in exactly the same place a cash sale or
 * purchase would, and is counted once.
 */
import type { Farm } from './types';
import type { AnimalGroup } from './livestock';
import { addRecord, removeRecord } from './records';
import type { MoneyCat } from './ledger';
import type { Hub } from './hub';
import type { FiledRef } from './moni';

export type SpendChip = 'seed' | 'fert' | 'chem' | 'labour' | 'feed' | 'medicine' | 'transport' | 'tools' | 'other';
export type SaleChip = 'crop' | 'animals' | 'eggs' | 'other';

export const SPEND: { value: SpendChip; label: string }[] = [
  { value: 'feed', label: 'Feed' },
  { value: 'fert', label: 'Fertilizer' },
  { value: 'seed', label: 'Seed' },
  { value: 'chem', label: 'Chemicals' },
  { value: 'labour', label: 'Labour' },
  { value: 'medicine', label: 'Medicine' },
  { value: 'transport', label: 'Transport' },
  { value: 'tools', label: 'Tools' },
  { value: 'other', label: 'Other' },
];

export const SALE_LABEL: Record<SaleChip, string> = { crop: 'Crop sale', animals: 'Animals sold', eggs: 'Eggs', other: 'Other produce' };

type MoneyHub = Pick<Hub, 'addEvent' | 'deleteEvent' | 'addLedger' | 'deleteLedger'>;

export function fileMoney(
  hub: MoneyHub,
  farms: Farm[],
  groups: AnimalGroup[],
  o: { dir: 'in' | 'out'; part: string; date: string; amount: number; spend?: SpendChip; sale?: SaleChip; count?: number; kg?: number; label: string },
): { where: string; ref: FiledRef; undo: () => void } {
  const farm = o.part.startsWith('f:') ? farms.find((f) => f.id === o.part.slice(2)) : undefined;
  const group = o.part.startsWith('g:') ? groups.find((g) => g.id === o.part.slice(2)) : undefined;
  if (farm) {
    const cat = o.dir === 'out' ? ({ seed: 'seed', fert: 'fert', chem: 'chem', labour: 'labour', transport: 'haul' } as Record<string, string>)[o.spend ?? ''] ?? 'other' : undefined;
    const r = addRecord(farm, { date: o.date, kind: o.dir === 'out' ? 'expense' : 'sale', category: cat, label: o.label, amount: o.amount, kg: o.kg && o.kg > 0 ? o.kg : undefined });
    return { where: farm.name, ref: { to: 'field', farmId: farm.id, recordId: r.id }, undo: () => removeRecord(farm, r.id) };
  }
  if (group) {
    const ev =
      o.dir === 'out'
        ? hub.addEvent(group.id, { date: o.date, kind: 'cost', amount: o.amount, category: o.spend === 'feed' ? 'feed' : o.spend === 'medicine' ? 'medicine' : 'other', note: o.label })
        : o.sale === 'animals' && (o.count ?? 0) > 0
          ? hub.addEvent(group.id, { date: o.date, kind: 'sold', count: Math.round(o.count ?? 0), amount: o.amount })
          : hub.addEvent(group.id, { date: o.date, kind: 'income', amount: o.amount, note: o.label });
    return { where: group.name, ref: { to: 'group', groupId: group.id, eventId: ev.id }, undo: () => hub.deleteEvent(group.id, ev.id) };
  }
  const l = hub.addLedger({ date: o.date, kind: o.dir, amount: o.amount, category: o.dir === 'out' ? ((o.spend ?? 'other') as MoneyCat) : 'other', note: o.label });
  return { where: 'the whole farm', ref: { to: 'ledger', id: l.id }, undo: () => hub.deleteLedger(l.id) };
}

/** Takes a filed entry back out (a deleted payment). Fields that no longer exist are skipped. */
export function unfile(hub: MoneyHub, farms: Farm[], ref: FiledRef) {
  if (ref.to === 'field') {
    const farm = farms.find((f) => f.id === ref.farmId);
    if (farm) removeRecord(farm, ref.recordId);
  } else if (ref.to === 'group') hub.deleteEvent(ref.groupId, ref.eventId);
  else hub.deleteLedger(ref.id);
}

/** Which part of the farm a "what for" usually belongs to. */
export function suggestPart(w: SpendChip | SaleChip, farms: Farm[], groups: AnimalGroup[], layers: AnimalGroup[]): string {
  if (w === 'feed' || w === 'medicine' || w === 'animals') return groups[0] ? `g:${groups[0].id}` : 'farm';
  if (w === 'eggs') return layers[0] ? `g:${layers[0].id}` : groups[0] ? `g:${groups[0].id}` : 'farm';
  if (w === 'seed' || w === 'fert' || w === 'chem' || w === 'crop') return farms[0] ? `f:${farms[0].id}` : 'farm';
  return 'farm';
}

export const partNote = (part: string) =>
  part.startsWith('f:') ? "Goes into that field's record book." : part.startsWith('g:') ? "Goes into that group's money." : part === 'farm' ? 'For money that belongs to no one field or group.' : '';
