import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error("TEST_DATABASE_URL is not set. See .env.example.");
  }
  // The tests delete all tasks, so refuse to run against any other database.
  if (!new URL(url).pathname.endsWith("_test")) {
    throw new Error('The TEST_DATABASE_URL database name must end in "_test".');
  }
  const db = drizzle(url);
  try {
    await migrate(db, { migrationsFolder: "./drizzle" });
  } finally {
    await db.$client.end();
  }
}
