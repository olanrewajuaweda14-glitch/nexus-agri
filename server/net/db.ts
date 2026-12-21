/**
 * The network's shared database. Postgres when DATABASE_URL is set (Neon,
 * Supabase, Vercel Postgres, your own). With no DATABASE_URL a development
 * server uses PGlite, the same Postgres compiled to run inside Node, with its
 * files in .data/ (or in memory when NETWORK_DB=memory, for tests).
 */
import { SCHEMA } from './schema.js';

export type Row = Record<string, any>;
export interface Q {
  query: (sql: string, params?: unknown[]) => Promise<Row[]>;
}
export interface Db extends Q {
  tx: <T>(fn: (q: Q) => Promise<T>) => Promise<T>;
  /** Local development database: demo accounts are allowed here and nowhere else. */
  demo: boolean;
  close: () => Promise<void>;
}

export class NetworkOff extends Error {}

const hosted = () => !!process.env.VERCEL || process.env.NODE_ENV === 'production' || !!process.argv[1]?.endsWith('server.cjs');

async function openPostgres(url: string): Promise<Db> {
  const { default: pg } = await import('pg');
  // bigint (money in naira, counts) as numbers: all far below 2^53.
  pg.types.setTypeParser(20, Number);
  const pool = new pg.Pool({ connectionString: url, max: process.env.VERCEL ? 3 : 10, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
  pool.on('error', (e) => console.error('Database connection lost:', e.message));
  return {
    demo: false,
    query: async (sql, params) => (await pool.query(sql, params as unknown[])).rows,
    tx: async (fn) => {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const out = await fn({ query: async (sql, params) => (await c.query(sql, params as unknown[])).rows });
        await c.query('COMMIT');
        return out;
      } catch (e) {
        await c.query('ROLLBACK').catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
    close: () => pool.end(),
  };
}

async function openLocal(memory: boolean): Promise<Db> {
  // Named through a variable so Vercel's bundler leaves this development-only package out.
  const name = '@electric-sql/pglite';
  const { PGlite } = (await import(/* @vite-ignore */ name)) as typeof import('@electric-sql/pglite');
  if (!memory) (await import('node:fs')).mkdirSync('.data', { recursive: true });
  const lite = await PGlite.create({ dataDir: memory ? undefined : '.data/agromoni', parsers: { 20: Number } });
  return {
    demo: true,
    query: async (sql, params) => (await lite.query<Row>(sql, params as any[])).rows,
    tx: (fn) => lite.transaction((t) => fn({ query: async (sql, params) => (await t.query<Row>(sql, params as any[])).rows })) as Promise<any>,
    close: () => lite.close(),
  };
}

/** Creates missing tables. Safe to run on every start, and from two servers at once. */
async function migrate(db: Db) {
  await db.tx(async (q) => {
    await q.query('SELECT pg_advisory_xact_lock(72616)');
    for (const statement of SCHEMA) await q.query(statement);
  });
}

export async function openDb(opts: { memory?: boolean } = {}): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (!opts.memory && !url && hosted()) throw new NetworkOff();
  const db = url && !opts.memory ? await openPostgres(url) : await openLocal(opts.memory ?? process.env.NETWORK_DB === 'memory');
  await migrate(db);
  return db;
}

let opening: Promise<Db> | null = null;
export function getDb(): Promise<Db> {
  opening ??= openDb()
    .then(async (db) => {
      if (db.demo) await (await import('./demo.js')).seedDemo(db);
      return db;
    })
    .catch((e) => {
      opening = null; // Try again on the next request.
      throw e;
    });
  return opening;
}
