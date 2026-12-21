/**
 * The marketplace: listings and the orders made on them. An order holds stock
 * only once the other side accepts it, and a cancelled order puts it back.
 * No money passes through the app: the seller records that payment arrived.
 */
import { z } from 'zod';
import { CAN_LIST, INPUTS, NET_UNITS, orderSteps, PRODUCE, unitName, type OrderStep } from '../../src/lib/net/shared.js';
import { action, amount, day, displayName, id, lock, maybe, money, naira, newId, none, notify, refuse, state, text, type Ctx } from './core.js';

const LISTING = `l.id, l.kind, l.item, l.title, l.qty, l.qty_left AS "qtyLeft", l.unit, l.price, l.state, l.place, l.details,
  l.ready_on AS "readyOn", l.status, l.created_at AS "createdAt", l.owner_id AS "ownerId", coalesce(m.org, m.name) AS "ownerName", m.role AS "ownerRole"`;

const qtyWords = (qty: number, unit: string) => `${qty.toLocaleString('en-NG', { maximumFractionDigits: 2 })} ${unitName(unit, qty)}`;

/** Phone numbers are shared once both sides have agreed, not before. */
const AGREED = `('accepted', 'in_transit', 'received')`;

export const market = {
  'listing.browse': action({
    input: z.object({ kind: z.enum(['produce', 'input', 'wanted']), state: state.nullish(), item: maybe(40), search: maybe(60) }),
    unchecked: true,
    run: async (c, d) => ({
      listings: await c.q.query(
        `SELECT ${LISTING} FROM listings l JOIN members m ON m.id = l.owner_id
         WHERE l.status = 'open' AND l.qty_left > 0 AND m.status = 'active' AND l.kind = $1
           AND ($2::text IS NULL OR l.state = $2) AND ($3::text IS NULL OR l.item = $3)
           AND ($4::text IS NULL OR position(lower($4) in lower(l.title || ' ' || l.item || ' ' || coalesce(l.place, '') || ' ' || coalesce(m.org, m.name))) > 0)
         ORDER BY l.created_at DESC LIMIT 100`,
        [d.kind, d.state ?? null, d.item, d.search],
      ),
    }),
  }),

  'listing.mine': action({
    input: none,
    unchecked: true,
    run: async (c) => ({
      listings: await c.q.query(`SELECT ${LISTING} FROM listings l JOIN members m ON m.id = l.owner_id WHERE l.owner_id = $1 ORDER BY (l.status = 'open') DESC, l.created_at DESC LIMIT 100`, [c.me.id]),
    }),
  }),

  'listing.add': action({
    input: z.object({
      item: z.string().max(40),
      title: text(80, 3),
      qty: amount,
      unit: z.enum(NET_UNITS.map((u) => u.id) as [string, ...string[]]),
      price: naira,
      state,
      place: maybe(80),
      details: maybe(600),
      readyOn: day.nullish(),
    }),
    roles: ['farmer', 'supplier', 'buyer'],
    run: async (c, d) => {
      const kind = CAN_LIST[c.me.role]!;
      if (!(kind === 'input' ? INPUTS : PRODUCE).includes(d.item)) refuse('Choose what it is from the list.', 'bad_item', 400);
      const [{ n }] = await c.q.query(`SELECT count(*) AS n FROM listings WHERE owner_id = $1 AND status = 'open'`, [c.me.id]);
      if (Number(n) >= 50) refuse('You already have 50 open listings. Close some first.', 'too_many');
      const listingId = newId();
      await c.q.query(
        `INSERT INTO listings (id, owner_id, kind, item, title, qty, qty_left, unit, price, state, place, details, ready_on) VALUES ($1,$2,$3,$4,$5,$6,$6,$7,$8,$9,$10,$11,$12)`,
        [listingId, c.me.id, kind, d.item, d.title, d.qty, d.unit, d.price, d.state, d.place, d.details, d.readyOn ?? null],
      );
      return { id: listingId };
    },
  }),

  'listing.change': action({
    input: z.object({ id, price: naira.optional(), qtyLeft: amount.optional(), status: z.enum(['open', 'closed']).optional() }),
    roles: ['farmer', 'supplier', 'buyer'],
    run: async (c, d) => {
      const l = await lock(c.q, 'listings', d.id);
      if (l.owner_id !== c.me.id) refuse('That is not your listing.', 'not_yours', 403);
      if (l.status === 'removed') refuse('An administrator took this listing down.', 'removed');
      const left = d.qtyLeft ?? l.qty_left;
      await c.q.query(`UPDATE listings SET price = $2, qty_left = $3, qty = GREATEST(qty, $3), status = $4 WHERE id = $1`, [l.id, d.price ?? l.price, left, d.status ?? l.status]);
      return { ok: true };
    },
  }),

  'order.place': action({
    input: z.object({ listingId: id, qty: amount, price: naira.optional(), deliverTo: maybe(120), note: maybe(300) }),
    run: async (c, d) => {
      const l = await lock(c.q, 'listings', d.listingId);
      if (l.owner_id === c.me.id) refuse('This is your own listing.', 'own_listing');
      const [owner] = await c.q.query(`SELECT status FROM members WHERE id = $1`, [l.owner_id]);
      if (l.status !== 'open' || owner.status !== 'active') refuse('This listing is closed.', 'closed');
      if (l.kind === 'wanted' && c.me.role !== 'farmer') refuse('Only farmers can answer a buyer’s request.', 'wrong_role', 403);
      if (d.qty > l.qty_left + 1e-9) refuse(`Only ${qtyWords(l.qty_left, l.unit)} left.`, 'not_enough');
      const [seller, buyer] = l.kind === 'wanted' ? [c.me.id, l.owner_id] : [l.owner_id, c.me.id];
      const price = d.price ?? l.price;
      const total = Math.round(price * d.qty);
      const orderId = newId();
      await c.q.query(
        `INSERT INTO orders (id, listing_id, buyer_id, seller_id, placed_by, qty, price, total, deliver_to, note) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [orderId, l.id, buyer, seller, c.me.id, d.qty, price, total, d.deliverTo, d.note],
      );
      await notify(
        c.q,
        l.owner_id,
        l.kind === 'wanted'
          ? `${displayName(c.me)} offers you ${qtyWords(d.qty, l.unit)} for “${l.title}” at ${money(total)}.`
          : `${displayName(c.me)} wants ${qtyWords(d.qty, l.unit)} of “${l.title}” for ${money(total)}.`,
        'market',
      );
      return { id: orderId };
    },
  }),

  'order.list': action({
    input: none,
    unchecked: true,
    run: async (c) => ({
      orders: await c.q.query(
        `SELECT o.id, o.listing_id AS "listingId", l.title, l.item, l.kind, l.unit, l.price AS "listPrice", o.buyer_id AS "buyerId", o.seller_id AS "sellerId",
           o.placed_by AS "placedBy", o.qty, o.price, o.total, o.deliver_to AS "deliverTo", o.note, o.status, o.paid_at AS "paidAt",
           o.created_at AS "createdAt", o.updated_at AS "updatedAt", l.place AS "fromPlace", l.state AS "fromState",
           coalesce(m.org, m.name) AS "otherName", m.state AS "otherState", CASE WHEN o.status IN ${AGREED} AND m.status <> 'closed' THEN m.phone END AS "otherPhone"
         FROM orders o JOIN listings l ON l.id = o.listing_id
           JOIN members m ON m.id = CASE WHEN o.buyer_id = $1 THEN o.seller_id ELSE o.buyer_id END
         WHERE o.buyer_id = $1 OR o.seller_id = $1 ORDER BY o.updated_at DESC LIMIT 200`,
        [c.me.id],
      ),
    }),
  }),

  'order.step': action({
    input: z.object({ id, step: z.enum(['accept', 'decline', 'cancel', 'send', 'receive', 'paid']) }),
    run: (c, d) => orderStep(c, d.id, d.step),
  }),
};

export async function orderStep(c: Ctx, orderId: string, step: OrderStep) {
  // Always the listing first, then the order, so two people acting at once cannot deadlock.
  const [ref] = await c.q.query(`SELECT listing_id FROM orders WHERE id = $1`, [orderId]);
  if (!ref) refuse('That order is no longer there.', 'not_found', 404);
  const l = await lock(c.q, 'listings', ref.listing_id);
  const o = await lock(c.q, 'orders', orderId);
  if (c.me.id !== o.buyer_id && c.me.id !== o.seller_id) refuse('That order is no longer there.', 'not_found', 404);
  const allowed = orderSteps({ status: o.status, buyerId: o.buyer_id, sellerId: o.seller_id, placedBy: o.placed_by, paidAt: o.paid_at }, c.me.id);
  if (!allowed.includes(step)) refuse('This order has moved on. Look at it again.', 'moved_on');

  const set = (status: string) => c.q.query(`UPDATE orders SET status = $2, updated_at = now() WHERE id = $1`, [o.id, status]);
  const other = c.me.id === o.buyer_id ? o.seller_id : o.buyer_id;
  const who = displayName(c.me);
  let message: string;
  switch (step) {
    case 'accept':
      if (l.status === 'removed') refuse('An administrator took this listing down.', 'removed');
      if (o.qty > l.qty_left + 1e-9) refuse(`Only ${qtyWords(l.qty_left, l.unit)} left, so this order cannot be accepted.`, 'not_enough');
      await c.q.query(`UPDATE listings SET qty_left = GREATEST(0, qty_left - $2) WHERE id = $1`, [l.id, o.qty]);
      await set('accepted');
      message = `${who} accepted: ${qtyWords(o.qty, l.unit)} of “${l.title}” for ${money(o.total)}. You can now see each other’s phone number.`;
      break;
    case 'decline':
      await set('declined');
      message = `${who} declined ${qtyWords(o.qty, l.unit)} of “${l.title}”.`;
      break;
    case 'cancel':
      if (o.status === 'accepted') {
        const [busy] = await c.q.query(`SELECT 1 FROM bookings WHERE order_id = $1 AND status IN ('confirmed', 'active')`, [o.id]);
        if (busy) refuse('Transport or storage is booked for this order. Cancel that booking first.', 'booked');
        await c.q.query(`UPDATE listings SET qty_left = qty_left + $2 WHERE id = $1`, [l.id, o.qty]);
      }
      await set('cancelled');
      message = `${who} cancelled the order for ${qtyWords(o.qty, l.unit)} of “${l.title}”.`;
      break;
    case 'send':
      await set('in_transit');
      message = `${who} has sent ${qtyWords(o.qty, l.unit)} of “${l.title}”. Tap “I have received it” when it arrives.`;
      break;
    case 'receive':
      await set('received');
      message = `${who} received ${qtyWords(o.qty, l.unit)} of “${l.title}”.`;
      break;
    case 'paid':
      await c.q.query(`UPDATE orders SET paid_at = now(), updated_at = now() WHERE id = $1`, [o.id]);
      message = `${who} confirms your payment of ${money(o.total)} for “${l.title}”.`;
      break;
  }
  await notify(c.q, other, message, 'market');
  return { ok: true };
}
