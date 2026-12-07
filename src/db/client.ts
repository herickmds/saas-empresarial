import { mkdirSync } from "node:fs";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";
import { seedIfEmpty } from "./seed";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const migrationsFolder = path.join(process.cwd(), "drizzle");

type Cache = { db?: Promise<Db> };
const globalCache = globalThis as unknown as { __saasDb?: Cache };
const cache: Cache = (globalCache.__saasDb ??= {});

/**
 * Banco da aplicação.
 * - Com DATABASE_URL (produção, Neon): Postgres via postgres.js. As migrações rodam no build.
 * - Sem DATABASE_URL (desenvolvimento): PGlite, um Postgres embutido gravado em .data/,
 *   migrado e populado com dados de demonstração na primeira conexão.
 */
/** URL do Postgres. A integração Neon da Vercel publica POSTGRES_URL; DATABASE_URL tem prioridade. */
export function databaseUrl(): string | undefined {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || undefined;
}

export function getDb(): Promise<Db> {
  if (!cache.db) {
    const url = databaseUrl();
    const connecting = url ? connectPostgres(url) : connectPglite();
    // Uma falha de conexão não fica em cache: a próxima requisição tenta de novo.
    connecting.catch(() => {
      if (cache.db === connecting) cache.db = undefined;
    });
    cache.db = connecting;
  }
  return cache.db;
}

async function connectPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  // prepare: false é exigido pelo pooler do Neon (PgBouncer em modo transação).
  const client = postgres(url, { prepare: false, max: 5 });
  return drizzle(client, { schema }) as unknown as Db;
}

async function connectPglite(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dataDir = path.join(process.cwd(), ".data", "pglite");
  mkdirSync(dataDir, { recursive: true });
  const client = new PGlite(dataDir);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });
  await seedIfEmpty(db as unknown as Db);
  return db as unknown as Db;
}

/** Banco em memória para testes: migrado e vazio. */
export async function createTestDb(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder });
  return db as unknown as Db;
}
