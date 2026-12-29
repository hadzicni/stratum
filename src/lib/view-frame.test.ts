import { readdirSync } from "node:fs";
import { expect, it } from "vitest";

import { getFrame, SET_FRAME } from "./view-frame";

it.each([
  ["/board", "wide"],
  ["/week", "wide"],
  ["/lists/a-1", "wide"],
  ["/projects/a-1", "wide"],
  ["/pages/a-1", "page"],
  ["/pages/a-1/versions", "page"],
  ["/week/review", "text"],
  ["/projects", "text"],
  ["/admin/accounts", "text"],
  ["/login", undefined],
  ["/privacy", undefined],
  ["/weekend", undefined],
])("knows the frame of %s, also before the first paint", (path, frame) => {
  expect(getFrame(path)).toBe(frame);
  const document = { documentElement: { dataset: {} } };
  new Function("document", "location", SET_FRAME)(document, { pathname: path });
  expect(document.documentElement.dataset).toEqual(frame ? { frame } : {});
});

it("knows every view of the app", () => {
  const views = readdirSync("src/app/(app)", { withFileTypes: true });
  for (const view of views.filter((entry) => entry.isDirectory())) {
    expect(
      getFrame(`/${view.name}/a`) ?? getFrame(`/${view.name}`),
    ).toBeDefined();
  }
});
