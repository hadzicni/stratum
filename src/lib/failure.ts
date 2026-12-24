import {
  unstable_isUnrecognizedActionError,
  unstable_rethrow,
} from "next/navigation";

/** What to tell the user after the server could not be asked for something. */
export function describeFailure(error: unknown): string {
  // Next.js uses errors to go somewhere else, such as to the sign-in.
  unstable_rethrow(error);
  console.error(error);
  return unstable_isUnrecognizedActionError(error)
    ? "Stratum was updated. Reload the page and try again."
    : "Not saved. Check your connection and try again.";
}
