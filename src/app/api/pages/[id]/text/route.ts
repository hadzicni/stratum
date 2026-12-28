import { savePageContent } from "@/db/pages/page-text";
import { getUser } from "@/lib/auth/session";
import { MAX_CONTENT_LENGTH, parsePageContent } from "@/lib/editor/content";
import { isId } from "@/lib/id";
import { REVISION_HEADER } from "@/lib/pages/save-page";

/** In UTF-8, a character of the text can take up to three bytes for each unit in JavaScript. */
const MAX_BYTES = MAX_CONTENT_LENGTH * 3;

/**
 * Saves the text of a page, which is the body. Not a Server Action, whose address is another
 * one in the next version: a tab that was open before an update could not save anymore.
 */
export async function PUT(
  request: Request,
  { params }: RouteContext<"/api/pages/[id]/text">,
): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return Response.json({ status: "signed-out" }, { status: 401 });
  }
  const { id } = await params;
  // Other sites cannot send this header without being asked for permission.
  const baseRevision = Number(request.headers.get(REVISION_HEADER) ?? NaN);
  if (!isId(id) || !Number.isInteger(baseRevision)) {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  const size = Number(request.headers.get("content-length"));
  if (!(size > 0)) {
    return Response.json({ error: "Invalid size." }, { status: 411 });
  }
  const result = parsePageContent(
    // Says that it is too long, without reading it.
    size > MAX_BYTES
      ? " ".repeat(MAX_CONTENT_LENGTH + 1)
      : await request.text(),
  );
  return Response.json(
    "error" in result
      ? { status: "refused", reason: result.error }
      : await savePageContent(user.id, id, { baseRevision, ...result }),
  );
}
