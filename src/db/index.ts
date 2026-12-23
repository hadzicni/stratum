import { drizzle } from "drizzle-orm/node-postgres";

type Db = ReturnType<typeof drizzle>;

// Reused across hot reloads in development to avoid leaking connection pools.
const globalForDb = globalThis as { stratumDb?: Db };

// Created on first use because `next build` loads this module without a database.
export function getDb(): Db {
  if (!globalForDb.stratumDb) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL is not set. See .env.example.");
    }
    const db = drizzle(url);
    // Without a listener, a lost idle connection is an uncaught exception.
    db.$client.on("error", (error) => {
      console.error("Lost an idle database connection:", error.message);
    });
    globalForDb.stratumDb = db;
  }
  return globalForDb.stratumDb;
}
