import "server-only";
import path from "node:path";
import { mkdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";

/**
 * Local development database: PGlite is real Postgres compiled to WASM,
 * stored in DATA_DIR/pg. To move to a hosted Postgres (Neon, Supabase),
 * replace this file with a `drizzle-orm/node-postgres` (or neon) client;
 * the schema and queries stay the same.
 */

function createDb(client: PGlite) {
  return drizzle({ client, schema });
}

export type Db = ReturnType<typeof createDb>;

// Kept on globalThis so dev hot reloads and separate route bundles share
// one connection; two PGlite instances on the same folder would corrupt it.
const globalForDb = globalThis as unknown as { __threadshotDb?: Promise<Db>; __threadshotPg?: PGlite };

export function dataDir() {
  return path.resolve(/*turbopackIgnore: true*/ process.env.DATA_DIR ?? ".data");
}

async function init(): Promise<Db> {
  const dir = path.join(dataDir(), "pg");
  await mkdir(dir, { recursive: true });
  const client = new PGlite(dir);
  globalForDb.__threadshotPg = client;
  const db = createDb(client);
  await migrate(db, { migrationsFolder: path.resolve(/*turbopackIgnore: true*/ "drizzle") });
  return db;
}

/** Returns the database, creating it and applying migrations on first use. */
export function getDb(): Promise<Db> {
  if (!globalForDb.__threadshotDb) {
    globalForDb.__threadshotDb = init().catch((err) => {
      globalForDb.__threadshotDb = undefined;
      throw err;
    });
  }
  return globalForDb.__threadshotDb;
}

/** The PGlite instance behind the database, for backups (dumpDataDir). */
export async function getPglite(): Promise<PGlite> {
  await getDb();
  return globalForDb.__threadshotPg!;
}

export { schema };
