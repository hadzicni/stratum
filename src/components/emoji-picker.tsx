"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PAGE_EMOJI } from "@/lib/emoji";
import { parseEmoji } from "@/lib/page-input";

export function EmojiPicker({
  current,
  onSelect,
}: {
  current: string | null;
  onSelect: (emoji: string | null) => void;
}) {
  const [query, setQuery] = useState("");
  const word = query.trim().toLowerCase();
  // Someone may also type or paste an emoji that is not in the selection.
  const typed = parseEmoji(query);
  const found = typed
    ? [{ emoji: typed, name: "typed" }]
    : PAGE_EMOJI.filter(({ name }) => name.includes(word));

  return (
    <div className="w-68 space-y-2">
      <Input
        className="h-9"
        aria-label="Search emoji"
        placeholder="Search or type an emoji"
        autoComplete="off"
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && word && found.length > 0) {
            event.preventDefault();
            onSelect(found[0].emoji);
          }
        }}
      />
      {found.length > 0 ? (
        <div className="-mx-1 grid max-h-56 grid-cols-8 overflow-y-auto overscroll-contain p-1">
          {found.map(({ emoji, name }) => (
            <button
              key={emoji}
              type="button"
              aria-label={name}
              title={name}
              aria-pressed={emoji === current}
              className="grid aspect-square place-items-center rounded-sm text-xl transition-colors hover:bg-accent aria-pressed:bg-accent"
              onClick={() => onSelect(emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>
      ) : (
        <p className="px-1 py-3 text-sm text-muted-foreground">
          No emoji found. You can also type one yourself.
        </p>
      )}
      {current && (
        <Button
          variant="ghost"
          size="sm"
          className="w-full"
          onClick={() => onSelect(null)}
        >
          Remove icon
        </Button>
      )}
    </div>
  );
}
