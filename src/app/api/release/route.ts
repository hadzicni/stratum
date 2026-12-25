import { readFileSync } from "node:fs";
import { join } from "node:path";

import { findReleaseDate, parseChangelog, type Release } from "@/lib/release";
import { version } from "@/lib/repository";

/** The version on the server and what it changed, which is fixed by the build. */
export function GET(): Response {
  const changelog = readFileSync(join(process.cwd(), "CHANGELOG.md"), "utf8");
  const sections = parseChangelog(changelog, version);
  const date = findReleaseDate(changelog, version);
  return Response.json({ version, date, sections } satisfies Release, {
    // A cache in front of the server would hide the next version.
    headers: { "Cache-Control": "no-cache" },
  });
}
