import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Autosave, type SaveOutcome } from "./autosave";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const setup = (...outcomes: (SaveOutcome | Error)[]) => {
  const save = vi.fn(async (): Promise<SaveOutcome> => {
    const outcome = outcomes.shift() ?? "saved";
    if (outcome instanceof Error) {
      throw outcome;
    }
    return outcome;
  });
  return { save, autosave: new Autosave<string>(save, 100) };
};

describe("Autosave", () => {
  it("saves only the latest value after a pause", async () => {
    const { save, autosave } = setup();
    autosave.push("a");
    await vi.advanceTimersByTimeAsync(60);
    autosave.push("ab");
    await vi.advanceTimersByTimeAsync(60);
    expect(save).not.toHaveBeenCalled();
    expect(autosave.getStatus()).toBe("pending");

    await vi.advanceTimersByTimeAsync(60);
    expect(save.mock.calls).toEqual([["ab"]]);
    expect(autosave.getStatus()).toBe("saved");
    expect(autosave.clean).toBe(true);
  });

  it("runs one save at a time and then saves what changed meanwhile", async () => {
    let finish = () => {};
    const save = vi.fn(
      () =>
        new Promise<SaveOutcome>((resolve) => {
          finish = () => resolve("saved");
        }),
    );
    const autosave = new Autosave<string>(save, 100);
    autosave.push("a");
    autosave.flush();
    autosave.push("b");
    autosave.flush();
    await vi.advanceTimersByTimeAsync(500);
    expect(save.mock.calls).toEqual([["a"]]);
    expect(autosave.clean).toBe(false);

    // At once, since it was asked to save now.
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(save.mock.calls).toEqual([["a"], ["b"]]);

    autosave.push("c");
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(100);
    expect(save).toHaveBeenLastCalledWith("c");
  });

  it("repeats a failed save, with newer changes if there are any", async () => {
    const { save, autosave } = setup(new Error("offline"), new Error("again"));
    autosave.push("a");
    await vi.advanceTimersByTimeAsync(100);
    expect(autosave.getStatus()).toBe("error");
    expect(autosave.pending).toEqual({ value: "a" });

    await vi.advanceTimersByTimeAsync(2_000);
    autosave.push("b");
    await vi.advanceTimersByTimeAsync(5_000);
    expect(save.mock.calls).toEqual([["a"], ["a"], ["b"]]);
    expect(autosave.getStatus()).toBe("saved");
  });

  it("stops at a conflict and keeps the value until it is resolved", async () => {
    const { save, autosave } = setup("conflict");
    autosave.push("a");
    await vi.advanceTimersByTimeAsync(100);
    autosave.push("b");
    autosave.flush();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(save).toHaveBeenCalledTimes(1);
    expect(autosave.getStatus()).toBe("conflict");

    autosave.resolve(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenLastCalledWith("b");
    expect(autosave.getStatus()).toBe("saved");
  });

  it.each(["missing", "signed-out"] as const)(
    "goes on when it is no longer %s, and says so until then",
    async (outcome) => {
      const { save, autosave } = setup(outcome, outcome);
      const seen: string[] = [];
      autosave.push("a");
      await vi.advanceTimersByTimeAsync(100);
      autosave.subscribe(() => seen.push(autosave.getStatus()));
      autosave.push("b");
      await vi.advanceTimersByTimeAsync(100);
      expect(autosave.getStatus()).toBe(outcome);
      await vi.advanceTimersByTimeAsync(5_000);
      expect(save).toHaveBeenLastCalledWith("b");
      expect(seen).toEqual(["saved"]);
      expect(autosave.clean).toBe(true);
    },
  );

  it("does not repeat what was refused, but saves the next value", async () => {
    const { save, autosave } = setup("refused");
    autosave.push("too long");
    await vi.advanceTimersByTimeAsync(60_000);
    autosave.flush();
    expect(save).toHaveBeenCalledTimes(1);
    expect(autosave.getStatus()).toBe("refused");
    expect(autosave.pending).toEqual({ value: "too long" });

    autosave.push("short");
    await vi.advanceTimersByTimeAsync(100);
    expect(save).toHaveBeenLastCalledWith("short");
    expect(autosave.getStatus()).toBe("saved");
  });

  it("can drop the value to resolve a conflict", async () => {
    const { save, autosave } = setup("conflict");
    autosave.push("a");
    await vi.advanceTimersByTimeAsync(100);
    autosave.resolve(false);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(save).toHaveBeenCalledTimes(1);
    expect(autosave.clean).toBe(true);
    expect(autosave.getStatus()).toBe("saved");
  });

  it("tells listeners about each status", async () => {
    const { autosave } = setup();
    const seen: string[] = [];
    const stop = autosave.subscribe(() => seen.push(autosave.getStatus()));
    autosave.push("a");
    await vi.advanceTimersByTimeAsync(100);
    stop();
    autosave.push("b");
    expect(seen).toEqual(["pending", "saving", "saved"]);
  });
});
