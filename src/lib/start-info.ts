import { arch, availableParallelism, totalmem, type } from "node:os";

import { sql } from "drizzle-orm";
import { version as nextVersion } from "next/package.json";

import { getDb } from "@/db";

/** What the server runs on, for its log. */
export function describeRuntime(): string {
  const system = type() === "Darwin" ? "macOS" : type();
  // A container may have less than the computer. Without a limit, this is 0 or huge.
  const memory = Math.min(
    totalmem(),
    process.constrainedMemory() || Number.POSITIVE_INFINITY,
  );
  return (
    `Running on Node.js ${process.versions.node} and Next.js ${nextVersion}, ` +
    `${system} ${arch()} with ${availableParallelism()} cores and ` +
    `${(memory / 1024 ** 3).toFixed(1)} GB of memory`
  );
}

/** Which database the server uses, for its log. Never says the password. */
export async function describeDatabase(): Promise<string> {
  const client = await getDb().$client.connect();
  const { host, port, user, database } = client;
  client.release();
  // Connected already, so this is only how long an answer takes.
  const start = performance.now();
  const { rows } = await getDb().execute<{ version: string; size: string }>(
    sql`select current_setting('server_version') as version,
      pg_database_size(current_database()) as size`,
  );
  const duration = Math.ceil(performance.now() - start);
  const [{ version, size }] = rows;
  return (
    // Some builds add their own name, such as "18.7 (Debian 18.7-1)".
    `Connected to PostgreSQL ${version.split(" ")[0]} at ` +
    `${user}@${host}:${port}/${database}, ` +
    `${(Number(size) / 1024 ** 2).toFixed(1)} MB, answers in ${duration} ms`
  );
}
