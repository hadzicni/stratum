import { describe, expect, it } from "vitest";

import { describeDatabase, describeRuntime } from "@/lib/server/start-info";

describe("describeRuntime", () => {
  it("says the versions and what the computer has", () => {
    expect(describeRuntime()).toMatch(
      /^Running on Node\.js \d+\.\d+\.\d+ and Next\.js \d+\.\d+\.\d+\S*, \S+ \S+ with \d+ cores and \d+\.\d GB of memory$/,
    );
  });
});

describe("describeDatabase", () => {
  it("says where the database is, without the password", async () => {
    const { username, password, hostname, port, pathname } = new URL(
      process.env.DATABASE_URL!,
    );
    const text = await describeDatabase();
    expect(text).toContain(`at ${username}@${hostname}:${port}${pathname}, `);
    expect(text).toMatch(
      /^Connected to PostgreSQL \d+\.\d+ at \S+, \d+\.\d MB, answers in \d+ ms$/,
    );
    expect(text).not.toContain(`:${password}@`);
  });
});
