import { describe, expect, it } from "vitest";

import { ARRIVING_KEY, SET_ARRIVING } from "./arrival";

describe("SET_ARRIVING", () => {
  function run(stored: Map<string, string>) {
    const root = Object.assign(new EventTarget(), {
      dataset: {} as { arriving?: string },
    });
    new Function("document", "sessionStorage", SET_ARRIVING)(
      { documentElement: root },
      {
        getItem: (key: string) => stored.get(key) ?? null,
        removeItem: (key: string) => stored.delete(key),
      },
    );
    const end = (animationName: string) =>
      root.dispatchEvent(
        Object.assign(new Event("animationend"), { animationName }),
      );
    return { root, end };
  }

  it("marks only the first view after signing in", () => {
    const stored = new Map([[ARRIVING_KEY, "true"]]);
    expect(run(stored).root.dataset).toEqual({ arriving: "" });
    expect(run(stored).root.dataset).toEqual({});
  });

  it("takes the mark away once the app is uncovered", () => {
    const { root, end } = run(new Map([[ARRIVING_KEY, "true"]]));
    end("fill-in");
    expect(root.dataset).toEqual({ arriving: "" });
    end("uncover");
    expect(root.dataset).toEqual({});
  });
});
