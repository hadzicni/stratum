import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingTasks } from "@/components/loading-tasks";
import { SearchField } from "@/components/search-field";
import { SearchResults } from "@/components/search-results";
import { ViewTitle } from "@/components/view-title";

export const metadata: Metadata = { title: "Search · Stratum" };

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div>
      <ViewTitle>Search</ViewTitle>
      <Suspense fallback={<div className="h-11" />}>
        <SearchField />
      </Suspense>
      <Suspense fallback={<LoadingTasks />}>
        {searchParams.then(({ q }) => (
          <SearchResults query={q} />
        ))}
      </Suspense>
    </div>
  );
}
