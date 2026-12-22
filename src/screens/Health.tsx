import { ArrowRight, ChatCircle as MessageCircle } from '../components/icons';
import type { AgendaItem } from '../lib/agenda';
import type { Farm } from '../lib/types';
import { addDays, localToday, shortDate } from '../lib/dates';
import { healthSchedule, SPECIES, withdrawals } from '../lib/livestock';
import { useHub } from '../lib/hub';
import { useNav } from '../lib/nav';
import { healthEvents } from '../lib/calendar';
import { HealthCalendarButton } from '../components/HealthCalendar';
import { AgendaList } from '../components/Agenda';
import { SpeciesIcon } from '../components/SpeciesIcon';

/**
 * Health work across every animal group: what is due, what must not be sold
 * or eaten yet, and what is worth a word with the vet. It sits on the Animals
 * page, under the groups.
 */
export function HealthPanel({ agenda, farms, done, toggleDone }: { agenda: AgendaItem[]; farms: Farm[]; done: Set<string>; toggleDone: (k: string) => void }) {
  const hub = useHub();
  const nav = useNav();
  const today = localToday();
  const groups = hub.groups.filter((g) => !g.closed);
  const animal = agenda.filter((a) => a.source === 'animal');
  const now = animal.filter((a) => a.when === 'overdue' || a.when === 'today');
  const soon = animal.filter((a) => a.when === 'week' || a.when === 'later');
  const running = groups.flatMap((g) => withdrawals(hub.events[g.id] ?? [], today).map((w) => ({ g, ...w })));
  const missed = groups.flatMap((g) => healthSchedule(g, hub.events[g.id] ?? [], today).filter((s) => s.status === 'missed').map((s) => ({ g, s })));
  const monthAgo = addDays(today, -30);
  const losses = groups
    .map((g) => ({ g, n: (hub.events[g.id] ?? []).filter((e) => e.kind === 'died' && e.date >= monthAgo).reduce((s, e) => s + (e.count ?? 0), 0) }))
    .filter((x) => x.n > 0);

  const views = groups.map((g) => ({ group: g, events: hub.events[g.id] ?? [] }));
  const anyDates = healthEvents(views, today).length > 0;

  if (!groups.length) return null;

  return (
    <div id="health" className="scroll-mt-20 space-y-8">
      <section className="space-y-3" aria-labelledby="h-now">
        <div>
          <h2 id="h-now" className="text-heading">Health work due</h2>
          <p className="mt-1 max-w-prose text-label text-ink-2">
            Vaccinations and deworming worked out from each group's age. Tick one off when it is done; repeats count from that day. Your vet's or hatchery's schedule comes first.
          </p>
        </div>
        <AgendaList items={now} farms={farms} done={done} toggleDone={toggleDone} label="Health work due now" empty="Nothing due today." />
        {anyDates && (
          <HealthCalendarButton views={views} label="Put all health dates in my calendar" name="Animal health" fallback="If your phone can't open it, open a group and use Remind me on each step." />
        )}
      </section>

      {running.length > 0 && (
        <section className="space-y-3" aria-labelledby="h-wd">
          <h2 id="h-wd" className="text-heading">Do not sell or eat yet</h2>
          <p className="text-label text-ink-2">Withdrawal periods after a treatment.</p>
          <ul className="space-y-2">
            {running.map(({ g, event, meatUntil, eggsUntil }) => (
              <li key={event.id} className="flex gap-3 rounded-card bg-danger-tint p-3.5">
                <SpeciesIcon species={g.species} className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
                <div>
                  <p className="font-medium">{g.name}: {event.product || 'treatment'} on {shortDate(event.date)}</p>
                  <p className="text-ink-2">
                    {meatUntil && <>Meat: not before {shortDate(meatUntil)}. </>}
                    {eggsUntil && <>Eggs: not before {shortDate(eggsUntil)}.</>}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {soon.length > 0 && (
        <section className="space-y-3" aria-labelledby="h-soon">
          <h2 id="h-soon" className="text-heading">Coming up</h2>
          <AgendaList items={soon} farms={farms} done={done} toggleDone={toggleDone} label="Health work coming up" />
        </section>
      )}

      {(missed.length > 0 || losses.length > 0) && (
        <section className="space-y-3" aria-labelledby="h-look">
          <h2 id="h-look" className="text-heading">Worth a word with your vet</h2>
          <ul className="divide-y divide-line-2 rounded-card border border-line bg-paper">
            {losses.map(({ g, n }) => (
              <li key={`l${g.id}`} className="flex items-center gap-3 px-4 py-3">
                <SpeciesIcon species={g.species} className="h-5 w-5 shrink-0 text-ink-3" />
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => nav.go('animals', { groupId: g.id })}>
                  <span className="block font-medium">{g.name}</span>
                  <span className="text-ink-2">{n} {n === 1 ? SPECIES[g.species].one : SPECIES[g.species].many} died in the last 30 days</span>
                </button>
              </li>
            ))}
            {missed.map(({ g, s }) => (
              <li key={`m${g.id}${s.step.id}`} className="flex items-center gap-3 px-4 py-3">
                <SpeciesIcon species={g.species} className="h-5 w-5 shrink-0 text-ink-3" />
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => nav.go('animals', { groupId: g.id })}>
                  <span className="block font-medium">{g.name}: {s.step.title}</span>
                  <span className="text-ink-2">Missed (was due by {shortDate(s.end)}). Ask whether to give it now.</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <button type="button" onClick={() => nav.go('ask', { ask: 'Some of my animals look sick: ' })} className="btn btn-secondary press">
        <MessageCircle className="h-4 w-4" aria-hidden /> Describe a sick animal to the advisor <ArrowRight className="nudge h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
