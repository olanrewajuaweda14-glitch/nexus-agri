/**
 * Investment: a farmer writes up a project, an administrator checks it, and
 * checked investors pledge. A pledge is a promise, not a payment: the farmer
 * marks it received once the money has arrived outside the app.
 */
import { z } from 'zod';
import { PRODUCE } from '../../src/lib/net/shared.js';
import { action, byId, displayName, id, lock, money, naira, newId, none, notify, refuse, state, text } from './core.js';

const PROJECT = `j.id, j.title, j.item, j.state, j.plan, j.risks, j.goal, j.min_pledge AS "minPledge", j.share_pct AS "sharePct", j.months, j.status, j.status_note AS "statusNote", j.result,
  j.created_at AS "createdAt", j.owner_id AS "ownerId", coalesce(m.org, m.name) AS "ownerName",
  coalesce((SELECT sum(p.amount) FROM pledges p WHERE p.project_id = j.id AND p.status IN ('pledged', 'received')), 0)::bigint AS pledged,
  coalesce((SELECT sum(p.amount) FROM pledges p WHERE p.project_id = j.id AND p.status = 'received'), 0)::bigint AS received`;

export const invest = {
  'project.list': action({
    input: none,
    unchecked: true,
    run: async (c) => {
      const projects = await c.q.query(
        `SELECT ${PROJECT} FROM projects j JOIN members m ON m.id = j.owner_id
         WHERE j.owner_id = $1 OR (j.status IN ('open', 'funded', 'running', 'completed') AND m.status = 'active')
         ORDER BY (j.owner_id = $1) DESC, (j.status = 'open') DESC, j.created_at DESC LIMIT 100`,
        [c.me.id],
      );
      // An investor sees their own pledges; the project's owner sees everyone's, with a phone number to arrange payment.
      const pledges = await c.q.query(
        `SELECT p.id, p.project_id AS "projectId", p.investor_id AS "investorId", p.amount, p.status, p.created_at AS "createdAt",
           CASE WHEN p.investor_id = $1 THEN coalesce(o.org, o.name) ELSE coalesce(i.org, i.name) END AS "otherName",
           CASE WHEN p.status IN ('pledged', 'received') THEN CASE WHEN p.investor_id = $1 THEN o.phone ELSE i.phone END END AS "otherPhone"
         FROM pledges p JOIN projects j ON j.id = p.project_id JOIN members o ON o.id = j.owner_id JOIN members i ON i.id = p.investor_id
         WHERE p.investor_id = $1 OR j.owner_id = $1 ORDER BY p.created_at DESC LIMIT 500`,
        [c.me.id],
      );
      const updates = projects.length
        ? await c.q.query(`SELECT u.project_id AS "projectId", u.text, u.at FROM project_updates u WHERE u.project_id IN (SELECT jsonb_array_elements_text($1::jsonb)) ORDER BY u.id DESC LIMIT 500`, [JSON.stringify(projects.map((p) => p.id))])
        : [];
      return { projects: projects.map((p) => ({ ...p, pledges: pledges.filter((x) => x.projectId === p.id), updates: updates.filter((u) => u.projectId === p.id) })) };
    },
  }),

  'project.add': action({
    input: z.object({
      title: text(80, 5),
      item: z.string().refine((i) => PRODUCE.includes(i)),
      state,
      plan: text(2000, 40),
      risks: text(1000, 20),
      goal: naira,
      minPledge: naira,
      sharePct: z.number().min(0).max(100),
      months: z.number().int().min(1).max(60),
    }).refine((d) => d.minPledge <= d.goal),
    roles: ['farmer'],
    run: async (c, d) => {
      const [{ n }] = await c.q.query(`SELECT count(*) AS n FROM projects WHERE owner_id = $1 AND status IN ('review', 'open', 'funded', 'running')`, [c.me.id]);
      if (Number(n) >= 3) refuse('You already have 3 projects under way. Finish one first.', 'too_many');
      const projectId = newId();
      await c.q.query(`INSERT INTO projects (id, owner_id, title, item, state, plan, risks, goal, min_pledge, share_pct, months) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`, [
        projectId, c.me.id, d.title, d.item, d.state, d.plan, d.risks, d.goal, d.minPledge, d.sharePct, d.months,
      ]);
      for (const a of await c.q.query(`SELECT id FROM members WHERE role = 'admin' AND status = 'active'`)) await notify(c.q, a.id, `${displayName(c.me)} sent a project to be checked: “${d.title}”.`, 'invest');
      return { id: projectId };
    },
  }),

  'pledge.make': action({
    input: z.object({ projectId: id, amount: naira }),
    roles: ['investor'],
    run: async (c, d) => {
      const j = await lock(c.q, 'projects', d.projectId);
      const [owner] = await c.q.query(`SELECT status FROM members WHERE id = $1`, [j.owner_id]);
      if (j.status !== 'open' || owner.status !== 'active') refuse('This project is not taking pledges now.', 'closed');
      const [{ sum }] = await c.q.query(`SELECT coalesce(sum(amount), 0)::bigint AS sum FROM pledges WHERE project_id = $1 AND status IN ('pledged', 'received')`, [j.id]);
      const left = j.goal - Number(sum);
      if (d.amount > left) refuse(`Only ${money(left)} is still needed.`, 'too_much', 400);
      // The last part of a goal may be smaller than the usual minimum.
      if (d.amount < Math.min(j.min_pledge, left)) refuse(`The smallest pledge is ${money(Math.min(j.min_pledge, left))}.`, 'too_small', 400);
      const pledgeId = newId();
      await c.q.query(`INSERT INTO pledges (id, project_id, investor_id, amount) VALUES ($1,$2,$3,$4)`, [pledgeId, j.id, c.me.id, d.amount]);
      if (d.amount === left) await c.q.query(`UPDATE projects SET status = 'funded' WHERE id = $1`, [j.id]);
      await notify(c.q, j.owner_id, `${displayName(c.me)} pledged ${money(d.amount)} to “${j.title}”.${d.amount === left ? ' You have reached your goal.' : ''}`, 'invest');
      return { id: pledgeId };
    },
  }),

  'pledge.step': action({
    input: z.object({ id, step: z.enum(['received', 'drop', 'withdraw']) }),
    run: async (c, d) => {
      const [ref] = await c.q.query(`SELECT project_id FROM pledges WHERE id = $1`, [d.id]);
      if (!ref) refuse('That pledge is no longer there.', 'not_found', 404);
      const j = await lock(c.q, 'projects', ref.project_id);
      const p = await lock(c.q, 'pledges', d.id);
      const mine = d.step === 'withdraw' ? p.investor_id : j.owner_id;
      if (mine !== c.me.id) refuse('That pledge is no longer there.', 'not_found', 404);
      if (p.status !== 'pledged') refuse('This pledge has moved on. Look at it again.', 'moved_on');
      const status = { received: 'received', drop: 'dropped', withdraw: 'withdrawn' }[d.step];
      await c.q.query(`UPDATE pledges SET status = $2 WHERE id = $1`, [p.id, status]);
      // A pledge falling through re-opens the gap it leaves.
      if (d.step !== 'received' && j.status === 'funded') await c.q.query(`UPDATE projects SET status = 'open' WHERE id = $1`, [j.id]);
      const who = displayName(c.me);
      await notify(
        c.q,
        d.step === 'withdraw' ? j.owner_id : p.investor_id,
        { received: `${who} received your ${money(p.amount)} for “${j.title}”.`, drop: `${who} released your pledge of ${money(p.amount)} to “${j.title}”. You owe nothing.`, withdraw: `${who} withdrew a pledge of ${money(p.amount)} to “${j.title}”.` }[d.step],
        'invest',
      );
      return { ok: true };
    },
  }),

  'project.start': action({
    input: byId,
    roles: ['farmer'],
    run: async (c, d) => {
      const j = await lock(c.q, 'projects', d.id);
      if (j.owner_id !== c.me.id) refuse('That is not your project.', 'not_yours', 403);
      if (!['open', 'funded'].includes(j.status)) refuse('This project has moved on. Look at it again.', 'moved_on');
      const [got] = await c.q.query(`SELECT 1 FROM pledges WHERE project_id = $1 AND status = 'received'`, [j.id]);
      if (!got) refuse('Mark at least one pledge as received before you start.', 'no_money');
      const loose = await c.q.query(`UPDATE pledges SET status = 'dropped' WHERE project_id = $1 AND status = 'pledged' RETURNING investor_id`, [j.id]);
      for (const p of loose) await notify(c.q, p.investor_id, `“${j.title}” has started without your pledge. You owe nothing.`, 'invest');
      await c.q.query(`UPDATE projects SET status = 'running' WHERE id = $1`, [j.id]);
      return { ok: true };
    },
  }),

  'project.update': action({
    input: z.object({ id, text: text(1000, 3), finish: z.boolean().default(false) }),
    roles: ['farmer'],
    run: async (c, d) => {
      const j = await lock(c.q, 'projects', d.id);
      if (j.owner_id !== c.me.id) refuse('That is not your project.', 'not_yours', 403);
      if (j.status !== 'running') refuse('You can post updates once the project is under way.', 'moved_on');
      if (d.finish) await c.q.query(`UPDATE projects SET status = 'completed', result = $2 WHERE id = $1`, [j.id, d.text]);
      else await c.q.query(`INSERT INTO project_updates (project_id, text) VALUES ($1, $2)`, [j.id, d.text]);
      for (const p of await c.q.query(`SELECT DISTINCT investor_id FROM pledges WHERE project_id = $1 AND status = 'received'`, [j.id])) {
        await notify(c.q, p.investor_id, d.finish ? `“${j.title}” is completed. Read how it went.` : `News from “${j.title}”: ${d.text.slice(0, 120)}`, 'invest');
      }
      return { ok: true };
    },
  }),

  'project.close': action({
    input: byId,
    roles: ['farmer'],
    run: async (c, d) => {
      const j = await lock(c.q, 'projects', d.id);
      if (j.owner_id !== c.me.id) refuse('That is not your project.', 'not_yours', 403);
      if (!['review', 'open', 'funded'].includes(j.status)) refuse('This project has moved on. Look at it again.', 'moved_on');
      const [got] = await c.q.query(`SELECT 1 FROM pledges WHERE project_id = $1 AND status = 'received'`, [j.id]);
      if (got) refuse('You have already received money for this project. Start it, or settle with your investors first.', 'has_money');
      for (const p of await c.q.query(`UPDATE pledges SET status = 'dropped' WHERE project_id = $1 AND status = 'pledged' RETURNING investor_id`, [j.id])) {
        await notify(c.q, p.investor_id, `${displayName(c.me)} closed “${j.title}”. Your pledge is released and you owe nothing.`, 'invest');
      }
      await c.q.query(`UPDATE projects SET status = 'closed' WHERE id = $1`, [j.id]);
      return { ok: true };
    },
  }),
};
