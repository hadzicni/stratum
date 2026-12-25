"use client";

import { useEffect, useState, type ReactNode } from "react";

import {
  getTokens,
  loadLanguage,
  type Token,
} from "@/lib/editor/code/code-tokens";
import { getLanguage, getLanguageName } from "@/lib/editor/code/languages";

/** A block of code without the editor, in the colors of its language. */
export function StaticCode({
  code,
  language,
}: {
  code: string;
  language: string | null;
}) {
  const id = getLanguage(language)?.id;
  const [tokens, setTokens] = useState<Token[]>();

  useEffect(() => {
    let isShown = true;
    if (id) {
      loadLanguage(id).then(
        () => isShown && setTokens(getTokens(code, id) ?? undefined),
        // The code stays readable without its colors.
        () => {},
      );
    }
    return () => {
      isShown = false;
    };
  }, [code, id]);

  const parts: ReactNode[] = [];
  let at = 0;
  for (const { from, to, kind } of tokens ?? []) {
    parts.push(
      code.slice(at, from),
      <span key={from} data-token={kind}>
        {code.slice(from, to)}
      </span>,
    );
    at = to;
  }
  return (
    <pre
      data-language={getLanguageName(language) ?? undefined}
      data-colored={tokens && ""}
    >
      <code>
        {parts}
        {code.slice(at)}
      </code>
    </pre>
  );
}
