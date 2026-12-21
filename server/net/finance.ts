/**
 * Loans: a lender publishes what it offers, a farmer applies, the lender makes
 * an offer, and nothing is owed until the farmer accepts it and the lender
 * records the money paid out. The app keeps the record; the bank moves the money.
 */
import { z } from 'zod';
import { loanCost, loanSteps } from '../../src/lib/net/shared.js';
import { action, day, displayName, id, lock, maybe, money, naira, newId, none, notify, refuse, text } from './core.js';

const months = z.number().int().min(1).max(60);
const rate = z.number().min(0).max(30);
const num = z.number().min(0).max(1e12);
const word = z.string().max(80);
const snapshot = z.object({
  fields: z.array(z.object({ name: word, crop: word, sizeHa: num, planted: word })).max(50),
  animals: z.array(z.object({ name: word, kind: word, count: num })).max(50),
  seasons: z.array(z.object({ crop: word, planted: word, sizeHa: num, spent: num, sales: num, harvestedKg: num })).max(50),
  moneyYear: z.object({ in: num, out: num }),
});

export const finance = {
  'loan.products': action({
    input: none,
    unchecked: true,
    run: async (c) => ({
      products: await c.q.query(
        `SELECT p.id, p.title, p.min_amount AS "minAmount", p.max_amount AS "maxAmount", p.rate, p.max_months AS "maxMonths", p.needs, p.status,
           p.owner_id AS "ownerId", coalesce(m.org, m.name) AS "ownerName"
         FROM loan_products p JOIN members m ON m.id = p.owner_id
         WHERE (p.status = 'open' AND m.status = 'active') OR p.owner_id = $1 ORDER BY (p.status = 'open') DESC, p.rate, p.created_at DESC LIMIT 100`,
        [c.me.id],
      ),
    }),
  }),

  'loan.addProduct': action({
    input: z.object({ title: text(80, 3), minAmount: naira, maxAmount: naira, rate, maxMonths: months, needs: maybe(600) }).refine((d) => d.maxAmount >= d.minAmount),
    roles: ['bank'],
    run: async (c, d) => {
      const productId = newId();
      await c.q.query(`INSERT INTO loan_products (id, owner_id, title, min_amount, max_amount, rate, max_months, needs) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [
        productId, c.me.id, d.title, d.minAmount, d.maxAmount, d.rate, d.maxMonths, d.needs,
      ]);
      return { id: productId };
    },
  }),

  'loan.changeProduct': action({
    input: z.object({ id, status: z.enum(['open', 'closed']) }),
    roles: ['bank'],
    run: async (c, d) => {
      const p = await lock(c.q, 'loan_products', d.id);
      if (p.owner_id !== c.me.id) refuse('That is not your loan.', 'not_yours', 403);
      if (p.status === 'removed') refuse('An administrator took this down.', 'removed');
      await c.q.query(`UPDATE loan_products SET status = $2 WHERE id = $1`, [p.id, d.status]);
      return { ok: true };
    },
  }),

  'loan.apply': action({
    input: z.object({ productId: id, amount: naira, months, purpose: text(500, 5), snapshot: snapshot.nullish() }),
    roles: ['farmer'],
    run: async (c, d) => {
      const p = await lock(c.q, 'loan_products', d.productId);
      const [owner] = await c.q.query(`SELECT status FROM members WHERE id = $1`, [p.owner_id]);
      if (p.status !== 'open' || owner.status !== 'active') refuse('This loan is not open now.', 'closed');
      if (d.amount < p.min_amount || d.amount > p.max_amount) refuse(`Ask for between ${money(p.min_amount)} and ${money(p.max_amount)}.`, 'bad_amount', 400);
      if (d.months > p.max_months) refuse(`This loan runs for ${p.max_months} months at most.`, 'bad_months', 400);
      const [open] = await c.q.query(`SELECT 1 FROM loans WHERE product_id = $1 AND farmer_id = $2 AND status IN ('submitted', 'reviewing', 'offered', 'accepted')`, [p.id, c.me.id]);
      if (open) refuse('You already have an application for this loan.', 'already_applied');
      const loanId = newId();
      await c.q.query(`INSERT INTO loans (id, product_id, farmer_id, bank_id, amount, months, rate, purpose, snapshot) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [
        loanId, p.id, c.me.id, p.owner_id, d.amount, d.months, p.rate, d.purpose, d.snapshot ? JSON.stringify(d.snapshot) : null,
      ]);
      await notify(c.q, p.owner_id, `${displayName(c.me)} applied for ${money(d.amount)} over ${d.months} months (${p.title}).`, 'finance');
      return { id: loanId };
    },
  }),

  'loan.list': action({
    input: none,
    unchecked: true,
    run: async (c) => {
      const loans = await c.q.query(
        `SELECT l.id, p.title, l.farmer_id AS "farmerId", l.bank_id AS "bankId", l.amount, l.months, l.rate, l.purpose, l.snapshot, l.note, l.status,
           l.paid_out_on AS "paidOutOn", l.created_at AS "createdAt", coalesce(m.org, m.name) AS "otherName", m.state AS "otherState", m.place AS "otherPlace",
           CASE WHEN m.status <> 'closed' THEN m.phone END AS "otherPhone", coalesce((SELECT sum(r.amount) FROM repayments r WHERE r.loan_id = l.id), 0)::bigint AS repaid
         FROM loans l JOIN loan_products p ON p.id = l.product_id JOIN members m ON m.id = CASE WHEN l.farmer_id = $1 THEN l.bank_id ELSE l.farmer_id END
         WHERE l.farmer_id = $1 OR l.bank_id = $1 ORDER BY l.updated_at DESC LIMIT 200`,
        [c.me.id],
      );
      const repayments = await c.q.query(
        `SELECT r.loan_id AS "loanId", r.amount, r.day FROM repayments r JOIN loans l ON l.id = r.loan_id WHERE l.farmer_id = $1 OR l.bank_id = $1 ORDER BY r.day DESC, r.id DESC LIMIT 1000`,
        [c.me.id],
      );
      return { loans: loans.map((l) => ({ ...l, repayments: repayments.filter((r) => r.loanId === l.id) })) };
    },
  }),

  'loan.step': action({
    input: z.object({
      id,
      step: z.enum(['review', 'offer', 'decline', 'accept', 'withdraw', 'disburse', 'repayment']),
      amount: naira.optional(),
      months: months.optional(),
      rate: rate.optional(),
      day: day.optional(),
      note: maybe(400),
    }),
    run: async (c, d) => {
      const l = await lock(c.q, 'loans', d.id);
      if (c.me.id !== l.farmer_id && c.me.id !== l.bank_id) refuse('That application is no longer there.', 'not_found', 404);
      if (!loanSteps({ status: l.status, bankId: l.bank_id, farmerId: l.farmer_id }, c.me.id).includes(d.step)) refuse('This application has moved on. Look at it again.', 'moved_on');
      const set = (status: string, note = l.note) => c.q.query(`UPDATE loans SET status = $2, note = $3, updated_at = now() WHERE id = $1`, [l.id, status, note]);
      const other = c.me.id === l.farmer_id ? l.bank_id : l.farmer_id;
      const who = displayName(c.me);
      const onDay = d.day ?? c.today;
      if (onDay > c.today) refuse('The day cannot be in the future.', 'future_day', 400);
      let message: string;
      switch (d.step) {
        case 'review':
          await set('reviewing');
          message = `${who} is checking your loan application.`;
          break;
        case 'offer': {
          if (!d.amount || !d.months || d.rate == null) refuse('Enter the amount, months and interest of your offer.', 'terms_required', 400);
          // A farmer never gets an offer dearer than the advertised rate they applied under.
          if (d.rate > l.rate + 1e-9) refuse(`The farmer applied at ${l.rate}% a month. An offer cannot charge more.`, 'rate_too_high', 400);
          await c.q.query(`UPDATE loans SET amount = $2, months = $3, rate = $4, note = $5, status = 'offered', updated_at = now() WHERE id = $1`, [l.id, d.amount, d.months, d.rate, d.note]);
          message = `${who} offers you ${money(d.amount)} over ${d.months} months. You would pay back ${money(loanCost(d.amount, d.rate, d.months).total)} in all.`;
          break;
        }
        case 'decline':
          await set('declined', d.note);
          message = `${who} declined your loan application.${d.note ? ` Reason: ${d.note}` : ''}`;
          break;
        case 'accept':
          await set('accepted');
          message = `${who} accepted your offer of ${money(l.amount)}. Pay it out, then record it here.`;
          break;
        case 'withdraw':
          await set('withdrawn');
          message = `${who} withdrew their loan application.`;
          break;
        case 'disburse':
          await c.q.query(`UPDATE loans SET status = 'disbursed', paid_out_on = $2, updated_at = now() WHERE id = $1`, [l.id, onDay]);
          message = `${who} paid out your loan of ${money(l.amount)}. If you have not received it, call them.`;
          break;
        case 'repayment': {
          if (!d.amount) refuse('Enter how much was repaid.', 'amount_required', 400);
          if (l.paid_out_on && onDay < l.paid_out_on) refuse('That is before the loan was paid out.', 'bad_day', 400);
          const [{ sum }] = await c.q.query(`SELECT coalesce(sum(amount), 0)::bigint AS sum FROM repayments WHERE loan_id = $1`, [l.id]);
          const left = loanCost(l.amount, l.rate, l.months).total - Number(sum);
          if (d.amount > left) refuse(`Only ${money(left)} is left to repay.`, 'too_much', 400);
          await c.q.query(`INSERT INTO repayments (loan_id, amount, day) VALUES ($1, $2, $3)`, [l.id, d.amount, onDay]);
          if (d.amount === left) await set('repaid');
          else await set('disbursed');
          message = d.amount === left ? `Your loan from ${who} is fully repaid. Well done.` : `${who} recorded your repayment of ${money(d.amount)}. ${money(left - d.amount)} left.`;
          break;
        }
      }
      await notify(c.q, other, message, 'finance');
      return { ok: true };
    },
  }),
};
