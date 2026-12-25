import { expect, it } from "vitest";

import { getDayNoteLabel, getDayNoteTitle } from "./day-note";

it("names the page of a day with its year", () => {
  expect(getDayNoteTitle("2026-12-24")).toBe("24 December 2026");
  expect(getDayNoteLabel("2026-12-24")).toBe("Note of Thursday, 24 December");
});
