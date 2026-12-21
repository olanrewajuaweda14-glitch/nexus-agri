/** Transport and storage: providers list a service, customers ask, the provider names a price, the customer books. */
import { z } from 'zod';
import { bookingSteps, peakLoad, RATE_UNITS, type ServiceKind } from '../../src/lib/net/shared.js';
import { action, amount, day, displayName, id, lock, maybe, money, naira, newId, none, notify, refuse, state, states, text } from './core.js';

const SERVICE = `s.id, s.kind, s.title, s.capacity, s.rate, s.rate_unit AS "rateUnit", s.states, s.place, s.details, s.status,
  s.owner_id AS "ownerId", coalesce(m.org, m.name) AS "ownerName", m.state AS "ownerState"`;

export const services = {
  'service.browse': action({
    input: z.object({ kind: z.enum(['transport', 'storage']), state: state.nullish() }),
    unchecked: true,
    run: async (c, d) => {
      const rows = await c.q.query(
        `SELECT ${SERVICE} FROM services s JOIN members m ON m.id = s.owner_id
         WHERE s.status = 'open' AND m.status = 'active' AND s.kind = $1 AND ($2::text IS NULL OR s.states @> to_jsonb($2::text))
         ORDER BY s.created_at DESC LIMIT 100`,
        [d.kind, d.state ?? null],
      );
      if (d.kind === 'storage' && rows.length) {
        // What each store is already holding today, so people see the space that is really free.
        const booked = await c.q.query(
          `SELECT service_id AS id, sum(tonnes) AS t FROM bookings WHERE status IN ('confirmed', 'active') AND from_day <= $1 AND to_day >= $1 GROUP BY service_id`,
          [c.today],
        );
        for (const r of rows) r.freeToday = Math.max(0, r.capacity - Number(booked.find((b) => b.id === r.id)?.t ?? 0));
      }
      return { services: rows };
    },
  }),

  'service.mine': action({
    input: none,
    unchecked: true,
    run: async (c) => ({ services: await c.q.query(`SELECT ${SERVICE} FROM services s JOIN members m ON m.id = s.owner_id WHERE s.owner_id = $1 ORDER BY s.created_at DESC LIMIT 100`, [c.me.id]) }),
  }),

  'service.add': action({
    input: z.object({ title: text(80, 3), capacity: amount, rate: naira, rateUnit: z.string().max(20), states, place: maybe(80), details: maybe(600) }),
    roles: ['transporter', 'storage'],
    run: async (c, d) => {
      const kind: ServiceKind = c.me.role === 'storage' ? 'storage' : 'transport';
      if (!RATE_UNITS[kind].some((r) => r.id === d.rateUnit)) refuse('Choose how you charge.', 'bad_rate', 400);
      const serviceId = newId();
      await c.q.query(
        `INSERT INTO services (id, owner_id, kind, title, capacity, rate, rate_unit, states, place, details) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [serviceId, c.me.id, kind, d.title, d.capacity, d.rate, d.rateUnit, JSON.stringify(d.states), d.place, d.details],
      );
      return { id: serviceId };
    },
  }),

  'service.change': action({
    input: z.object({ id, rate: naira.optional(), capacity: amount.optional(), status: z.enum(['open', 'closed']).optional() }),
    roles: ['transporter', 'storage'],
    run: async (c, d) => {
      const s = await lock(c.q, 'services', d.id);
      if (s.owner_id !== c.me.id) refuse('That is not your service.', 'not_yours', 403);
      if (s.status === 'removed') refuse('An administrator took this down.', 'removed');
      await c.q.query(`UPDATE services SET rate = $2, capacity = $3, status = $4 WHERE id = $1`, [s.id, d.rate ?? s.rate, d.capacity ?? s.capacity, d.status ?? s.status]);
      return { ok: true };
    },
  }),

  'booking.ask': action({
    input: z
      .object({ serviceId: id, orderId: id.nullish(), goods: text(80, 2), tonnes: amount, fromPlace: maybe(100), toPlace: maybe(100), fromDay: day, toDay: day, note: maybe(300) })
      .refine((d) => d.toDay >= d.fromDay),
    run: async (c, d) => {
      const s = await lock(c.q, 'services', d.serviceId);
      if (s.owner_id === c.me.id) refuse('This is your own service.', 'own_listing');
      const [owner] = await c.q.query(`SELECT status FROM members WHERE id = $1`, [s.owner_id]);
      if (s.status !== 'open' || owner.status !== 'active') refuse('This service is not taking bookings now.', 'closed');
      if (d.fromDay < c.today) refuse('Choose today or a later day.', 'past_day', 400);
      if (d.tonnes > s.capacity) refuse(`This ${s.kind === 'storage' ? 'store holds' : 'vehicle carries'} up to ${s.capacity} tonnes.`, 'too_big', 400);
      if (s.kind === 'transport' && (!d.fromPlace || !d.toPlace)) refuse('Say where to pick up and where to deliver.', 'places_required', 400);
      if (d.orderId) {
        const [o] = await c.q.query(`SELECT status FROM orders WHERE id = $1 AND (buyer_id = $2 OR seller_id = $2)`, [d.orderId, c.me.id]);
        if (!o || o.status !== 'accepted') refuse('That order is not waiting for transport or storage.', 'bad_order');
      }
      const bookingId = newId();
      await c.q.query(
        `INSERT INTO bookings (id, service_id, customer_id, provider_id, order_id, goods, tonnes, from_place, to_place, from_day, to_day, note) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [bookingId, s.id, c.me.id, s.owner_id, d.orderId ?? null, d.goods, d.tonnes, d.fromPlace, d.toPlace, d.fromDay, d.toDay, d.note],
      );
      await notify(c.q, s.owner_id, `${displayName(c.me)} asks for a price: ${d.tonnes} tonnes of ${d.goods}${s.kind === 'transport' ? ` from ${d.fromPlace} to ${d.toPlace}` : ''}.`, 'services');
      return { id: bookingId };
    },
  }),

  'booking.list': action({
    input: none,
    unchecked: true,
    run: async (c) => ({
      bookings: await c.q.query(
        `SELECT b.id, b.service_id AS "serviceId", s.title, s.kind, b.customer_id AS "customerId", b.provider_id AS "providerId", b.order_id AS "orderId",
           b.goods, b.tonnes, b.from_place AS "fromPlace", b.to_place AS "toPlace", b.from_day AS "fromDay", b.to_day AS "toDay", b.note, b.amount, b.status,
           s.rate, s.rate_unit AS "rateUnit", b.updated_at AS "updatedAt", coalesce(m.org, m.name) AS "otherName", m.state AS "otherState",
           CASE WHEN b.status IN ('confirmed', 'active', 'done') AND m.status <> 'closed' THEN m.phone END AS "otherPhone"
         FROM bookings b JOIN services s ON s.id = b.service_id
           JOIN members m ON m.id = CASE WHEN b.customer_id = $1 THEN b.provider_id ELSE b.customer_id END
         WHERE b.customer_id = $1 OR b.provider_id = $1 ORDER BY b.updated_at DESC LIMIT 200`,
        [c.me.id],
      ),
    }),
  }),

  'booking.step': action({
    input: z.object({ id, step: z.enum(['quote', 'decline', 'confirm', 'start', 'finish', 'cancel']), amount: naira.optional() }),
    run: async (c, d) => {
      const [ref] = await c.q.query(`SELECT service_id FROM bookings WHERE id = $1`, [d.id]);
      if (!ref) refuse('That booking is no longer there.', 'not_found', 404);
      const s = await lock(c.q, 'services', ref.service_id);
      const b = await lock(c.q, 'bookings', d.id);
      const steps = bookingSteps({ status: b.status, providerId: b.provider_id, customerId: b.customer_id }, c.me.id);
      if (c.me.id !== b.customer_id && c.me.id !== b.provider_id) refuse('That booking is no longer there.', 'not_found', 404);
      if (!steps.includes(d.step)) refuse('This booking has moved on. Look at it again.', 'moved_on');

      const set = (status: string) => c.q.query(`UPDATE bookings SET status = $2, updated_at = now() WHERE id = $1`, [b.id, status]);
      const other = c.me.id === b.customer_id ? b.provider_id : b.customer_id;
      const who = displayName(c.me);
      const what = `${b.tonnes} tonnes of ${b.goods}`;
      let message: string;
      switch (d.step) {
        case 'quote':
          if (!d.amount) refuse('Enter your price in naira.', 'amount_required', 400);
          await c.q.query(`UPDATE bookings SET amount = $2, status = 'quoted', updated_at = now() WHERE id = $1`, [b.id, d.amount]);
          message = `${who} can do it: ${what} for ${money(d.amount)}. Book it if you agree.`;
          break;
        case 'confirm': {
          if (s.kind === 'storage') {
            const others = await c.q.query(`SELECT from_day AS "from", to_day AS "to", tonnes FROM bookings WHERE service_id = $1 AND id <> $2 AND status IN ('confirmed', 'active')`, [s.id, b.id]);
            const free = s.capacity - peakLoad(others as { from: string; to: string; tonnes: number }[], b.from_day, b.to_day);
            if (b.tonnes > free + 1e-9) refuse(`The store has filled up: ${Math.max(0, Math.round(free * 100) / 100)} tonnes free on those days.`, 'full');
          }
          await set('confirmed');
          message = `${who} booked you: ${what} for ${money(b.amount)}, ${b.from_day}. You can now see each other’s phone number.`;
          break;
        }
        case 'start':
          await set('active');
          if (s.kind === 'transport' && b.order_id) {
            // Goods leaving for the buyer moves the order on too, so nobody has to say it twice.
            const moved = await c.q.query(`UPDATE orders SET status = 'in_transit', updated_at = now() WHERE id = $1 AND status = 'accepted' RETURNING buyer_id, seller_id`, [b.order_id]);
            for (const o of moved) for (const m of [o.buyer_id, o.seller_id]) if (m !== b.customer_id) await notify(c.q, m, `${who} has picked up ${what}. It is on the way.`, 'market');
          }
          message = s.kind === 'transport' ? `${who} has picked up ${what}.` : `${who} has taken in ${what}.`;
          break;
        case 'finish':
          await set('done');
          message = s.kind === 'transport' ? `${who} has delivered ${what}.` : `${who} has released ${what} from storage.`;
          break;
        case 'decline':
          await set('declined');
          message = `${who} cannot take ${what}.`;
          break;
        case 'cancel':
          await set('cancelled');
          message = `${who} cancelled the booking for ${what}.`;
          break;
      }
      await notify(c.q, other, message, 'services');
      return { ok: true };
    },
  }),
};
