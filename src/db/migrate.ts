/**
 * Aplica as migrações versionadas (pasta drizzle/) e popula os dados de demonstração se o banco estiver vazio.
 * Roda no build da Vercel antes do `next build`. Sem DATABASE_URL, não faz nada:
 * em desenvolvimento o PGlite é migrado na primeira conexão.
 */
import path from "node:path";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import * as schema from "./schema";
import { seedIfEmpty } from "./seed";
import type { Db } from "./client";

async function main() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) {
    console.log("DATABASE_URL/POSTGRES_URL ausente: migrações ignoradas (desenvolvimento usa PGlite).");
    return;
  }
  const client = postgres(url, { prepare: false, max: 1 });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  const seeded = await seedIfEmpty(db as unknown as Db);
  console.log(seeded ? "Migrações aplicadas e dados de demonstração criados." : "Migrações aplicadas.");
  await client.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
