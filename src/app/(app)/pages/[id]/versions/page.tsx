import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingPage } from "@/components/loading";
import { PageVersionsView } from "@/components/page-versions-view";

export const metadata: Metadata = { title: "Earlier versions · Stratum" };

export default function PageVersionsPage({
  params,
  searchParams,
}: PageProps<"/pages/[id]/versions">) {
  return (
    <Suspense fallback={<LoadingPage />}>
      {Promise.all([params, searchParams]).then(([{ id }, { version }]) => (
        <PageVersionsView key={id} id={id} versionId={version} />
      ))}
    </Suspense>
  );
}
