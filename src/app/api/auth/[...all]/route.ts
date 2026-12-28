import { toNextJsHandler } from "better-auth/next-js";

import { getAuth } from "@/lib/auth/auth";
import { isTooLarge } from "@/lib/auth/request-size";

export const { GET, POST } = toNextJsHandler(async (request) =>
  isTooLarge(request)
    ? Response.json({ code: "TOO_LARGE" }, { status: 413 })
    : getAuth().handler(request),
);
