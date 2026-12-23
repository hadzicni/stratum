import { migrate } from "drizzle-orm/node-postgres/migrator";

import { getDb } from "@/db";

/**
 * Applies pending migrations from the drizzle folder in the working directory.
 * Exits on failure, because Next.js would keep running without serving requests
 * and the container would not be restarted.
 */
export async function runMigrations(): Promise<void> {
  try {
    await migrate(getDb(), { migrationsFolder: "drizzle" });
    console.log("Database migrations are up to date.");
  } catch (error) {
    console.error("Database migrations failed.", error);
    process.exit(1);
  }
}
