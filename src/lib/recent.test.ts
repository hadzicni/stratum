import { afterEach, describe, expect, it, vi } from "vitest";

import { sortByRecent } from "./recent";

describe("rememberRecent", () => {
  /** A new tab, whose requests are answered with the returned function. */
  async function openTab() {
    vi.resetModules();
    const answers: (() => void)[] = [];
    const fetch = vi.fn(
      () => new Promise<void>((resolve) => answers.push(resolve)),
    );
    vi.stubGlobal("fetch", fetch);
    return {
      ...(await import("./recent")),
      fetch,
      async answer() {
        answers.splice(0).forEach((resolve) => resolve());
        await new Promise((resolve) => setTimeout(resolve));
      },
    };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("puts an item first and saves it", async () => {
    const tab = await openTab();
    tab.receiveRecent(["a", "b"]);
    tab.rememberRecent("b");
    expect(tab.getRecent()).toEqual(["b", "a"]);
    expect(tab.fetch).toHaveBeenCalledExactlyOnceWith(
      "/api/recent",
      expect.objectContaining({ method: "POST", body: '"b"' }),
    );
  });

  it("does not save again what is first already", async () => {
    const tab = await openTab();
    tab.receiveRecent(["a", "b"]);
    tab.rememberRecent("a");
    expect(tab.fetch).not.toHaveBeenCalled();
  });

  it("keeps what is not saved yet when a list arrives", async () => {
    const tab = await openTab();
    tab.rememberRecent("new");
    tab.receiveRecent(["a", "b"]);
    expect(tab.getRecent()).toEqual(["new", "a", "b"]);
  });

  it("follows the server once everything is saved", async () => {
    const tab = await openTab();
    tab.rememberRecent("here");
    await tab.answer();
    tab.receiveRecent(["on another device", "here"]);
    expect(tab.getRecent()).toEqual(["on another device", "here"]);
  });
});

describe("sortByRecent", () => {
  it("puts what is recent first and keeps the order of the rest", () => {
    expect(
      sortByRecent(["a", "b", "c", "d"], ["d", "x", "b"], (id) => id),
    ).toEqual(["d", "b", "a", "c"]);
  });

  it("changes nothing without anything recent", () => {
    expect(sortByRecent(["b", "a"], [], (id) => id)).toEqual(["b", "a"]);
  });
});
