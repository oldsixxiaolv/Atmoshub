import { AsyncLocalStorage } from "node:async_hooks";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
const localDataDir = process.env.ATMOS_DATA_DIR?.trim() || join(process.cwd(), ".pglite");
const migrationsDir = join(process.cwd(), "migrations");

type QueryFn = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

const cache = globalThis as unknown as {
  dbPool?: pg.Pool;
  dbLocal?: Promise<PGlite>;
  dbReady?: Promise<void>;
};

const txStore = new AsyncLocalStorage<QueryFn>();

function isBuilding() {
  return process.env.npm_lifecycle_event === "build" || process.env.NEXT_PHASE === "phase-production-build";
}

export function isUniqueViolation(error: unknown) {
  return Boolean(error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "23505");
}

async function localDb() {
  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  return cache.dbLocal;
}

async function runQuery<T>(text: string, params: unknown[]): Promise<T[]> {
  const txQuery = txStore.getStore();
  if (txQuery) return txQuery<T>(text, params);

  if (databaseUrl !== "") {
    cache.dbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await cache.dbPool.query(text, params)).rows as T[];
  }
  if (published && !isBuilding()) {
    throw new Error("DATABASE_URL is not set: declare the database in cursor-app.json and publish again");
  }
  return (await (await localDb()).query<T>(text, params)).rows;
}

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  return runQuery<T>(text, params);
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  await ensureReady();
  return query<T>(text, params);
}

export async function withDbTransaction<T>(fn: () => Promise<T>): Promise<T> {
  if (txStore.getStore()) return fn();

  if (databaseUrl !== "") {
    cache.dbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    const client = await cache.dbPool.connect();
    const txQuery: QueryFn = async (text, params = []) => (await client.query(text, params)).rows;
    try {
      await client.query("begin");
      const result = await txStore.run(txQuery, fn);
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  const db = await localDb();
  return db.transaction(async (tx) => {
    const txQuery: QueryFn = async (text, params = []) => (await tx.query(text, params)).rows as never;
    return txStore.run(txQuery, fn);
  });
}

export async function withTransaction<T>(fn: () => Promise<T>): Promise<T> {
  await ensureReady();
  return withDbTransaction(fn);
}

async function ensureReady() {
  cache.dbReady ??= (async () => {
    if (databaseUrl !== "") {
      cache.dbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
      await applyPgMigrations(cache.dbPool);
    } else {
      await localDb();
    }
    const { seedIfEmpty } = await import("./seed");
    await seedIfEmpty();
  })().catch((error: unknown) => {
    cache.dbReady = undefined;
    throw error;
  });
  await cache.dbReady;
}

async function migrationFiles() {
  return (await readdir(migrationsDir).catch(() => [])).filter((f) => f.endsWith(".sql")).sort();
}

async function applyPgMigrations(pool: pg.Pool) {
  const client = await pool.connect();
  try {
    await client.query("select pg_advisory_lock(7272741)");
    await client.query(
      "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
    );
    const done = new Set((await client.query<{ name: string }>("select name from schema_migrations")).rows.map((r) => r.name));
    const files = await migrationFiles();
    for (const file of files.filter((f) => !done.has(f))) {
      try {
        await client.query("begin");
        await client.query(await readFile(join(migrationsDir, file), "utf8"));
        await client.query("insert into schema_migrations (name) values ($1)", [file]);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    }
  } finally {
    await client.query("select pg_advisory_unlock(7272741)").catch(() => undefined);
    client.release();
  }
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite(localDataDir);
  try {
    await db.exec("create table if not exists schema_migrations (name text primary key)");
    const done = new Set(
      (await db.query<{ name: string }>("select name from schema_migrations")).rows.map((r) => r.name),
    );
    const files = await migrationFiles();
    for (const file of files.filter((f) => !done.has(f))) {
      const migration = await readFile(join(migrationsDir, file), "utf8");
      await db.transaction(async (tx) => {
        await tx.exec(migration);
        await tx.query("insert into schema_migrations (name) values ($1)", [file]);
      });
    }
    return db;
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
}
