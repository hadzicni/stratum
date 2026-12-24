import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingTasks } from "@/components/loading-tasks";
import { SearchField } from "@/components/search-field";
import { SearchResults } from "@/components/search-results";

export const metadata: Metadata = { title: "Search · Stratum" };

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="space-y-6">
      <h1 className="sr-only">Search</h1>
      <Suspense fallback={<div className="h-8" />}>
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
