import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openDb, type Db } from '../server/net/db';
import { readSession, runAction, sessionCookie } from '../server/net/index';
import { nigeriaToday } from '../server/net/core';
import { seedDemo } from '../server/net/demo';
import { bookingSteps, loanCost, loanSteps, normalisePhone, orderSteps, peakLoad, stateFromPlace, toKg, type Role } from '../src/lib/net/shared';

const PASSWORD = 'correct horse 9';
const inDays = (d: number) => new Date(Date.parse(nigeriaToday()) + d * 864e5).toISOString().slice(0, 10);

let db: Db;
let seq = 0;
beforeAll(async () => {
  db = await openDb({ memory: true });
}, 60_000);
afterAll(() => db.close());

interface Person {
  id: string;
  phone: string;
  token: string;
  /** Runs an action and returns its body, failing the test if it was refused. */
  ok: (action: string, data?: unknown) => Promise<any>;
  /** Runs an action that should be refused, and returns the error code. */
  no: (action: string, data?: unknown) => Promise<string>;
}

async function join(role: Role, extra: Record<string, unknown> = {}, approve = true): Promise<Person> {
  const phone = `0803${String(1_000_000 + seq++)}`;
  const r = await runAction(db, 'me.join', { phone, password: PASSWORD, name: `Test ${role}`, org: role === 'farmer' ? null : `Test ${role} ltd`, role: role === 'admin' ? 'farmer' : role, state: 'Oyo', ...extra }, null);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  const id = (r.body as any).me.id;
  if (role === 'admin') await db.query(`UPDATE members SET role = 'admin' WHERE id = $1`, [id]);
  if (approve) await db.query(`UPDATE members SET status = 'active' WHERE id = $1`, [id]);
  const token = r.session!;
  return {
    id, phone, token,
    ok: async (a, d) => {
      const x = await runAction(db, a, d, token);
      expect(x.status, `${a}: ${JSON.stringify(x.body)}`).toBe(200);
      return x.body;
    },
    no: async (a, d) => {
      const x = await runAction(db, a, d, token);
      expect(x.status, `${a} should have been refused`).toBeGreaterThanOrEqual(400);
      return (x.body as any).error;
    },
  };
}

const maize = { item: 'Maize', title: 'Dry white maize', qty: 10, unit: 'bag100', price: 58_000, state: 'Oyo' };
const orderOf = async (p: Person, id: string) => (await p.ok('order.list')).orders.find((o: any) => o.id === id);
const leftOf = async (p: Person, id: string) => (await p.ok('listing.mine')).listings.find((l: any) => l.id === id).qtyLeft;

describe('shared rules', () => {
  it('reads Nigerian phone numbers however they are written', () => {
    for (const p of ['0803 123 4567', '+234 803 123 4567', '234-803-123-4567', '8031234567', '+23408031234567']) expect(normalisePhone(p)).toBe('+2348031234567');
    for (const p of ['12345', '0603 123 4567', '0803 123 456', '']) expect(normalisePhone(p)).toBeNull();
  });
  it('finds the state in a place name', () => {
    expect(stateFromPlace('Ibadan, Oyo State')).toBe('Oyo');
    expect(stateFromPlace('Uyo, Akwa Ibom State')).toBe('Akwa Ibom');
    expect(stateFromPlace('Abuja, Federal Capital Territory')).toBe('FCT');
    expect(stateFromPlace('Cotonou')).toBeNull();
  });
  it('adds up what is in a store on its fullest day, not every booking that touches the period', () => {
    const b = [{ from: '2026-01-01', to: '2026-01-10', tonnes: 60 }, { from: '2026-01-11', to: '2026-01-20', tonnes: 60 }];
    expect(peakLoad(b, '2026-01-05', '2026-01-15')).toBe(60);
    expect(peakLoad([...b, { from: '2026-01-10', to: '2026-01-12', tonnes: 30 }], '2026-01-05', '2026-01-15')).toBe(90);
    expect(peakLoad(b, '2026-02-01', '2026-02-02')).toBe(0);
  });
  it('works out flat interest and weights', () => {
    expect(loanCost(500_000, 1.5, 10)).toEqual({ total: 575_000, interest: 75_000, monthly: 57_500 });
    expect(toKg('bag50', 4)).toBe(200);
    expect(toKg('crate', 4)).toBeNull();
  });
  it('gives strangers no steps on anyone’s deal', () => {
    expect(orderSteps({ status: 'placed', buyerId: 'a', sellerId: 'b', placedBy: 'a', paidAt: null }, 'x')).toEqual([]);
    expect(bookingSteps({ status: 'quoted', providerId: 'a', customerId: 'b' }, 'x')).toEqual([]);
    expect(loanSteps({ status: 'offered', bankId: 'a', farmerId: 'b' }, 'x')).toEqual([]);
  });
});

describe('accounts', () => {
  it('signs in with the number written another way, and refuses a wrong password', async () => {
    const p = await join('farmer');
    const signIn = (password: string, phone = p.phone) => runAction(db, 'me.signIn', { phone, password }, null);
    expect((await signIn(PASSWORD, `+234${p.phone.slice(1)}`)).session).toBeTruthy();
    expect((await signIn('wrong password')).status).toBe(401);
    expect((await signIn(PASSWORD, '08099999999')).body).toMatchObject({ error: 'bad_login' });
  });
  it('locks an account after eight wrong passwords in a row', async () => {
    const p = await join('farmer');
    for (let i = 0; i < 8; i++) await runAction(db, 'me.signIn', { phone: p.phone, password: 'nope nope' }, null);
    expect((await runAction(db, 'me.signIn', { phone: p.phone, password: PASSWORD }, null)).body).toMatchObject({ error: 'locked' });
  });
  it('allows one account per number, and never hands out the administrator role', async () => {
    const p = await join('farmer');
    const again = { phone: p.phone, password: PASSWORD, name: 'Someone', role: 'farmer', state: 'Oyo' };
    expect((await runAction(db, 'me.join', again, null)).body).toMatchObject({ error: 'phone_taken' });
    const admin = { ...again, phone: '08111111111', role: 'admin' };
    expect((await runAction(db, 'me.join', admin, null)).body).toMatchObject({ error: 'bad_code' });
    process.env.ADMIN_SETUP_CODE = 'a long setup code';
    expect((await runAction(db, 'me.join', { ...admin, adminCode: 'guess' }, null)).body).toMatchObject({ error: 'bad_code' });
    expect((await runAction(db, 'me.join', { ...admin, adminCode: 'a long setup code' }, null)).status).toBe(200);
    delete process.env.ADMIN_SETUP_CODE;
  });
  it('never sends back a password or its hash', async () => {
    const p = await join('buyer');
    const admin = await join('admin');
    expect(JSON.stringify([await p.ok('me.get'), await admin.ok('admin.members', {})])).not.toMatch(/"pass"/);
  });
  it('needs a sign-in, the right role and an approved account', async () => {
    expect((await runAction(db, 'listing.add', maize, null)).status).toBe(401);
    expect((await runAction(db, 'toString', {}, null)).status).toBe(404);
    const bank = await join('bank', {}, false);
    const terms = { title: 'Season loan', minAmount: 1000, maxAmount: 5000, rate: 2, maxMonths: 6 };
    expect(await bank.no('loan.addProduct', terms)).toBe('not_checked');
    await bank.ok('loan.products');
    expect(await bank.no('admin.members', {})).toBe('wrong_role');
    const admin = await join('admin');
    expect((await admin.ok('overview.get')).todo.map((t: any) => t.view)).toContain('members');
    await admin.ok('admin.member', { id: bank.id, step: 'approve' });
    await bank.ok('loan.addProduct', terms);
  });
  it('a suspended member is signed out and hidden from the market', async () => {
    const [farmer, buyer, admin] = [await join('farmer'), await join('buyer'), await join('admin')];
    const l = await farmer.ok('listing.add', { ...maize, title: 'Suspended maize' });
    expect(await admin.no('admin.member', { id: farmer.id, step: 'suspend' })).toBe('note_required');
    await admin.ok('admin.member', { id: farmer.id, step: 'suspend', note: 'Reported twice' });
    expect(await farmer.no('listing.mine')).toBe('signed_out');
    expect((await runAction(db, 'me.signIn', { phone: farmer.phone, password: PASSWORD }, null)).body).toMatchObject({ error: 'suspended' });
    expect((await buyer.ok('listing.browse', { kind: 'produce' })).listings.map((x: any) => x.id)).not.toContain(l.id);
    expect(await buyer.no('order.place', { listingId: l.id, qty: 1 })).toBe('closed');
  });
  it('a reset password works once and must be changed before anything else', async () => {
    const [p, admin] = [await join('farmer'), await join('admin')];
    const { password } = await admin.ok('admin.resetPassword', { id: p.id });
    expect(await p.no('listing.mine')).toBe('signed_out');
    const token = (await runAction(db, 'me.signIn', { phone: p.phone, password }, null)).session!;
    expect((await runAction(db, 'listing.mine', undefined, token)).body).toMatchObject({ error: 'change_password' });
    const changed = await runAction(db, 'me.password', { current: password, next: 'my own new one' }, token);
    expect((await runAction(db, 'listing.mine', undefined, changed.session!)).status).toBe(200);
    expect((await runAction(db, 'listing.mine', undefined, token)).status).toBe(401);
  });
  it('closing an account removes personal details, but not while a deal is open', async () => {
    const [farmer, buyer] = [await join('farmer'), await join('buyer')];
    const l = await farmer.ok('listing.add', maize);
    const o = await buyer.ok('order.place', { listingId: l.id, qty: 1 });
    await farmer.ok('order.step', { id: o.id, step: 'accept' });
    expect(await buyer.no('me.close', { password: PASSWORD })).toBe('open_deals');
    await buyer.ok('order.step', { id: o.id, step: 'receive' });
    expect(await buyer.no('me.close', { password: 'wrong' })).toBe('bad_login');
    await buyer.ok('me.close', { password: PASSWORD });
    const [row] = await db.query(`SELECT * FROM members WHERE id = $1`, [buyer.id]);
    expect(row).toMatchObject({ name: 'Closed account', org: null, pass: '', status: 'closed' });
    expect(await orderOf(farmer, o.id)).toMatchObject({ otherName: 'Closed account', otherPhone: null });
  });
  it('keeps the session cookie away from scripts and other sites', () => {
    expect(sessionCookie('abc', true)).toMatch(/HttpOnly; SameSite=Lax; Max-Age=\d+; Secure$/);
    expect(sessionCookie(null, false)).toContain('Max-Age=0');
    const t = 'x'.repeat(43);
    expect(readSession(`a=1; agm_session=${t}; b=2`)).toBe(t);
    expect(readSession(`not_agm_session=${t}`)).toBeNull();
  });
});

describe('marketplace', () => {
  it('takes a sale from order to payment, sharing phone numbers only once agreed', async () => {
    const [farmer, buyer, other] = [await join('farmer'), await join('buyer'), await join('buyer')];
    const l = await farmer.ok('listing.add', maize);
    const o = await buyer.ok('order.place', { listingId: l.id, qty: 4 });
    expect(await orderOf(buyer, o.id)).toMatchObject({ status: 'placed', total: 232_000, otherPhone: null });
    expect(await leftOf(farmer, l.id)).toBe(10);
    expect(await buyer.no('order.step', { id: o.id, step: 'accept' })).toBe('moved_on');
    expect(await other.no('order.step', { id: o.id, step: 'accept' })).toBe('not_found');
    expect((await other.ok('order.list')).orders).toEqual([]);

    await farmer.ok('order.step', { id: o.id, step: 'accept' });
    expect(await leftOf(farmer, l.id)).toBe(6);
    expect((await orderOf(buyer, o.id)).otherPhone).toMatch(/^\+234803/);
    await farmer.ok('order.step', { id: o.id, step: 'send' });
    await buyer.ok('order.step', { id: o.id, step: 'receive' });
    expect(await buyer.no('order.step', { id: o.id, step: 'paid' })).toBe('moved_on');
    await farmer.ok('order.step', { id: o.id, step: 'paid' });
    expect(await farmer.no('order.step', { id: o.id, step: 'paid' })).toBe('moved_on');
    expect((await farmer.ok('overview.get')).totals[0]).toMatchObject({ value: 232_000 });
  });
  it('cannot sell the same bags twice, even when both orders are accepted at once', async () => {
    const [farmer, a, b] = [await join('farmer'), await join('buyer'), await join('buyer')];
    const l = await farmer.ok('listing.add', maize);
    const [o1, o2] = [await a.ok('order.place', { listingId: l.id, qty: 7 }), await b.ok('order.place', { listingId: l.id, qty: 7 })];
    const both = await Promise.all([o1, o2].map((o) => runAction(db, 'order.step', { id: o.id, step: 'accept' }, farmer.token)));
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await leftOf(farmer, l.id)).toBe(3);
  });
  it('puts stock back when an agreed order is cancelled, but not after payment', async () => {
    const [farmer, buyer] = [await join('farmer'), await join('buyer')];
    const l = await farmer.ok('listing.add', maize);
    const o = await buyer.ok('order.place', { listingId: l.id, qty: 4 });
    await farmer.ok('order.step', { id: o.id, step: 'accept' });
    await buyer.ok('order.step', { id: o.id, step: 'cancel' });
    expect(await leftOf(farmer, l.id)).toBe(10);
    const o2 = await buyer.ok('order.place', { listingId: l.id, qty: 4 });
    await farmer.ok('order.step', { id: o2.id, step: 'accept' });
    await farmer.ok('order.step', { id: o2.id, step: 'paid' });
    expect(await buyer.no('order.step', { id: o2.id, step: 'cancel' })).toBe('moved_on');
  });
  it('lets farmers answer a buyer’s request, at their own price', async () => {
    const [farmer, buyer, supplier] = [await join('farmer'), await join('buyer'), await join('supplier')];
    const w = await buyer.ok('listing.add', { ...maize, title: 'Maize wanted', unit: 'tonne' });
    expect(await supplier.no('order.place', { listingId: w.id, qty: 1 })).toBe('wrong_role');
    const o = await farmer.ok('order.place', { listingId: w.id, qty: 2, price: 600_000 });
    expect(await orderOf(buyer, o.id)).toMatchObject({ sellerId: farmer.id, buyerId: buyer.id, total: 1_200_000 });
    expect(await farmer.no('order.step', { id: o.id, step: 'accept' })).toBe('moved_on');
    await buyer.ok('order.step', { id: o.id, step: 'accept' });
  });
  it('refuses bad input: too much, your own listing, someone else’s listing, unknown goods', async () => {
    const [farmer, buyer] = [await join('farmer'), await join('buyer')];
    const l = await farmer.ok('listing.add', maize);
    expect(await buyer.no('order.place', { listingId: l.id, qty: 11 })).toBe('not_enough');
    expect(await buyer.no('order.place', { listingId: l.id, qty: -1 })).toBe('bad_input');
    expect(await farmer.no('order.place', { listingId: l.id, qty: 1 })).toBe('own_listing');
    expect(await buyer.no('listing.change', { id: l.id, price: 1 })).toBe('not_yours');
    expect(await farmer.no('listing.add', { ...maize, item: 'Fertilizer' })).toBe('bad_item');
    expect(await farmer.no('listing.add', { ...maize, price: 0.5 })).toBe('bad_input');
    expect((await buyer.ok('listing.browse', { kind: 'produce', search: "100%' OR 1=1 --" })).listings).toEqual([]);
  });
  it('an administrator can take a listing down for good', async () => {
    const [farmer, admin] = [await join('farmer'), await join('admin')];
    const l = await farmer.ok('listing.add', maize);
    await admin.ok('admin.remove', { kind: 'listing', id: l.id, note: 'Not real' });
    expect(await farmer.no('listing.change', { id: l.id, status: 'open' })).toBe('removed');
    expect((await admin.ok('admin.log')).log[0]).toMatchObject({ action: 'listing removed', note: 'Not real', about: 'Dry white maize' });
  });
});

describe('transport and storage', () => {
  it('moves the order on when the truck picks it up', async () => {
    const [farmer, buyer, truck] = [await join('farmer'), await join('buyer'), await join('transporter')];
    const l = await farmer.ok('listing.add', maize);
    const o = await buyer.ok('order.place', { listingId: l.id, qty: 10 });
    const s = await truck.ok('service.add', { title: '5-tonne truck', capacity: 5, rate: 90_000, rateUnit: 'trip', states: ['Oyo', 'Lagos'] });
    const ask = { serviceId: s.id, orderId: o.id, goods: 'Maize', tonnes: 1, fromPlace: 'Ibadan', toPlace: 'Ikeja', fromDay: inDays(1), toDay: inDays(1) };
    expect(await farmer.no('booking.ask', ask)).toBe('bad_order');
    await farmer.ok('order.step', { id: o.id, step: 'accept' });
    expect(await farmer.no('booking.ask', { ...ask, tonnes: 6 })).toBe('too_big');
    expect(await farmer.no('booking.ask', { ...ask, toPlace: '' })).toBe('places_required');
    expect(await farmer.no('booking.ask', { ...ask, fromDay: inDays(-1) })).toBe('past_day');
    const b = await farmer.ok('booking.ask', ask);
    expect(await farmer.no('booking.step', { id: b.id, step: 'confirm' })).toBe('moved_on');
    expect(await truck.no('booking.step', { id: b.id, step: 'quote' })).toBe('amount_required');
    await truck.ok('booking.step', { id: b.id, step: 'quote', amount: 85_000 });
    await farmer.ok('booking.step', { id: b.id, step: 'confirm' });
    expect(await buyer.no('order.step', { id: o.id, step: 'cancel' })).toBe('booked');
    await truck.ok('booking.step', { id: b.id, step: 'start' });
    expect((await orderOf(buyer, o.id)).status).toBe('in_transit');
    await truck.ok('booking.step', { id: b.id, step: 'finish' });
    expect((await truck.ok('overview.get')).totals).toContainEqual({ label: 'Finished jobs worth', value: 85_000, money: true });
  });
  it('never books more into a store than it holds', async () => {
    const [store, a, b] = [await join('storage'), await join('farmer'), await join('buyer')];
    const s = await store.ok('service.add', { title: 'Warehouse', capacity: 100, rate: 4500, rateUnit: 'tonne_month', states: ['Oyo'] });
    const book = async (p: Person, tonnes: number, from: number, to: number) => {
      const x = await p.ok('booking.ask', { serviceId: s.id, goods: 'Maize', tonnes, fromDay: inDays(from), toDay: inDays(to) });
      await store.ok('booking.step', { id: x.id, step: 'quote', amount: 10_000 });
      return x.id as string;
    };
    await a.ok('booking.step', { id: await book(a, 60, 0, 10), step: 'confirm' });
    expect(await b.no('booking.step', { id: await book(b, 60, 5, 20), step: 'confirm' })).toBe('full');
    await b.ok('booking.step', { id: await book(b, 60, 11, 20), step: 'confirm' });
    expect((await b.ok('service.browse', { kind: 'storage', state: 'Oyo' })).services.find((x: any) => x.id === s.id).freeToday).toBe(40);
    expect((await b.ok('service.browse', { kind: 'storage', state: 'Kano' })).services).toEqual([]);
  });
});

describe('loans', () => {
  it('runs from application to the last repayment, and the lender sees only what was shared', async () => {
    const [farmer, bank, otherBank] = [await join('farmer'), await join('bank'), await join('bank')];
    const p = await bank.ok('loan.addProduct', { title: 'Season loan', minAmount: 100_000, maxAmount: 1_000_000, rate: 2, maxMonths: 12 });
    const apply = { productId: p.id, amount: 500_000, months: 10, purpose: 'Seed and fertilizer', snapshot: { fields: [{ name: 'Back plot', crop: 'Maize', sizeHa: 2, planted: '2026-06-01' }], animals: [], seasons: [], moneyYear: { in: 0, out: 0 } } };
    expect(await farmer.no('loan.apply', { ...apply, amount: 5_000_000 })).toBe('bad_amount');
    const l = await farmer.ok('loan.apply', apply);
    expect(await farmer.no('loan.apply', apply)).toBe('already_applied');
    expect((await otherBank.ok('loan.list')).loans).toEqual([]);
    expect(await otherBank.no('loan.step', { id: l.id, step: 'offer', amount: 1, months: 1, rate: 1 })).toBe('not_found');
    expect((await bank.ok('loan.list')).loans[0].snapshot.fields[0].name).toBe('Back plot');

    expect(await bank.no('loan.step', { id: l.id, step: 'offer', amount: 400_000, months: 10, rate: 3 })).toBe('rate_too_high');
    await bank.ok('loan.step', { id: l.id, step: 'offer', amount: 400_000, months: 10, rate: 1.5 });
    expect(await bank.no('loan.step', { id: l.id, step: 'disburse' })).toBe('moved_on');
    await farmer.ok('loan.step', { id: l.id, step: 'accept' });
    await bank.ok('loan.step', { id: l.id, step: 'disburse' });
    expect(await farmer.no('loan.step', { id: l.id, step: 'repayment', amount: 460_000 })).toBe('moved_on');
    expect(await bank.no('loan.step', { id: l.id, step: 'repayment', amount: 460_001 })).toBe('too_much');
    await bank.ok('loan.step', { id: l.id, step: 'repayment', amount: 60_000 });
    await bank.ok('loan.step', { id: l.id, step: 'repayment', amount: 400_000 });
    expect((await farmer.ok('loan.list')).loans[0]).toMatchObject({ status: 'repaid', repaid: 460_000 });
  });
});

describe('investment', () => {
  const project = { title: 'Dry-season tomato', item: 'Tomato', state: 'Oyo', plan: 'One hectare of tomato under drip irrigation from our own borehole.', risks: 'Leaf miner, and low prices at peak harvest.', goal: 1_000_000, minPledge: 100_000, sharePct: 15, months: 6 };
  it('is hidden until checked, never takes more than its goal, and ends with a result', async () => {
    const [farmer, a, b, admin] = [await join('farmer'), await join('investor'), await join('investor'), await join('admin')];
    const j = await farmer.ok('project.add', project);
    const see = async (p: Person) => (await p.ok('project.list')).projects.find((x: any) => x.id === j.id);
    expect(await see(a)).toBeUndefined();
    expect(await a.no('pledge.make', { projectId: j.id, amount: 100_000 })).toBe('closed');
    await admin.ok('admin.project', { id: j.id, step: 'approve' });

    expect(await a.no('pledge.make', { projectId: j.id, amount: 50_000 })).toBe('too_small');
    const p1 = await a.ok('pledge.make', { projectId: j.id, amount: 700_000 });
    expect(await b.no('pledge.make', { projectId: j.id, amount: 400_000 })).toBe('too_much');
    const p2 = await b.ok('pledge.make', { projectId: j.id, amount: 300_000 });
    expect((await see(a)).status).toBe('funded');
    await b.ok('pledge.step', { id: p2.id, step: 'withdraw' });
    expect((await see(a)).status).toBe('open');

    expect(await farmer.no('project.start', { id: j.id })).toBe('no_money');
    expect(await b.no('pledge.step', { id: p1.id, step: 'withdraw' })).toBe('not_found');
    await farmer.ok('pledge.step', { id: p1.id, step: 'received' });
    expect(await a.no('pledge.step', { id: p1.id, step: 'withdraw' })).toBe('moved_on');
    expect(await farmer.no('project.close', { id: j.id })).toBe('has_money');
    await farmer.ok('project.start', { id: j.id });
    await farmer.ok('project.update', { id: j.id, text: 'Seedlings are in the field.' });
    await farmer.ok('project.update', { id: j.id, text: 'Sold 18 tonnes. Everyone is paid.', finish: true });
    expect(await see(a)).toMatchObject({ status: 'completed', result: 'Sold 18 tonnes. Everyone is paid.', updates: [{ text: 'Seedlings are in the field.' }] });
    expect((await see(b)).pledges.map((x: any) => x.id)).toEqual([p2.id]);
  });
});

describe('government programmes', () => {
  it('reaches farmers in the right states and never approves more than its places', async () => {
    const [gov, a, b, far] = [await join('government'), await join('farmer'), await join('farmer'), await join('farmer', { state: 'Kano' })];
    const g = await gov.ok('programme.add', { kind: 'subsidy', title: 'Fertilizer support', details: 'Two bags at half price.', states: ['Oyo'], places: 1, closesOn: inDays(10) });
    expect((await a.ok('overview.get')).notices[0].text).toContain('Fertilizer support');
    expect((await far.ok('programme.list')).programmes.map((x: any) => x.id)).not.toContain(g.id);
    expect(await far.no('enrol.apply', { programmeId: g.id })).toBe('wrong_state');
    await a.ok('enrol.apply', { programmeId: g.id });
    await b.ok('enrol.apply', { programmeId: g.id });
    const list = async () => (await gov.ok('enrol.list', { id: g.id })).enrolments;
    const [x, y] = await list();
    await gov.ok('enrol.decide', { id: x.id, step: 'approve' });
    expect(await gov.no('enrol.decide', { id: y.id, step: 'approve' })).toBe('full');
    await gov.ok('enrol.decide', { id: x.id, step: 'give' });
    const other = await join('government');
    expect((await other.ok('enrol.list', { id: g.id })).enrolments).toEqual([]);
    expect(await other.no('enrol.decide', { id: y.id, step: 'decline' })).toBe('not_found');
  });
  it('shows activity by state as counts, with nobody’s name or number', async () => {
    const gov = await join('government');
    const { states } = await gov.ok('stats.states');
    expect(states.find((s: any) => s.state === 'Oyo').farmers).toBeGreaterThan(0);
    expect(Object.keys(states[0]).sort()).toEqual(['farmers', 'listings', 'partners', 'state', 'traded']);
  });
});

describe('demo data', () => {
  it('fills an empty local database, and leaves a used one alone', async () => {
    const fresh = await openDb({ memory: true });
    await seedDemo(fresh);
    const count = async () => Number((await fresh.query(`SELECT count(*) AS n FROM members`))[0].n);
    expect(await count()).toBe(9);
    await seedDemo(fresh);
    expect(await count()).toBe(9);
    const r = await runAction(fresh, 'me.demo', { role: 'bank' }, null);
    expect(r.body).toMatchObject({ me: { role: 'bank' } });
    // The same button must do nothing on a real database.
    expect((await runAction({ ...fresh, demo: false }, 'me.demo', { role: 'admin' }, null)).body).toMatchObject({ error: 'no_demo' });
    await fresh.close();
  }, 60_000);
});
