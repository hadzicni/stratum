import type { LanguageFn } from "highlight.js";

import type { LanguageId } from "@/lib/editor/code/languages";

/** What a part of the code is. There are only a few, so that the colors stay quiet. */
type TokenKind = "comment" | "keyword" | "name" | "string" | "value";
export type Token = { from: number; to: number; kind: TokenKind };

type Tree = { type: string; value?: string; children?: Tree[] } & {
  properties?: { className?: unknown };
};

const KINDS: Record<TokenKind, string[]> = {
  comment: ["comment", "quote", "meta", "doctag", "deletion"],
  keyword: ["keyword", "selector-tag", "name", "section", "operator"],
  name: ["title", "type", "built_in", "class", "selector-class", "selector-id"],
  string: ["string", "regexp", "symbol", "link", "addition", "code"],
  value: ["number", "literal", "variable", "bullet", "template-variable"],
};
const KIND_OF_CLASS = new Map(
  Object.entries(KINDS).flatMap(([kind, classes]) =>
    classes.map((name) => [`hljs-${name}`, kind as TokenKind]),
  ),
);

/** Turns the nested parts of highlighted code into a list of tokens. */
export function getTokensOfTree(tree: Tree): Token[] {
  const tokens: Token[] = [];
  let at = 0;
  const visit = (node: Tree, kind?: TokenKind) => {
    if (node.value !== undefined) {
      const last = tokens.at(-1);
      const to = at + node.value.length;
      if (kind && last?.kind === kind && last.to === at) {
        last.to = to;
      } else if (kind) {
        tokens.push({ from: at, to, kind });
      }
      at = to;
      return;
    }
    const names = node.properties?.className;
    const own = Array.isArray(names)
      ? names.map((name) => KIND_OF_CLASS.get(name)).find(Boolean)
      : undefined;
    node.children?.forEach((child) => visit(child, own ?? kind));
  };
  visit(tree);
  return tokens;
}

const LOADERS: Record<LanguageId, () => Promise<{ default: LanguageFn }>> = {
  bash: () => import("highlight.js/lib/languages/bash"),
  c: () => import("highlight.js/lib/languages/c"),
  csharp: () => import("highlight.js/lib/languages/csharp"),
  cpp: () => import("highlight.js/lib/languages/cpp"),
  css: () => import("highlight.js/lib/languages/css"),
  diff: () => import("highlight.js/lib/languages/diff"),
  dockerfile: () => import("highlight.js/lib/languages/dockerfile"),
  go: () => import("highlight.js/lib/languages/go"),
  xml: () => import("highlight.js/lib/languages/xml"),
  java: () => import("highlight.js/lib/languages/java"),
  javascript: () => import("highlight.js/lib/languages/javascript"),
  json: () => import("highlight.js/lib/languages/json"),
  kotlin: () => import("highlight.js/lib/languages/kotlin"),
  markdown: () => import("highlight.js/lib/languages/markdown"),
  php: () => import("highlight.js/lib/languages/php"),
  python: () => import("highlight.js/lib/languages/python"),
  ruby: () => import("highlight.js/lib/languages/ruby"),
  rust: () => import("highlight.js/lib/languages/rust"),
  sql: () => import("highlight.js/lib/languages/sql"),
  swift: () => import("highlight.js/lib/languages/swift"),
  typescript: () => import("highlight.js/lib/languages/typescript"),
  yaml: () => import("highlight.js/lib/languages/yaml"),
};

/** The languages that can be inside another one. */
const INSIDE: Partial<Record<LanguageId, LanguageId[]>> = {
  xml: ["css", "javascript"],
  markdown: ["xml"],
  php: ["xml"],
  dockerfile: ["bash"],
};

/** Longer code has no colors, since they are found again with every letter. */
const MAX_LENGTH = 20_000;

type Highlighter = ReturnType<
  (typeof import("./highlighter"))["createLowlight"]
>;
let highlighter: Highlighter | undefined;
const loads = new Map<LanguageId, Promise<void>>();

/** Loads what a language needs, once. */
export function loadLanguage(id: LanguageId): Promise<void> {
  let load = loads.get(id);
  if (!load) {
    load = Promise.all([
      import("./highlighter"),
      LOADERS[id](),
      ...(INSIDE[id] ?? []).map(loadLanguage),
    ]).then(([{ createLowlight }, { default: language }]) => {
      highlighter ??= createLowlight();
      highlighter.register(id, language);
    });
    // Tried again the next time, for example after being offline.
    load.catch(() => loads.delete(id));
    loads.set(id, load);
  }
  return load;
}

/** Returns the tokens of code, or null until its language is loaded. */
export function getTokens(code: string, id: LanguageId): Token[] | null {
  if (!highlighter?.registered(id)) {
    return null;
  }
  return code.length > MAX_LENGTH
    ? []
    : getTokensOfTree(highlighter.highlight(id, code) as Tree);
}
