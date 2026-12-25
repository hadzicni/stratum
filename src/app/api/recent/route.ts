import { listRecent, saveRecent } from "@/db/account/recent";
import { getUser } from "@/lib/auth/session";
import { parseRecentItem } from "@/lib/recent-item";

export type RecentResponse = { recent: string[] };

const notSignedIn = () =>
  Response.json({ error: "Not signed in." }, { status: 401 });

/** What the user opened or chose on any device, the latest first. */
export async function GET(): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return notSignedIn();
  }
  return Response.json(
    { recent: await listRecent(user.id) } satisfies RecentResponse,
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

/**
 * Remembers one item. Server Actions run one after the other, so one for each opened
 * page would hold up what the user does next.
 */
export async function POST(request: Request): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return notSignedIn();
  }
  // Other sites cannot send this type without being asked for permission.
  if (request.headers.get("content-type") !== "application/json") {
    return Response.json({ error: "Invalid type." }, { status: 415 });
  }
  const item = parseRecentItem(await request.json().catch(() => null));
  if (!item) {
    return Response.json({ error: "Invalid item." }, { status: 400 });
  }
  await saveRecent(user.id, item);
  return new Response(null, { status: 204 });
}
