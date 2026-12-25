import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";

import { getDb } from "@/db";
import { describeDatabase } from "@/lib/server/start-info";

/** How many migrations the database has, which is none before the first one. */
async function countMigrations(): Promise<number> {
  const table = sql`drizzle.__drizzle_migrations`;
  const { rows: found } = await getDb().execute<{ exists: boolean }>(
    sql`select to_regclass('drizzle.__drizzle_migrations') is not null as exists`,
  );
  return found[0].exists ? getDb().$count(table) : 0;
}

/**
 * Says which database it is and applies pending migrations from the drizzle folder in the working directory.
 * Exits on failure, because Next.js would keep running without serving requests
 * and the container would not be restarted.
 */
export async function runMigrations(): Promise<void> {
  try {
    console.info(await describeDatabase());
    const before = await countMigrations();
    await migrate(getDb(), { migrationsFolder: "drizzle" });
    const applied = (await countMigrations()) - before;
    console.info(
      `Database is up to date, applied ${applied} ${applied === 1 ? "migration" : "migrations"}`,
    );
  } catch (error) {
    console.error("The database is not ready", error);
    process.exit(1);
  }
}
