/**
 * The browser's side of the Agromoni network: who is signed in, one function
 * to run an action, and one hook to show a list. The session lives in an
 * HttpOnly cookie, so no script here ever sees it.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../data/api';
import { remove, save } from '../storage';
import type { FarmSnapshot, MemberStatus, NetView, Role } from './shared';

export interface Me {
  id: string;
  phone: string;
  name: string;
  org: string | null;
  role: Role;
  state: string;
  place: string | null;
  about: string | null;
  status: MemberStatus;
  statusNote: string | null;
  mustChange: boolean;
}

/** Set for members who are not farmers, so the site opens on Agromoni for them. Not under "na:": it is not farm data and stays out of backups. */
export const PARTNER_KEY = 'agm:partner';

/** What "Find transport or storage" carries over from an order. */
export interface BookingDraft {
  orderId: string;
  goods: string;
  tonnes: number | null;
  fromPlace: string;
  toPlace: string;
}

export interface Net {
  status: 'loading' | 'out' | 'in' | 'off';
  /** Why the network cannot be used, when status is "off". */
  offReason: string | null;
  me: Me | null;
  demo: boolean;
  adminSignup: boolean;
  setMe: (me: Me | null) => void;
  retry: () => void;
  /** Runs an action, then refreshes every list on screen. */
  act: <T = unknown>(action: string, data?: unknown) => Promise<T>;
  /** Goes up whenever something may have changed. */
  version: number;
  view: NetView;
  go: (view: NetView) => void;
  draft: BookingDraft | null;
  setDraft: (d: BookingDraft | null) => void;
}
export const NetContext = createContext<Net | null>(null);
export function useNet(): Net {
  const n = useContext(NetContext);
  if (!n) throw new Error('useNet outside NetProvider');
  return n;
}
/** For screens that only show once signed in. */
export function useMe(): Me {
  const { me } = useNet();
  if (!me) throw new Error('Signed out');
  return me;
}

export const call = <T,>(action: string, data?: unknown) => api<T>('/api/network', { method: 'POST', body: JSON.stringify({ action, data }), credentials: 'same-origin' });

export const wordsFor = (e: unknown) => (e instanceof ApiError && e.code === 'network' ? 'No connection. Nothing was sent. Try again when you have a signal.' : e instanceof Error ? e.message : 'Something went wrong.');

export function NetProvider({ view, go, children }: { view: NetView; go: (v: NetView) => void; children: ReactNode }) {
  const [state, setState] = useState<Pick<Net, 'status' | 'offReason' | 'me' | 'demo' | 'adminSignup'>>({ status: 'loading', offReason: null, me: null, demo: false, adminSignup: false });
  const [version, setVersion] = useState(0);
  const [draft, setDraft] = useState<BookingDraft | null>(null);

  const setMe = useCallback((me: Me | null) => {
    if (me && me.role !== 'farmer') save(PARTNER_KEY, true);
    else remove(PARTNER_KEY);
    setState((s) => ({ ...s, me, status: me ? 'in' : 'out' }));
  }, []);

  const retry = useCallback(() => {
    setState((s) => ({ ...s, status: 'loading' }));
    call<{ me: Me | null; demo: boolean; adminSignup: boolean }>('me.get')
      .then((r) => setState({ status: r.me ? 'in' : 'out', offReason: null, ...r }))
      .catch((e) => setState((s) => ({ ...s, status: 'off', offReason: e instanceof ApiError && e.code === 'no_server' ? 'Agromoni needs the Nexus Agri server. This copy of the app is running without it.' : wordsFor(e) })));
  }, []);
  useEffect(retry, [retry]);

  const act = useCallback(
    async <T,>(action: string, data?: unknown) => {
      try {
        return await call<T>(action, data);
      } catch (e) {
        if (e instanceof ApiError && e.code === 'signed_out') setMe(null);
        throw e;
      } finally {
        // After a refusal too: it usually means the other person moved first, so what is on screen is old.
        setVersion((v) => v + 1);
      }
    },
    [setMe],
  );

  // Other people act too: look again when the app comes back to the front, and every minute while it is open.
  useEffect(() => {
    if (state.status !== 'in') return;
    const bump = () => document.visibilityState === 'visible' && setVersion((v) => v + 1);
    const t = setInterval(bump, 60_000);
    document.addEventListener('visibilitychange', bump);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', bump);
    };
  }, [state.status]);

  const value = useMemo<Net>(() => ({ ...state, setMe, retry, act, version, view, go, draft, setDraft }), [state, setMe, retry, act, version, view, go, draft]);
  return <NetContext.Provider value={value}>{children}</NetContext.Provider>;
}

/** Loads a list and keeps it fresh. Old data stays on screen while new data loads. */
export function useList<T>(action: string, data?: unknown): { data: T | null; error: string | null; reload: () => void } {
  const { version, setMe } = useNet();
  const key = JSON.stringify([action, data ?? null]);
  const [state, setState] = useState<{ key: string; data: T | null; error: string | null }>({ key, data: null, error: null });
  const [n, setN] = useState(0);
  const latest = useRef(0);
  useEffect(() => {
    const ticket = ++latest.current;
    call<T>(action, data)
      .then((d) => ticket === latest.current && setState({ key, data: d, error: null }))
      .catch((e) => {
        if (ticket !== latest.current) return;
        if (e instanceof ApiError && e.code === 'signed_out') setMe(null);
        setState((s) => ({ key, data: s.key === key ? s.data : null, error: wordsFor(e) }));
      });
  }, [key, version, n]); // eslint-disable-line react-hooks/exhaustive-deps
  const current = state.key === key;
  return { data: current ? state.data : null, error: current ? state.error : null, reload: () => setN((x) => x + 1) };
}

/** One button or form's progress: busy while it runs, then done or a sentence saying why not. */
export function useAct() {
  const { act } = useNet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(
    async <T,>(action: string, data?: unknown): Promise<T | null> => {
      setBusy(true);
      setError(null);
      try {
        return await act<T>(action, data);
      } catch (e) {
        setError(wordsFor(e));
        return null;
      } finally {
        setBusy(false);
      }
    },
    [act],
  );
  return { run, busy, error, setError };
}

/* ------------------------------- What lists hold ------------------------------ */

export interface Listing {
  id: string; kind: 'produce' | 'input' | 'wanted'; item: string; title: string; qty: number; qtyLeft: number; unit: string; price: number;
  state: string; place: string | null; details: string | null; readyOn: string | null; status: 'open' | 'closed' | 'removed'; createdAt: string;
  ownerId: string; ownerName: string; ownerRole: Role;
}
export interface Order {
  id: string; listingId: string; title: string; item: string; kind: Listing['kind']; unit: string; listPrice: number;
  buyerId: string; sellerId: string; placedBy: string; qty: number; price: number; total: number; deliverTo: string | null; note: string | null;
  status: import('./shared').OrderStatus; paidAt: string | null; createdAt: string; updatedAt: string; fromPlace: string | null; fromState: string;
  otherName: string; otherState: string; otherPhone: string | null;
}
export interface Service {
  id: string; kind: 'transport' | 'storage'; title: string; capacity: number; rate: number; rateUnit: string; states: string[]; place: string | null; details: string | null;
  status: 'open' | 'closed' | 'removed'; ownerId: string; ownerName: string; ownerState: string; freeToday?: number;
}
export interface Booking {
  id: string; serviceId: string; title: string; kind: Service['kind']; customerId: string; providerId: string; orderId: string | null; goods: string; tonnes: number;
  fromPlace: string | null; toPlace: string | null; fromDay: string; toDay: string; note: string | null; amount: number | null; status: import('./shared').BookingStatus;
  rate: number; rateUnit: string; updatedAt: string; otherName: string; otherState: string; otherPhone: string | null;
}
export interface LoanProduct {
  id: string; title: string; minAmount: number; maxAmount: number; rate: number; maxMonths: number; needs: string | null; status: 'open' | 'closed' | 'removed'; ownerId: string; ownerName: string;
}
export interface Loan {
  id: string; title: string; farmerId: string; bankId: string; amount: number; months: number; rate: number; purpose: string; snapshot: FarmSnapshot | null; note: string | null;
  status: import('./shared').LoanStatus; paidOutOn: string | null; createdAt: string; otherName: string; otherState: string; otherPlace: string | null; otherPhone: string | null;
  repaid: number; repayments: { amount: number; day: string }[];
}
export interface Pledge {
  id: string; projectId: string; investorId: string; amount: number; status: import('./shared').PledgeStatus; createdAt: string; otherName: string; otherPhone: string | null;
}
export interface Project {
  id: string; title: string; item: string; state: string; plan: string; risks: string; goal: number; minPledge: number; sharePct: number; months: number;
  status: import('./shared').ProjectStatus; statusNote: string | null; result: string | null; createdAt: string; ownerId: string; ownerName: string; ownerPhone?: string;
  pledged: number; received: number; pledges: Pledge[]; updates: { text: string; at: string }[];
}
export interface Programme {
  id: string; kind: import('./shared').ProgrammeKind; title: string; details: string; states: string[]; closesOn: string | null; places: number | null; status: 'open' | 'closed' | 'removed';
  createdAt: string; ownerId: string; ownerName: string; taken: number; enrolmentId: string | null; myStatus: import('./shared').EnrolStatus | null;
}
