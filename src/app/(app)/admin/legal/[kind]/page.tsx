import { Suspense } from "react";
import type { Metadata } from "next";

import { LegalEditorView } from "@/components/admin/legal-editor-view";
import { LoadingAdmin } from "@/components/shared/loading";

export const metadata: Metadata = { title: "Legal · Stratum" };

export default function LegalEditorPage({
  params,
}: PageProps<"/admin/legal/[kind]">) {
  return (
    <Suspense fallback={<LoadingAdmin />}>
      {params.then(({ kind }) => (
        <LegalEditorView kind={kind} />
      ))}
    </Suspense>
  );
}
