import { CloudRain, CurrencyNgn, Plus, Plant as Sprout, Thermometer, Warehouse, ArrowCounterClockwise } from '../components/icons';
import { useState } from 'react';
import type { Farm } from '../lib/types';
import type { Insights } from '../lib/useInsights';
import type { AgendaItem, Alert } from '../lib/agenda';
import { formatWindow } from '../lib/engine/plan';
import { ageOn, ageText, eggStats, headCount, SPECIES, type AnimalGroup, type AnimalEvent } from '../lib/livestock';
import { balance, isLow } from '../lib/stock';
import { allRecords } from '../lib/records';
import { farmMoney, periodStart } from '../lib/ledger';
import { CROPS } from '../lib/crops';
import { localToday, weekdayLong } from '../lib/dates';
import { naira } from '../lib/format';
import { isSample, useHub } from '../lib/hub';
import { useNav } from '../lib/nav';
import { AgendaList } from '../components/Agenda';
import { Segmented } from '../components/ui';
import { TaskForm } from './Tasks';
import { shortDate } from '../lib/dates';
import { WeekCard } from '../components/WeekCard';
import { ListenButton } from '../components/ListenButton';
import { AlertRow } from './Alerts';
import { CropGlyph } from '../components/CropGlyph';
import { SpeciesIcon } from '../components/SpeciesIcon';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function greeting(hour: number) {
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

type Filter = 'all' | 'crop' | 'animal' | 'own';

/**
 * Today: what needs attention, this week's jobs from every field and animal
 * group plus the farmer's own tasks, and the farm at a glance. It used to be
 * three pages (Home, Tasks, Alerts); one page answers "what do I do today".
 */
export function Home({ farms, insights, agenda, alerts, hiddenAlerts, done, toggleDone, onClearSample, startAddingTask = false }: {
  farms: Farm[];
  insights: Record<string, Insights>;
  agenda: AgendaItem[];
  alerts: Alert[];
  hiddenAlerts: number;
  done: Set<string>;
  toggleDone: (k: string) => void;
  onClearSample: () => void;
  startAddingTask?: boolean;
}) {
  const hub = useHub();
  const nav = useNav();
  const today = localToday();
  const firstName = hub.profile.farmerName?.split(/\s+/)[0];
  const main = farms[0] ? insights[farms[0].id] : null;
  const place = farms.find((f) => f.placeName)?.placeName;
  const [filter, setFilter] = useState<Filter>('all');
  const [adding, setAdding] = useState(startAddingTask);
  const [allAlerts, setAllAlerts] = useState(false);
  const mine = filter === 'all' ? agenda : agenda.filter((a) => a.source === filter);
  const now = mine.filter((a) => a.when !== 'later');
  const later = mine.filter((a) => a.when === 'later');
  const pressing = alerts.filter((a) => a.severity !== 'info');
  const shownAlerts = allAlerts ? alerts : pressing.slice(0, 3);
  // Hidden alerts can be brought back once every alert is on screen, so a short list never hides them for good.
  const allShown = shownAlerts.length === alerts.length;
  const finished = hub.tasks.filter((t) => t.doneOn).sort((a, b) => b.doneOn!.localeCompare(a.doneOn!));
  const hasData = farms.length > 0 || hub.groups.length > 0;
  const hasSample = farms.some((f) => isSample(f.id)) || hub.groups.some((g) => isSample(g.id)) || hub.stock.some((s) => isSample(s.id));

  return (
    <div className="space-y-10">
      <header>
        <h1 className="text-title">
          {greeting(new Date().getHours())}{firstName ? `, ${firstName}` : ''}
        </h1>
        <p className="mt-1 text-lead text-ink-2">
          {weekdayLong(today)} {Number(today.slice(8, 10))} {MONTHS[Number(today.slice(5, 7)) - 1]}{place ? `, ${place}` : ''}
        </p>
        {main && <WeatherLine ins={main} fieldName={farms.length > 1 ? farms[0].name : null} />}
        <div className="mt-3">
          <ListenButton compact label="Listen to today" text={spokenDay({ firstName, main, now, pressing })} />
        </div>
      </header>

      {(alerts.length > 0 || hiddenAlerts > 0) && (
        <section id="attention" aria-labelledby="attention-h" className="scroll-mt-20 space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="attention-h" className="text-heading">Needs attention</h2>
            {alerts.length > shownAlerts.length && (
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => setAllAlerts(true)}>
                See all {alerts.length}
              </button>
            )}
          </div>
          {shownAlerts.length > 0 ? (
            <ul className="space-y-2">
              {shownAlerts.map((a) => <AlertRow key={a.id} alert={a} compact={!allAlerts} />)}
            </ul>
          ) : (
            <p className="text-ink-2">Nothing pressing. {alerts.length ? `${alerts.length} note${alerts.length === 1 ? '' : 's'} to read.` : ''}</p>
          )}
          {hiddenAlerts > 0 && allShown && (
            <button type="button" className="btn btn-quiet btn-sm" onClick={hub.undismissAll}>
              Show {hiddenAlerts} hidden alert{hiddenAlerts === 1 ? '' : 's'} again
            </button>
          )}
        </section>
      )}

      <section id="work" aria-labelledby="work-h" className="scroll-mt-20 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="work-h" className="text-heading">This week</h2>
          {!adding && (
            <button type="button" className="btn btn-secondary btn-sm press" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" aria-hidden /> Add a task
            </button>
          )}
        </div>
        {adding && <TaskForm farms={farms} onDone={() => setAdding(false)} />}
        {agenda.length > 0 && (
          <Segmented
            label="Show"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'crop', label: 'Crops' },
              { value: 'animal', label: 'Animals' },
              { value: 'own', label: 'Mine' },
            ]}
          />
        )}
        <AgendaList
          items={now}
          farms={farms}
          done={done}
          toggleDone={toggleDone}
          label="This week's work"
          empty={hasData || filter !== 'all' ? (filter === 'all' ? 'Nothing due this week. Walk the field and look at the animals anyway.' : 'Nothing here this week.') : undefined}
        />
        {later.length > 0 && (
          <details className="group">
            <summary className="cursor-pointer text-label font-medium text-ink-2 hover:text-ink">Next 30 days ({later.length})</summary>
            <div className="mt-3">
              <AgendaList items={later} farms={farms} done={done} toggleDone={toggleDone} label="Next 30 days" />
            </div>
          </details>
        )}
        {finished.length > 0 && (filter === 'all' || filter === 'own') && (
          <details>
            <summary className="cursor-pointer text-label font-medium text-ink-2 hover:text-ink">Finished this week ({finished.length})</summary>
            <ul className="mt-3 divide-y divide-line-2 rounded-card border border-line bg-paper" aria-label="Finished this week">
              {finished.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block text-ink-2 line-through decoration-ink-3">{t.title}</span>
                    <span className="text-label text-ink-2">Done {shortDate(t.doneOn!)}</span>
                  </span>
                  <button type="button" onClick={() => hub.untickTask(t.id)} className="inline-flex items-center gap-1 text-label font-medium text-field">
                    <ArrowCounterClockwise className="h-4 w-4" aria-hidden /> Not done
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section aria-labelledby="farm-h" className="space-y-3">
        <h2 id="farm-h" className="text-heading">Your farm</h2>
        <div className="overflow-hidden rounded-card border border-line bg-paper">
          <FieldRows farms={farms} insights={insights} />
          <AnimalRows groups={hub.groups} events={hub.events} today={today} />
          <StoreRow />
          <MoneyRow farms={farms} />
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" className="btn btn-secondary press" onClick={nav.addField}>
            <Sprout className="h-4 w-4" aria-hidden /> Add a field
          </button>
          <button type="button" className="btn btn-secondary press" onClick={() => nav.go('animals', { addGroup: true })}>
            <Plus className="h-4 w-4" aria-hidden /> Add animals
          </button>
        </div>
      </section>

      <WeekCard farms={farms} insights={insights} />


      {hasSample && (
        <div className="rounded-card border border-line bg-panel p-4">
          <p className="font-medium">You are looking at sample data</p>
          <p className="mt-1 text-ink-2">The sample field, animals and store items show how the app works. Remove them when you are ready to put in your own.</p>
          <button
            type="button"
            className="btn btn-secondary press mt-3"
            onClick={() => {
              if (confirm('Remove the sample field, sample animals and sample store items? Your own records stay.')) onClearSample();
            }}
          >
            Remove sample data
          </button>
        </div>
      )}
    </div>
  );
}

/** Today's weather at the first field, in one line a farmer can act on. */
function WeatherLine({ ins, fieldName }: { ins: Insights; fieldName: string | null }) {
  const w = ins.forecast;
  if (!w) return null;
  const i = w.daily.time.indexOf(ins.today);
  if (i < 0) return null;
  const hi = w.daily.tMax[i];
  const lo = w.daily.tMin[i];
  const prob = w.daily.precipProb[i] ?? 0;
  const rain = w.daily.precip[i] ?? 0;
  const spray = ins.derived.spray?.next;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-card bg-panel px-4 py-3 text-body">
      {fieldName && <span className="w-full text-label text-ink-2">Weather at {fieldName}</span>}
      <span className="inline-flex items-center gap-1.5">
        <Thermometer className="h-5 w-5 text-danger" aria-hidden />
        <b className="num">{hi != null ? Math.round(hi) : '–'}°</b>
        <span className="num text-ink-2">/ {lo != null ? Math.round(lo) : '–'}°</span>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <CloudRain className="h-5 w-5 text-water" aria-hidden />
        <b className="num">{prob}%</b>
        <span className="text-ink-2">chance of rain{rain >= 1 ? `, about ${Math.round(rain)} mm` : ''}</span>
      </span>
      <span className="text-ink-2">{spray ? <>Next spray window: <b className="text-ink">{formatWindow(spray, ins.today)}</b></> : 'No safe spray window in the next 3 days'}</span>
    </div>
  );
}

function Row({ onClick, icon, title, sub, aside, tone }: { onClick: () => void; icon: React.ReactNode; title: string; sub: string; aside?: string; tone?: 'danger' | 'warning' }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-panel">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-field-tint text-field">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{title}</span>
          <span className="block truncate text-label text-ink-2">{sub}</span>
        </span>
        {aside && <span className={`shrink-0 text-right text-label font-medium ${tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : 'text-ink-2'}`}>{aside}</span>}
      </button>
    </li>
  );
}

function FieldRows({ farms, insights }: { farms: Farm[]; insights: Record<string, Insights> }) {
  const nav = useNav();
  if (!farms.length) return null;
  return (
    <ul className="divide-y divide-line-2 border-b border-line-2" aria-label="Fields">
      {farms.map((f) => {
        const ins = insights[f.id];
        if (!ins) return null;
        const st = ins.stage;
        const next = ins.derived.openPlan.find((a) => a.checkable);
        const status = st.status === 'not-planted' ? `planting in ${-st.dap} days` : st.status === 'mature' ? 'mature, ready to harvest' : `day ${st.dap}, ${st.name.toLowerCase()}`;
        return (
          <Row
            key={f.id}
            onClick={() => nav.openField(f.id, 'today')}
            icon={<CropGlyph crop={ins.crop} dap={Math.max(st.dap, 0)} size={40} />}
            title={f.name}
            sub={`${CROPS[f.crop].name}, ${status}`}
            aside={next ? next.title : undefined}
            tone={next?.priority === 'now' ? 'danger' : undefined}
          />
        );
      })}
    </ul>
  );
}

function groupLine(g: AnimalGroup, events: AnimalEvent[], today: string): { sub: string; aside?: string } {
  const sp = SPECIES[g.species];
  const n = headCount(g, events, today);
  const sub = `${n} ${n === 1 ? sp.one : sp.many}, ${ageText(ageOn(g, today))} old`;
  if (sp.eggs) {
    const e = eggStats(g, events, today);
    if (e.today != null) return { sub, aside: `${e.today} eggs today` };
    if (e.rate7 != null) return { sub, aside: `${Math.round(e.rate7 * 100)}% laying` };
  }
  if (sp.marketDays) {
    const age = ageOn(g, today);
    if (age >= sp.marketDays[0]) return { sub, aside: 'Ready to sell' };
    if (sp.marketDays[0] - age <= 21) return { sub, aside: `Sell in ${sp.marketDays[0] - age} days` };
  }
  return { sub };
}

function AnimalRows({ groups, events, today }: { groups: AnimalGroup[]; events: Record<string, AnimalEvent[]>; today: string }) {
  const nav = useNav();
  const open = groups.filter((g) => !g.closed);
  if (!open.length) return null;
  return (
    <ul className="divide-y divide-line-2 border-b border-line-2" aria-label="Animals">
      {open.map((g) => {
        const line = groupLine(g, events[g.id] ?? [], today);
        return <Row key={g.id} onClick={() => nav.go('animals', { groupId: g.id })} icon={<SpeciesIcon species={g.species} />} title={g.name} sub={line.sub} aside={line.aside} />;
      })}
    </ul>
  );
}

function StoreRow() {
  const { stock, moves } = useHub();
  const nav = useNav();
  if (!stock.length) return null;
  const low = stock.filter((i) => isLow(i, balance(i.id, moves)));
  return (
    <ul className="border-b border-line-2">
      <Row
        onClick={() => nav.go('store')}
        icon={<Warehouse className="h-5 w-5" aria-hidden />}
        title="Store"
        sub={`${stock.length} item${stock.length === 1 ? '' : 's'} in stock`}
        aside={low.length ? `${low.length} running low` : undefined}
        tone={low.length ? 'warning' : undefined}
      />
    </ul>
  );
}

/** This year's money for the whole farm: the same sums as the Money screen opens on. */
function MoneyRow({ farms }: { farms: Farm[] }) {
  const nav = useNav();
  const hub = useHub();
  const today = localToday();
  if (!farms.length && !hub.groups.length) return null;
  const m = farmMoney({ farms, recordsOf: allRecords, groups: hub.groups, events: hub.events, ledger: hub.ledger, stock: hub.stock, moves: hub.moves, from: periodStart('year', today), to: today });
  return (
    <ul>
      <Row
        onClick={() => nav.go('money')}
        icon={<CurrencyNgn className="h-5 w-5" aria-hidden />}
        title="Money this year"
        sub={m.in || m.out ? `In ${naira(m.in, true)}, out ${naira(m.out, true)}` : 'Nothing recorded yet this year'}
        aside={m.in || m.out ? `${m.net >= 0 ? '+' : '−'}${naira(Math.abs(m.net), true)}` : undefined}
        tone={m.net < 0 ? 'danger' : undefined}
      />
    </ul>
  );
}


/** Today in plain sentences for the phone's voice: no symbols, units spelled out. */
function spokenDay({ firstName, main, now, pressing }: { firstName?: string; main: Insights | null; now: AgendaItem[]; pressing: Alert[] }) {
  const parts = [`${greeting(new Date().getHours())}${firstName ? `, ${firstName}` : ''}.`];
  const w = main?.forecast;
  const i = w ? w.daily.time.indexOf(main!.today) : -1;
  if (w && i >= 0) {
    const hi = w.daily.tMax[i];
    const prob = w.daily.precipProb[i] ?? 0;
    parts.push(`Today, up to ${hi != null ? Math.round(hi) : 'unknown'} degrees, with a ${prob} percent chance of rain.`);
  }
  const jobs = now.filter((a) => a.when === 'overdue' || a.when === 'today');
  if (jobs.length) parts.push(`${jobs.length === 1 ? 'One job' : `${jobs.length} jobs`} for today: ${jobs.slice(0, 4).map((a) => `${a.title}${a.where ? `, ${a.where}` : ''}`).join('. ')}.`);
  else parts.push('Nothing is due today.');
  if (pressing.length) parts.push(`${pressing.length === 1 ? 'One thing needs' : `${pressing.length} things need`} attention: ${pressing.slice(0, 3).map((a) => a.title).join('. ')}.`);
  return parts.join(' ').replace(/₦/g, 'naira ').replace(/°C?/g, ' degrees').replace(/(\d) ?mm\b/g, '$1 millimetres').replace(/(\d) ?kg\b/g, '$1 kilograms');
}
