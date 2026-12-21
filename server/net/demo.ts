/**
 * Demo members and deals, so all nine roles can be tried on a developer's
 * computer. Only ever called for the local PGlite database, never for a real
 * one, and the accounts have random passwords: they open with the demo buttons.
 */
import { randomBytes } from 'node:crypto';
import type { Role } from '../../src/lib/net/shared.js';
import { hashPassword, newId, nigeriaToday, startSession } from './core.js';
import type { Db } from './db.js';
import { runAction } from './index.js';

const PEOPLE: { role: Role; name: string; org?: string; state: string; place: string; about?: string }[] = [
  { role: 'admin', name: 'Demo Administrator', state: 'FCT', place: 'Abuja' },
  { role: 'farmer', name: 'Demo Farmer', state: 'Oyo', place: 'Ibadan', about: 'Maize and layers on 5 hectares.' },
  { role: 'buyer', name: 'Demo Buyer', org: 'Demo Grain Mills', state: 'Lagos', place: 'Ikeja', about: 'Buys maize and soybean for feed.' },
  { role: 'supplier', name: 'Demo Supplier', org: 'Demo Agro Inputs', state: 'Oyo', place: 'Bodija, Ibadan' },
  { role: 'transporter', name: 'Demo Transporter', org: 'Demo Haulage', state: 'Oyo', place: 'Ibadan' },
  { role: 'storage', name: 'Demo Storekeeper', org: 'Demo Warehouses', state: 'Oyo', place: 'Oluyole, Ibadan' },
  { role: 'bank', name: 'Demo Loan Officer', org: 'Demo Farmers Microfinance', state: 'Oyo', place: 'Ibadan' },
  { role: 'investor', name: 'Demo Investor', state: 'Lagos', place: 'Lekki' },
  { role: 'government', name: 'Demo Extension Desk', org: 'Demo State Ministry of Agriculture', state: 'Oyo', place: 'Ibadan' },
];
export const demoPhone = (role: Role) => `+23480000000${String(PEOPLE.findIndex((p) => p.role === role) + 10)}`;

export async function seedDemo(db: Db) {
  const [{ n }] = await db.query(`SELECT count(*) AS n FROM members`);
  if (Number(n) > 0) return;
  const tokens = {} as Record<Role, string>;
  for (const p of PEOPLE) {
    const memberId = newId();
    await db.query(`INSERT INTO members (id, phone, name, org, role, state, place, about, pass, status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'active')`, [
      memberId, demoPhone(p.role), p.name, p.org ?? null, p.role, p.state, p.place, p.about ?? null, await hashPassword(randomBytes(24).toString('hex')),
    ]);
    await startSession({ q: db, setSession: (t) => (tokens[p.role] = t!) }, memberId);
  }
  const as = async (role: Role, name: string, data: unknown) => {
    const r = await runAction(db, name, data, tokens[role]);
    if (r.status !== 200) throw new Error(`Demo data: ${name} failed: ${JSON.stringify(r.body)}`);
    return r.body as { id: string };
  };
  const today = nigeriaToday();
  const inDays = (d: number) => new Date(Date.parse(today) + d * 864e5).toISOString().slice(0, 10);

  const maize = await as('farmer', 'listing.add', { item: 'Maize', title: 'Dry white maize, new harvest', qty: 60, unit: 'bag100', price: 58_000, state: 'Oyo', place: 'Akinyele, Ibadan', details: 'Shelled, dried and cleaned.' });
  await as('farmer', 'listing.add', { item: 'Eggs', title: 'Fresh eggs, large', qty: 40, unit: 'crate', price: 5_200, state: 'Oyo', place: 'Akinyele, Ibadan' });
  await as('supplier', 'listing.add', { item: 'Fertilizer', title: 'NPK 15-15-15', qty: 400, unit: 'bag50', price: 42_000, state: 'Oyo', place: 'Bodija market' });
  await as('supplier', 'listing.add', { item: 'Seed', title: 'Hybrid maize seed', qty: 500, unit: 'kg', price: 2_600, state: 'Oyo', place: 'Bodija market' });
  await as('buyer', 'listing.add', { item: 'Soybean', title: 'Soybean for feed mill, clean and dry', qty: 30, unit: 'tonne', price: 720_000, state: 'Lagos', place: 'Ikeja' });
  await as('buyer', 'order.place', { listingId: maize.id, qty: 20, deliverTo: 'Ikeja, Lagos', note: 'Can you load this week?' });
  await as('transporter', 'service.add', { title: '10-tonne truck', capacity: 10, rate: 180_000, rateUnit: 'trip', states: ['Oyo', 'Ogun', 'Lagos', 'Osun'], place: 'Ibadan', details: 'Covered truck with a driver and one loader.' });
  await as('storage', 'service.add', { title: 'Dry grain warehouse', capacity: 200, rate: 4_500, rateUnit: 'tonne_month', states: ['Oyo'], place: 'Oluyole, Ibadan', details: 'Raised pallets, fumigated every quarter.' });
  await as('bank', 'loan.addProduct', { title: 'Season input loan', minAmount: 100_000, maxAmount: 3_000_000, rate: 1.5, maxMonths: 12, needs: 'BVN, a guarantor and a record of your last season.' });
  const project = await as('farmer', 'project.add', {
    title: 'Dry-season tomato under drip', item: 'Tomato', state: 'Oyo', goal: 2_500_000, minPledge: 50_000, sharePct: 15, months: 6,
    plan: 'One hectare of tomato under drip irrigation from the borehole we already have, sold fresh in Ibadan from the third month.',
    risks: 'Leaf miner and price drops at peak harvest. We scout twice a week and stagger planting over four weeks.',
  });
  await as('admin', 'admin.project', { id: project.id, step: 'approve' });
  await as('investor', 'pledge.make', { projectId: project.id, amount: 400_000 });
  await as('government', 'programme.add', { kind: 'subsidy', title: 'Dry-season fertilizer support', details: 'Two bags of NPK at half price for each farmer with at least half a hectare. Bring your registration to the local office.', states: ['Oyo', 'Osun'], closesOn: inDays(45), places: 500 });
  await as('government', 'programme.add', { kind: 'notice', title: 'Fall armyworm seen in early maize', details: 'Scout your maize twice a week and look into the whorl. Report heavy attack to your extension agent.', states: ['Oyo', 'Ogun', 'Osun'] });
  await db.query(`DELETE FROM sessions`);
}
