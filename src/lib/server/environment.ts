const REQUIRED = ["DATABASE_URL", "BETTER_AUTH_URL", "BETTER_AUTH_SECRET"];

export const findMissing = (env: Record<string, string | undefined>) =>
  REQUIRED.filter((name) => !env[name]?.trim());

/**
 * Exits if the server could not work, as when a migration fails. Otherwise it would only show
 * with the first request, long after the log said that Stratum is ready.
 */
export function checkEnvironment(): void {
  const missing = findMissing(process.env);
  if (process.env.NODE_ENV === "production" && missing.length > 0) {
    console.error(
      `Missing environment variables: ${missing.join(", ")}. See docs/deployment.md.`,
    );
    process.exit(1);
  }
}
