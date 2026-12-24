import { redirect } from "next/navigation";
import { describe, expect, it, vi } from "vitest";

import { describeFailure } from "@/lib/failure";

describe("describeFailure", () => {
  it("says what the user can do", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new TypeError("Failed to fetch");
    expect(describeFailure(error)).toBe(
      "Not saved. Check your connection and try again.",
    );
    expect(log).toHaveBeenCalledWith(error);
    log.mockRestore();
  });

  it("lets Next.js go somewhere else", () => {
    let error: unknown;
    try {
      redirect("/login");
    } catch (thrown) {
      error = thrown;
    }
    expect(() => describeFailure(error)).toThrow(error as Error);
  });
});
