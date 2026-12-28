import type { SaveResult } from "@/db/pages/page-text";
import type { RenameResult } from "@/db/pages/pages";

/** The revision that a text is based on. */
export const REVISION_HEADER = "x-page-revision";

/** Browsers take up to 64 KB from a page that is being left, and refuse everything else. */
const MAX_KEPT_ALIVE_BYTES = 60_000;

type NotSaved =
  { status: "signed-out" } | { status: "refused"; reason: string };

async function put<T>(
  path: string,
  text: string,
  headers?: Record<string, string>,
): Promise<T | NotSaved> {
  const body = new Blob([text], { type: "application/json" });
  const response = await fetch(path, {
    method: "PUT",
    body,
    headers: { "Content-Type": "application/json", ...headers },
    // Still arrives if the user leaves right after typing.
    keepalive: body.size <= MAX_KEPT_ALIVE_BYTES,
    // To the sign-in, for someone who has signed out in another tab.
    redirect: "manual",
  });
  if (response.type === "opaqueredirect" || response.status === 401) {
    return { status: "signed-out" };
  }
  if (!response.ok) {
    throw new Error(`The page was not saved: ${response.status}`);
  }
  return response.json();
}

/** Saves the text of a page, given as JSON. Fails if the server could not be asked. */
export const savePageText = (id: string, baseRevision: number, json: string) =>
  put<SaveResult>(`/api/pages/${id}/text`, json, {
    [REVISION_HEADER]: `${baseRevision}`,
  });

/** Saves the title of a page if it still has the expected one. */
export const savePageTitle = (id: string, title: string, expected: string) =>
  put<RenameResult>(
    `/api/pages/${id}/title`,
    JSON.stringify({ title, expected }),
  );
