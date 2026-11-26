// Creates (or rotates the password of) the two login roles and writes their connection URLs to gitignored
// files. Nothing secret is printed.
//   node --env-file=.env.local scripts/db-roles.mjs
//
//   ssc_web_app (member of ssc_web) -> SSC_WEB_DATABASE_URL in .env.local  (website; copy to Vercel env)
//   ssc_ax_app  (member of ssc_ax)  -> SSC_RESERVE_DB_URL  in .env.ax.local (AX server secrets.sops.env)
//
// Supabase's pooler expects "<role>.<project-ref>" as the user name; the suffix is copied from DATABASE_URL.

import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

const root = process.env.SSC_ENV_DIR ?? path.join(import.meta.dirname, "..");   // override only for tests
const ownerUrl = process.env.DATABASE_URL;
if (!ownerUrl) {
  console.error("DATABASE_URL is not set (owner connection)");
  process.exit(1);
}

function urlFor(role, password) {
  const url = new URL(ownerUrl);
  const suffix = decodeURIComponent(url.username).includes(".") ? decodeURIComponent(url.username).slice(decodeURIComponent(url.username).indexOf(".")) : "";
  url.username = encodeURIComponent(role + suffix);
  url.password = encodeURIComponent(password);
  return url.toString();
}

async function setEnv(file, key, value) {
  const target = path.join(root, file);
  let text = "";
  try { text = await readFile(target, "utf8"); } catch { /* new file */ }
  const line = `${key}=${value}`;
  const lines = text.split(/\r?\n/).filter((l) => l !== "" && !l.startsWith(`${key}=`));
  lines.push(line);
  await writeFile(target, lines.join("\n") + "\n", { mode: 0o600 });
}

const sql = postgres(ownerUrl, { prepare: false, max: 1, onnotice: () => {} });
try {
  for (const [login, group, file, key] of [
    ["ssc_web_app", "ssc_web", ".env.local", "SSC_WEB_DATABASE_URL"],
    ["ssc_ax_app", "ssc_ax", ".env.ax.local", "SSC_RESERVE_DB_URL"],
  ]) {
    const password = randomBytes(24).toString("base64url");
    const [{ exists }] = await sql`select exists (select 1 from pg_roles where rolname = ${login}) as exists`;
    if (exists) {
      await sql.unsafe(`alter role ${login} with login password '${password}'`);
    } else {
      await sql.unsafe(`create role ${login} with login password '${password}' in role ${group}`);
    }
    await sql.unsafe(`alter role ${login} set search_path = ssc, pg_temp`);
    await setEnv(file, key, urlFor(login, password));
    console.log(`${login}: ${exists ? "password rotated" : "created"} -> ${key} in ${file}`);
  }
} finally {
  await sql.end();
}
