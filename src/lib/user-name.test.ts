import { expect, it } from "vitest";

import { getInitial, parseUserName } from "./user-name";

it("puts a name on one line", () => {
  expect(parseUserName("  Ada \n Lovelace\0 ")).toBe("Ada Lovelace");
});

it.each([" ", "x".repeat(101), 1, null, undefined])("refuses %j", (value) => {
  expect(parseUserName(value)).toBeNull();
});

it("finds the first letter", () => {
  expect(getInitial(" émile")).toBe("É");
  expect(getInitial("")).toBe("");
});
