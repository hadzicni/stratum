import { useEffect, useState } from "react";

import type { SearchResponse } from "@/app/api/search/route";

const SEARCH_AFTER_MS = 120;

type Found = SearchResponse & {
  /** What was searched for. It is not the current query while searching. */
  query: string;
  /** Whether the server could not be asked, so that there may be more. */
  failed: boolean;
};

const NOTHING: SearchResponse = { pages: [], tasks: [] };

/** What to say then. The names of pages, lists and projects are known without it. */
export const SEARCH_FAILED =
  "Only names were searched. Check your connection to find tasks and text too.";

/** Asks the server for pages and tasks once the user stops typing. */
export function useSearch(query: string): Found {
  const [found, setFound] = useState<Found>({
    query: "",
    failed: false,
    ...NOTHING,
  });

  useEffect(() => {
    if (!query) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      let result: SearchResponse | undefined;
      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(query)}`,
          { signal: controller.signal },
        );
        if (response.ok) {
          result = await response.json();
        }
      } catch {
        // Says so below.
      }
      if (!controller.signal.aborted) {
        setFound({ query, failed: !result, ...(result ?? NOTHING) });
      }
    }, SEARCH_AFTER_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return found;
}
