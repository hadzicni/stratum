import { expect, it } from "vitest";

import { describeAction } from "./admin-actions";

it("says who did what", () => {
  const admin = "Ada Lovelace";
  const subject = "Grace Hopper";
  expect(describeAction({ action: "blocked", admin, subject })).toBe(
    "Ada Lovelace blocked Grace Hopper",
  );
  expect(
    describeAction({ action: "sign-up-opened", admin, subject: null }),
  ).toBe("Ada Lovelace opened the registration");
});

it("does not need the accounts to be there still", () => {
  expect(
    describeAction({ action: "admin-made", admin: null, subject: null }),
  ).toBe("A former admin made a deleted account an admin");
});
