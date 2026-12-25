import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingTasks } from "@/components/shared/loading";
import { CompletedFilter } from "@/components/completed/completed-filter";
import { CompletedView } from "@/components/completed/completed-view";
import { ViewTitle } from "@/components/shared/view-title";

export const metadata: Metadata = { title: "Completed · Stratum" };

export default function CompletedPage({
  searchParams,
}: PageProps<"/completed">) {
  return (
    <>
      <ViewTitle
        action={
          <Suspense>
            <CompletedFilter />
          </Suspense>
        }
      >
        Completed
      </ViewTitle>
      <Suspense fallback={<LoadingTasks />}>
        {searchParams.then(({ list, show }) => (
          <CompletedView list={list} show={show} />
        ))}
      </Suspense>
    </>
  );
}
