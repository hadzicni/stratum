import { getPicture } from "@/db/picture";
import { getUser } from "@/lib/auth/session";
import { isId } from "@/lib/tasks/task-input";

/** The picture of the user. Another one has another address. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/picture/[id]">,
): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Not signed in." }, { status: 401 });
  }
  const { id } = await params;
  const picture = isId(id) ? await getPicture(user.id, id) : null;
  if (!picture) {
    return Response.json({ error: "Not found." }, { status: 404 });
  }
  return new Response(new Uint8Array(picture), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
