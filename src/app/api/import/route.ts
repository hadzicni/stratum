import { importData } from "@/db/files/import";
import { getUser } from "@/lib/auth/session";
import { MAX_IMPORT_SIZE } from "@/lib/markdown/import-limits";
import { parseNewImport } from "@/lib/markdown/new-import";

/** Adds what the browser made of files. A Server Action would only take a few. */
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
  const data = await parseNewImport(await request.json().catch(() => null));
  if (!data) {
    return Response.json({ error: "Invalid import." }, { status: 400 });
  }
  return Response.json(await importData(user.id, data));
}
