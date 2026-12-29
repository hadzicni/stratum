import type { SaveResult } from "@/db/pages/page-text";
import type { RenameResult } from "@/db/pages/pages";

/** The revision that a text is based on. */
export const REVISION_HEADER = "x-page-revision";

/** Browsers take up to 64 KB from a page that is being left, and refuse everything else. */
const MAX_KEPT_ALIVE_BYTES = 60_000;

type NotSaved =
  { status: "signed-out" } | { status: "refused"; reason: string };

/** What is on its way to the server. */
const running = new Set<Promise<{ status: string }>>();

/** Waits until everything that was sent is saved. False if something is not. */
export async function settleSaves(): Promise<boolean> {
  while (running.size > 0) {
    const results = await Promise.all(running);
    if (results.some(({ status }) => status !== "saved")) {
      return false;
    }
    // What was written meanwhile is sent now.
    await new Promise((resolve) => setTimeout(resolve));
  }
  return true;
}

function put<T extends { status: string }>(
  ...request: Parameters<typeof send>
): Promise<T | NotSaved> {
  const saving = send<T>(...request);
  running.add(saving);
  const end = () => running.delete(saving);
  saving.then(end, end);
  return saving;
}

async function send<T>(
  path: string,
  text: string,
  headers?: Record<string, string>,
): Promise<T | NotSaved> {
  const response = await fetch(path, {
    method: "PUT",
    body: text,
    headers: { "Content-Type": "application/json", ...headers },
    // Still arrives if the user leaves right after typing.
    keepalive: new Blob([text]).size <= MAX_KEPT_ALIVE_BYTES,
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
