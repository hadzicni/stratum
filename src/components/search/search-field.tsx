"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SearchIcon } from "lucide-react";

import { Input } from "@/components/ui/input";
import { useShortcut } from "@/hooks/use-shortcut";
import { SEARCH_MAX_LENGTH } from "@/lib/search";
import { cn } from "@/lib/utils";

const SEARCH_AFTER_MS = 250;

const getSearchHref = (text: string) =>
  text ? `/search?q=${encodeURIComponent(text)}` : "/search";

/** Keeps the text in the URL as `q`, so that the results survive a reload. */
export function SearchField({
  label = "Search pages and tasks",
  getHref = getSearchHref,
  takesFocus = true,
  className,
}: {
  label?: string;
  getHref?: (text: string) => string;
  /** Whether the user is only here to search. */
  takesFocus?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const query = useSearchParams().get("q") ?? "";
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [searching, startSearch] = useTransition();
  // Set only until the URL has caught up with what the user typed.
  const [typed, setTyped] = useState<string>();
  if (typed === query && !searching) {
    setTyped(undefined);
  }

  useShortcut("/", () => {
    // Selecting alone does not give it the focus in Safari.
    inputRef.current?.focus();
    inputRef.current?.select();
  });

  // Next.js keeps hidden pages, so this runs each time the page is shown.
  useEffect(() => {
    if (takesFocus) {
      inputRef.current?.focus();
    }
    return () => {
      clearTimeout(timer.current);
      setTyped(undefined);
    };
  }, [takesFocus]);

  function search(text: string) {
    clearTimeout(timer.current);
    startSearch(() => {
      router.replace(getHref(text));
    });
  }

  function searchNow() {
    if (typed !== undefined) {
      search(typed);
    }
  }

  return (
    <form
      role="search"
      className={cn("relative", className)}
      onSubmit={(event) => {
        event.preventDefault();
        searchNow();
      }}
    >
      <SearchIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        className="h-11 pl-10.5"
        ref={inputRef}
        type="search"
        aria-label={label}
        placeholder={label}
        autoComplete="off"
        enterKeyHint="search"
        maxLength={SEARCH_MAX_LENGTH}
        value={typed ?? query}
        onChange={(event) => {
          const text = event.target.value;
          setTyped(text);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => search(text), SEARCH_AFTER_MS);
        }}
        // A search that is still waiting must not interrupt a click on a link.
        onBlur={searchNow}
      />
    </form>
  );
}
