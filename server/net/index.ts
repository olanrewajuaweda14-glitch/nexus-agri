/**
 * The network's one endpoint: POST /api/network { action, data }. One route
 * keeps Express and Vercel identical, and every request passes the same checks
 * here: signed in, right role, checked by an administrator, valid input.
 */
import { admin } from './admin.js';
import { action, memberByToken, nigeriaToday, none, Refused, SESSION_DAYS, type Action, type Ctx } from './core.js';
import { getDb, NetworkOff, type Db, type Q } from './db.js';
import { finance } from './finance.js';
import { invest } from './invest.js';
import { market } from './market.js';
import { members } from './members.js';
import { programmes } from './programmes.js';
import { services } from './services.js';
import { bookingSteps, loanSteps, orderSteps, type NetView } from '../../src/lib/net/shared.js';

const overview = {
  /** What is waiting for this member, their latest news, and a few totals. */
  'overview.get': action({
    input: none,
    unchecked: true,
    run: async (c) => {
      const me = c.me.id;
      const todo: { text: string; view: NetView }[] = [];
      const plural = (n: number, one: string, many: string) => (n === 1 ? one : many.replace('#', String(n)));

      const orders = await c.q.query(
        `SELECT o.id, o.status, o.buyer_id AS "buyerId", o.seller_id AS "sellerId", o.placed_by AS "placedBy", o.paid_at AS "paidAt", l.kind FROM orders o JOIN listings l ON l.id = o.listing_id
         WHERE (o.buyer_id = $1 OR o.seller_id = $1) AND o.status IN ('placed', 'accepted', 'in_transit', 'received')`,
        [me],
      );
      const canOrder = (step: string) => orders.filter((o) => orderSteps(o as any, me).includes(step as any)).length;
      const n = { answer: canOrder('accept'), send: canOrder('send'), arrive: orders.filter((o) => o.buyerId === me && o.status === 'in_transit').length, unpaid: orders.filter((o) => o.sellerId === me && o.status === 'received' && !o.paidAt).length };
      if (n.answer) todo.push({ text: plural(n.answer, 'An order is waiting for your answer', '# orders are waiting for your answer'), view: 'market' });
      if (n.send) todo.push({ text: plural(n.send, 'An agreed order is ready to send', '# agreed orders are ready to send'), view: 'market' });
      if (n.arrive) todo.push({ text: plural(n.arrive, 'An order is on its way to you. Say when it arrives', '# orders are on their way to you. Say when they arrive'), view: 'market' });
      if (n.unpaid) todo.push({ text: plural(n.unpaid, 'A delivered order is not marked as paid', '# delivered orders are not marked as paid'), view: 'market' });

      const bookings = await c.q.query(`SELECT status, customer_id AS "customerId", provider_id AS "providerId", from_day AS "fromDay" FROM bookings WHERE (customer_id = $1 OR provider_id = $1) AND status IN ('requested', 'quoted', 'confirmed', 'active')`, [me]);
      const canBook = (step: string, status?: string) => bookings.filter((b) => (!status || b.status === status) && bookingSteps(b as any, me).includes(step as any)).length;
      const ask = canBook('quote', 'requested');
      const quoted = canBook('confirm');
      const due = bookings.filter((b) => b.providerId === me && b.status === 'confirmed' && b.fromDay <= c.today).length;
      if (ask) todo.push({ text: plural(ask, 'Someone is waiting for your price', '# people are waiting for your price'), view: 'services' });
      if (quoted) todo.push({ text: plural(quoted, 'You have a price to accept for transport or storage', 'You have # prices to accept for transport or storage'), view: 'services' });
      if (due) todo.push({ text: plural(due, 'A booking starts today or is late', '# bookings start today or are late'), view: 'services' });

      const loans = await c.q.query(`SELECT status, bank_id AS "bankId", farmer_id AS "farmerId" FROM loans WHERE bank_id = $1 OR farmer_id = $1`, [me]);
      const canLoan = (step: string) => loans.filter((l) => loanSteps(l as any, me).includes(step as any)).length;
      if (canLoan('offer')) todo.push({ text: plural(canLoan('offer'), 'A loan application needs a decision', '# loan applications need a decision'), view: 'finance' });
      if (canLoan('disburse')) todo.push({ text: plural(canLoan('disburse'), 'An accepted loan is waiting to be paid out', '# accepted loans are waiting to be paid out'), view: 'finance' });
      if (canLoan('accept')) todo.push({ text: plural(canLoan('accept'), 'You have a loan offer to answer', 'You have # loan offers to answer'), view: 'finance' });

      const count = async (sql: string, params: unknown[] = [me]) => Number((await c.q.query(sql, params))[0].n);
      const totals: { label: string; value: number; money?: boolean }[] = [];
      if (c.me.role === 'admin') {
        const waiting = await count(`SELECT count(*) AS n FROM members WHERE status = 'pending'`, []);
        const projects = await count(`SELECT count(*) AS n FROM projects j JOIN members m ON m.id = j.owner_id WHERE j.status = 'review' AND m.status = 'active'`, []);
        if (waiting) todo.push({ text: plural(waiting, 'A new member needs checking', '# new members need checking'), view: 'members' });
        if (projects) todo.push({ text: plural(projects, 'A project needs checking', '# projects need checking'), view: 'invest' });
        totals.push(
          { label: 'Members', value: await count(`SELECT count(*) AS n FROM members WHERE status = 'active'`, []) },
          { label: 'Farmers', value: await count(`SELECT count(*) AS n FROM members WHERE status = 'active' AND role = 'farmer'`, []) },
          { label: 'Open listings', value: await count(`SELECT count(*) AS n FROM listings WHERE status = 'open' AND qty_left > 0`, []) },
          { label: 'Traded so far', value: await count(`SELECT coalesce(sum(total), 0)::bigint AS n FROM orders WHERE status = 'received'`, []), money: true },
        );
      } else if (c.me.role === 'investor') {
        totals.push(
          { label: 'Paid into projects', value: await count(`SELECT coalesce(sum(amount), 0)::bigint AS n FROM pledges WHERE investor_id = $1 AND status = 'received'`), money: true },
          { label: 'Still pledged', value: await count(`SELECT coalesce(sum(amount), 0)::bigint AS n FROM pledges WHERE investor_id = $1 AND status = 'pledged'`), money: true },
          { label: 'Projects open', value: await count(`SELECT count(*) AS n FROM projects WHERE status = 'open'`, []) },
        );
      } else if (c.me.role === 'bank') {
        totals.push(
          { label: 'Paid out', value: await count(`SELECT coalesce(sum(amount), 0)::bigint AS n FROM loans WHERE bank_id = $1 AND status IN ('disbursed', 'repaid')`), money: true },
          { label: 'Repaid to you', value: await count(`SELECT coalesce(sum(r.amount), 0)::bigint AS n FROM repayments r JOIN loans l ON l.id = r.loan_id WHERE l.bank_id = $1`), money: true },
          { label: 'Loans running', value: loans.filter((l) => l.status === 'disbursed').length },
        );
      } else if (c.me.role === 'government') {
        const applied = await count(`SELECT count(*) AS n FROM enrolments e JOIN programmes g ON g.id = e.programme_id WHERE g.owner_id = $1 AND e.status = 'applied'`);
        if (applied) todo.push({ text: plural(applied, 'A farmer’s application needs a decision', '# farmers’ applications need a decision'), view: 'programmes' });
        totals.push(
          { label: 'Farmers helped', value: await count(`SELECT count(DISTINCT e.farmer_id) AS n FROM enrolments e JOIN programmes g ON g.id = e.programme_id WHERE g.owner_id = $1 AND e.status = 'given'`) },
          { label: 'Programmes open', value: await count(`SELECT count(*) AS n FROM programmes WHERE owner_id = $1 AND status = 'open' AND kind <> 'notice'`) },
          { label: 'Farmers on Agromoni', value: await count(`SELECT count(*) AS n FROM members WHERE role = 'farmer' AND status = 'active'`, []) },
        );
      } else if (c.me.role === 'transporter' || c.me.role === 'storage') {
        totals.push(
          { label: 'Jobs finished', value: await count(`SELECT count(*) AS n FROM bookings WHERE provider_id = $1 AND status = 'done'`) },
          { label: 'Booked or under way', value: bookings.filter((b) => b.status === 'confirmed' || b.status === 'active').length },
          { label: 'Finished jobs worth', value: await count(`SELECT coalesce(sum(amount), 0)::bigint AS n FROM bookings WHERE provider_id = $1 AND status = 'done'`), money: true },
        );
      } else {
        const side = c.me.role === 'buyer' ? 'buyer_id' : 'seller_id';
        totals.push(
          { label: c.me.role === 'buyer' ? 'Bought and received' : 'Sold and received', value: await count(`SELECT coalesce(sum(total), 0)::bigint AS n FROM orders WHERE ${side} = $1 AND status = 'received'`), money: true },
          { label: 'Orders under way', value: orders.filter((o) => o.status === 'accepted' || o.status === 'in_transit').length },
          { label: 'Open listings', value: await count(`SELECT count(*) AS n FROM listings WHERE owner_id = $1 AND status = 'open' AND qty_left > 0`) },
        );
      }
      if (c.me.role === 'farmer') {
        const pledges = await count(`SELECT count(*) AS n FROM pledges p JOIN projects j ON j.id = p.project_id WHERE j.owner_id = $1 AND p.status = 'pledged'`);
        if (pledges) todo.push({ text: plural(pledges, 'An investor has pledged to your project', '# pledges to your project are waiting'), view: 'invest' });
      }
      const notices = await c.q.query(`SELECT id, text, view, seen, at FROM notices WHERE member_id = $1 ORDER BY id DESC LIMIT 30`, [me]);
      return { todo, totals, notices };
    },
  }),

  'overview.seen': action({
    input: none,
    unchecked: true,
    run: async (c) => {
      await c.q.query(`UPDATE notices SET seen = true WHERE member_id = $1 AND NOT seen`, [c.me.id]);
      return { ok: true };
    },
  }),
};

export const ACTIONS: Record<string, Action> = { ...members, ...overview, ...market, ...services, ...finance, ...invest, ...programmes, ...admin };

export interface NetReply {
  status: number;
  body: unknown;
  /** undefined: leave the cookie alone; null: clear it. */
  session?: string | null;
}

/** Runs one action against a given database. Tests and the demo data call this directly. */
export async function runAction(db: Db, name: unknown, data: unknown, token: string | null): Promise<NetReply> {
  const a = typeof name === 'string' && Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : null;
  if (!a) return { status: 404, body: { error: 'unknown_action', message: 'The app and the server do not match. Close the app and open it again.' } };
  let session: string | null | undefined;
  try {
    const me = await memberByToken(db, token);
    if (!a.open) {
      if (!me) throw new Refused(401, 'signed_out', 'Sign in to continue.');
      if (a.roles && !a.roles.includes(me.role)) throw new Refused(403, 'wrong_role', 'Your account cannot do this.');
      if (me.mustChange && name !== 'me.password') throw new Refused(403, 'change_password', 'Choose a new password first.');
      if (!a.unchecked && me.status !== 'active') throw new Refused(403, 'not_checked', me.status === 'rejected' ? 'Your account was not approved, so you cannot do this.' : 'An administrator is still checking your account. You can look around, and do this once it is approved.');
    }
    const parsed = a.input.safeParse(data);
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path.join('.') || null;
      return { status: 400, body: { error: 'bad_input', field, message: 'Something is missing or not filled in correctly.' } };
    }
    const run = (q: Q) => {
      const c: Ctx = { q, db, me: me as Ctx['me'], token, today: nigeriaToday(), setSession: (t) => (session = t) };
      return a.run(c, parsed.data);
    };
    const body = a.noTx ? await run(db) : await db.tx(run);
    return { status: 200, body, session };
  } catch (e) {
    if (e instanceof Refused) return { status: e.status, body: { error: e.code, message: e.message } };
    // Two people joining with the same number, or applying twice, at the same instant.
    if ((e as { code?: string }).code === '23505') return { status: 409, body: { error: 'duplicate', message: 'That has already been done.' } };
    throw e;
  }
}

const COOKIE = 'agm_session';
export const readSession = (cookie: string | undefined) => /(?:^|;\s*)agm_session=([\w-]{20,100})/.exec(cookie ?? '')?.[1] ?? null;

/** HttpOnly, so no script on the page can read it; Lax, so other sites cannot act with it. */
export const sessionCookie = (token: string | null, secure: boolean) =>
  `${COOKIE}=${token ?? ''}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${token ? SESSION_DAYS * 86400 : 0}${secure ? '; Secure' : ''}`;

export async function handleNetwork(body: unknown, cookie: string | undefined, secure: boolean): Promise<{ status: number; body: unknown; headers?: Record<string, string> }> {
  const { action: name, data } = (body && typeof body === 'object' ? body : {}) as { action?: unknown; data?: unknown };
  let db: Db;
  try {
    db = await getDb();
  } catch (e) {
    if (e instanceof NetworkOff) return { status: 503, body: { error: 'network_off', message: 'Agromoni is not switched on for this server yet. It needs a database (DATABASE_URL).' } };
    console.error('Agromoni database:', e);
    return { status: 503, body: { error: 'network_down', message: 'Agromoni cannot reach its database now. Try again in a few minutes.' } };
  }
  const r = await runAction(db, name, data, readSession(cookie));
  return { status: r.status, body: r.body, headers: { 'Cache-Control': 'no-store', ...(r.session !== undefined ? { 'Set-Cookie': sessionCookie(r.session, secure) } : {}) } };
}
