/**
 * Pest counts: a walk through the field turned into a number. Five stops of
 * ten plants; at each stop the farmer counts the plants with fresh damage.
 * For maize fall armyworm the share is checked against the published action
 * marks for the crop's stage; other scouting jobs keep the count and the
 * trend without a verdict.
 */
import type { CropDef } from './crops';
import type { CropId } from './types';

export const STOPS = 5;
export const PER_STOP = 10;

export interface ScoutCount {
  id: string;
  /** The crop task the count answers, e.g. 'faw'. */
  taskId: string;
  /** YYYY-MM-DD. */
  date: string;
  /** Days after planting on that date. */
  dap: number;
  /** Plants with damage at each stop, out of PER_STOP. */
  stops: number[];
}

export const scoutKey = (farmId: string) => `na:scout:${farmId}`;

/** What to count at each stop, per crop and scouting job. */
export const SCOUT_WHAT: Partial<Record<`${CropId}:${string}`, { pest: string; one: string; signs: string }>> = {
  'maize:faw': { pest: 'Fall armyworm', one: 'plant with fresh damage', signs: 'window-pane holes, ragged leaves or wet sawdust-like droppings in the funnel' },
  'rice:scout': { pest: 'Stem borer and blast', one: 'plant with a dead heart or blast spots', signs: 'a dry central shoot that pulls out, or grey spindle-shaped spots on the leaves' },
  'sorghum:headbug': { pest: 'Midge and head bug', one: 'head with bugs or empty grains', signs: 'bugs that fall when you shake the head over a white cloth, or chaffy, empty grains' },
  'soybean:scout': { pest: 'Rust and pod bug', one: 'plant with rust or pod bugs', signs: 'tan-brown rust spots under the lower leaves, or stink bugs on the pods' },
  'tomato:tuta': { pest: 'Tuta absoluta', one: 'plant with leaf mines or holed fruit', signs: 'papery see-through mines in the leaves, or small holes in the fruit' },
  'cassava:cmd': { pest: 'Mosaic and brown streak', one: 'plant with mottled, twisted leaves', signs: 'yellow-green mottled leaves that are twisted or small' },
};

export const scoutWhat = (crop: CropId, taskId: string) => SCOUT_WHAT[`${crop}:${taskId}`] ?? null;

export const FAW_MARKS_SOURCE = 'Marks: 20% in early whorl (CIMMYT field guide for Africa), 40% in late whorl (review of fall armyworm in sub-Saharan Africa).';

export interface Mark {
  /** Share of plants, 0–1, at or above which a spray is worth it. */
  share: number;
  stage: 'early whorl' | 'late whorl';
}

/**
 * The action mark for fall armyworm on maize at this many days after planting.
 * Early whorl runs to the start of rapid growth (V6), late whorl to
 * tasselling; the crop's own stage table sets both, so early and late
 * varieties shift with it. Null where there is no published mark.
 */
export function markFor(crop: CropDef, taskId: string, dap: number): Mark | null {
  if (crop.id !== 'maize' || taskId !== 'faw' || dap < 0) return null;
  const v6 = crop.stages[2]?.startDap ?? 25;
  const tassel = crop.stages[crop.heat?.stageIndex ?? 3]?.startDap ?? 55;
  if (dap < v6) return { share: 0.2, stage: 'early whorl' };
  if (dap < tassel) return { share: 0.4, stage: 'late whorl' };
  return null;
}

export const total = (stops: number[]) => stops.reduce((a, b) => a + b, 0);
export const looked = (stops: number[]) => stops.length * PER_STOP;
/** Share of plants with damage, 0–1. */
export const shareOf = (stops: number[]) => (stops.length ? total(stops) / looked(stops) : 0);
export const pct = (share: number) => Math.round(share * 100);

export type Verdict =
  | { kind: 'act'; share: number; mark: Mark }
  | { kind: 'wait'; share: number; mark: Mark }
  /** Maize after tasselling: no spray mark, kept for the record. */
  | { kind: 'late'; share: number }
  /** Other crops: kept with its trend. */
  | { kind: 'record'; share: number };

export function verdict(crop: CropDef, taskId: string, dap: number, stops: number[]): Verdict {
  const share = shareOf(stops);
  const mark = markFor(crop, taskId, dap);
  if (mark) return share >= mark.share ? { kind: 'act', share, mark } : { kind: 'wait', share, mark };
  if (crop.id === 'maize' && taskId === 'faw' && dap >= 0) return { kind: 'late', share };
  return { kind: 'record', share };
}

/** Counts for one job this season, newest first. */
export function seasonCounts(all: ScoutCount[], taskId: string, plantingDate: string): ScoutCount[] {
  return all.filter((c) => c.taskId === taskId && c.date >= plantingDate).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

/** How the newest count compares with the one before it, in whole percent. */
export function trend(counts: ScoutCount[]): { dir: 'up' | 'down' | 'same'; from: number } | null {
  if (counts.length < 2) return null;
  const now = pct(shareOf(counts[0].stops));
  const before = pct(shareOf(counts[1].stops));
  return { dir: now > before ? 'up' : now < before ? 'down' : 'same', from: before };
}

/** Saving twice on one day replaces that day's count for the job, so a recount does not double up. */
export function upsertCount(all: ScoutCount[], c: ScoutCount): ScoutCount[] {
  return [...all.filter((x) => !(x.taskId === c.taskId && x.date === c.date)), c];
}
