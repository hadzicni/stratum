import { describe, expect, it } from "vitest";

import { getTokens, loadLanguage } from "./code-tokens";
import { getLanguage, getLanguageName, LANGUAGES } from "./languages";

/** The tokens as text, such as "keyword:const". */
async function show(code: string, name: string) {
  const { id } = getLanguage(name)!;
  await loadLanguage(id);
  return getTokens(code, id)!.map(
    ({ from, to, kind }) => `${kind}:${code.slice(from, to)}`,
  );
}

describe("getTokens", () => {
  it("has nothing until the language is loaded", () => {
    expect(getTokens("let a", "swift")).toBeNull();
  });

  it("finds the parts of code", async () => {
    expect(await show('const a = "b"; // 1\nf(2)', "ts")).toEqual([
      "keyword:const",
      'string:"b"',
      "comment:// 1",
      "name:f",
      "value:2",
    ]);
  });

  it("goes on after something inside a text", async () => {
    const tokens = await show("`a ${1} b`", "js");
    expect(tokens).toContain("value:1");
    expect(tokens.at(-1)).toBe("string:} b`");
  });

  it("knows the languages inside of HTML", async () => {
    expect(await show("<script>let a</script>", "html")).toContain(
      "keyword:let",
    );
  });

  it("leaves very long code without colors", async () => {
    expect(await show("1;".repeat(10_001), "js")).toEqual([]);
  });

  it.each(LANGUAGES)("loads $name", async ({ id }) => {
    await loadLanguage(id);
    expect(getTokens("a", id)).not.toBeNull();
  });
});

describe("getLanguage", () => {
  it("finds a language by all of its names", () => {
    expect(getLanguage("TS")?.id).toBe("typescript");
    expect(getLanguage("c++")?.id).toBe("cpp");
    expect(getLanguage(null)).toBeUndefined();
  });

  it("has no name twice", () => {
    const names = LANGUAGES.flatMap(({ id, aliases }) => [id, ...aliases]);
    expect(new Set(names).size).toBe(names.length);
  });

  it("keeps the name of one that is not known", () => {
    expect(getLanguageName("elixir")).toBe("elixir");
    expect(getLanguageName("py")).toBe("Python");
    expect(getLanguageName(null)).toBeNull();
  });
});
