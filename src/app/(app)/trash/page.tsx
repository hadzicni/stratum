import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingTasks } from "@/components/loading";
import { TrashView } from "@/components/trash-view";
import { ViewTitle } from "@/components/view-title";

export const metadata: Metadata = { title: "Trash · Stratum" };

export default function TrashPage() {
  return (
    <>
      <ViewTitle
        detail={
          <p className="mt-1 text-muted-foreground">
            Pages and tasks stay here until you delete them for good.
          </p>
        }
      >
        Trash
      </ViewTitle>
      <Suspense fallback={<LoadingTasks />}>
        <TrashView />
      </Suspense>
    </>
  );
}
