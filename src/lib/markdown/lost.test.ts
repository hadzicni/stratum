import { expect, it } from "vitest";

import { groupLost, LOST } from "./lost";

it("puts what was lost for the same reason together", () => {
  expect(
    groupLost([
      { what: "icon", name: "Trip" },
      { what: "task" },
      { what: "icon", name: "Home" },
      { what: "task", name: "Pack" },
    ]),
  ).toEqual([
    { title: LOST.icon, count: 2, names: ["Trip", "Home"] },
    { title: LOST.task, count: 2, names: ["Pack"] },
  ]);
});
