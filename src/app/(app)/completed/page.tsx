import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingTasks } from "@/components/loading-tasks";
import { CompletedView } from "@/components/completed-view";

export const metadata: Metadata = { title: "Completed · Stratum" };

export default function CompletedPage() {
  return (
    <>
      <h1 className="sr-only">Completed</h1>
      <Suspense fallback={<LoadingTasks />}>
        <CompletedView />
      </Suspense>
    </>
  );
}
