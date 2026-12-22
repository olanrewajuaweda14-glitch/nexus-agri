import { useMemo, useState } from 'react';
import { CalendarPlus, ListChecks, Storefront } from './icons';
import { Field, Chips } from '../screens/Record';
import { NumberInput, Segmented } from './ui';
import { useHub } from '../lib/hub';
import { addDays, localToday, shortDate, weekdayLong } from '../lib/dates';
import { deviceOffsetSec, remindDay, toIcs, type CalEvent } from '../lib/calendar';
import { fileSlug, saveFile } from '../lib/saveFile';
import { newId } from '../lib/stock';
import { SALE_EVENTS, salePlan, type SaleAnimal, type SaleEvent, type SalePlan, type SaleStep } from '../lib/saleDay';

/** A starting number that fits the animal: a small broiler batch, a few rams or goats. */
const HEAD: Record<SaleAnimal, number> = { broiler: 100, sheep: 10, goat: 10 };

const ANIMALS: { value: SaleAnimal; label: string }[] = [
  { value: 'broiler', label: 'Broilers' },
  { value: 'sheep', label: 'Sheep' },
  { value: 'goat', label: 'Goats' },
];

const WEEKS = [
  { value: '6', label: '6 weeks' },
  { value: '7', label: '7 weeks' },
  { value: '8', label: '8 weeks' },
] as const;

const longDate = (d: string) => `${weekdayLong(d)} ${shortDate(d)} ${d.slice(0, 4)}`;

/**
 * Plan for a sale day: pick the day and the animals, and the plan works back
 * from it to the day to book or buy. Words: copy/sale-day.md.
 */
export function SaleDayPlanner() {
  const hub = useHub();
  const today = localToday();
  const [event, setEvent] = useState<SaleEvent>('christmas');
  const [custom, setCustom] = useState(() => addDays(today, 90));
  const [animal, setAnimal] = useState<SaleAnimal>('broiler');
  const [weeks, setWeeks] = useState<'6' | '7' | '8'>('7');
  const [head, setHead] = useState(HEAD.broiler);
  const [note, setNote] = useState<string | null>(null);
  const [added, setAdded] = useState('');
  const result = useMemo(() => salePlan({ event, custom, animal, weeks: Number(weeks), head, today }), [event, custom, animal, weeks, head, today]);

  const reset = () => setNote(null);
  const steps = result.ok ? result.plan.steps.filter((s) => s.kind !== 'day') : [];
  // The same plan added twice would put every task on the list twice.
  const planKey = result.ok ? `${result.plan.day}|${animal}|${weeks}|${head}` : '';

  const addTasks = (plan: SalePlan) => {
    for (const s of steps) {
      hub.saveTask({ id: newId('t'), title: `${s.title} (${plan.label})`, due: s.date < today ? today : s.date, note: s.note, createdAt: today });
    }
    setAdded(planKey);
    setNote(`Added ${steps.length} tasks. They show on Today when they are due.`);
  };
  const toCalendar = (plan: SalePlan) => {
    const events: CalEvent[] = steps.map((s, i) => ({
      uid: `sale-${plan.day}-${animal}-${i}@nexus-agri`,
      date: remindDay(s.date, today),
      title: `${s.title} — ${plan.label}`,
      description: [s.note, s.until ? `Any day up to ${shortDate(s.until)}.` : '', 'From Nexus Agri.'].filter(Boolean).join('\n'),
    }));
    saveFile(toIcs(events, `Nexus Agri — ${plan.label}`, deviceOffsetSec()), `nexus-agri-${fileSlug(plan.label)}.ics`, 'text/calendar;charset=utf-8');
    setNote(`Saved ${events.length} reminders. Open the downloaded file to add them to your calendar; each one rings at 7 am.`);
  };

  return (
    <section aria-labelledby="saleday-h" className="space-y-4">
      <div className="max-w-prose">
        <h2 id="saleday-h" className="text-heading">Plan for a sale day</h2>
        <p className="mt-1 text-ink-2">Pick the day you want to sell and the animals. The plan works back from it.</p>
      </div>
      <div className="card space-y-5 p-4 sm:p-5">
        <Chips label="Sell for" value={event} options={SALE_EVENTS.map((e) => ({ value: e.id, label: e.label }))} onChange={(v) => { setEvent(v); reset(); }} />
        {event === 'custom' && (
          <Field label="Sale day">
            <input type="date" className="field num max-w-56" value={custom} min={today} onChange={(e) => { setCustom(e.target.value); reset(); }} />
          </Field>
        )}
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <div>
            <span className="mb-1 block font-medium">Animals</span>
            <Segmented label="Animals" value={animal} options={ANIMALS} onChange={(v) => { setAnimal(v); setHead(HEAD[v]); reset(); }} />
          </div>
          {animal === 'broiler' && (
            <div>
              <span className="mb-1 block font-medium">Weeks to grow</span>
              <Segmented label="Weeks to grow" value={weeks} options={[...WEEKS]} onChange={(v) => { setWeeks(v); reset(); }} />
            </div>
          )}
          <label className="block">
            <span className="mb-1 block font-medium">How many</span>
            <NumberInput className="field num w-28" value={head} onChange={(n) => { setHead(Math.round(n)); reset(); }} aria-label="How many" />
          </label>
        </div>

        {!result.ok ? (
          <p role="status" className="rounded-card border border-warning bg-warning-tint p-4 text-label">
            {result.reason === 'too-soon'
              ? `Too soon for that day: ${result.startTitle.replace('had to', 'would have to')} by ${longDate(result.start)}. Pick a later day.`
              : 'Pick the day to sell.'}
          </p>
        ) : (
          <Plan plan={result.plan} steps={steps} today={today} animal={animal} head={head} />
        )}

        {result.ok && (
          <div className="flex flex-wrap gap-2 border-t border-line-2 pt-4">
            <button type="button" className="btn btn-primary press" disabled={added === planKey} onClick={() => addTasks(result.plan)}>
              <ListChecks className="h-5 w-5" aria-hidden /> {added === planKey ? 'Added to my tasks' : 'Add these to my tasks'}
            </button>
            <button type="button" className="btn btn-secondary press" onClick={() => toCalendar(result.plan)}>
              <CalendarPlus className="h-5 w-5" aria-hidden /> Put them in my calendar
            </button>
          </div>
        )}
        {note && <p role="status" className="text-label text-ink-2">{note}</p>}
        <p className="text-caption text-ink-3">
          {animal === 'broiler'
            ? 'Broilers reach market weight at 6 to 8 weeks. Feed from the app’s broiler intake table; birds eat less in hot weather.'
            : 'Rams in Nigerian fattening trials were mostly fed for about 90 days after 14 days to settle in. Goats get the same plan here.'}
        </p>
      </div>
    </section>
  );
}

function Plan({ plan, steps, today, animal, head }: { plan: SalePlan; steps: SaleStep[]; today: string; animal: SaleAnimal; head: number }) {
  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-tint text-indigo">
          <Storefront className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-lead">
            {plan.name}: <span className="num">{plan.expected ? 'about ' : ''}{longDate(plan.day)}</span>
          </p>
          {plan.expected && <p className="text-label text-ink-2">The day depends on the moon and is announced by the Sultan of Sokoto, so check nearer the time.</p>}
          {plan.skipped && (
            <p className="text-label text-warning">
              Too late for {plan.skipped.label}: {plan.skipped.startTitle} by {shortDate(plan.skipped.start)}. This plan is for {plan.day.slice(0, 4)}.
            </p>
          )}
        </div>
      </div>
      <ol className="ruled ruled-wrap overflow-hidden" aria-label={`Plan for ${plan.label}`}>
        {steps.map((s, i) => {
          const late = s.date < today;
          return (
            <li key={i} className="ruled-row pr-3">
              <span className={`ruled-date ${late ? 'font-medium text-danger' : ''}`}>{late ? 'Now' : shortDate(s.date)}</span>
              <span className="min-w-0 flex-1">
                <span className={`block ${s.kind === 'sell' || s.kind === 'start' || s.kind === 'book' ? 'font-medium' : ''}`}>{s.title}</span>
                {s.until && <span className="block text-label text-ink-2">Any day up to {shortDate(s.until)}</span>}
                {s.note && <span className="block text-label text-ink-2">{s.note}</span>}
              </span>
            </li>
          );
        })}
      </ol>
      {animal === 'broiler' && plan.feed && head >= 1 && (
        <p className="text-label text-ink-2">
          Feed for {head} birds: about <b className="num font-medium text-ink">{plan.feed.starterBags} bags of starter</b>
          {plan.feed.finisherBags > 0 && <> and <b className="num font-medium text-ink">{plan.feed.finisherBags} bags of finisher</b></>} (25 kg).
        </p>
      )}
    </div>
  );
}
