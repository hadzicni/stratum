import { findFile, readFile } from "@/db/files";
import { getUser } from "@/lib/auth/session";
import { toAttachment } from "@/lib/markdown/paths";
import { isId } from "@/lib/tasks/task-input";

/** A file of the user. Only images that were checked can be shown, the rest is saved. */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/files/[id]">,
): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Not signed in." }, { status: 401 });
  }
  const { id } = await params;
  const file = isId(id) ? await findFile(user.id, id) : undefined;
  if (!file) {
    return Response.json({ error: "Not found." }, { status: 404 });
  }
  const disposition = toAttachment(file.name);
  const headers = {
    "Content-Type": file.type ?? "application/octet-stream",
    "Content-Disposition": file.type
      ? disposition.replace("attachment", "inline")
      : disposition,
    // A browser asks each time, since someone else may be signed in by now.
    "Cache-Control": "private, no-cache",
    ETag: `"${id}"`,
    "X-Content-Type-Options": "nosniff",
  };
  if (request.headers.get("if-none-match")?.includes(id)) {
    return new Response(null, { status: 304, headers });
  }
  const data = await readFile(user.id, id);
  return data
    ? new Response(data, { headers })
    : Response.json({ error: "Not found." }, { status: 404 });
}
