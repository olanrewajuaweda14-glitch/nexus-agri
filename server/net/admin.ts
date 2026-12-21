/** Administrators: checking members and projects, taking things down, helping people back in. Every decision is logged. */
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { ROLE_IDS, type Role } from '../../src/lib/net/shared.js';
import { action, audit, hashPassword, id, lock, maybe, none, notify, refuse, type Ctx } from './core.js';

const REMOVABLE = { listing: 'listings', service: 'services', loan: 'loan_products', programme: 'programmes' } as const;

/** Easy to read out over the phone: no letters or digits that look alike. */
const spokenPassword = () => Array.from({ length: 10 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join('');

async function target(c: Ctx, memberId: string) {
  const m = await lock(c.q, 'members', memberId);
  if (m.id === c.me.id) refuse('You cannot do this to your own account.', 'own_account');
  if (m.status === 'closed') refuse('This account is closed.', 'closed');
  return m;
}

export const admin = {
  'admin.members': action({
    input: z.object({ status: z.enum(['pending', 'active', 'rejected', 'suspended']).nullish(), role: z.enum(ROLE_IDS as [Role, ...Role[]]).nullish(), search: maybe(60) }),
    roles: ['admin'],
    run: async (c, d) => ({
      members: await c.q.query(
        `SELECT id, name, org, role, state, place, about, phone, id_number AS "idNumber", status, status_note AS "statusNote", created_at AS "createdAt" FROM members
         WHERE status <> 'closed' AND ($1::text IS NULL OR status = $1) AND ($2::text IS NULL OR role = $2)
           AND ($3::text IS NULL OR position(lower($3) in lower(name || ' ' || coalesce(org, '') || ' ' || phone)) > 0)
         ORDER BY (status = 'pending') DESC, created_at DESC LIMIT 200`,
        // Phone numbers are stored as +234…, so a search for 0803… looks for 803….
        [d.status ?? null, d.role ?? null, d.search?.replace(/^0(?=\d)/, '') ?? null],
      ),
    }),
  }),

  'admin.member': action({
    input: z.object({ id, step: z.enum(['approve', 'reject', 'suspend', 'restore']), note: maybe(300) }),
    roles: ['admin'],
    run: async (c, d) => {
      const m = await target(c, d.id);
      const from: Record<string, string[]> = { approve: ['pending', 'rejected'], reject: ['pending'], suspend: ['active', 'pending'], restore: ['suspended'] };
      if (!from[d.step].includes(m.status)) refuse('This member has already been dealt with.', 'moved_on');
      if ((d.step === 'reject' || d.step === 'suspend') && !d.note) refuse('Give the reason. The member will see it.', 'note_required', 400);
      const status = { approve: 'active', reject: 'rejected', suspend: 'suspended', restore: 'active' }[d.step];
      await c.q.query(`UPDATE members SET status = $2, status_note = $3 WHERE id = $1`, [m.id, status, d.step === 'reject' || d.step === 'suspend' ? d.note : null]);
      if (d.step === 'suspend') await c.q.query(`DELETE FROM sessions WHERE member_id = $1`, [m.id]);
      else {
        await notify(c.q, m.id, { approve: 'Your account is checked. You can use everything now.', reject: `Your account was not approved. Reason: ${d.note}`, restore: 'Your account is open again.' }[d.step], 'overview');
      }
      await audit(c, `member ${d.step}`, m.id, d.note);
      return { ok: true };
    },
  }),

  'admin.resetPassword': action({
    input: z.object({ id }),
    roles: ['admin'],
    run: async (c, d) => {
      const m = await target(c, d.id);
      if (m.role === 'admin') refuse('Another administrator’s password cannot be reset here.', 'admin_account', 403);
      const password = spokenPassword();
      await c.q.query(`UPDATE members SET pass = $2, must_change = true, fails = 0, locked_until = NULL WHERE id = $1`, [m.id, await hashPassword(password)]);
      await c.q.query(`DELETE FROM sessions WHERE member_id = $1`, [m.id]);
      await audit(c, 'password reset', m.id);
      return { password };
    },
  }),

  'admin.projects': action({
    input: none,
    roles: ['admin'],
    run: async (c) => ({
      projects: await c.q.query(
        `SELECT j.id, j.title, j.item, j.state, j.plan, j.risks, j.goal, j.min_pledge AS "minPledge", j.share_pct AS "sharePct", j.months, j.status, j.created_at AS "createdAt",
           coalesce(m.org, m.name) AS "ownerName", m.phone AS "ownerPhone"
         FROM projects j JOIN members m ON m.id = j.owner_id WHERE j.status = 'review' AND m.status = 'active' ORDER BY j.created_at LIMIT 100`,
      ),
    }),
  }),

  'admin.project': action({
    input: z.object({ id, step: z.enum(['approve', 'reject']), note: maybe(300) }),
    roles: ['admin'],
    run: async (c, d) => {
      const j = await lock(c.q, 'projects', d.id);
      if (j.status !== 'review') refuse('This project has already been dealt with.', 'moved_on');
      if (d.step === 'reject' && !d.note) refuse('Give the reason. The farmer will see it.', 'note_required', 400);
      await c.q.query(`UPDATE projects SET status = $2, status_note = $3 WHERE id = $1`, [j.id, d.step === 'approve' ? 'open' : 'rejected', d.note]);
      await notify(c.q, j.owner_id, d.step === 'approve' ? `“${j.title}” is approved. Investors can pledge now.` : `“${j.title}” was not approved. Reason: ${d.note}`, 'invest');
      await audit(c, `project ${d.step}`, j.id, d.note);
      return { ok: true };
    },
  }),

  'admin.remove': action({
    input: z.object({ kind: z.enum(['listing', 'service', 'loan', 'programme']), id, note: maybe(300) }),
    roles: ['admin'],
    run: async (c, d) => {
      const r = await lock(c.q, REMOVABLE[d.kind], d.id);
      if (!d.note) refuse('Give the reason. The owner will see it.', 'note_required', 400);
      await c.q.query(`UPDATE ${REMOVABLE[d.kind]} SET status = 'removed' WHERE id = $1`, [r.id]);
      await notify(c.q, r.owner_id, `An administrator took down “${r.title}”. Reason: ${d.note}`, ({ listing: 'market', service: 'services', loan: 'finance', programme: 'programmes' } as const)[d.kind]);
      await audit(c, `${d.kind} removed`, r.id, d.note);
      return { ok: true };
    },
  }),

  'admin.log': action({
    input: none,
    roles: ['admin'],
    run: async (c) => ({
      log: await c.q.query(
        `SELECT a.id, a.action, a.note, a.at, coalesce(m.name, a.actor) AS actor, coalesce(t.org, t.name, j.title, l.title) AS about
         FROM audit a LEFT JOIN members m ON m.id = a.actor LEFT JOIN members t ON t.id = a.ref LEFT JOIN projects j ON j.id = a.ref LEFT JOIN listings l ON l.id = a.ref
         ORDER BY a.id DESC LIMIT 100`,
      ),
    }),
  }),
};
