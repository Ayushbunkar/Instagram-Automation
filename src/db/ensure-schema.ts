import fs from "fs";
import path from "path";
import postgres from "postgres";

let schemaEnsured = false;

/**
 * Idempotently applies drizzle/0000_safe_namora.sql statements if tables do not exist yet.
 * Safe to call on a fresh PostgreSQL database (e.g., new Supabase project on Vercel).
 */
export async function ensureDatabaseSchema(): Promise<{ applied: number }> {
  if (schemaEnsured) return { applied: 0 };

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");

  const sqlPath = path.join(process.cwd(), "drizzle", "0000_safe_namora.sql");
  const rawSql = fs.readFileSync(sqlPath, "utf8");
  const statements = rawSql
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);

  const isLocal = url.includes("localhost") || url.includes("127.0.0.1");
  const client = postgres(url, {
    prepare: false,
    ssl: isLocal ? false : "require",
    max: 1,
  });

  let applied = 0;
  try {
    for (const stmt of statements) {
      try {
        await client.unsafe(stmt);
        applied += 1;
      } catch (err) {
        const code = (err as { code?: string })?.code;
        // Ignore already-exists errors (42P07 table, 42710 constraint/index, 42P06 schema)
        if (code === "42P07" || code === "42710" || code === "42P06") {
          continue;
        }
        throw err;
      }
    }
    schemaEnsured = true;
  } finally {
    await client.end();
  }

  return { applied };
}
