/**
 * Sprays and the harvest interval.
 *
 * A pesticide label gives the days to wait between the last spray and harvest
 * (the pre-harvest interval, PHI). Crops picked sooner carry residues: in a
 * 2025 study 40% of Nigerian tomato farmers harvested 1 to 5 days after
 * spraying against a 7-day interval, and the EU stopped Nigerian dried beans
 * in 2015 over dichlorvos residues. Like the withdrawal periods on animal
 * medicines, the interval is never guessed here: the farmer copies it from
 * the label, and with no number the app says to read the label instead of
 * showing a safe day.
 */
import type { CropDef } from './crops';
import type { Farm } from './types';
import { addDays, daysBetween } from './dates';
import { seasonOf } from './seasons';

export const SPRAYS_KEY = 'na:sprays';

export interface Spray {
  id: string;
  fieldId: string;
  /** The season it belongs to (see seasonOf), so a new season starts clean. */
  seasonId: string;
  /** Day of the spray, YYYY-MM-DD. */
  date: string;
  /** Name on the bottle or sachet. */
  product: string;
  /** Days to wait before harvest, copied from the label. Null when the label does not say. */
  phiDays: number | null;
}

/** Longest interval the form accepts; labels rarely go past 60 days. */
export const MAX_PHI_DAYS = 120;
/** A spray with no interval entered is flagged for this many days. */
export const UNKNOWN_FOR_DAYS = 30;

/** First day it is safe to harvest after this spray, or null when no interval was entered. */
export const safeFrom = (s: Pick<Spray, 'date' | 'phiDays'>): string | null => (s.phiDays != null ? addDays(s.date, s.phiDays) : null);

/** This season's sprays on one field, newest first. */
export function fieldSprays(all: Spray[], farm: Pick<Farm, 'id' | 'seasonId' | 'plantingDate'>): Spray[] {
  const season = seasonOf(farm);
  return all.filter((s) => s.fieldId === farm.id && s.seasonId === season).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

export interface HarvestHold {
  /** First day every recorded interval has ended; null when none is running. */
  until: string | null;
  /** Sprays whose interval is still running on the day asked about, latest safe day first. */
  running: { spray: Spray; until: string }[];
  /** Recent sprays with no interval entered: the farmer has to read the label. */
  unknown: Spray[];
}

/** Where a field's harvest stands on `day`, given its sprays. */
export function harvestHold(sprays: Spray[], day: string): HarvestHold {
  const running: HarvestHold['running'] = [];
  const unknown: Spray[] = [];
  for (const s of sprays) {
    if (s.date > day) continue;
    const until = safeFrom(s);
    if (until == null) {
      if (daysBetween(s.date, day) < UNKNOWN_FOR_DAYS) unknown.push(s);
    } else if (until > day) {
      running.push({ spray: s, until });
    }
  }
  running.sort((a, b) => b.until.localeCompare(a.until));
  return { until: running[0]?.until ?? null, running, unknown };
}

/** True from a week before the crop's harvest window opens: the time a spray's interval can clash with picking. */
export function nearHarvest(crop: Pick<CropDef, 'tasks'>, dap: number): boolean {
  const harvest = crop.tasks.find((t) => t.kind === 'harvest');
  return !!harvest && dap >= harvest.fromDap - 7;
}

/** Day a field's harvest window opens, from its planting date. */
export function harvestOpens(crop: Pick<CropDef, 'tasks'>, plantingDate: string): string | null {
  const harvest = crop.tasks.find((t) => t.kind === 'harvest');
  return harvest ? addDays(plantingDate, harvest.fromDap) : null;
}

/** Checks a spray entry; returns the reason it can't be saved, or null. */
export function checkSpray(product: string, phiText: string): string | null {
  if (!product.trim()) return "Write the product's name.";
  if (phiText.trim() === '') return null;
  const n = Number(phiText.trim());
  if (!Number.isInteger(n) || n < 0 || n > MAX_PHI_DAYS) return 'Check the days on the label.';
  return null;
}
