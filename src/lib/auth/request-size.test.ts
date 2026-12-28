import { expect, it } from "vitest";

import { isTooLarge, MAX_AUTH_BYTES } from "@/lib/auth/request-size";

const check = (headers: HeadersInit) =>
  isTooLarge({ headers: new Headers(headers) });

it("refuses what is too large or does not say how large it is", () => {
  expect(check({})).toBe(false);
  expect(check({ "content-length": `${MAX_AUTH_BYTES}` })).toBe(false);
  expect(check({ "content-length": `${MAX_AUTH_BYTES + 1}` })).toBe(true);
  expect(check({ "transfer-encoding": "chunked" })).toBe(true);
});
