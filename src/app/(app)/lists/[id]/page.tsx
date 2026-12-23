import { Suspense } from "react";
import type { Metadata } from "next";

import { ListView } from "@/components/list-view";
import { LoadingTasks } from "@/components/loading-tasks";

export const metadata: Metadata = { title: "List · Stratum" };

export default function ListPage({ params }: PageProps<"/lists/[id]">) {
  return (
    <Suspense fallback={<LoadingTasks />}>
      {params.then(({ id }) => (
        <ListView key={id} id={id} />
      ))}
    </Suspense>
  );
}
