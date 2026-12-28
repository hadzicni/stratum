import { getUser } from "@/lib/auth/session";
import { isWebLink } from "@/lib/editor/blocks/link-card";
import { readPreview, type LinkPreview } from "@/lib/link-preview";
import { readPublicPage } from "@/lib/server/public-page";
import { createRateLimit } from "@/lib/server/rate-limit";

const MAX_BYTES = 10_000;

const isAllowed = createRateLimit(30, 60_000);

/** Asks a site for the title of a page, so that the browser of the user does not have to. */
export async function POST(request: Request): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "You are signed out." }, { status: 401 });
  }
  // Other sites cannot send this type without being asked for permission.
  if (request.headers.get("content-type") !== "application/json") {
    return Response.json({ error: "Invalid type." }, { status: 415 });
  }
  const size = Number(request.headers.get("content-length"));
  if (!(size > 0 && size <= MAX_BYTES)) {
    return Response.json({ error: "Invalid size." }, { status: 413 });
  }
  const { href } = Object(await request.json().catch(() => null));
  if (!isWebLink(href)) {
    return Response.json({ error: "Invalid address." }, { status: 400 });
  }
  if (!isAllowed(user.id)) {
    return Response.json({ error: "Too many requests." }, { status: 429 });
  }
  const html = await readPublicPage(href);
  return Response.json(
    (html === null
      ? { title: "", description: "" }
      : readPreview(html)) satisfies LinkPreview,
  );
}
