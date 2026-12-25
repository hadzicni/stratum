import { describe, expect, it } from "vitest";

import { parseTaskTags, suggestTags } from "./task-tags";

const lists = ["Work", "Work trips"].map((name) => ({ id: name, name }));

describe("parseTaskTags", () => {
  it.each([
    ["Call Anna !high", { title: "Call Anna", priority: 3 }],
    ["Call !Medium Anna", { title: "Call Anna", priority: 2 }],
    ["!low Call Anna", { title: "Call Anna", priority: 1 }],
    [
      "Call Anna #Work !high",
      { title: "Call Anna", listId: "Work", priority: 3 },
    ],
    [
      "Call Anna !high #Work trips",
      { title: "Call Anna", listId: "Work trips", priority: 3 },
    ],
    ["Call Anna #Work", { title: "Call Anna", listId: "Work" }],
    // Not finished yet.
    ["Call Anna !", { title: "Call Anna", priority: undefined }],
    ["Call Anna !m", { title: "Call Anna", priority: 2 }],
    ["Call Anna !high #W", { title: "Call Anna", listId: "Work", priority: 3 }],
  ])("reads %j", (text, expected) => {
    expect(parseTaskTags(text, { lists })).toEqual(expected);
  });

  it.each([
    "Call Anna",
    "Call Anna!",
    "Say hello!high",
    "Buy milk !!",
    "Read about !important",
    "!high",
    "!none Call Anna",
    "Highlight !higher ground",
  ])("finds nothing in %j", (text) => {
    expect(parseTaskTags(text, { lists })).toBeNull();
  });

  it("leaves out what was already chosen", () => {
    expect(
      parseTaskTags("Call Anna #Work !high", { lists, priorities: false }),
    ).toEqual({ title: "Call Anna !high", listId: "Work" });
    expect(parseTaskTags("Call #Work !high", { lists: [] })).toEqual({
      title: "Call #Work",
      priority: 3,
    });
  });
});

describe("suggestTags", () => {
  const suggest = (text: string) =>
    suggestTags(text, { lists }).map(({ label }) => label);

  it("offers what could follow", () => {
    expect(suggest("Call Anna !")).toEqual(["!high", "!medium", "!low"]);
    expect(suggest("Call Anna !h")).toEqual(["!high"]);
    expect(suggest("Call Anna #")).toEqual(["#Work", "#Work trips"]);
    expect(suggest("Call Anna !high")).toEqual([]);
    expect(suggest("Call Anna!")).toEqual([]);
  });

  it("writes it into the text", () => {
    expect(suggestTags("Call Anna #wo", { lists })[0].text).toBe(
      "Call Anna #Work ",
    );
    expect(suggestTags("Call Anna !M", { lists })[0].text).toBe(
      "Call Anna !medium ",
    );
  });
});
