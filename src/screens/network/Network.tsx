/**
 * Agromoni: the shared half of the app, where a farm meets buyers, suppliers,
 * transport, storage, lenders, investors and government. Farmers reach it from
 * the farm menu; everyone else opens straight into it.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Clock, PlugZap } from 'lucide-react';
import type { Farm } from '../../lib/types';
import { ROLES, stateFromPlace, VIEW_LABELS, VIEWS, type NetView } from '../../lib/net/shared';
import { NetProvider, useList, useMe, useNet } from '../../lib/net/client';
import { ago, naira } from '../../lib/format';
import { useHub } from '../../lib/hub';
import { Skeleton } from '../../components/ui';
import { Account, PasswordForm } from './Account';
import { Finance } from './Finance';
import { Invest } from './Invest';
import { Market } from './Market';
import { Members } from './Members';
import { Loading } from './parts';
import { Programmes } from './Programmes';
import { Services } from './Services';
import { SignIn } from './SignIn';

export const NET_HASH = '#agromoni';
const viewFromHash = (): NetView => {
  const v = window.location.hash.startsWith(`${NET_HASH}/`) ? window.location.hash.slice(NET_HASH.length + 1) : '';
  return v in VIEW_LABELS ? (v as NetView) : 'overview';
};

export function Network({ farms }: { farms: Farm[] }) {
  const [view, setView] = useState<NetView>(viewFromHash);
  useEffect(() => {
    const onHash = () => window.location.hash.startsWith(NET_HASH) && setView(viewFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const go = useCallback((v: NetView) => {
    const next = v === 'overview' ? NET_HASH : `${NET_HASH}/${v}`;
    if (window.location.hash !== next) history.pushState(null, '', next);
    setView(v);
    window.scrollTo({ top: 0 });
  }, []);
  return (
    <NetProvider view={view} go={go}>
      <Body farms={farms} />
    </NetProvider>
  );
}

function Body({ farms }: { farms: Farm[] }) {
  const net = useNet();
  const { profile } = useHub();
  const { status, me } = net;
  // On a phone the tabs scroll sideways: keep the open one in sight.
  const openTab = useRef<HTMLButtonElement>(null);
  useEffect(() => { openTab.current?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [net.view, status]);
  if (status === 'loading') return <div className="space-y-4" role="status" aria-label="Loading"><Skeleton className="h-10 w-48" /><Skeleton className="h-40" /></div>;
  if (status === 'off') {
    return (
      <div className="card mx-auto max-w-lg space-y-3 p-6 text-center">
        <PlugZap className="mx-auto h-8 w-8 text-ink-3" aria-hidden />
        <h1 className="text-2xl font-bold">Agromoni is not available</h1>
        <p className="text-ink-2">{net.offReason}</p>
        <button type="button" className="btn btn-ghost" onClick={net.retry}>Try again</button>
      </div>
    );
  }
  if (!me) return <SignIn name={profile.farmerName} state={stateFromPlace(farms.find((f) => f.placeName)?.placeName)} />;

  const views = VIEWS[me.role];
  const view = views.includes(net.view) ? net.view : 'overview';
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[32px] font-bold leading-tight">Agromoni</h1>
        <p className="text-ink-2">{me.org ?? me.name}, {ROLES[me.role].label.toLowerCase()} in {me.state}</p>
      </header>
      {me.mustChange ? (
        <section className="space-y-3"><h2 className="text-[21px] font-bold">Choose your own password</h2><PasswordForm /></section>
      ) : (
        <>
          <nav aria-label="Agromoni" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:overflow-visible sm:px-0">
            <ul className="flex gap-x-5 border-b border-line sm:flex-wrap">
              {views.map((v) => (
                <li key={v} className="shrink-0">
                  <button ref={v === view ? openTab : undefined} type="button" onClick={() => net.go(v)} aria-current={v === view ? 'page' : undefined} className={`-mb-px whitespace-nowrap border-b-[3px] pb-2 pt-1 font-bold ${v === view ? 'border-leaf text-ink' : 'border-transparent text-ink-3 hover:text-ink'}`}>{VIEW_LABELS[v]}</button>
                </li>
              ))}
            </ul>
          </nav>
          {me.status !== 'active' && (
            <p role="status" className={`flex items-start gap-3 rounded-xl px-4 py-3 ${me.status === 'rejected' ? 'bg-clay-soft' : 'bg-sun-soft'}`}>
              <Clock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <span>{me.status === 'rejected' ? `Your account was not approved.${me.statusNote ? ` Reason: ${me.statusNote}` : ''}` : 'An administrator is checking your account. You can look around now, and post and answer once it is approved.'}</span>
            </p>
          )}
          <div key={view}>
            {view === 'overview' && <Overview />}
            {view === 'members' && <Members />}
            {view === 'market' && <Market farms={farms} />}
            {view === 'services' && <Services />}
            {view === 'finance' && <Finance farms={farms} />}
            {view === 'invest' && <Invest />}
            {view === 'programmes' && <Programmes />}
            {view === 'account' && <Account />}
          </div>
        </>
      )}
    </div>
  );
}

interface OverviewData {
  todo: { text: string; view: NetView }[];
  totals: { label: string; value: number; money?: boolean }[];
  notices: { id: number; text: string; view: NetView; seen: boolean; at: string }[];
}

function Overview() {
  const net = useNet();
  const me = useMe();
  const { data, error, reload } = useList<OverviewData>('overview.get');
  const unseen = data?.notices.some((n) => !n.seen);
  const { act } = net;
  // Marked as read when leaving, so what is new stays marked while it is being read.
  useEffect(() => {
    if (!unseen) return;
    return () => void act('overview.seen').catch(() => {});
  }, [unseen, act]);
  if (!data) return <Loading error={error} reload={reload} />;
  return (
    <div className="space-y-8">
      <dl className={`grid grid-cols-2 gap-3 ${data.totals.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
        {data.totals.map((t) => (
          <div key={t.label} className="card p-4 max-sm:odd:last:col-span-2">
            <dt className="eyebrow">{t.label}</dt>
            <dd className="num mt-1 text-2xl font-bold">{t.money ? naira(t.value, true) : t.value.toLocaleString('en-NG')}</dd>
          </div>
        ))}
      </dl>
      <section className="space-y-3" aria-label="Waiting for you">
        <h2 className="text-[21px] font-bold">Waiting for you</h2>
        {data.todo.length ? (
          <ul className="card divide-y divide-line-2 overflow-hidden">
            {data.todo.map((t) => (
              <li key={t.text}>
                <button type="button" onClick={() => net.go(t.view)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left font-bold hover:bg-paper"><span className="flex-1">{t.text}</span><ArrowRight className="h-5 w-5 shrink-0 text-leaf" aria-hidden /></button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="card space-y-3 p-4">
            <p className="text-ink-2">Nothing is waiting for you. {ROLES[me.role].does}</p>
            <button type="button" className="btn btn-primary press" onClick={() => net.go(VIEWS[me.role][1])}>Go to {VIEW_LABELS[VIEWS[me.role][1]].toLowerCase()}</button>
          </div>
        )}
      </section>
      {data.notices.length > 0 && (
        <section className="space-y-3" aria-label="News">
          <h2 className="text-[21px] font-bold">News</h2>
          <ul className="card divide-y divide-line-2 overflow-hidden">
            {data.notices.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => net.go(n.view)} className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-paper">
                  <span className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${n.seen ? 'bg-transparent' : 'bg-maize'}`} aria-hidden />
                  <span className="flex-1"><span className={n.seen ? '' : 'font-bold'}>{n.text}</span>{!n.seen && <span className="sr-only"> (new)</span>}<span className="block text-sm text-ink-3">{ago(n.at)}</span></span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
