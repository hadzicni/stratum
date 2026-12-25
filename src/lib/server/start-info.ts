import { arch, availableParallelism, totalmem, type } from "node:os";

import { version as nextVersion } from "next/package.json";

import { getDb } from "@/db";

/** What the server runs on. */
export function getRuntimeInfo() {
  // A container may have less than the computer. Without a limit, this is 0 or huge.
  const memory = Math.min(
    totalmem(),
    process.constrainedMemory() || Number.POSITIVE_INFINITY,
  );
  return {
    startedAt: new Date(performance.timeOrigin),
    node: process.versions.node,
    next: nextVersion,
    system: `${type() === "Darwin" ? "macOS" : type()} ${arch()}`,
    resources: `${availableParallelism()} cores and ${(memory / 1024 ** 3).toFixed(1)} GB of memory`,
  };
}

/** How the database is doing. */
export async function getDatabaseInfo() {
  const client = await getDb().$client.connect();
  try {
    // Connected already, so this is only how long an answer takes.
    const start = performance.now();
    const { rows } = await client.query<{ version: string; size: string }>(
      `select current_setting('server_version') as version,
        pg_database_size(current_database()) as size`,
    );
    const duration = Math.ceil(performance.now() - start);
    const [{ version, size }] = rows;
    const { host, port, user, database } = client;
    return {
      // Some builds add their own name, such as "18.7 (Debian 18.7-1)".
      version: version.split(" ")[0],
      /** Never has the password. */
      address: `${user}@${host}:${port}/${database}`,
      size: `${(Number(size) / 1024 ** 2).toFixed(1)} MB`,
      duration: `${duration} ms`,
    };
  } finally {
    client.release();
  }
}

/** For the log of the server. */
export function describeRuntime(): string {
  const { node, next, system, resources } = getRuntimeInfo();
  return `Running on Node.js ${node} and Next.js ${next}, ${system} with ${resources}`;
}

/** For the log of the server. */
export async function describeDatabase(): Promise<string> {
  const { version, address, size, duration } = await getDatabaseInfo();
  return `Connected to PostgreSQL ${version} at ${address}, ${size}, answers in ${duration}`;
}
