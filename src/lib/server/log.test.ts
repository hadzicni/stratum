import { execFileSync } from "node:child_process";

import { DrizzleQueryError } from "drizzle-orm/errors";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  alignRequest,
  formatLog,
  getFrames,
  installLog,
  logRequestError,
} from "@/lib/server/log";

const SECRET = "what the user wrote";

/** As PostgreSQL reports it. */
const toDatabaseError = (message: string, code: string) =>
  Object.assign(new Error(message), {
    code,
    detail: `Failing row contains (${SECRET}).`,
  });

const getFirstLine = (text: string) => text.split("\n")[0];

describe("formatLog", () => {
  it("has one line for each thing that happened", () => {
    expect(formatLog("INFO", ["Stratum is ready"])).toBe(
      "INFO  Stratum is ready",
    );
    expect(formatLog("WARN", ["Several\n  lines", 3])).toBe(
      "WARN  Several lines 3",
    );
  });

  it("leaves out empty lines, and the colors and signs of Next.js", () => {
    expect(formatLog("INFO", [""])).toBe("");
    expect(
      formatLog("INFO", [" \u001b[32m\u001b[1m✓\u001b[22m\u001b[39m Done"]),
    ).toBe("INFO  Done");
  });

  it("says which request failed, without what was searched for", () => {
    const error = Object.assign(new Error("Broken"), { digest: "42" });
    const request = { method: "GET", path: `/api/search?q=${SECRET}` };
    expect(getFirstLine(formatLog("ERROR", ["⨯", error], request))).toBe(
      "ERROR GET /api/search: Broken, reference 42",
    );
  });

  it("says why a query failed, without its values", () => {
    const text = formatLog("ERROR", [
      "Auth: Error",
      new DrizzleQueryError(
        "insert into tasks (title) values ($1)",
        // Looks like a part of the stack.
        [`${SECRET}\n    at ${SECRET} (a.ts:1:1)`],
        toDatabaseError('relation "tasks" does not exist', "42P01"),
      ),
    ]);
    expect(getFirstLine(text)).toBe(
      'ERROR Auth: Error: relation "tasks" does not exist (42P01)',
    );
    expect(text).toContain("src/lib/server/log.test.ts:");
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain("insert into");
  });

  it("leaves out a value that could not be read", () => {
    const uuid = toDatabaseError(
      `invalid input syntax for type uuid: "${SECRET}"`,
      "22P02",
    );
    expect(getFirstLine(formatLog("ERROR", [uuid]))).toBe(
      'ERROR invalid input syntax for type uuid: "…" (22P02)',
    );
    let error: unknown;
    try {
      JSON.parse(SECRET);
    } catch (thrown) {
      error = thrown;
    }
    expect(formatLog("ERROR", [error])).not.toContain("user");
  });

  it("leaves out the values of a query whose message is only a text", () => {
    expect(
      formatLog("ERROR", [`Auth: Failed query: select $1\nparams: ${SECRET}`]),
    ).toBe("ERROR Auth: A query failed");
  });

  it("names the cause, also of an outage on every address", () => {
    const refused = Object.assign(new Error("connect ECONNREFUSED ::1:5432"), {
      code: "ECONNREFUSED",
    });
    const error = new Error("No session", {
      cause: new DrizzleQueryError(
        "select 1",
        [],
        new AggregateError([refused]),
      ),
    });
    expect(getFirstLine(formatLog("ERROR", [error]))).toBe(
      "ERROR No session, caused by connect ECONNREFUSED ::1:5432",
    );
  });

  it("only shows objects while developing", () => {
    const values = ["Saved", { title: SECRET }];
    expect(formatLog("INFO", values)).toContain(SECRET);
    vi.stubEnv("NODE_ENV", "production");
    expect(formatLog("INFO", values)).toBe("INFO  Saved");
    vi.unstubAllEnvs();
  });
});

describe("getFrames", () => {
  const message = "Broken";
  const packageFrames = [
    "    at o.queryWithCache (../../node_modules/.pnpm/drizzle-orm%400.45.4_%40opentelemetry%2Bapi%401.9.1/node_modules/src/pg-core/session.ts:73:11)",
    "    at async <anonymous> (../../node_modules/.pnpm/%40better-auth%2Bcore%401.7.31/node_modules/%40better-auth/core/dist/index.mjs:15:9)",
    "    at Module.handle (webpack://next/src/server/route-module.ts:9:26)",
    "    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)",
  ];

  it("shows the code of the app", () => {
    // As in the container.
    vi.spyOn(process, "cwd").mockReturnValue("/app");
    const stack = [
      `Error: ${message}`,
      ...packageFrames,
      "    at async Promise.all (index 0)",
      "    at async <anonymous> (../../../src/app/api/search/route.ts:37:26)",
      "    at async listTasks (file:///app/src/db/tasks/tasks.ts:26:4)",
      "    at /app/.next/server/chunks/a.js:8:15",
    ].join("\n");
    expect(getFrames({ message, stack })).toEqual([
      "at src/app/api/search/route.ts:37:26",
      "at listTasks (src/db/tasks/tasks.ts:26:4)",
      "at .next/server/chunks/a.js:8:15",
    ]);
    vi.restoreAllMocks();
  });

  it("names the packages if the app was not there", () => {
    const stack = [`Error: ${message}`, ...packageFrames].join("\n");
    expect(getFrames({ message, stack })).toEqual([
      "at o.queryWithCache (drizzle-orm/session.ts:73:11)",
      "at @better-auth+core/index.mjs:15:9",
    ]);
  });

  it("shows nothing if it cannot tell the message from the rest", () => {
    expect(
      getFrames({ message, stack: "Error: Other\n    at a.ts:1:1" }),
    ).toEqual([]);
  });
});

describe("quiet-start.mjs", () => {
  it("only leaves out what Next.js prints when it starts", () => {
    const lines = [
      "\u001b[1m▲ Next.js 16.5.3\u001b[22m",
      "- Local:         http://localhost:3000",
      "- Network:       http://0.0.0.0:3000",
      "- Environments: .env",
      "✓ Ready in 0ms",
      "✓ Running next.config took 0.5ms",
      "- Localized",
      "Ready for more",
    ];
    const output = execFileSync(
      process.execPath,
      [
        "--import",
        "./scripts/quiet-start.mjs",
        "--eval",
        `${JSON.stringify(lines)}.forEach((line) => console.log(line)); console.log(1);`,
      ],
      { encoding: "utf8", env: { ...process.env, FORCE_COLOR: "0" } },
    );
    expect(output).toBe("- Localized\nReady for more\n1\n");
  });
});

describe("alignRequest", () => {
  it("puts a request and what belongs to it below the other lines", () => {
    expect(alignRequest(" GET /login 200 in 18ms\n")).toBe(
      "INFO  GET /login 200 in 18ms\n",
    );
    expect(alignRequest("  └─ ƒ addTask() in 5ms\n")).toBe(
      "      └─ ƒ addTask() in 5ms\n",
    );
    expect(alignRequest(" │ GET https://example.com\n")).toBe(
      "      │ GET https://example.com\n",
    );
  });

  it("leaves everything else as it is", () => {
    for (const text of [
      "INFO  Stratum is ready\n",
      "        at src/db/tasks/tasks.ts:26:4\n",
      " Something else\n",
    ]) {
      expect(alignRequest(text)).toBe(text);
    }
  });
});

describe("installLog", () => {
  const original = { ...console };

  afterEach(() => {
    Object.assign(console, original);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("prints an error once, with its request if that is known", () => {
    vi.useFakeTimers();
    const printed: string[] = [];
    for (const stream of [process.stdout, process.stderr]) {
      vi.spyOn(stream, "write").mockImplementation((text) => {
        printed.push(getFirstLine(String(text)));
        return true;
      });
    }
    installLog();

    const known = new Error("Known");
    console.error(known);
    logRequestError(known, { method: "POST", path: "/board" });
    console.error("# SERVER_ERROR: ", known);

    console.error(new Error("Unknown"));
    vi.runAllTimers();
    logRequestError(new Error("Not printed by Next.js"), {
      method: "GET",
      path: "/week",
    });
    // What Next.js lists when development starts.
    console.log("- Cache Components enabled");
    console.log("- Experiments (use with caution):");
    console.log("  \u001b[1m✓\u001b[22m serverSourceMaps");
    console.log("  ? unknown (invalid experimental key)");
    console.log("Still here");

    expect(printed).toEqual([
      "ERROR POST /board: Known",
      "ERROR Unknown",
      "ERROR GET /week: Not printed by Next.js",
      "INFO  ? unknown (invalid experimental key)",
      "INFO  Still here",
    ]);
  });
});
