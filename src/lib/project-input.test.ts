import { describe, expect, it } from "vitest";

import { parseProject } from "./project-input";

const project = {
  name: "Move house",
  icon: "home",
  startDate: "2026-12-24",
  endDate: "2027-02-28",
};

describe("parseProject", () => {
  it("returns only the known fields, with the name in one line", () => {
    expect(
      parseProject({ ...project, name: " Move \n house ", userId: "x" }),
    ).toEqual(project);
    const open = { ...project, icon: null, startDate: null, endDate: null };
    expect(parseProject(open)).toEqual(open);
  });

  it.each([
    [null, "Enter a name."],
    [{ ...project, name: "  " }, "Enter a name."],
    [{ ...project, icon: "nothing" }, "Choose another icon."],
    [{ ...project, startDate: "2026-02-30" }, "Enter valid dates."],
    [{ ...project, endDate: undefined }, "Enter valid dates."],
    [{ ...project, endDate: "2026-12-23" }, "The end is before the start."],
  ])("rejects %j", (input, error) => {
    expect(parseProject(input)).toEqual({ error });
  });

  it("rejects a name that is too long", () => {
    expect(parseProject({ ...project, name: "x".repeat(101) })).toHaveProperty(
      "error",
    );
  });
});
