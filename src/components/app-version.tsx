import { version } from "../../package.json";

/** Shows the running version and links to its release notes. */
export function AppVersion() {
  return (
    <a
      href={`https://github.com/hadzicni/stratum/releases/tag/v${version}`}
      target="_blank"
      rel="noreferrer"
      aria-label={`v${version} release notes`}
      className="rounded-sm text-xs text-muted-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      v{version}
    </a>
  );
}
