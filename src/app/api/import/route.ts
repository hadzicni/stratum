import { importPages } from "@/db/import";
import { MAX_IMPORT_SIZE } from "@/lib/markdown/import-limits";
import { parseNewPages } from "@/lib/markdown/new-pages";
import { getUser } from "@/lib/session";

/** Adds pages that the browser made of files. A Server Action would only take a few. */
export async function POST(request: Request): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Not signed in." }, { status: 401 });
  }
  // Other sites cannot send this type without being asked for permission.
  if (request.headers.get("content-type") !== "application/json") {
    return Response.json({ error: "Invalid type." }, { status: 415 });
  }
  const size = Number(request.headers.get("content-length"));
  if (!(size > 0 && size <= MAX_IMPORT_SIZE)) {
    return Response.json({ error: "Invalid size." }, { status: 413 });
  }
  const pages = await parseNewPages(await request.json().catch(() => null));
  if (!pages) {
    return Response.json({ error: "Invalid pages." }, { status: 400 });
  }
  await importPages(user.id, pages);
  return new Response(null, { status: 204 });
}
