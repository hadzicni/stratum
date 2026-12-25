import { spawn } from "node:child_process";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

// Serves the production build with an empty database of its own, so that these tests
// can run at the same time as the others, which delete everything in theirs.

const url = process.env.TEST_DATABASE_URL;
if (!url) {
  throw new Error("TEST_DATABASE_URL is not set. See .env.example.");
}
const own = new URL(url);
own.pathname += "_e2e";
const name = own.pathname.slice(1);

const client = new Client({ connectionString: url });
await client.connect();
await client.query(
  `drop database if exists ${client.escapeIdentifier(name)} with (force)`,
);
await client.query(`create database ${client.escapeIdentifier(name)}`);
await client.end();

const db = drizzle(own.href);
await migrate(db, { migrationsFolder: "drizzle" });
// Nearly every test registers its own user.
await db.execute("insert into server_settings (sign_up_open) values (true)");
await db.$client.end();

const server = spawn("node", ["node_modules/next/dist/bin/next", "start"], {
  stdio: "inherit",
  env: {
    ...process.env,
    DATABASE_URL: own.href,
    BETTER_AUTH_SECRET: "not-a-secret-only-used-by-the-test-suite",
  },
});
server.on("exit", (code) => process.exit(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => server.kill(signal));
}
