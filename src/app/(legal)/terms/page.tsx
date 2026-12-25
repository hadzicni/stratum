import { Suspense } from "react";
import type { Metadata } from "next";

import { LegalText } from "@/components/legal/legal-text";

export const metadata: Metadata = { title: "Terms of use · Stratum" };

export default function TermsPage() {
  return (
    <Suspense>
      <LegalText kind="terms" />
    </Suspense>
  );
}
