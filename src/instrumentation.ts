/** Runs once before the server accepts requests. */
export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.MIGRATE_ON_START === "true"
  ) {
    const { runMigrations } = await import("@/db/migrate");
    await runMigrations();
  }
}
