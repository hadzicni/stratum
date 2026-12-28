import { renamePage } from "@/db/pages/pages";
import { getUser } from "@/lib/auth/session";
import { isId } from "@/lib/id";
import { parsePageTitle } from "@/lib/pages/page-input";

const MAX_BYTES = 10_000;

/** Saves the title of a page, for the same reason as its text not with a Server Action. */
export async function PUT(
  request: Request,
  { params }: RouteContext<"/api/pages/[id]/title">,
): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return Response.json({ status: "signed-out" }, { status: 401 });
  }
  // Other sites cannot send this type without being asked for permission.
  if (request.headers.get("content-type") !== "application/json") {
    return Response.json({ error: "Invalid type." }, { status: 415 });
  }
  const size = Number(request.headers.get("content-length"));
  if (!(size > 0 && size <= MAX_BYTES)) {
    return Response.json({ error: "Invalid size." }, { status: 413 });
  }
  const { id } = await params;
  const { title, expected } = Object(await request.json().catch(() => null));
  if (!isId(id) || typeof title !== "string" || typeof expected !== "string") {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  const result = parsePageTitle(title);
  return Response.json(
    "error" in result
      ? { status: "refused", reason: result.error }
      : await renamePage(user.id, id, result.text, expected),
  );
}
