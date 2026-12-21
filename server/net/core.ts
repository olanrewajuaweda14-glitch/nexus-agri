/** What every network action is built from: who is asking, the open transaction, and clear refusals. */
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { STATES, type MemberStatus, type NetView, type Role } from '../../src/lib/net/shared.js';
import type { Db, Q, Row } from './db.js';

/** A refusal the person should read. Anything else that goes wrong is a server error. */
export class Refused extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}
export function refuse(message: string, code = 'refused', status = 409): never {
  throw new Refused(status, code, message);
}

export interface Member {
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

export interface Ctx {
  q: Q;
  db: Db;
  /** Signed-in member. Only missing on actions marked `open`. */
  me: Member;
  token: string | null;
  /** Today in Nigeria (UTC+1 all year), YYYY-MM-DD. */
  today: string;
  setSession: (token: string | null) => void;
}

export interface Action {
  input: z.ZodTypeAny;
  /** Works without signing in. */
  open?: boolean;
  roles?: Role[];
  /** Allowed before an administrator has checked the member: reading, and looking after your own account. */
  unchecked?: boolean;
  /** Runs outside a transaction (sign-in keeps its count of wrong passwords even when it refuses). */
  noTx?: boolean;
  run: (c: Ctx, input: any) => Promise<unknown>;
}
/** Ties an action's `run` to what its `input` parses to. */
export const action = <S extends z.ZodTypeAny>(a: Omit<Action, 'input' | 'run'> & { input: S; run: (c: Ctx, input: z.infer<S>) => Promise<unknown> }): Action => a;

/* --------------------------------- Fields --------------------------------- */

export const text = (max: number, min = 1) => z.string().trim().min(min).max(max);
/** Optional text: empty becomes null. */
export const maybe = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
export const naira = z.number().int().min(1).max(100_000_000_000);
export const amount = z.number().positive().max(1_000_000);
export const id = z.string().min(1).max(60);
export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => {
  const t = Date.parse(`${d}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(d);
});
export const state = z.enum(STATES);
export const states = z.array(state).min(1).max(STATES.length).transform((s) => [...new Set(s)]);
export const none = z.object({}).optional();
export const byId = z.object({ id });

export const newId = () => randomUUID();
export const nigeriaToday = () => new Date(Date.now() + 3600_000).toISOString().slice(0, 10);

/* -------------------------- Passwords and sessions ------------------------- */

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((res, rej) => scrypt(password.normalize('NFKC'), salt, 32, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? rej(e) : res(k))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('base64')}.${(await derive(password, salt)).toString('base64')}`;
}
export async function checkPassword(password: string, stored: string) {
  const [salt, key] = stored.split('.');
  if (!salt || !key) return false;
  const want = Buffer.from(key, 'base64');
  const got = await derive(password, Buffer.from(salt, 'base64'));
  return want.length === got.length && timingSafeEqual(want, got);
}
export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');
export const SESSION_DAYS = 30;

export async function startSession(c: Pick<Ctx, 'q' | 'setSession'>, memberId: string) {
  const token = randomBytes(32).toString('base64url');
  await c.q.query(`DELETE FROM sessions WHERE expires_at < now()`);
  await c.q.query(`INSERT INTO sessions (token_hash, member_id, expires_at) VALUES ($1, $2, now() + interval '${SESSION_DAYS} days')`, [hashToken(token), memberId]);
  c.setSession(token);
}

export const toMember = (r: Row): Member => ({
  id: r.id, phone: r.phone, name: r.name, org: r.org, role: r.role, state: r.state, place: r.place, about: r.about, status: r.status, statusNote: r.status_note, mustChange: r.must_change,
});

export async function memberByToken(q: Q, token: string | null): Promise<Member | null> {
  if (!token) return null;
  const [r] = await q.query(
    `SELECT m.* FROM sessions s JOIN members m ON m.id = s.member_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND m.status IN ('pending', 'active', 'rejected')`,
    [hashToken(token)],
  );
  return r ? toMember(r) : null;
}

/* --------------------------------- Helpers -------------------------------- */

export const displayName = (m: { name: string; org: string | null }) => m.org || m.name;

type Table = 'members' | 'listings' | 'orders' | 'services' | 'bookings' | 'loan_products' | 'loans' | 'projects' | 'pledges' | 'programmes' | 'enrolments';

/** One row, locked until the transaction ends, or a clear "not found". */
export async function lock(q: Q, table: Table, rowId: string): Promise<Row> {
  const [r] = await q.query(`SELECT * FROM ${table} WHERE id = $1 FOR UPDATE`, [rowId]);
  return r ?? refuse('That is no longer there.', 'not_found', 404);
}
export async function notify(q: Q, memberId: string, message: string, view: NetView) {
  await q.query(`INSERT INTO notices (member_id, text, view) VALUES ($1, $2, $3)`, [memberId, message, view]);
}
export async function audit(c: Ctx, what: string, ref: string | null, note?: string | null) {
  await c.q.query(`INSERT INTO audit (actor, action, ref, note) VALUES ($1, $2, $3, $4)`, [c.me.id, what, ref, note ?? null]);
}
export const money = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;
