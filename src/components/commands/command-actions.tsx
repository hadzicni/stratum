"use client";

import type { Option } from "@/components/commands/command-list";
import { HighlightedText } from "@/components/search/highlighted-text";
import { findByName, getSearchWords } from "@/lib/search";

/** An option that is found by its name. */
export type Action = Omit<Option, "label"> & { name: string };

export type ActionsProps = {
  open: () => void;
  onBack: () => void;
  onClose: () => void;
};

/** Keeps what the text finds, or everything while there is none. */
export function findActions(actions: Action[], text: string): Option[] {
  const words = getSearchWords(text);
  const found = words.length
    ? findByName(actions, words, ({ name }) => name)
    : actions;
  return found.map(({ name, ...option }) => ({
    ...option,
    label: <HighlightedText text={name} words={words} />,
  }));
}
