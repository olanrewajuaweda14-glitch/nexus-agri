/** Government programmes and notices, farmers' applications to them, and activity by state (counts only, no names). */
import { z } from 'zod';
import { PROGRAMME_KINDS } from '../../src/lib/net/shared.js';
import { action, byId, day, displayName, id, lock, maybe, newId, none, notify, refuse, states, text } from './core.js';

const TAKEN = `(SELECT count(*) FROM enrolments e WHERE e.programme_id = g.id AND e.status IN ('approved', 'given'))`;

export const programmes = {
  'programme.list': action({
    input: none,
    unchecked: true,
    run: async (c) => {
      const farmer = c.me.role === 'farmer';
      return {
        programmes: await c.q.query(
          `SELECT g.id, g.kind, g.title, g.details, g.states, g.closes_on AS "closesOn", g.places, g.status, g.created_at AS "createdAt", g.owner_id AS "ownerId",
             coalesce(m.org, m.name) AS "ownerName", ${TAKEN} AS taken, mine.id AS "enrolmentId", mine.status AS "myStatus"
           FROM programmes g JOIN members m ON m.id = g.owner_id LEFT JOIN enrolments mine ON mine.programme_id = g.id AND mine.farmer_id = $1
           WHERE g.owner_id = $1 OR mine.id IS NOT NULL
             OR (g.status = 'open' AND m.status = 'active' AND (g.closes_on IS NULL OR g.closes_on >= $2) AND (NOT $3::boolean OR g.states @> to_jsonb($4::text)))
           ORDER BY g.created_at DESC LIMIT 200`,
          [c.me.id, c.today, farmer, c.me.state],
        ),
      };
    },
  }),

  'programme.add': action({
    input: z.object({ kind: z.enum(Object.keys(PROGRAMME_KINDS) as [string, ...string[]]), title: text(100, 4), details: text(2000, 10), states, closesOn: day.nullish(), places: z.number().int().min(1).max(10_000_000).nullish() }),
    roles: ['government'],
    run: async (c, d) => {
      if (d.closesOn && d.closesOn < c.today) refuse('The closing day has already passed.', 'past_day', 400);
      const programmeId = newId();
      await c.q.query(`INSERT INTO programmes (id, owner_id, kind, title, details, states, closes_on, places) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [
        programmeId, c.me.id, d.kind, d.title, d.details, JSON.stringify(d.states), d.closesOn ?? null, d.kind === 'notice' ? null : d.places ?? null,
      ]);
      await c.q.query(
        `INSERT INTO notices (member_id, text, view) SELECT id, $1, 'programmes' FROM members WHERE role = 'farmer' AND status = 'active' AND state IN (SELECT jsonb_array_elements_text($2::jsonb))`,
        [`${displayName(c.me)}: ${d.title}`, JSON.stringify(d.states)],
      );
      return { id: programmeId };
    },
  }),

  'programme.close': action({
    input: byId,
    roles: ['government'],
    run: async (c, d) => {
      const g = await lock(c.q, 'programmes', d.id);
      if (g.owner_id !== c.me.id) refuse('That is not your programme.', 'not_yours', 403);
      if (g.status === 'removed') refuse('An administrator took this down.', 'removed');
      await c.q.query(`UPDATE programmes SET status = 'closed' WHERE id = $1`, [g.id]);
      return { ok: true };
    },
  }),

  'enrol.apply': action({
    input: z.object({ programmeId: id, note: maybe(500) }),
    roles: ['farmer'],
    run: async (c, d) => {
      const g = await lock(c.q, 'programmes', d.programmeId);
      if (g.kind === 'notice') refuse('This is a notice, not a programme to join.', 'notice', 400);
      if (g.status !== 'open' || (g.closes_on && g.closes_on < c.today)) refuse('This programme is closed.', 'closed');
      if (!g.states.includes(c.me.state)) refuse(`This programme is not running in ${c.me.state}.`, 'wrong_state', 403);
      const [had] = await c.q.query(`SELECT id, status FROM enrolments WHERE programme_id = $1 AND farmer_id = $2`, [g.id, c.me.id]);
      if (had && had.status !== 'withdrawn') refuse('You have already applied.', 'already_applied');
      if (had) await c.q.query(`UPDATE enrolments SET status = 'applied', note = $2, created_at = now() WHERE id = $1`, [had.id, d.note]);
      else await c.q.query(`INSERT INTO enrolments (id, programme_id, farmer_id, note) VALUES ($1,$2,$3,$4)`, [newId(), g.id, c.me.id, d.note]);
      await notify(c.q, g.owner_id, `${displayName(c.me)} (${c.me.state}) applied for “${g.title}”.`, 'programmes');
      return { ok: true };
    },
  }),

  'enrol.withdraw': action({
    input: byId,
    roles: ['farmer'],
    run: async (c, d) => {
      const e = await lock(c.q, 'enrolments', d.id);
      if (e.farmer_id !== c.me.id) refuse('That application is no longer there.', 'not_found', 404);
      if (!['applied', 'approved'].includes(e.status)) refuse('This application has moved on. Look at it again.', 'moved_on');
      await c.q.query(`UPDATE enrolments SET status = 'withdrawn', note = NULL WHERE id = $1`, [e.id]);
      return { ok: true };
    },
  }),

  'enrol.list': action({
    input: byId,
    roles: ['government'],
    run: async (c, d) => ({
      enrolments: await c.q.query(
        `SELECT e.id, e.status, e.note, e.created_at AS "createdAt", m.name, m.org, m.state, m.place, m.phone
         FROM enrolments e JOIN programmes g ON g.id = e.programme_id JOIN members m ON m.id = e.farmer_id
         WHERE g.id = $1 AND g.owner_id = $2 AND e.status <> 'withdrawn' AND m.status <> 'closed' ORDER BY (e.status = 'applied') DESC, e.created_at LIMIT 1000`,
        [d.id, c.me.id],
      ),
    }),
  }),

  'enrol.decide': action({
    input: z.object({ id, step: z.enum(['approve', 'decline', 'give']) }),
    roles: ['government'],
    run: async (c, d) => {
      const [ref] = await c.q.query(`SELECT programme_id FROM enrolments WHERE id = $1`, [d.id]);
      if (!ref) refuse('That application is no longer there.', 'not_found', 404);
      const g = await lock(c.q, 'programmes', ref.programme_id);
      if (g.owner_id !== c.me.id) refuse('That application is no longer there.', 'not_found', 404);
      const e = await lock(c.q, 'enrolments', d.id);
      if (e.status !== (d.step === 'give' ? 'approved' : 'applied')) refuse('This application has moved on. Look at it again.', 'moved_on');
      if (d.step === 'approve' && g.places != null) {
        const [{ n }] = await c.q.query(`SELECT count(*) AS n FROM enrolments WHERE programme_id = $1 AND status IN ('approved', 'given')`, [g.id]);
        if (Number(n) >= g.places) refuse(`All ${g.places} places are taken.`, 'full');
      }
      const status = { approve: 'approved', decline: 'declined', give: 'given' }[d.step];
      await c.q.query(`UPDATE enrolments SET status = $2 WHERE id = $1`, [e.id, status]);
      await notify(
        c.q,
        e.farmer_id,
        { approve: `You are approved for “${g.title}”.`, decline: `You were not chosen for “${g.title}” this time.`, give: `${displayName(c.me)} recorded that you received “${g.title}”.` }[d.step],
        'programmes',
      );
      return { ok: true };
    },
  }),

  /** For planning: how much is happening in each state. Counts and totals only. */
  'stats.states': action({
    input: none,
    roles: ['government', 'admin'],
    run: async (c) => ({
      states: await c.q.query(
        `SELECT m.state, count(*) FILTER (WHERE m.role = 'farmer') AS farmers, count(*) FILTER (WHERE m.role <> 'farmer') AS partners,
           coalesce(sum(t.listings), 0)::bigint AS listings, coalesce(sum(t.traded), 0)::bigint AS traded
         FROM members m LEFT JOIN LATERAL (
           SELECT (SELECT count(*) FROM listings l WHERE l.owner_id = m.id AND l.status = 'open' AND l.kind = 'produce') AS listings,
                  (SELECT coalesce(sum(o.total), 0) FROM orders o WHERE o.seller_id = m.id AND o.status = 'received') AS traded) t ON true
         WHERE m.status = 'active' AND m.role <> 'admin' GROUP BY m.state ORDER BY farmers DESC, m.state`,
      ),
    }),
  }),
};
