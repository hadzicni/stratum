import { getSeenRelease } from "@/db/account/account";
import { getUser } from "@/lib/auth/session";

export type SeenReleaseResponse = { seen: string | null };

/** The last version whose news the user has seen, on any device. */
export async function GET(): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Not signed in." }, { status: 401 });
  }
  return Response.json(
    { seen: await getSeenRelease(user.id) } satisfies SeenReleaseResponse,
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
