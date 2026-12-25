import { expect, it } from "vitest";

import { generatePassword } from "./generate-password";
import { MIN_PASSWORD_LENGTH } from "./password";

const passwords = Array.from({ length: 1000 }, generatePassword);

it("is long enough and easy to read out", () => {
  for (const password of passwords) {
    expect(password).toMatch(/^[a-km-np-z2-9]{4}(-[a-km-np-z2-9]{4}){3}$/);
    expect(password.length).toBeGreaterThanOrEqual(MIN_PASSWORD_LENGTH);
  }
});

it("is another one each time, with every letter", () => {
  expect(new Set(passwords).size).toBe(passwords.length);
  expect(new Set(passwords.join("").replaceAll("-", "")).size).toBe(32);
});
