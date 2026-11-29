// Applies db/migrations/*.sql in order, once each, as the database owner.
//   node --env-file=.env.local scripts/db-migrate.mjs            (uses DATABASE_URL)
//   DATABASE_URL=... node scripts/db-migrate.mjs
// Each file runs in its own transaction; applied names are kept in ssc.schema_migrations.

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

export async function migrate(url, { dir = path.join(import.meta.dirname, "..", "db", "migrations"), log = console.log } = {}) {
  const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
  try {
    await sql`create schema if not exists ssc`;
    await sql`create table if not exists ssc.schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
    await sql`revoke all on ssc.schema_migrations from public`;
    const applied = new Set((await sql`select name from ssc.schema_migrations`).map((r) => r.name));
    const files = (await readdir(dir)).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort();
    for (const file of files) {
      if (applied.has(file)) continue;
      const body = await readFile(path.join(dir, file), "utf8");
      await sql.begin(async (tx) => {
        await tx.unsafe(body);
        await tx`insert into ssc.schema_migrations (name) values (${file})`;
      });
      log(`applied ${file}`);
    }
    return files;
  } finally {
    await sql.end();
  }
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set (owner connection)");
    process.exit(1);
  }
  await migrate(url);
  console.log("migrations up to date");
}
