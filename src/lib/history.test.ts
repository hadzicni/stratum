import { expect, it } from "vitest";

import { describeHistory } from "./history";

const describeAt = (createdAt: string, editedAt: string, done?: string) =>
  describeHistory(
    {
      createdAt: new Date(createdAt),
      editedAt: new Date(editedAt),
      completedAt: done ? new Date(done) : null,
    },
    "2026-12-24",
    "Europe/Zurich",
    "24h",
  );

it("says when something was created, edited and completed", () => {
  expect(
    describeAt(
      "2026-12-01T08:00:00Z",
      "2026-12-24T09:30:00Z",
      "2026-12-23T18:16:00Z",
    ),
  ).toEqual([
    "Created 1 Dec at 09:00",
    "Edited today at 10:30",
    "Completed yesterday at 19:16",
  ]);
});

it("leaves out an edit that says nothing new", () => {
  const created = "2026-12-01T08:00:00Z";
  expect(describeAt(created, "2026-12-01T08:00:20Z")).toEqual([
    "Created 1 Dec at 09:00",
  ]);
  // Completing a task is an edit too.
  const done = "2026-12-24T18:16:00.500Z";
  expect(describeAt(created, "2026-12-24T18:16:00.100Z", done)).toEqual([
    "Created 1 Dec at 09:00",
    "Completed today at 19:16",
  ]);
});
