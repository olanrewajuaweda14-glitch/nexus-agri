import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowsClockwise, Bell, CaretDown, ChatCircle, Check, HardDrives, House, List, PawPrint, PencilSimple, Plant, Plus, Swatches, ArrowCounterClockwise, Wallet, WifiSlash, X,
} from './components/icons';
import type { Farm } from './lib/types';
import type { Insights } from './lib/useInsights';
import { useHub, type Profile } from './lib/hub';
import { activeAlerts, badgeCount, buildAgenda, buildAlerts, type FieldView, type GroupView } from './lib/agenda';
import { CROP_TABS, MONEY_TABS, NavContext, resolve, SECTION_OF, type Intent, type RecordKind, type SectionId, type Tab } from './lib/nav';
import { LAST_BACKUP_KEY } from './lib/backup';
import { debtsNeedingAttention } from './lib/moni';
import { CROPS } from './lib/crops';
import { localToday } from './lib/dates';
import { ago } from './lib/format';
import { load } from './lib/storage';
import { Logo } from './components/Logo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NoFields } from './components/NoFields';
import { Tabs } from './components/ui';
import { RecordPage, type Saved } from './screens/Record';
import { Today } from './screens/Today';
import { Weather } from './screens/Weather';
import { Field } from './screens/Field';
import { FieldMoneyScreen } from './screens/FieldMoney';
import { Home } from './screens/Home';
import { MoneyOverview } from './screens/money/Overview';
// Ask needs the network anyway, and How it looks is a reference page: both load when first opened.
const Ask = lazy(() => import('./screens/Ask').then((m) => ({ default: m.Ask })));
// Screens a farmer reaches after the first one load on their own, which keeps
// the first download under the 200 KB budget. They are fetched as soon as the
// phone is idle, so the service worker has them for offline use.
const later = {
  animals: () => import('./screens/Animals'),
  lastPrice: () => import('./screens/LastPrice'),
  stock: () => import('./screens/Stock'),
  savings: () => import('./screens/money/Savings'),
  owed: () => import('./screens/money/Owed'),
  statement: () => import('./screens/money/Statement'),
};
const Animals = lazy(() => later.animals().then((m) => ({ default: m.Animals })));
const LastPrice = lazy(() => later.lastPrice().then((m) => ({ default: m.LastPrice })));
const Stock = lazy(() => later.stock().then((m) => ({ default: m.Stock })));
const Savings = lazy(() => later.savings().then((m) => ({ default: m.Savings })));
const Owed = lazy(() => later.owed().then((m) => ({ default: m.Owed })));
const Statement = lazy(() => later.statement().then((m) => ({ default: m.Statement })));
const warmLater = () => Object.values(later).forEach((load) => load().catch(() => {}));
const DesignSystem = lazy(() => import('./screens/DesignSystem').then((m) => ({ default: m.DesignSystem })));

const HASH: Record<Tab, string> = {
  home: '', today: 'plan', weather: 'weather', field: 'field', fieldmoney: 'field-money', animals: 'animals', lastprice: 'last-price',
  money: 'money', savings: 'savings', owed: 'owed', statement: 'statement', store: 'store', ask: 'ask', record: 'record', design: 'design-system',
  tasks: 'tasks', alerts: 'alerts', health: 'health',
};

/** The page the address points at, with old page names resolved to where they live now. */
export const routeFromHash = (): { tab: Tab; intent?: Intent } => {
  const h = window.location.hash.slice(1);
  const tab = ((Object.entries(HASH) as [Tab, string][]).find(([, v]) => v === h && v)?.[0] ?? 'home') as Tab;
  return resolve(tab);
};
export const tabFromHash = (): Tab => routeFromHash().tab;

type Section = { id: SectionId; tab: Tab; label: string; Icon: typeof House };
const SECTIONS: Section[] = [
  { id: 'today', tab: 'home', label: 'Today', Icon: House },
  { id: 'fields', tab: 'today', label: 'Fields', Icon: Plant },
  { id: 'animals', tab: 'animals', label: 'Animals', Icon: PawPrint },
  { id: 'money', tab: 'money', label: 'Money', Icon: Wallet },
  { id: 'ask', tab: 'ask', label: 'Ask', Icon: ChatCircle },
];
const TITLES: Partial<Record<Tab, string>> = { record: 'Record', design: 'How it looks' };
const titleOf = (t: Tab) => TITLES[t] ?? SECTIONS.find((s) => s.id === SECTION_OF[t])?.label ?? 'Nexus Agri';

export interface ShellProps {
  farms: Farm[];
  field: Farm | null;
  insights: Record<string, Insights>;
  done: Set<string>;
  toggleDone: (k: string) => void;
  onSwitchField: (id: string) => void;
  onAddField: () => void;
  onEditField: () => void;
  onNewSeason: () => void;
  onBackup: () => void;
  onUpdateField: (patch: Partial<Farm>) => void;
  onClearSample: () => void;
  /** Where to land on first show, e.g. straight into the add-animals form from the welcome page. */
  initialIntent?: Intent;
}

export function Shell(p: ShellProps) {
  const { farms, field, insights, done } = p;
  const hub = useHub();
  const first = useMemo(routeFromHash, []);
  const [tab, setTab] = useState<Tab>(first.tab);
  // Landing instructions from the screen that sent you here; `visit` remounts
  // the target screen so it picks them up even if it is already open.
  const [intent, setIntent] = useState<Intent | null>(p.initialIntent ?? first.intent ?? null);
  const [visit, setVisit] = useState(0);
  const [drawer, setDrawer] = useState(false);
  const [toast, setToast] = useState<Saved | null>(null);
  // Where Record goes back to once something is saved, and whether the page
  // before it is in this tab's history (then Back is the way there).
  const returnTo = useRef<Tab>('home');
  const recordPushed = useRef(false);
  const [online, setOnline] = useState(navigator.onLine);
  const today = localToday();

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);

  // Fetch the screens that load on their own once the first one has drawn.
  useEffect(() => {
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(warmLater, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(warmLater, 2500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const onHash = () => {
      const r = routeFromHash();
      setIntent(r.intent ?? null);
      setTab(r.tab);
    };
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('hashchange', onHash);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // A landing spot (an old #tasks link, "See all alerts") is scrolled to once the page is drawn.
  useEffect(() => {
    if (!intent?.scrollTo) return;
    const id = intent.scrollTo;
    const t = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    return () => clearTimeout(t);
  }, [intent, visit]);

  const go = useCallback(
    (to: Tab, next?: Intent) => {
      const r = resolve(to, next);
      setDrawer(false);
      setIntent(r.intent ?? null);
      if (r.tab === 'record' && tab !== 'record') {
        returnTo.current = tab;
        recordPushed.current = true;
      } else if (r.tab !== 'record') recordPushed.current = false;
      if (r.tab !== tab) {
        if (r.tab === 'home') history.pushState(null, '', window.location.pathname + window.location.search);
        else history.pushState(null, '', `#${HASH[r.tab]}`);
        setTab(r.tab);
      }
      setVisit((v) => v + 1);
      if (!r.intent?.scrollTo) window.scrollTo({ top: 0 });
    },
    [tab],
  );
  const openField = useCallback(
    (fieldId: string, t: Tab = 'today', next?: Intent) => {
      if (fieldId !== field?.id) p.onSwitchField(fieldId);
      go(t, next);
    },
    [field?.id, go, p],
  );
  const nav = useMemo(
    () => ({
      go, openField, startSeason: p.onNewSeason, addField: p.onAddField, backup: p.onBackup,
      record: (kind?: RecordKind, credit?: boolean) => go('record', { record: kind, credit }),
    }),
    [go, openField, p.onNewSeason, p.onAddField, p.onBackup],
  );

  const fields: FieldView[] = useMemo(
    () => farms.filter((f) => insights[f.id]).map((f) => ({ farm: f, plan: insights[f.id].derived.plan, today: insights[f.id].today, crop: insights[f.id].crop, forecast: insights[f.id].forecast })),
    [farms, insights],
  );
  const groups: GroupView[] = useMemo(() => hub.groups.map((g) => ({ group: g, events: hub.events[g.id] ?? [] })), [hub.groups, hub.events]);
  const agenda = useMemo(() => buildAgenda({ fields, groups, tasks: hub.tasks, done, today }), [fields, groups, hub.tasks, done, today]);
  const { alerts, hiddenAlerts } = useMemo(() => {
    const created = [...farms.filter((f) => !f.id.startsWith('sample')).map((f) => f.createdAt), ...hub.groups.filter((g) => !g.id.startsWith('sample')).map((g) => g.createdAt)].sort()[0];
    const all = buildAlerts({ fields, groups, stock: hub.stock, moves: hub.moves, debts: hub.debts, sprays: hub.sprays, done, today, lastBackup: load<string | null>(LAST_BACKUP_KEY, null), since: created?.slice(0, 10) ?? null });
    const active = activeAlerts(all, hub.dismissed);
    return { alerts: active, hiddenAlerts: all.length - active.length };
  }, [fields, groups, hub.stock, hub.moves, hub.debts, hub.sprays, hub.dismissed, done, today, farms, hub.groups]);
  const badge = badgeCount(alerts);
  const counts: Partial<Record<SectionId, number>> = {
    // Jobs due today or late, and the alerts that need attention (on a computer there is no bell).
    today: agenda.filter((a) => a.when === 'overdue' || a.when === 'today').length + badge,
    animals: agenda.filter((a) => a.source === 'animal' && (a.when === 'overdue' || a.when === 'today')).length,
    money: debtsNeedingAttention(hub.debts, today).length,
  };

  const ins = field ? insights[field.id] : null;
  const place = farms.find((f) => f.placeName)?.placeName ?? null;
  const section = SECTION_OF[tab];
  const isCrop = CROP_TABS.includes(tab);
  const isMoney = MONEY_TABS.includes(tab);
  const width = tab === 'ask' || tab === 'record' || isCrop ? 'max-w-3xl' : 'max-w-4xl';

  const saved = (s: Saved) => {
    setToast(s);
    if (recordPushed.current) {
      // Back to the page Record was opened from, without leaving Record in the history.
      recordPushed.current = false;
      history.back();
    } else {
      history.replaceState(null, '', returnTo.current === 'home' ? window.location.pathname + window.location.search : `#${HASH[returnTo.current]}`);
      setTab(returnTo.current);
      setIntent(null);
      setVisit((v) => v + 1);
    }
  };

  const screen = (() => {
    switch (tab) {
      case 'home':
        return <Home farms={farms} insights={insights} agenda={agenda} alerts={alerts} hiddenAlerts={hiddenAlerts} done={done} toggleDone={p.toggleDone} onClearSample={p.onClearSample} startAddingTask={!!intent?.addTask} />;
      case 'animals':
        return <Animals farms={farms} insights={insights} agenda={agenda} done={done} toggleDone={p.toggleDone} openGroup={intent?.groupId} startAdding={!!intent?.addGroup} />;
      case 'lastprice':
        return <LastPrice openGroup={intent?.groupId} />;
      case 'ask':
        return <Ask farm={field} ins={ins} initialQuestion={intent?.ask} initialMode={intent?.askMode} />;
      case 'money':
        return <MoneyOverview farms={farms} />;
      case 'savings':
        return <Savings startAdding={!!intent?.addGoal} />;
      case 'owed':
        return <Owed farms={farms} />;
      case 'statement':
        return <Statement farms={farms} />;
      case 'store':
        return <Stock farms={farms} openItem={intent?.itemId} />;
      case 'record':
        return (
          <RecordPage
            farms={farms}
            insights={insights}
            agenda={agenda}
            done={done}
            toggleDone={p.toggleDone}
            onSaved={saved}
            onOpenStore={() => go('store')}
            initialKind={intent?.record}
            initialCredit={!!intent?.credit}
            fieldId={field?.id}
          />
        );
      case 'design':
        return <DesignSystem />;
    }
    if (!field || !ins) return <NoFields onAdd={p.onAddField} />;
    switch (tab) {
      case 'weather':
        return <Weather farm={field} ins={ins} />;
      case 'field':
        return <Field farm={field} ins={ins} onUpdateFarm={p.onUpdateField} />;
      case 'fieldmoney':
        return <FieldMoneyScreen farm={field} ins={ins} initialView={intent?.money && intent.money !== 'farm' ? intent.money : undefined} />;
      default:
        return <Today farm={field} ins={ins} done={done} toggleDone={p.toggleDone} />;
    }
  })();

  return (
    <NavContext.Provider value={nav}>
      <div className="min-h-dvh bg-panel">
        {/* Computer: a floating sidebar with the five sections, Record at the top, the farm and settings at the foot. */}
        <aside className="fixed inset-y-3 left-3 z-30 hidden w-64 flex-col overflow-y-auto rounded-sheet bg-indigo-deep px-3 pb-3 pt-5 text-paper lg:flex" aria-label="Sidebar" inert={drawer}>
          <button type="button" onClick={() => go('home')} className="mx-1 w-fit rounded-full px-2 py-1 text-left hover:bg-adire" aria-label="Nexus Agri, Today">
            <Logo tone="paper" />
          </button>
          <button type="button" onClick={() => nav.record()} className="btn btn-gold press mx-1 mt-5">
            <Plus className="h-5 w-5" aria-hidden /> Record
          </button>
          <nav aria-label="Main" className="mt-4 flex-1">
            <NavList section={section} counts={counts} go={go} />
          </nav>
          <Settings place={place} onAdd={p.onAddField} onBackup={p.onBackup} onDesign={() => go('design')} active={tab === 'design'} />
        </aside>

        {/* While the phone menu is open, everything behind it is out of reach. */}
        <div className="lg:pl-[17.5rem]" inert={drawer}>
          {/* Phone: the page's name, Ask and the alerts. */}
          <header className="app-header sticky top-0 z-30 border-b border-line bg-panel pt-[env(safe-area-inset-top)] lg:hidden">
            <div className="mx-auto flex h-14 max-w-3xl items-center gap-1 px-2">
              <button type="button" onClick={() => setDrawer(true)} aria-expanded={drawer} className="rounded-full p-2.5 hover:bg-line-2" aria-label="Open menu">
                <List className="h-5 w-5" aria-hidden />
              </button>
              <p className="min-w-0 flex-1 truncate font-display text-lead">{tab === 'home' ? hub.profile.farmName ?? 'Nexus Agri' : titleOf(tab)}</p>
              {!online && <WifiSlash className="h-5 w-5 text-warning" aria-label="Offline" />}
              <button type="button" onClick={() => go('ask')} className={`rounded-full p-2.5 ${tab === 'ask' ? 'bg-indigo-tint text-indigo' : 'hover:bg-line-2'}`} aria-label="Ask about your farm">
                <ChatCircle className="h-5 w-5" aria-hidden />
              </button>
              <BellButton count={badge} onClick={() => go('alerts')} />
            </div>
          </header>

          {isCrop && field && ins && (
            <FieldBar farms={farms} field={field} ins={ins} tab={tab} go={go} onSwitch={p.onSwitchField} onAdd={p.onAddField} onEdit={p.onEditField} onBackup={p.onBackup} />
          )}
          {isMoney && <SectionTabs label="Money" tab={tab} go={go} options={MONEY_OPTIONS(counts.money ?? 0)} />}

          <main className={`mx-auto px-4 pb-32 pt-6 sm:px-6 lg:pb-16 lg:pt-8 ${width}`}>
            <div key={`${tab}:${visit}:${field?.id ?? ''}`}>
              <ErrorBoundary onHome={() => go('home')}>
                <Suspense fallback={<div className="skeleton h-80" />}>{screen}</Suspense>
              </ErrorBoundary>
            </div>
          </main>
        </div>

        {/* Phone: four sections and Record in the middle. Ask sits in the top bar. */}
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Main" inert={drawer}>
          <ul className="mx-auto flex max-w-md items-stretch">
            {(['today', 'fields', 'record', 'animals', 'money'] as const).map((id) => {
              if (id === 'record') {
                return (
                  <li key={id} className="flex-1">
                    <button type="button" onClick={() => nav.record()} aria-current={tab === 'record' ? 'page' : undefined} className="group flex w-full flex-col items-center gap-1 pb-2 text-caption font-medium text-ink">
                      <span className="-mt-[14px] mb-2 flex h-[52px] w-[52px] items-center justify-center rounded-full bg-gold text-indigo-deep shadow-float ring-4 ring-paper transition-transform duration-150 ease-[var(--ease-out)] group-active:scale-[0.94]">
                        <Plus className="h-6 w-6" aria-hidden />
                      </span>
                      Record
                    </button>
                  </li>
                );
              }
              const s = SECTIONS.find((x) => x.id === id)!;
              const on = section === id;
              const n = counts[id] ?? 0;
              return (
                <li key={id} className="flex-1">
                  <button
                    type="button"
                    onClick={() => go(s.tab)}
                    aria-current={on ? 'page' : undefined}
                    aria-label={n > 0 ? `${s.label}: ${n} need attention` : s.label}
                    className="relative flex w-full flex-col items-center gap-1 pb-2 pt-1.5 text-caption font-medium"
                  >
                    <span className={`flex h-10 w-14 items-center justify-center rounded-full transition-colors duration-150 ${on ? 'bg-indigo-tint text-indigo' : 'text-ink-2'}`}>
                      <s.Icon className="h-6 w-6" weight={on ? 'fill' : 'regular'} aria-hidden />
                    </span>
                    <span className={on ? 'text-ink' : 'text-ink-2'}>{s.label}</span>
                    {n > 0 && <span className="absolute left-1/2 top-1 ml-2.5 h-2.5 w-2.5 rounded-full bg-danger ring-2 ring-paper" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {toast && (
          <div role="status" className="motion-toast fixed inset-x-3 bottom-24 z-40 mx-auto flex max-w-md items-center gap-3 rounded-card bg-ink px-4 py-3 text-paper shadow-float lg:bottom-6 lg:left-[17.5rem]">
            <Check className="h-5 w-5 shrink-0 text-gold" aria-hidden />
            <span className="min-w-0 flex-1">{toast.text}</span>
            <button
              type="button"
              onClick={() => {
                toast.undo();
                setToast(null);
              }}
              className="inline-flex shrink-0 items-center gap-1 font-medium text-paper underline"
            >
              <ArrowCounterClockwise className="h-4 w-4" aria-hidden /> Undo
            </button>
          </div>
        )}

        {drawer && (
          <Drawer onClose={() => setDrawer(false)}>
            <button type="button" onClick={() => nav.record()} className="btn btn-gold press w-full">
              <Plus className="h-5 w-5" aria-hidden /> Record
            </button>
            <nav aria-label="Menu sections" className="mt-4">
              <NavList section={section} counts={counts} go={go} />
            </nav>
            <div className="mt-auto pt-6">
              <Settings place={place} onAdd={() => { setDrawer(false); p.onAddField(); }} onBackup={() => { setDrawer(false); p.onBackup(); }} onDesign={() => go('design')} active={tab === 'design'} />
            </div>
          </Drawer>
        )}
      </div>
    </NavContext.Provider>
  );
}

function NavList({ section, counts, go }: { section: SectionId | null; counts: Partial<Record<SectionId, number>>; go: (t: Tab) => void }) {
  return (
    <ul className="space-y-1">
      {SECTIONS.map(({ id, tab, label, Icon }) => {
        const on = section === id;
        const n = counts[id] ?? 0;
        return (
          <li key={id}>
            <button
              type="button"
              onClick={() => go(tab)}
              aria-current={on ? 'page' : undefined}
              aria-label={n > 0 ? `${label}: ${n} need attention` : undefined}
              className={`flex h-12 w-full items-center gap-3 rounded-full px-4 text-left font-medium transition-colors duration-150 ${on ? 'bg-indigo text-paper' : 'text-on-indigo-2 hover:bg-adire hover:text-paper'}`}
            >
              <Icon className="h-5 w-5 shrink-0" weight={on ? 'fill' : 'regular'} aria-hidden />
              <span className="flex-1">{label}</span>
              {n > 0 && (
                <span className="num min-w-6 rounded-full bg-danger-tint px-1.5 text-center text-caption leading-6 text-danger" aria-hidden>
                  {n}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function BellButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="relative rounded-full p-2.5 hover:bg-line-2" aria-label={count ? `Alerts: ${count} need attention` : 'Alerts'}>
      <Bell className="h-5 w-5" aria-hidden />
      {count > 0 && (
        <span className="num absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-danger px-1 text-center text-caption font-medium leading-5 text-paper ring-2 ring-panel" aria-hidden>
          {count > 9 ? '9+' : count}
        </span>
      )}
    </button>
  );
}

/** The farm card and the settings, at the foot of the sidebar and the phone menu. */
function Settings({ place, onAdd, onBackup, onDesign, active }: { place: string | null; onAdd: () => void; onBackup: () => void; onDesign: () => void; active: boolean }) {
  const link = 'flex h-10 w-full items-center gap-3 rounded-full px-4 text-left text-label font-medium text-on-indigo-2 hover:bg-adire hover:text-paper';
  return (
    <div className="space-y-3">
      <FarmCard place={place} />
      <ul className="space-y-0.5" aria-label="Settings">
        <li><button type="button" className={link} onClick={onAdd}><Plus className="h-4 w-4" aria-hidden /> Add a field</button></li>
        <li><button type="button" className={link} onClick={onBackup}><HardDrives className="h-4 w-4" aria-hidden /> Back up or move phones</button></li>
        <li>
          <button type="button" className={`${link} ${active ? 'bg-indigo text-paper' : ''}`} onClick={onDesign} aria-current={active ? 'page' : undefined}>
            <Swatches className="h-4 w-4" aria-hidden /> How it looks
          </button>
        </li>
      </ul>
    </div>
  );
}

/** The farm's name and the farmer's. Tap to change them. */
function FarmCard({ place }: { place: string | null }) {
  const { profile, setProfile, groups } = useHub();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Profile>(profile);
  if (editing) {
    return (
      <form
        className="space-y-3 rounded-card bg-paper p-4 text-ink"
        onSubmit={(e) => {
          e.preventDefault();
          setProfile(draft);
          setEditing(false);
        }}
        aria-label="Farm details"
      >
        <label className="block text-label text-ink-2">
          Farm name
          <input className="field mt-1" value={draft.farmName ?? ''} onChange={(e) => setDraft({ ...draft, farmName: e.target.value })} placeholder="e.g. Adebayo Farms" maxLength={60} />
        </label>
        <label className="block text-label text-ink-2">
          Your name
          <input className="field mt-1" value={draft.farmerName ?? ''} onChange={(e) => setDraft({ ...draft, farmerName: e.target.value })} placeholder="e.g. Bola Adebayo" maxLength={60} />
        </label>
        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary btn-sm">Save</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(false)}>Cancel</button>
        </div>
      </form>
    );
  }
  return (
    <div className="rounded-card bg-indigo p-4">
      <p className="text-caption text-on-indigo-2">Farm</p>
      <p className="mt-0.5 font-display text-lead leading-snug text-paper">{profile.farmName ?? 'Name your farm'}</p>
      {profile.farmerName && <p className="text-label text-on-indigo-2">{profile.farmerName}</p>}
      {place && <p className="mt-0.5 text-caption text-on-indigo-2">{place}{groups.length ? `, ${groups.length} animal group${groups.length === 1 ? '' : 's'}` : ''}</p>}
      <button
        type="button"
        onClick={() => {
          setDraft(profile);
          setEditing(true);
        }}
        className="mt-2 inline-flex items-center gap-1.5 text-label font-medium text-paper underline-offset-2 hover:underline"
      >
        <PencilSimple className="h-3.5 w-3.5" aria-hidden /> {profile.farmName ? 'Edit farm details' : 'Add farm details'}
      </button>
    </div>
  );
}

function Drawer({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', h);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="scrim motion-scrim absolute inset-0" onClick={onClose} aria-hidden />
      <div className="motion-drawer absolute inset-y-2 left-2 flex w-[min(320px,86vw)] flex-col overflow-y-auto rounded-sheet bg-indigo-deep px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-[calc(env(safe-area-inset-top)+0.75rem)] text-paper shadow-float">
        <div className="mb-4 flex items-center justify-between px-2">
          <Logo tone="paper" />
          <button ref={close} type="button" onClick={onClose} className="rounded-full p-2 hover:bg-adire" aria-label="Close menu">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const MONEY_OPTIONS = (owed: number): { value: Tab; label: string; count?: number }[] => [
  { value: 'money', label: 'Overview' },
  { value: 'savings', label: 'Savings' },
  { value: 'owed', label: 'Owed', count: owed },
  { value: 'statement', label: 'Statement' },
  { value: 'store', label: 'Store' },
];

/** The tabs of a section, under the phone's top bar and at the top of the page on a computer. */
function SectionTabs({ label, tab, go, options }: { label: string; tab: Tab; go: (t: Tab) => void; options: { value: Tab; label: string; count?: number }[] }) {
  return (
    <div className="sticky top-14 z-20 border-b border-line bg-panel lg:top-0">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <Tabs label={label} value={tab} onChange={(t) => go(t)} options={options} />
      </div>
    </div>
  );
}

const CROP_SUBTABS: { value: Tab; label: string }[] = [
  { value: 'today', label: 'Plan' },
  { value: 'weather', label: 'Weather' },
  { value: 'field', label: 'Soil and water' },
  { value: 'fieldmoney', label: 'Money' },
];

/** Which field the crop screens are about, how fresh its data is, and the field's tabs. */
function FieldBar({ farms, field, ins, tab, go, onSwitch, onAdd, onEdit, onBackup }: {
  farms: Farm[]; field: Farm; ins: Insights; tab: Tab; go: (t: Tab) => void; onSwitch: (id: string) => void; onAdd: () => void; onEdit: () => void; onBackup: () => void;
}) {
  const loading = ins.weather.status === 'loading';
  return (
    <div className="sticky top-14 z-20 border-b border-line bg-panel lg:top-0">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="flex items-center gap-1 pt-2">
          <FieldSwitcher field={field} farms={farms} onSwitch={onSwitch} onAdd={onAdd} onBackup={onBackup} />
          <button type="button" onClick={onEdit} className="rounded-full p-2 text-ink-2 hover:bg-line-2 hover:text-ink" aria-label={`Edit ${field.name}`}>
            <PencilSimple className="h-4 w-4" aria-hidden />
          </button>
          <div className="ml-auto flex items-center gap-1 text-caption text-ink-2">
            <span className="hidden sm:inline">{ins.weather.savedAt ? `Updated ${ago(ins.weather.savedAt)}` : ''}</span>
            <button type="button" onClick={ins.refresh} disabled={loading} className="rounded-full p-2 hover:bg-line-2 hover:text-ink" aria-label="Refresh data">
              <ArrowsClockwise className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden />
            </button>
          </div>
        </div>
        <Tabs label="Crop screens" value={tab} onChange={(t) => go(t)} options={CROP_SUBTABS} />
      </div>
    </div>
  );
}

function FieldSwitcher({ field, farms, onSwitch, onAdd, onBackup }: { field: Farm; farms: Farm[]; onSwitch: (id: string) => void; onAdd: () => void; onBackup: () => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open]);
  return (
    <div className="relative min-w-0">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="listbox" className="flex min-w-0 items-center gap-1.5 rounded-field px-2 py-1 text-left hover:bg-line-2">
        <span className="min-w-0">
          <span className="block truncate font-medium leading-tight">{field.name}</span>
          <span className="block truncate text-caption text-ink-2">{CROPS[field.crop].name}, {field.sizeHa} ha{field.placeName ? `, ${field.placeName}` : ''}</span>
        </span>
        <CaretDown className="h-4 w-4 shrink-0 text-ink-2" aria-hidden />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute left-0 top-full z-40 mt-1 w-72 overflow-hidden rounded-card border border-line bg-paper p-1 shadow-float">
            <ul role="listbox" aria-label="Fields">
              {farms.map((f) => (
                <li key={f.id} role="none">
                  <button
                    type="button"
                    role="option"
                    aria-selected={f.id === field.id}
                    onClick={() => {
                      onSwitch(f.id);
                      setOpen(false);
                    }}
                    className={`w-full rounded-field px-3 py-2 text-left hover:bg-panel ${f.id === field.id ? 'bg-panel' : ''}`}
                  >
                    <span className="block font-medium">{f.name}</span>
                    <span className="block text-caption text-ink-2">{CROPS[f.crop].name}, {f.sizeHa} ha</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-1 border-t border-line-2 pt-1">
              <button type="button" onClick={() => { setOpen(false); onAdd(); }} className="flex w-full items-center gap-2 rounded-field px-3 py-2 text-left font-medium text-indigo hover:bg-panel">
                <Plus className="h-4 w-4" aria-hidden /> Add a field
              </button>
              <button type="button" onClick={() => { setOpen(false); onBackup(); }} className="flex w-full items-center gap-2 rounded-field px-3 py-2 text-left font-medium text-ink-2 hover:bg-panel hover:text-ink">
                <HardDrives className="h-4 w-4" aria-hidden /> Back up or move phones
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
