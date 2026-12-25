import { Suspense } from "react";
import type { Metadata } from "next";

import { SearchField } from "@/components/search/search-field";
import { SearchResults } from "@/components/search/search-results";
import { LoadingTasks } from "@/components/shared/loading";
import { ViewTitle } from "@/components/shared/view-title";

export const metadata: Metadata = { title: "Search · Stratum" };

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div>
      <ViewTitle>Search</ViewTitle>
      <Suspense fallback={<div className="h-11" />}>
        <SearchField className="mb-5" />
      </Suspense>
      <Suspense fallback={<LoadingTasks />}>
        {searchParams.then(({ q }) => (
          <SearchResults query={q} />
        ))}
      </Suspense>
    </div>
  );
}
