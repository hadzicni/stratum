import { findSourceMap } from "node:module";
import { inspect, stripVTControlCharacters, styleText } from "node:util";

type Level = "INFO" | "WARN" | "ERROR";

/** What an error was thrown for. */
export type FailedRequest = { method: string; path: string };

const LEVELS = {
  debug: "INFO",
  log: "INFO",
  info: "INFO",
  warn: "WARN",
  error: "ERROR",
} as const satisfies Record<string, Level>;

/** What stands out in a terminal. */
const COLORS = { WARN: "yellow", ERROR: "red" } as const;

/** The settings of `next.config.ts`, which Next.js lists whenever development starts. */
const FEATURES =
  /^(- (Cache Components|Partial Prefetching) enabled|- Experiments \(|  [✓⨯·] )/;

const MAX_TEXT_LENGTH = 500;
const MAX_FRAMES = 5;
const MAX_PACKAGE_FRAMES = 2;
const MAX_CAUSES = 3;

/** How long an error waits for the request it belongs to, which Next.js tells later. */
const WAIT_MS = 100;

type QueryError = Error & { query: string; params: unknown[] };

/** Drizzle puts the whole query and its values into the message. */
const isQueryError = (error: Error): error is QueryError =>
  "query" in error && "params" in error;

const getCode = (error: Error): string | undefined =>
  "code" in error && typeof error.code === "string" ? error.code : undefined;

const toLine = (text: string): string => {
  const line = stripVTControlCharacters(text)
    // The signs that Next.js starts its lines with.
    .replace(/^\s*[⨯⚠▲✓○»]\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
  return line.length > MAX_TEXT_LENGTH
    ? `${line.slice(0, MAX_TEXT_LENGTH)}…`
    : line;
};

/** Says what went wrong, without the values that it went wrong with. */
function describeError(error: Error, depth = 0): string {
  const { cause } = error;
  if (isQueryError(error)) {
    return cause instanceof Error
      ? describeError(cause, depth)
      : "A query failed";
  }
  if (error instanceof AggregateError && !error.message && error.errors[0]) {
    return describeError(error.errors[0], depth);
  }
  const code = getCode(error);
  // PostgreSQL (class 22) and JSON.parse() quote what they could not read.
  const quotesValue = code?.startsWith("22") || error instanceof SyntaxError;
  const message = quotesValue
    ? error.message.replace(/"[\s\S]*"/, '"…"')
    : error.message;
  const text = toLine(message) || error.name;
  return [
    text,
    code && !text.includes(code) && ` (${code})`,
    cause instanceof Error &&
      depth < MAX_CAUSES &&
      `, caused by ${describeError(cause, depth + 1)}`,
  ]
    .filter(Boolean)
    .join("");
}

/** Where the code of a bundle comes from. Node.js only does this in production. */
function toSource(frame: string): string {
  const [, name = "", file, line, column] =
    /^at (?:async )?(?:(.+) \()?(.+?):(\d+):(\d+)\)?$/.exec(frame) ?? [];
  const entry = findSourceMap(file)?.findEntry(
    Number(line) - 1,
    Number(column) - 1,
  );
  return entry && "originalSource" in entry && entry.originalSource
    ? `at ${name} (${entry.originalSource}:${entry.originalLine + 1}:${entry.originalColumn + 1})`
    : frame;
}

/** Such as "at listTasks (src/db/tasks/tasks.ts:26:4)". */
function shortenFrame(frame: string): string {
  const [, name = "", place] =
    /^at (?:async )?(?:(.*) \()?(.+?)\)?$/.exec(frame) ?? [];
  const root = `${process.cwd()}/`;
  const path = place
    .replace(/^(?:file:\/\/|turbopack:\/\/\/\[project\]\/|(?:\.\.\/)+)/, "")
    .replaceAll("%40", "@")
    .replaceAll("%2B", "+");
  const short = (path.startsWith(root) ? path.slice(root.length) : path)
    // Of a package, only its name and the file matter.
    .replace(/^.*node_modules\/\.pnpm\/(.[^@]*)@.*\//, "$1/");
  return name && name !== "<anonymous>"
    ? `at ${name} (${short})`
    : `at ${short}`;
}

/** Where an error comes from: the code of the app, or a package if it was not there. */
export function getFrames({
  stack = "",
  message,
}: Pick<Error, "stack" | "message">): string[] {
  // The stack starts with the message, which may look like a part of it.
  const start = stack.indexOf(message);
  if (start < 0) {
    return [];
  }
  const frames = stack
    .slice(start + message.length)
    .split("\n")
    .map((line) => line.trim())
    .filter(
      (line) => /^at .+:\d+:\d+\)?$/.test(line) && !line.includes("node:"),
    )
    .map(toSource);
  const own = frames.filter(
    (line) => !/node_modules\/|webpack:\/\/next\//.test(line),
  );
  return (
    own.length > 0
      ? own.slice(0, MAX_FRAMES)
      : frames.slice(0, MAX_PACKAGE_FRAMES)
  ).map(shortenFrame);
}

/** Texts and numbers as they are. Anything else may hold what the user wrote. */
function describeValue(value: unknown): string {
  if (typeof value === "string") {
    // The message of an error from Drizzle, printed without the error.
    return value.replace(/Failed query: [\s\S]*/, "A query failed");
  }
  return typeof value === "object" && process.env.NODE_ENV === "production"
    ? ""
    : inspect(value, { breakLength: Infinity });
}

/** One line for each thing that happened, and below an error where it comes from. */
export function formatLog(
  level: Level,
  values: unknown[],
  request?: FailedRequest,
): string {
  const error = values.find((value) => value instanceof Error);
  const text = toLine(
    values
      .filter((value) => value !== error && value !== error?.name)
      .map(describeValue)
      .join(" "),
  ).replace(/[\s:]+$/, "");
  const digest =
    error && "digest" in error && error.digest && `reference ${error.digest}`;
  const parts = [
    // The rest of the address may hold what the user searched for.
    request && `${request.method} ${request.path.split("?")[0]}`,
    text,
    error && [describeError(error), digest].filter(Boolean).join(", "),
  ].filter(Boolean);
  if (parts.length === 0) {
    return "";
  }
  return [
    `${level.padEnd(5)} ${parts.join(": ")}`,
    ...(error ? getFrames(error) : []).map((frame) => `        ${frame}`),
  ].join("\n");
}

/**
 * While developing, Next.js writes a line for each request past the console, with a space
 * in front, and what belongs to the request below it.
 */
export const alignRequest = (text: string): string =>
  text
    .replace(/^ (?=[A-Z]+ \/)/, `${"INFO".padEnd(5)} `)
    .replace(/^ {1,2}(?=[│└])/, " ".repeat(6));

type Held = { print: (request?: FailedRequest) => void };

// Shared, because the development server loads this module again after a change.
const state = ((globalThis as { stratumLog?: unknown }).stratumLog ??= {
  installed: false,
  held: new Map(),
  seen: new WeakSet(),
}) as { installed: boolean; held: Map<Error, Held>; seen: WeakSet<Error> };

function write(level: Level, values: unknown[], request?: FailedRequest): void {
  const [first] = values;
  if (
    typeof first === "string" &&
    FEATURES.test(stripVTControlCharacters(first))
  ) {
    return;
  }
  const text = formatLog(level, values, request);
  if (!text) {
    return;
  }
  const stream = level === "INFO" ? process.stdout : process.stderr;
  // Without a terminal, such as in the container, this leaves the text as it is.
  const colored =
    level === "INFO"
      ? text
      : text.replace(level, styleText(COLORS[level], level, { stream }));
  stream.write(`${colored}\n`);
}

/**
 * Lets everything that the server prints look the same, also what comes from Next.js and
 * Better Auth. An error waits a moment for `logRequestError()`, and is printed only once.
 */
export function installLog(): void {
  if (state.installed) {
    return;
  }
  state.installed = true;
  // For the places in the code that an error comes from.
  process.setSourceMapsEnabled(true);
  for (const [method, level] of Object.entries(LEVELS)) {
    console[method as keyof typeof LEVELS] = (...values: unknown[]) => {
      const error = values.find((value) => value instanceof Error);
      if (!error) {
        write(level, values);
      } else if (!state.seen.has(error)) {
        state.seen.add(error);
        const print = (request?: FailedRequest) => {
          clearTimeout(timer);
          state.held.delete(error);
          write(level, values, request);
        };
        const timer = setTimeout(print, WAIT_MS);
        state.held.set(error, { print });
      }
    };
  }
  if (process.env.NODE_ENV === "development") {
    const { stdout } = process;
    const write = stdout.write.bind(stdout) as (...args: unknown[]) => boolean;
    stdout.write = (text: unknown, ...rest: unknown[]) =>
      write(typeof text === "string" ? alignRequest(text) : text, ...rest);
  }
  process.on("exit", () => state.held.forEach(({ print }) => print()));
}

/** Prints an error together with the request that failed. */
export function logRequestError(error: unknown, request: FailedRequest): void {
  if (!(error instanceof Error)) {
    write("ERROR", [error], request);
  } else if (state.held.has(error)) {
    state.held.get(error)!.print(request);
  } else if (!state.seen.has(error)) {
    state.seen.add(error);
    write("ERROR", [error], request);
  }
}
