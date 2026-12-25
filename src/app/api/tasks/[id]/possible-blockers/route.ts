import type { NextRequest } from "next/server";

import { findPossibleBlockers } from "@/db/dependencies";
import { getUser } from "@/lib/auth/session";
import { getSearchWords } from "@/lib/search";
import { isId } from "@/lib/tasks/task-input";

export type PossibleBlocker = Awaited<
  ReturnType<typeof findPossibleBlockers>
>[number];

const MAX_TASKS = 20;

/** Finds the tasks that a task could wait for, while the user types. */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/tasks/[id]/possible-blockers">,
): Promise<Response> {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Not signed in." }, { status: 401 });
  }
  const { id } = await params;
  if (!isId(id)) {
    return Response.json({ error: "Not found." }, { status: 404 });
  }
  const words = getSearchWords(request.nextUrl.searchParams.get("q"));
  return Response.json(
    (await findPossibleBlockers(
      user.id,
      id,
      words,
      MAX_TASKS,
    )) satisfies PossibleBlocker[],
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
