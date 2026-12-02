import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  conn: postgres.Sql | undefined;
  drizzleDb: PostgresJsDatabase<typeof schema> | undefined;
};

function initDb(): PostgresJsDatabase<typeof schema> {
  if (globalForDb.drizzleDb) return globalForDb.drizzleDb;

  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL environment variable is not set");
  }

  const isLocal = url.includes("localhost") || url.includes("127.0.0.1");
  const conn =
    globalForDb.conn ??
    postgres(url, {
      // Required for Supabase / PgBouncer transaction pooler compatibility
      prepare: false,
      ssl: isLocal ? false : "require",
      max: 10,
      idle_timeout: 20,
      connect_timeout: 15,
    });

  const instance = drizzle(conn, { schema });

  if (process.env.NODE_ENV !== "production") {
    globalForDb.conn = conn;
    globalForDb.drizzleDb = instance;
  }

  return instance;
}

export const db = new Proxy({} as PostgresJsDatabase<typeof schema>, {
  get(_target, prop, receiver) {
    const instance = initDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export type Database = PostgresJsDatabase<typeof schema>;
