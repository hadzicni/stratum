import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingYear } from "@/components/loading";
import { YearView } from "@/components/year-view";

export const metadata: Metadata = { title: "Year · Stratum" };

export default function YearPage({ searchParams }: PageProps<"/year">) {
  return (
    // The layout gives the year all the room there is.
    <div data-wide="" className="lg:flex lg:h-full lg:flex-col">
      <Suspense fallback={<LoadingYear />}>
        {searchParams.then(({ year }) => (
          <YearView year={year} />
        ))}
      </Suspense>
    </div>
  );
}
