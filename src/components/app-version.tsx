import { getReleaseHref, version } from "@/lib/repository";

/** Shows the running version and links to its release notes. */
export function AppVersion() {
  return (
    <a
      href={getReleaseHref(version)}
      target="_blank"
      rel="noreferrer"
      aria-label={`v${version} release notes`}
      className="rounded-sm text-xs text-muted-foreground underline-offset-4 hover:underline"
    >
      v{version}
    </a>
  );
}
