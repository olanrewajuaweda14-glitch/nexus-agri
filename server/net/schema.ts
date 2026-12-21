/**
 * Money is whole naira. Days are 'YYYY-MM-DD' text, so no time zone can move
 * them. Statuses are checked by the code in src/lib/net/shared.ts, which the
 * screens use too.
 */
const at = (name: string) => `${name} timestamptz NOT NULL DEFAULT now()`;
const member = (name: string) => `${name} text NOT NULL REFERENCES members(id)`;

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS members (
    id text PRIMARY KEY, phone text UNIQUE NOT NULL, name text NOT NULL, org text, role text NOT NULL,
    state text NOT NULL, place text, about text, id_number text, pass text NOT NULL,
    status text NOT NULL, status_note text, must_change boolean NOT NULL DEFAULT false,
    fails int NOT NULL DEFAULT 0, locked_until timestamptz, ${at('created_at')}
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash text PRIMARY KEY, ${member('member_id')} ON DELETE CASCADE, expires_at timestamptz NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS sessions_member ON sessions(member_id)`,
  `CREATE TABLE IF NOT EXISTS notices (
    id bigserial PRIMARY KEY, ${member('member_id')} ON DELETE CASCADE, text text NOT NULL, view text NOT NULL,
    seen boolean NOT NULL DEFAULT false, ${at('at')}
  )`,
  `CREATE INDEX IF NOT EXISTS notices_member ON notices(member_id, id DESC)`,
  `CREATE TABLE IF NOT EXISTS audit (
    id bigserial PRIMARY KEY, actor text NOT NULL, action text NOT NULL, ref text, note text, ${at('at')}
  )`,

  `CREATE TABLE IF NOT EXISTS listings (
    id text PRIMARY KEY, ${member('owner_id')}, kind text NOT NULL, item text NOT NULL, title text NOT NULL,
    qty double precision NOT NULL CHECK (qty > 0), qty_left double precision NOT NULL CHECK (qty_left >= 0),
    unit text NOT NULL, price bigint NOT NULL CHECK (price > 0), state text NOT NULL, place text, details text,
    ready_on text, status text NOT NULL DEFAULT 'open', ${at('created_at')}
  )`,
  `CREATE INDEX IF NOT EXISTS listings_open ON listings(status, kind, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS orders (
    id text PRIMARY KEY, listing_id text NOT NULL REFERENCES listings(id),
    ${member('buyer_id')}, ${member('seller_id')}, ${member('placed_by')},
    qty double precision NOT NULL CHECK (qty > 0), price bigint NOT NULL CHECK (price > 0), total bigint NOT NULL,
    deliver_to text, note text, status text NOT NULL DEFAULT 'placed', paid_at timestamptz,
    ${at('created_at')}, ${at('updated_at')}
  )`,
  `CREATE INDEX IF NOT EXISTS orders_buyer ON orders(buyer_id)`,
  `CREATE INDEX IF NOT EXISTS orders_seller ON orders(seller_id)`,

  `CREATE TABLE IF NOT EXISTS services (
    id text PRIMARY KEY, ${member('owner_id')}, kind text NOT NULL, title text NOT NULL,
    capacity double precision NOT NULL CHECK (capacity > 0), rate bigint NOT NULL CHECK (rate > 0), rate_unit text NOT NULL,
    states jsonb NOT NULL, place text, details text, status text NOT NULL DEFAULT 'open', ${at('created_at')}
  )`,
  `CREATE TABLE IF NOT EXISTS bookings (
    id text PRIMARY KEY, service_id text NOT NULL REFERENCES services(id), ${member('customer_id')}, ${member('provider_id')},
    order_id text REFERENCES orders(id), goods text NOT NULL, tonnes double precision NOT NULL CHECK (tonnes > 0),
    from_place text, to_place text, from_day text NOT NULL, to_day text NOT NULL, note text, amount bigint,
    status text NOT NULL DEFAULT 'requested', ${at('created_at')}, ${at('updated_at')}
  )`,
  `CREATE INDEX IF NOT EXISTS bookings_service ON bookings(service_id, status)`,
  `CREATE INDEX IF NOT EXISTS bookings_customer ON bookings(customer_id)`,

  `CREATE TABLE IF NOT EXISTS loan_products (
    id text PRIMARY KEY, ${member('owner_id')}, title text NOT NULL, min_amount bigint NOT NULL, max_amount bigint NOT NULL,
    rate double precision NOT NULL, max_months int NOT NULL, needs text, status text NOT NULL DEFAULT 'open', ${at('created_at')}
  )`,
  `CREATE TABLE IF NOT EXISTS loans (
    id text PRIMARY KEY, product_id text NOT NULL REFERENCES loan_products(id), ${member('farmer_id')}, ${member('bank_id')},
    amount bigint NOT NULL CHECK (amount > 0), months int NOT NULL CHECK (months > 0), rate double precision NOT NULL,
    purpose text NOT NULL, snapshot jsonb, note text, status text NOT NULL DEFAULT 'submitted', paid_out_on text,
    ${at('created_at')}, ${at('updated_at')}
  )`,
  `CREATE INDEX IF NOT EXISTS loans_farmer ON loans(farmer_id)`,
  `CREATE INDEX IF NOT EXISTS loans_bank ON loans(bank_id)`,
  `CREATE TABLE IF NOT EXISTS repayments (
    id bigserial PRIMARY KEY, loan_id text NOT NULL REFERENCES loans(id), amount bigint NOT NULL CHECK (amount > 0),
    day text NOT NULL, ${at('at')}
  )`,
  `CREATE INDEX IF NOT EXISTS repayments_loan ON repayments(loan_id)`,

  `CREATE TABLE IF NOT EXISTS projects (
    id text PRIMARY KEY, ${member('owner_id')}, title text NOT NULL, item text NOT NULL, state text NOT NULL,
    plan text NOT NULL, risks text NOT NULL, goal bigint NOT NULL CHECK (goal > 0), min_pledge bigint NOT NULL CHECK (min_pledge > 0),
    share_pct double precision NOT NULL, months int NOT NULL, status text NOT NULL DEFAULT 'review', status_note text,
    result text, ${at('created_at')}
  )`,
  `CREATE TABLE IF NOT EXISTS pledges (
    id text PRIMARY KEY, project_id text NOT NULL REFERENCES projects(id), ${member('investor_id')},
    amount bigint NOT NULL CHECK (amount > 0), status text NOT NULL DEFAULT 'pledged', ${at('created_at')}
  )`,
  `CREATE INDEX IF NOT EXISTS pledges_project ON pledges(project_id)`,
  `CREATE TABLE IF NOT EXISTS project_updates (
    id bigserial PRIMARY KEY, project_id text NOT NULL REFERENCES projects(id), text text NOT NULL, ${at('at')}
  )`,

  `CREATE TABLE IF NOT EXISTS programmes (
    id text PRIMARY KEY, ${member('owner_id')}, kind text NOT NULL, title text NOT NULL, details text NOT NULL,
    states jsonb NOT NULL, closes_on text, places int, status text NOT NULL DEFAULT 'open', ${at('created_at')}
  )`,
  `CREATE TABLE IF NOT EXISTS enrolments (
    id text PRIMARY KEY, programme_id text NOT NULL REFERENCES programmes(id), ${member('farmer_id')}, note text,
    status text NOT NULL DEFAULT 'applied', ${at('created_at')}, UNIQUE (programme_id, farmer_id)
  )`,
];
