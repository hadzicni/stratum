import { useEffect, useState } from "react";

import type { SearchResponse } from "@/app/api/search/route";

const SEARCH_AFTER_MS = 120;

type Found = SearchResponse & {
  /** What was searched for. It is not the current query while searching. */
  query: string;
};

/** Asks the server for pages and tasks once the user stops typing. */
export function useSearch(query: string): Found {
  const [found, setFound] = useState<Found>({
    query: "",
    pages: [],
    tasks: [],
  });

  useEffect(() => {
    if (!query) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      let result: SearchResponse = { pages: [], tasks: [] };
      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(query)}`,
          { signal: controller.signal },
        );
        if (response.ok) {
          result = await response.json();
        }
      } catch {
        // Without a connection, the names of pages and lists still work.
      }
      if (!controller.signal.aborted) {
        setFound({ query, ...result });
      }
    }, SEARCH_AFTER_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return found;
}
