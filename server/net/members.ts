/** Joining, signing in and out, and a member's own account. */
import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { normalisePhone, ROLES, ROLE_IDS, type Role } from '../../src/lib/net/shared.js';
import { action, audit, checkPassword, displayName, hashPassword, hashToken, maybe, newId, none, notify, refuse, startSession, state, text, toMember, type Ctx } from './core.js';

const password = z.string().min(8).max(200);
const phone = (raw: string): string => normalisePhone(raw) ?? refuse('That does not look like a Nigerian mobile number. Write it like 0803 123 4567.', 'bad_phone', 400);
const same = (a: string, b: string) => timingSafeEqual(Buffer.from(hashToken(a)), Buffer.from(hashToken(b)));

/** Checked against when the number is unknown, so both cases take as long. */
let decoy: Promise<string> | null = null;

const signOutEverywhere = (c: Ctx, memberId: string) => c.q.query(`DELETE FROM sessions WHERE member_id = $1`, [memberId]);

/** Deals that would leave someone waiting if this member vanished. */
const OPEN_DEALS = `SELECT
  (SELECT count(*) FROM orders WHERE (buyer_id = $1 OR seller_id = $1) AND status IN ('accepted', 'in_transit')) +
  (SELECT count(*) FROM bookings WHERE (customer_id = $1 OR provider_id = $1) AND status IN ('confirmed', 'active')) +
  (SELECT count(*) FROM loans WHERE (farmer_id = $1 OR bank_id = $1) AND status IN ('accepted', 'disbursed')) +
  (SELECT count(*) FROM projects WHERE owner_id = $1 AND status IN ('open', 'funded', 'running')) +
  (SELECT count(*) FROM pledges p JOIN projects j ON j.id = p.project_id WHERE p.investor_id = $1 AND p.status = 'received' AND j.status <> 'completed') +
  (SELECT count(*) FROM enrolments e JOIN programmes g ON g.id = e.programme_id WHERE g.owner_id = $1 AND e.status IN ('applied', 'approved')) AS n`;

export const members = {
  'me.get': action({
    input: none,
    open: true,
    run: async (c) => ({ me: c.me ?? null, demo: c.db.demo, adminSignup: !!process.env.ADMIN_SETUP_CODE }),
  }),

  'me.join': action({
    input: z.object({
      phone: z.string().max(30),
      password,
      name: text(80, 2),
      org: maybe(100),
      role: z.enum(ROLE_IDS as [Role, ...Role[]]),
      state,
      place: maybe(80),
      about: maybe(500),
      idNumber: maybe(60),
      adminCode: z.string().max(200).optional(),
    }),
    open: true,
    run: async (c, d) => {
      const p = phone(d.phone);
      const role = ROLES[d.role];
      if (d.role === 'admin') {
        const code = process.env.ADMIN_SETUP_CODE;
        if (!code || !d.adminCode || !same(code, d.adminCode)) refuse('That administrator code is not right.', 'bad_code', 403);
      } else if (role.checked && d.role !== 'investor' && !d.org) refuse('Add the name of your business or organisation.', 'org_required', 400);
      const [taken] = await c.q.query(`SELECT 1 FROM members WHERE phone = $1`, [p]);
      if (taken) refuse('That number already has an account. Sign in instead.', 'phone_taken');
      const memberId = newId();
      const status = role.checked && d.role !== 'admin' ? 'pending' : 'active';
      const [m] = await c.q.query(
        `INSERT INTO members (id, phone, name, org, role, state, place, about, id_number, pass, status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
        [memberId, p, d.name, d.org, d.role, d.state, d.place, d.about, d.idNumber, await hashPassword(d.password), status],
      );
      if (status === 'pending') {
        for (const a of await c.q.query(`SELECT id FROM members WHERE role = 'admin' AND status = 'active'`)) {
          await notify(c.q, a.id, `${displayName(d)} joined as ${role.label.toLowerCase()} and is waiting to be checked.`, 'members');
        }
      }
      await startSession(c, memberId);
      return { me: toMember(m) };
    },
  }),

  'me.signIn': action({
    input: z.object({ phone: z.string().max(30), password: z.string().min(1).max(200) }),
    open: true,
    noTx: true,
    run: async (c, d) => {
      const wrong = () => refuse('The number or password is not right.', 'bad_login', 401);
      const [m] = await c.q.query(`SELECT * FROM members WHERE phone = $1`, [phone(d.phone)]);
      if (!m) {
        decoy ??= hashPassword('decoy');
        await checkPassword(d.password, await decoy);
        return wrong();
      }
      if (m.locked_until && new Date(m.locked_until).getTime() > Date.now()) refuse('Too many wrong passwords. Wait 10 minutes and try again.', 'locked', 429);
      if (!(await checkPassword(d.password, m.pass))) {
        // The eighth wrong password in a row locks the account for ten minutes.
        await c.q.query(
          `UPDATE members SET fails = CASE WHEN fails >= 7 THEN 0 ELSE fails + 1 END, locked_until = CASE WHEN fails >= 7 THEN now() + interval '10 minutes' ELSE NULL END WHERE id = $1`,
          [m.id],
        );
        return wrong();
      }
      if (m.status === 'suspended') refuse(`This account is suspended.${m.status_note ? ` Reason: ${m.status_note}` : ''}`, 'suspended', 403);
      await c.q.query(`UPDATE members SET fails = 0, locked_until = NULL WHERE id = $1`, [m.id]);
      await startSession(c, m.id);
      return { me: toMember(m) };
    },
  }),

  /** One tap into a demo account, on a developer's own computer only. */
  'me.demo': action({
    input: z.object({ role: z.enum(ROLE_IDS as [Role, ...Role[]]) }),
    open: true,
    run: async (c, d) => {
      if (!c.db.demo) refuse('Demo accounts are not available here.', 'no_demo', 403);
      const { demoPhone } = await import('./demo.js');
      const [m] = await c.q.query(`SELECT * FROM members WHERE phone = $1 AND role = $2`, [demoPhone(d.role), d.role]);
      if (!m) refuse('That demo account has been closed.', 'no_demo', 404);
      await startSession(c, m.id);
      return { me: toMember(m) };
    },
  }),

  'me.signOut': action({
    input: none,
    open: true,
    run: async (c) => {
      if (c.token) await c.q.query(`DELETE FROM sessions WHERE token_hash = $1`, [hashToken(c.token)]);
      c.setSession(null);
      return { ok: true };
    },
  }),

  'me.update': action({
    input: z.object({ name: text(80, 2), state, place: maybe(80), about: maybe(500) }),
    unchecked: true,
    run: async (c, d) => {
      // The organisation's name was checked by an administrator, so it is not changed here.
      const [m] = await c.q.query(`UPDATE members SET name = $2, state = $3, place = $4, about = $5 WHERE id = $1 RETURNING *`, [c.me.id, d.name, d.state, d.place, d.about]);
      return { me: toMember(m) };
    },
  }),

  'me.password': action({
    input: z.object({ current: z.string().max(200), next: password }),
    unchecked: true,
    run: async (c, d) => {
      const [m] = await c.q.query(`SELECT pass FROM members WHERE id = $1`, [c.me.id]);
      if (!(await checkPassword(d.current, m.pass))) refuse('Your current password is not right.', 'bad_login', 403);
      await c.q.query(`UPDATE members SET pass = $2, must_change = false WHERE id = $1`, [c.me.id, await hashPassword(d.next)]);
      await signOutEverywhere(c, c.me.id);
      await startSession(c, c.me.id);
      return { ok: true };
    },
  }),

  'me.close': action({
    input: z.object({ password: z.string().max(200) }),
    unchecked: true,
    run: async (c, d) => {
      const me = [c.me.id];
      const [m] = await c.q.query(`SELECT pass FROM members WHERE id = $1`, me);
      if (!(await checkPassword(d.password, m.pass))) refuse('That password is not right.', 'bad_login', 403);
      const [{ n }] = await c.q.query(OPEN_DEALS, me);
      if (Number(n) > 0) refuse('You still have deals under way. Finish or cancel them first, so nobody is left waiting.', 'open_deals');
      for (const sql of [
        `UPDATE listings SET status = 'closed' WHERE owner_id = $1`,
        `UPDATE services SET status = 'closed' WHERE owner_id = $1`,
        `UPDATE loan_products SET status = 'closed' WHERE owner_id = $1`,
        `UPDATE programmes SET status = 'closed' WHERE owner_id = $1`,
        `UPDATE projects SET status = 'closed' WHERE owner_id = $1 AND status = 'review'`,
        `UPDATE orders SET status = 'cancelled' WHERE (buyer_id = $1 OR seller_id = $1) AND status = 'placed'`,
        `UPDATE bookings SET status = 'cancelled' WHERE (customer_id = $1 OR provider_id = $1) AND status IN ('requested', 'quoted')`,
        `UPDATE loans SET status = 'withdrawn' WHERE farmer_id = $1 AND status IN ('submitted', 'reviewing', 'offered')`,
        `UPDATE loans SET status = 'declined' WHERE bank_id = $1 AND status IN ('submitted', 'reviewing', 'offered')`,
        `UPDATE loans SET snapshot = NULL WHERE farmer_id = $1`,
        `UPDATE pledges SET status = 'withdrawn' WHERE investor_id = $1 AND status = 'pledged'`,
        `UPDATE enrolments SET status = 'withdrawn', note = NULL WHERE farmer_id = $1 AND status IN ('applied', 'approved')`,
        `DELETE FROM notices WHERE member_id = $1`,
        // Finished deals stay for the other person's records, without this member's details.
        `UPDATE members SET phone = 'closed:' || id, name = 'Closed account', org = NULL, place = NULL, about = NULL, id_number = NULL, pass = '', status = 'closed' WHERE id = $1`,
      ]) await c.q.query(sql, me);
      await signOutEverywhere(c, c.me.id);
      await audit(c, 'account closed', c.me.id);
      c.setSession(null);
      return { ok: true };
    },
  }),
};
