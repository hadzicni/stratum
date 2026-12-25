import { describe, expect, it } from "vitest";

import { getAccountsHref, parseAccountQuery } from "./account-query";

const DEFAULTS = { text: "", show: "all", order: "newest", page: 1 };

describe("parseAccountQuery", () => {
  it("reads what getAccountsHref() writes", () => {
    const query = {
      text: "ada & co",
      show: "signed-out",
      order: "used",
      page: 3,
    } as const;
    const url = new URL(getAccountsHref(query), "http://localhost");
    expect(parseAccountQuery(Object.fromEntries(url.searchParams))).toEqual(
      query,
    );
  });

  it("ignores what is not possible", () => {
    expect(parseAccountQuery({})).toEqual(DEFAULTS);
    expect(
      parseAccountQuery({
        q: ["a", "b"],
        show: "toString",
        order: "",
        page: "-1",
      }),
    ).toEqual(DEFAULTS);
    expect(parseAccountQuery({ page: "1.5" }).page).toBe(1);
    expect(parseAccountQuery({ page: "1e300" }).page).toBe(1e6);
    expect(parseAccountQuery({ q: "x".repeat(1000) }).text).toHaveLength(200);
  });
});

it("leaves the defaults out of the address", () => {
  expect(getAccountsHref()).toBe("/admin/accounts");
  expect(getAccountsHref({ ...DEFAULTS, show: "all", order: "newest" })).toBe(
    "/admin/accounts",
  );
});
