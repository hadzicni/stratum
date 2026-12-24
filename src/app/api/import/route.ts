import { importPages } from "@/db/import";
import { parseImportFiles, planImport } from "@/lib/markdown/import";
import { getUser } from "@/lib/session";

export type ImportResponse = {
  /** The number of all new pages. */
  count: number;
  /** The new pages at the top level. */
  ids: string[];
  /** The names of files that could not be read. */
  failed: string[];
};

/** Makes pages of files. A Server Action would only take small ones. */
export async function POST(request: Request): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Not signed in." }, { status: 401 });
  }
  // Other sites cannot send this type without being asked for permission.
  if (request.headers.get("content-type") !== "application/json") {
    return Response.json({ error: "Invalid type." }, { status: 415 });
  }
  const files = parseImportFiles(await request.json().catch(() => null));
  if (!files) {
    return Response.json({ error: "Invalid files." }, { status: 400 });
  }
  const { pages, failed } = planImport(files);
  await importPages(user.id, pages);
  return Response.json({
    count: pages.length,
    ids: pages.filter(({ parentId }) => !parentId).map(({ id }) => id),
    failed,
  } satisfies ImportResponse);
}
