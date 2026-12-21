/**
 * What the Agromoni network's server and screens both need to agree on: the
 * nine roles, the kinds of thing people can post, and the steps each deal goes
 * through. No imports, so it loads in the browser, in Node and on Vercel.
 */
export type Role = 'farmer' | 'buyer' | 'supplier' | 'transporter' | 'storage' | 'bank' | 'investor' | 'government' | 'admin';

export interface RoleInfo {
  label: string;
  /** What the person signing up reads before choosing. */
  does: string;
  /** Needs an administrator to check who they are before they can post or decide anything. */
  checked: boolean;
}

export const ROLES: Record<Role, RoleInfo> = {
  farmer: { label: 'Farmer', does: 'Sell your harvest, buy inputs, book transport and storage, apply for loans and programmes, raise money for a season.', checked: false },
  buyer: { label: 'Produce buyer', does: 'Buy from farmers, or post what you are looking for and let farmers offer.', checked: false },
  supplier: { label: 'Input supplier', does: 'Sell seed, fertilizer, chemicals, feed and tools to farmers.', checked: true },
  transporter: { label: 'Transport provider', does: 'List your vehicles, quote for jobs and move produce and inputs.', checked: true },
  storage: { label: 'Storage provider', does: 'List your warehouse, silo or cold room and take bookings by the tonne.', checked: true },
  bank: { label: 'Financial institution', does: 'Offer loans to farmers and handle applications and repayments.', checked: true },
  investor: { label: 'Investor', does: 'Find farm projects that have been checked and pledge money to them.', checked: true },
  government: { label: 'Government agency', does: 'Run subsidy, training and grant programmes, publish notices and see activity by state.', checked: true },
  admin: { label: 'Administrator', does: 'Check new members and projects, and keep the network honest.', checked: true },
};
export const ROLE_IDS = Object.keys(ROLES) as Role[];

export type MemberStatus = 'pending' | 'active' | 'rejected' | 'suspended' | 'closed';

export const STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
] as const;

/** "Ibadan, Oyo State" → "Oyo"; null when no state is named. */
export function stateFromPlace(place: string | null | undefined): string | null {
  if (!place) return null;
  if (/federal capital|abuja/i.test(place)) return 'FCT';
  const named = /([\p{L} -]+?) State\b/u.exec(place)?.[1].trim().toLowerCase();
  return STATES.find((s) => s.toLowerCase() === named) ?? null;
}

/* ------------------------------ Phone numbers ------------------------------ */

/** Any usual way of writing a Nigerian mobile number → "+2348012345678", or null. */
export function normalisePhone(raw: string): string | null {
  const d = raw.replace(/\D/g, '');
  const local = /^(?:0|234|2340)?([789][01]\d{8})$/.exec(d)?.[1];
  return local ? `+234${local}` : null;
}
export const showPhone = (p: string) => (p.startsWith('+234') ? `0${p.slice(4, 7)} ${p.slice(7, 10)} ${p.slice(10)}` : p);

/* -------------------------------- Marketplace ------------------------------- */

/** produce: a farmer sells. input: a supplier sells. wanted: a buyer asks and farmers offer. */
export type ListingKind = 'produce' | 'input' | 'wanted';

export const PRODUCE = ['Maize', 'Rice (paddy)', 'Rice (milled)', 'Sorghum', 'Millet', 'Soybean', 'Cowpea (beans)', 'Groundnut', 'Tomato', 'Pepper', 'Onion', 'Cassava tubers', 'Garri', 'Yam', 'Eggs', 'Broilers', 'Goats', 'Sheep', 'Pigs', 'Cattle', 'Catfish', 'Other produce'];
export const INPUTS = ['Fertilizer', 'Seed', 'Herbicide', 'Insecticide', 'Fungicide', 'Animal feed', 'Vaccines and medicine', 'Tools and equipment', 'Bags and packaging', 'Other input'];

export const NET_UNITS: { id: string; one: string; many: string; kg?: number }[] = [
  { id: 'tonne', one: 'tonne', many: 'tonnes', kg: 1000 },
  { id: 'bag100', one: 'bag (100 kg)', many: 'bags (100 kg)', kg: 100 },
  { id: 'bag50', one: 'bag (50 kg)', many: 'bags (50 kg)', kg: 50 },
  { id: 'bag25', one: 'bag (25 kg)', many: 'bags (25 kg)', kg: 25 },
  { id: 'kg', one: 'kg', many: 'kg', kg: 1 },
  { id: 'litre', one: 'litre', many: 'litres' },
  { id: 'crate', one: 'crate', many: 'crates' },
  { id: 'head', one: 'animal', many: 'animals' },
  { id: 'piece', one: 'piece', many: 'pieces' },
];
export const unitName = (id: string, qty: number) => {
  const u = NET_UNITS.find((x) => x.id === id);
  return u ? (qty === 1 ? u.one : u.many) : id;
};
/** Weight in kg, or null when the unit is not a weight. */
export const toKg = (unit: string, qty: number) => {
  const kg = NET_UNITS.find((x) => x.id === unit)?.kg;
  return kg ? kg * qty : null;
};
/** Which kind each role may post. */
export const CAN_LIST: Partial<Record<Role, ListingKind>> = { farmer: 'produce', supplier: 'input', buyer: 'wanted' };

export type OrderStatus = 'placed' | 'accepted' | 'in_transit' | 'received' | 'declined' | 'cancelled';
export type OrderStep = 'accept' | 'decline' | 'cancel' | 'send' | 'receive' | 'paid';

export interface OrderFacts {
  status: OrderStatus;
  buyerId: string;
  sellerId: string;
  placedBy: string;
  paidAt: string | null;
}
/** The steps this person can take on this order now. The server refuses anything else. */
export function orderSteps(o: OrderFacts, me: string): OrderStep[] {
  const seller = me === o.sellerId;
  if (!seller && me !== o.buyerId) return [];
  if (o.status === 'placed') return me === o.placedBy ? ['cancel'] : ['accept', 'decline'];
  const steps: OrderStep[] = [];
  if (o.status === 'accepted') steps.push(seller ? 'send' : 'receive');
  if (o.status === 'in_transit' && !seller) steps.push('receive');
  if (seller && !o.paidAt && ['accepted', 'in_transit', 'received'].includes(o.status)) steps.push('paid');
  // Once money has been received, calling it off is for the two people to settle, not a button.
  if (o.status === 'accepted' && !o.paidAt) steps.push('cancel');
  return steps;
}

/* --------------------------- Transport and storage -------------------------- */

export type ServiceKind = 'transport' | 'storage';
export const RATE_UNITS: Record<ServiceKind, { id: string; label: string }[]> = {
  transport: [{ id: 'km', label: 'per km' }, { id: 'trip', label: 'per trip' }, { id: 'tonne_km', label: 'per tonne per km' }],
  storage: [{ id: 'tonne_month', label: 'per tonne per month' }, { id: 'bag_month', label: 'per bag per month' }, { id: 'day', label: 'per day' }],
};
export const rateLabel = (kind: ServiceKind, id: string) => RATE_UNITS[kind].find((r) => r.id === id)?.label ?? '';

export type BookingStatus = 'requested' | 'quoted' | 'confirmed' | 'active' | 'done' | 'declined' | 'cancelled';
export type BookingStep = 'quote' | 'decline' | 'confirm' | 'start' | 'finish' | 'cancel';
export function bookingSteps(b: { status: BookingStatus; providerId: string; customerId: string }, me: string): BookingStep[] {
  const provider = me === b.providerId;
  if (!provider && me !== b.customerId) return [];
  switch (b.status) {
    case 'requested': return provider ? ['quote', 'decline'] : ['cancel'];
    case 'quoted': return provider ? ['quote', 'cancel'] : ['confirm', 'cancel'];
    case 'confirmed': return provider ? ['start', 'cancel'] : ['cancel'];
    case 'active': return provider ? ['finish'] : [];
    default: return [];
  }
}

/** Most tonnes in store on any one day between `from` and `to`, given the bookings already agreed. */
export function peakLoad(bookings: { from: string; to: string; tonnes: number }[], from: string, to: string): number {
  const overlapping = bookings.filter((b) => b.from <= to && b.to >= from);
  // The load only rises on the first day or on a day something arrives, so only those need checking.
  const days = [from, ...overlapping.map((b) => b.from).filter((d) => d > from)];
  return Math.max(0, ...days.map((d) => overlapping.reduce((s, b) => s + (b.from <= d && b.to >= d ? b.tonnes : 0), 0)));
}

/* ---------------------------------- Finance --------------------------------- */

export type LoanStatus = 'submitted' | 'reviewing' | 'offered' | 'accepted' | 'disbursed' | 'repaid' | 'declined' | 'withdrawn';
export type LoanStep = 'review' | 'offer' | 'decline' | 'accept' | 'withdraw' | 'disburse' | 'repayment';
export function loanSteps(l: { status: LoanStatus; bankId: string; farmerId: string }, me: string): LoanStep[] {
  const bank = me === l.bankId;
  if (!bank && me !== l.farmerId) return [];
  switch (l.status) {
    case 'submitted': return bank ? ['review', 'offer', 'decline'] : ['withdraw'];
    case 'reviewing': return bank ? ['offer', 'decline'] : ['withdraw'];
    case 'offered': return bank ? ['decline'] : ['accept', 'withdraw'];
    case 'accepted': return bank ? ['disburse', 'decline'] : ['withdraw'];
    case 'disbursed': return bank ? ['repayment'] : [];
    default: return [];
  }
}

/** Flat interest: the monthly rate is charged on the full amount for every month. */
export function loanCost(amount: number, ratePctMonth: number, months: number) {
  const total = Math.round(amount * (1 + (ratePctMonth * months) / 100));
  return { total, interest: total - amount, monthly: Math.ceil(total / months) };
}

/** What a farmer chooses to show a lender: their own records, added up on the phone. */
export interface FarmSnapshot {
  fields: { name: string; crop: string; sizeHa: number; planted: string }[];
  animals: { name: string; kind: string; count: number }[];
  seasons: { crop: string; planted: string; sizeHa: number; spent: number; sales: number; harvestedKg: number }[];
  moneyYear: { in: number; out: number };
}

/* -------------------------- Investment and programmes ------------------------- */

export type ProjectStatus = 'review' | 'open' | 'funded' | 'running' | 'completed' | 'rejected' | 'closed';
export type PledgeStatus = 'pledged' | 'received' | 'withdrawn' | 'dropped';

export type ProgrammeKind = 'subsidy' | 'training' | 'grant' | 'notice';
export const PROGRAMME_KINDS: Record<ProgrammeKind, string> = { subsidy: 'Input subsidy', training: 'Training', grant: 'Grant', notice: 'Notice to farmers' };
export type EnrolStatus = 'applied' | 'approved' | 'declined' | 'given' | 'withdrawn';

/* ------------------------------ Words for steps ----------------------------- */

export type Tone = 'wait' | 'good' | 'bad' | 'plain';
/** Status → what it says on the pill, and its colour. */
export const STATUS: Record<string, Record<string, [string, Tone]>> = {
  member: { pending: ['Waiting for checks', 'wait'], active: ['Checked', 'good'], rejected: ['Not approved', 'bad'], suspended: ['Suspended', 'bad'], closed: ['Closed', 'plain'] },
  order: { placed: ['Waiting for an answer', 'wait'], accepted: ['Agreed', 'good'], in_transit: ['On the way', 'wait'], received: ['Received', 'good'], declined: ['Declined', 'bad'], cancelled: ['Cancelled', 'plain'] },
  booking: { requested: ['Waiting for a price', 'wait'], quoted: ['Price given', 'wait'], confirmed: ['Booked', 'good'], active: ['Under way', 'wait'], done: ['Finished', 'good'], declined: ['Declined', 'bad'], cancelled: ['Cancelled', 'plain'] },
  loan: { submitted: ['Sent', 'wait'], reviewing: ['Being checked', 'wait'], offered: ['Offer made', 'wait'], accepted: ['Offer accepted', 'good'], disbursed: ['Being repaid', 'wait'], repaid: ['Fully repaid', 'good'], declined: ['Declined', 'bad'], withdrawn: ['Withdrawn', 'plain'] },
  project: { review: ['Being checked', 'wait'], open: ['Open for pledges', 'good'], funded: ['Goal reached', 'good'], running: ['Under way', 'wait'], completed: ['Completed', 'good'], rejected: ['Not approved', 'bad'], closed: ['Closed', 'plain'] },
  pledge: { pledged: ['Pledged', 'wait'], received: ['Money received', 'good'], withdrawn: ['Withdrawn', 'plain'], dropped: ['Released', 'plain'] },
  enrolment: { applied: ['Applied', 'wait'], approved: ['Approved', 'good'], declined: ['Declined', 'bad'], given: ['Benefit received', 'good'], withdrawn: ['Withdrawn', 'plain'] },
};

/** Screens inside the network, and which roles see them. */
export type NetView = 'overview' | 'members' | 'market' | 'services' | 'finance' | 'invest' | 'programmes' | 'account';
export const VIEWS: Record<Role, NetView[]> = {
  farmer: ['overview', 'market', 'services', 'finance', 'invest', 'programmes', 'account'],
  buyer: ['overview', 'market', 'services', 'account'],
  supplier: ['overview', 'market', 'services', 'account'],
  transporter: ['overview', 'services', 'market', 'account'],
  storage: ['overview', 'services', 'market', 'account'],
  bank: ['overview', 'finance', 'account'],
  investor: ['overview', 'invest', 'account'],
  government: ['overview', 'programmes', 'account'],
  admin: ['overview', 'members', 'market', 'services', 'finance', 'invest', 'programmes', 'account'],
};
export const VIEW_LABELS: Record<NetView, string> = {
  overview: 'Overview', members: 'Members', market: 'Market', services: 'Transport and storage', finance: 'Loans', invest: 'Investment', programmes: 'Programmes', account: 'My account',
};
