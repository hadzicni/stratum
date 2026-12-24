"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { findPageIcon, searchPageIcons } from "@/lib/page-icons";

export function IconPicker({
  current,
  onSelect,
}: {
  current: string | null;
  /** Gets the emoji that the icon is saved as. */
  onSelect: (icon: string | null) => void;
}) {
  const [query, setQuery] = useState("");
  const found = searchPageIcons(query);
  const chosen = findPageIcon(current);

  return (
    <div className="w-68 space-y-2">
      <Input
        className="h-9"
        aria-label="Search icons"
        placeholder="Search icons"
        autoComplete="off"
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && query.trim() && found.length > 0) {
            event.preventDefault();
            onSelect(found[0].emoji);
          }
        }}
      />
      {found.length > 0 ? (
        <div className="-mx-1 grid max-h-56 grid-cols-7 overflow-y-auto overscroll-contain p-1">
          {found.map((option) => (
            <button
              key={option.emoji}
              type="button"
              aria-label={option.name}
              title={option.name}
              aria-pressed={option === chosen}
              className="grid aspect-square place-items-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground aria-pressed:bg-accent aria-pressed:text-foreground [&_svg]:size-5"
              onClick={() => onSelect(option.emoji)}
            >
              <option.Icon />
            </button>
          ))}
        </div>
      ) : (
        <p className="px-1 py-3 text-sm text-muted-foreground">
          No icon found. Try another word.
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
