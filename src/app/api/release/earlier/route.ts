import { isNewer, type Release } from "@/lib/release";
import { version } from "@/lib/repository";
import { readReleases } from "@/lib/server/releases";

/** What the versions before this one changed, the latest first. */
export function GET(): Response {
  const earlier = readReleases().filter((release) =>
    isNewer(version, release.version),
  );
  return Response.json(earlier satisfies Release[], {
    headers: { "Cache-Control": "no-cache" },
  });
}
