import { expect, it } from "vitest";

import { isShowingNotes, SHOW_NOTES, toggleNotes } from "./project-notes";

it("shows the notes and goes back to the same filter", () => {
  const board = new URLSearchParams("due=today");
  const notes = new URLSearchParams(toggleNotes(board));
  expect(isShowingNotes(board)).toBe(false);
  expect(isShowingNotes(notes)).toBe(true);
  expect(toggleNotes(notes)).toBe("?due=today");
  expect(toggleNotes(new URLSearchParams(SHOW_NOTES))).toBe("");
});
