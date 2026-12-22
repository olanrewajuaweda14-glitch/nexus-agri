import { useMemo, useState } from 'react';
import { Camera, CheckCircle, Flask, Info, Minus, Plus, SprayBottle, WarningCircle } from './icons';
import type { CropDef } from '../lib/crops';
import type { Farm } from '../lib/types';
import { load, save } from '../lib/storage';
import { daysBetween, localToday, shortDate } from '../lib/dates';
import { newId } from '../lib/stock';
import { useNav } from '../lib/nav';
import { FAW_MARKS_SOURCE, PER_STOP, STOPS, looked, pct, scoutKey, scoutWhat, seasonCounts, shareOf, total, trend, upsertCount, verdict, type ScoutCount, type Verdict } from '../lib/scout';

/**
 * The pest count: five stops of ten plants, a + for every plant with damage.
 * The verdict updates as the farmer counts; saving keeps the count with its
 * date. The job is ticked off by hand like any other: a ticked weekly job
 * leaves the list, and the verdict with it. Words: copy/scouting.md.
 */
export function ScoutTally({ farm, crop, taskId }: { farm: Farm; crop: CropDef; taskId: string }) {
  const what = scoutWhat(crop.id, taskId);
  const today = localToday();
  const dap = daysBetween(farm.plantingDate, today);
  const [stops, setStops] = useState<number[]>(() => Array(STOPS).fill(0));
  const [all, setAll] = useState<ScoutCount[]>(() => load<ScoutCount[]>(scoutKey(farm.id), []));
  const [saved, setSaved] = useState(false);
  const v = verdict(crop, taskId, dap, stops);
  const history = useMemo(() => seasonCounts(all, taskId, farm.plantingDate), [all, taskId, farm.plantingDate]);
  if (!what) return null;

  const bump = (i: number, d: number) => {
    setSaved(false);
    setStops((s) => s.map((n, j) => (j === i ? Math.max(0, Math.min(PER_STOP, n + d)) : n)));
  };
  const keep = () => {
    const next = upsertCount(all, { id: newId('sc'), taskId, date: today, dap, stops });
    save(scoutKey(farm.id), next);
    setAll(next);
    setSaved(true);
  };
  const t = trend(history);

  return (
    <section aria-labelledby={`count-${taskId}-h`} className="space-y-4 border-t border-line-2 pt-4">
      <div>
        <h4 id={`count-${taskId}-h`} className="text-heading">{what.pest} count</h4>
        <p className="mt-1 text-label text-ink-2">
          Walk a W across the field. Stop at {STOPS} places and look at {PER_STOP} plants in a row at each. Tap + for every {what.one}: {what.signs}.
        </p>
      </div>

      <ol className="divide-y divide-line-2 border-y border-line-2" aria-label="Stops">
        {stops.map((n, i) => (
          <StopRow key={i} stop={i + 1} n={n} onStep={(d) => bump(i, d)} />
        ))}
      </ol>

      <p className="num text-label text-ink-2">
        {total(stops)} of {looked(stops)} plants so far, <b className="font-medium text-ink">{pct(v.share)}%</b>
      </p>

      <VerdictBox v={v} />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary press" onClick={keep}>
          Save the count
        </button>
        {saved && <p role="status" className="text-label text-ink-2">Count saved for {shortDate(today)}.</p>}
      </div>

      {history.length > 0 && (
        <div className="space-y-2 border-t border-line-2 pt-3">
          <h5 className="text-label font-medium">Earlier counts</h5>
          {t && (
            <p className="text-label text-ink-2">
              Latest {pct(shareOf(history[0].stops))}%, {t.dir === 'same' ? 'same as last time' : `${t.dir} from ${t.from}%`}.
            </p>
          )}
          <ul className="ruled overflow-hidden" aria-label="Earlier counts">
            {history.slice(0, 5).map((c) => (
              <li key={c.id} className="ruled-row pr-3">
                <span className="ruled-date">{shortDate(c.date)}</span>
                <span className="min-w-0 flex-1 text-label text-ink-2">Day {c.dap}, {total(c.stops)} of {looked(c.stops)} plants</span>
                <span className="num shrink-0 font-medium">{pct(shareOf(c.stops))}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** One stop of the count: its name, a dot per plant from 640px, and − n of 10 +. */
export function StopRow({ stop, n, onStep }: { stop: number; n: number; onStep: (d: 1 | -1) => void }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="w-14 shrink-0 text-label font-medium">Stop {stop}</span>
      <span className="hidden flex-1 gap-[3px] sm:flex" aria-hidden>
        {Array.from({ length: PER_STOP }, (_, k) => (
          <span key={k} className={`h-3 flex-1 rounded-full transition-colors duration-150 ${k < n ? 'bg-danger' : 'bg-line-2'}`} />
        ))}
      </span>
      <span className="flex-1 sm:hidden" />
      <span className="inline-flex shrink-0 items-center rounded-full border border-control">
        <button type="button" className="press flex h-11 w-11 items-center justify-center rounded-full hover:bg-panel disabled:text-line" aria-label={`One fewer at stop ${stop}`} disabled={n <= 0} onClick={() => onStep(-1)}>
          <Minus className="h-5 w-5" aria-hidden />
        </button>
        <span className="num w-16 text-center text-label" aria-live="polite">
          <b className="text-lead font-medium">{n}</b> of {PER_STOP}
        </span>
        <button type="button" className="press flex h-11 w-11 items-center justify-center rounded-full hover:bg-panel disabled:text-line" aria-label={`One more at stop ${stop}`} disabled={n >= PER_STOP} onClick={() => onStep(1)}>
          <Plus className="h-5 w-5" aria-hidden />
        </button>
      </span>
    </li>
  );
}

export function VerdictBox({ v }: { v: Verdict }) {
  const nav = useNav();
  const p = pct(v.share);
  if (v.kind === 'act') {
    return (
      <div role="status" className="space-y-3 rounded-card border border-danger bg-danger-tint p-4">
        <div className="flex items-start gap-3">
          <WarningCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden />
          <div>
            <p className="font-medium">Act now: {p}% of plants have fresh damage</p>
            <p className="mt-1 text-label text-ink-2">
              The mark for {v.mark.stage} is {pct(v.mark.share)}%. Spray in the next good window, aimed down into the funnel, or pick out the caterpillars by hand on a small plot. Count again a week after spraying.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pl-8">
          <button type="button" className="btn btn-sm btn-secondary press" onClick={() => nav.go('weather', { scrollTo: 'mix' })}>
            <Flask className="h-4 w-4" aria-hidden /> Work out the mix
          </button>
          <button type="button" className="btn btn-sm btn-secondary press" onClick={() => nav.record('spray')}>
            <SprayBottle className="h-4 w-4" aria-hidden /> Record the spray
          </button>
          <button type="button" className="btn btn-sm btn-secondary press" onClick={() => nav.go('ask', { askMode: 'photo' })}>
            <Camera className="h-4 w-4" aria-hidden /> Check a photo
          </button>
        </div>
        <p className="pl-8 text-caption text-ink-3">{FAW_MARKS_SOURCE}</p>
      </div>
    );
  }
  if (v.kind === 'wait') {
    return (
      <div role="status" className="flex items-start gap-3 rounded-card border border-leaf bg-leaf-tint p-4">
        <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-leaf" aria-hidden />
        <div>
          <p className="font-medium">Below the mark: {p}% of plants damaged</p>
          <p className="mt-1 text-label text-ink-2">The mark for {v.mark.stage} is {pct(v.mark.share)}%. No spray needed yet. Count again in 7 days; the caterpillars grow fast.</p>
          <p className="mt-1 text-caption text-ink-3">{FAW_MARKS_SOURCE}</p>
        </div>
      </div>
    );
  }
  return (
    <div role="status" className="flex items-start gap-3 rounded-card border border-line bg-panel p-4">
      <Info className="mt-0.5 h-5 w-5 shrink-0 text-ink-2" aria-hidden />
      <div>
        <p className="font-medium">{p}% of plants damaged</p>
        <p className="mt-1 text-label text-ink-2">
          {v.kind === 'late'
            ? 'There is no spray mark for this stage: the caterpillars are inside the cobs where sprays reach few of them. The count is kept so you can compare next season.'
            : 'Kept with today’s date. Compare it with your next count; if it keeps rising, show a photo to the advisor or your extension agent.'}
        </p>
      </div>
    </div>
  );
}
