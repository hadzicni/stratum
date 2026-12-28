import type { Release } from "@/lib/release";
import { version } from "@/lib/repository";
import { readReleases } from "@/lib/server/releases";

/** The version on the server and what it changed, which is fixed by the build. */
export function GET(): Response {
  const release: Release = readReleases().find(
    (release) => release.version === version,
  ) ?? { version, sections: [] };
  return Response.json(release, {
    // A cache in front of the server would hide the next version.
    headers: { "Cache-Control": "no-cache" },
  });
}
