import "server-only";
import { Pool, type PoolClient } from "pg";
import { attachDatabasePool } from "@vercel/functions";
import { cocktails } from "./cocktails";
import { SCHEMA_SQL } from "./schema";

/** True once a Postgres database (Neon from the Vercel Marketplace) is connected. */
export const isDatabaseConfigured = () => Boolean(process.env.DATABASE_URL);

let pool: Pool | null = null;
let ready: Promise<void> | null = null;

function getPool() {
  if (!pool) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 5_000 });
    // Lets Vercel close idle connections before a server instance is suspended.
    attachDatabasePool(pool);
  }
  return pool;
}

/** Creates the tables, and the first time only, copies today's menu from lib/cocktails.ts into them. */
async function prepare(client: PoolClient) {
  await client.query("begin");
  try {
    // If several server instances start at once, only one sets things up.
    await client.query("select pg_advisory_xact_lock(hashtext('ace-drinks-schema'))");
    await client.query(SCHEMA_SQL);
    const { rows } = await client.query<{ n: number }>("select count(*)::int as n from drinks");
    if (rows[0].n === 0) {
      for (const c of cocktails) {
        const data = { name: c.name, ingredients: c.ingredients, instructions: c.instructions, glassware: c.glassware ?? "", garnish: c.garnish ?? "" };
        const { rows: inserted } = await client.query<{ id: string }>(
          `insert into drinks (name, ingredients, instructions, glassware, garnish, updated_by)
           values ($1, $2, $3, $4, $5, 'Menu import') returning id`,
          [data.name, data.ingredients, data.instructions, data.glassware, data.garnish],
        );
        await client.query(
          `insert into drink_versions (drink_id, version, action, data, retired, edited_by) values ($1, 1, 'imported', $2, false, 'Menu import')`,
          [inserted[0].id, JSON.stringify(data)],
        );
      }
    }
    await client.query("commit");
  } catch (err) {
    await client.query("rollback");
    throw err;
  }
}

/** Runs `fn` with a pooled connection, after making sure the tables exist. */
export async function withDb<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    ready ??= prepare(client).catch((err) => {
      ready = null;
      throw err;
    });
    await ready;
    return await fn(client);
  } finally {
    client.release();
  }
}

/** Runs `fn` inside a transaction: either every change in it is saved, or none is. */
export function transaction<T>(fn: (client: PoolClient) => Promise<T>) {
  return withDb(async (client) => {
    await client.query("begin");
    try {
      const result = await fn(client);
      await client.query("commit");
      return result;
    } catch (err) {
      await client.query("rollback");
      throw err;
    }
  });
}
