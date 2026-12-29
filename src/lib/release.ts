export type ReleaseSection = { title: string; changes: string[] };
export type Release = {
  version: string;
  /** The day it was released, such as "2026-12-24". */
  date?: string;
  sections: ReleaseSection[];
};

/** What the sections of the changelog are called in the app. */
const TITLES: Record<string, string> = {
  "⚠ BREAKING CHANGES": "Changed",
  Features: "New",
  "Bug Fixes": "Fixed",
  "Performance Improvements": "Faster",
};

/** Reads what each version changed from the changelog that release-please writes. */
export function parseChangelog(changelog: string): Release[] {
  const releases: Release[] = [];
  for (const line of changelog.split("\n")) {
    const version = /^## \[?([^\]\s]+)/.exec(line)?.[1];
    const title = /^### (.+)/.exec(line)?.[1].trim();
    const change = /^\* (.+)/.exec(line)?.[1];
    const sections = releases.at(-1)?.sections;
    if (version) {
      const date = /\((\d{4}-\d{2}-\d{2})\)\s*$/.exec(line)?.[1];
      releases.push({ version, date, sections: [] });
    } else if (title) {
      sections?.push({ title: TITLES[title] ?? title, changes: [] });
    } else if (change) {
      sections?.at(-1)?.changes.push(toSentence(change));
    }
  }
  return releases.map((release) => ({
    ...release,
    sections: release.sections.filter(({ changes }) => changes.length > 0),
  }));
}

/** Leaves out the scope and the links to the pull request and the commit. */
function toSentence(change: string): string {
  const text = change
    .replace(/^\*\*[^*]+:\*\* /, "")
    .replace(/ \(\[.*$/, "")
    .trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function isNewer(version: string, than: string): boolean {
  const [a, b] = [version, than].map((text) => text.split(".").map(Number));
  const index = a.findIndex((part, index) => part !== b[index]);
  return index !== -1 && a[index] > b[index];
}

/** Says in a few words how much a version changed. */
export function summarize({ sections }: Release): string {
  const count = sections.reduce((sum, { changes }) => sum + changes.length, 0);
  return count === 1
    ? "One thing has changed."
    : `${count} things have changed.`;
}

export type Notice = "outdated" | "new";

/**
 * What to tell the user: that the server has a newer version than this tab, or that
 * this version is new to them.
 */
export function getNotice({
  running,
  latest,
  seen,
}: {
  running: string;
  latest: string;
  /** The last version whose news the user has seen, or null for none. */
  seen: string | null;
}): Notice | undefined {
  if (isNewer(latest, running)) {
    return "outdated";
  }
  return seen === null || isNewer(running, seen) ? "new" : undefined;
}
