import type { Instrumentation } from "next";

/** Runs once before the server accepts requests. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { installLog } = await import("@/lib/log");
    installLog();
    const { version } = await import("@/lib/repository");
    console.info(`Stratum ${version} is starting`);
    const { describeRuntime } = await import("@/lib/start-info");
    console.info(describeRuntime());
    if (process.env.MIGRATE_ON_START === "true") {
      const { runMigrations } = await import("@/db/migrate");
      await runMigrations();
    }
    const { isSignUpEnabled } = await import("@/lib/sign-up");
    // In production, the server does not know the address that leads to it.
    const address =
      process.env.NODE_ENV === "development"
        ? ` at http://localhost:${process.env.PORT}`
        : "";
    console.info(
      `Stratum is ready${address} after ${process.uptime().toFixed(1)} s, registration is ${isSignUpEnabled() ? "open" : "closed"}`,
    );
  }
}

export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
) => {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { logRequestError } = await import("@/lib/log");
    logRequestError(error, request);
  }
};
