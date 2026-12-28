import { readFileSync } from "node:fs";
import { join } from "node:path";

import { parseChangelog, type Release } from "@/lib/release";

/** All versions in the changelog, the latest first. */
export const readReleases = (): Release[] =>
  parseChangelog(readFileSync(join(process.cwd(), "CHANGELOG.md"), "utf8"));
