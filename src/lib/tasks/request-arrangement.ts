import { cookies } from "next/headers";

import { GROUP_COOKIE, parseArrangement, SORT_COOKIE } from "@/lib/settings";

/** Returns how the boards are arranged on the device of the user. */
export async function getArrangement() {
  const cookieStore = await cookies();
  return parseArrangement({
    sort: cookieStore.get(SORT_COOKIE)?.value,
    group: cookieStore.get(GROUP_COOKIE)?.value,
  });
}
