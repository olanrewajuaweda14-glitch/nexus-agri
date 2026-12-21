/**
 * The landing page's "Try it with your crop": what the weekly plan would list
 * for a crop planted some weeks ago, from the crop table alone. No field, no
 * forecast, so no timing by the weather; the page says so under the list.
 */
import type { CropDef } from '../crops';
import { bagsFor } from './plan';

export interface PreviewJob {
  id: string;
  title: string;
  /** For the margin: the days after planting the job belongs to, or how often it repeats. */
  days: string;
  /** Fertilizer jobs: the amount for one hectare, in kilograms and 50 kg bags. */
  amount?: string;
}

export interface WeekPreview {
  /** First day of the week, counted from planting. */
  dap: number;
  stage: string;
  jobs: PreviewJob[];
  /** When nothing falls in this week: the next job and how many days away it is. */
  next: { title: string; inDays: number } | null;
}

/** Weeks after planting the crop table covers, up to the end of its harvest window. */
export const seasonWeeks = (crop: CropDef) => Math.ceil(Math.max(crop.maturityDays, ...crop.tasks.map((t) => t.toDap)) / 7);

export function weekPreview(crop: CropDef, weeksAgo: number): WeekPreview {
  const dap = Math.max(0, Math.round(weeksAgo)) * 7;
  const end = dap + 6;
  let stage = crop.stages[0].name;
  for (const s of crop.stages) if (dap >= s.startDap) stage = s.name;
  const jobs = crop.tasks
    .filter((t) => t.fromDap <= end && t.toDap >= dap)
    .sort((a, b) => a.fromDap - b.fromDap || a.toDap - b.toDap)
    .map((t) => {
      const amount = t.dose && bagsFor(t.dose.kgPerHa);
      return {
        id: t.id,
        title: t.title,
        days: t.repeatDays === 7 ? 'Weekly' : t.repeatDays ? `Every ${t.repeatDays} d` : `${t.fromDap}–${t.toDap}`,
        amount: t.dose && amount ? `${t.dose.kgPerHa} kg a hectare: ${amount.text} bag${amount.bags > 1 ? 's' : ''}` : undefined,
      };
    });
  const upcoming = crop.tasks.filter((t) => t.fromDap > end).sort((a, b) => a.fromDap - b.fromDap)[0];
  return { dap, stage, jobs, next: !jobs.length && upcoming ? { title: upcoming.title, inDays: upcoming.fromDap - dap } : null };
}
