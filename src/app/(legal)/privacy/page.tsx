import { Suspense } from "react";
import type { Metadata } from "next";

import { LegalText } from "@/components/legal/legal-text";

export const metadata: Metadata = { title: "Privacy policy · Stratum" };

export default function PrivacyPage() {
  return (
    <Suspense>
      <LegalText kind="privacy" />
    </Suspense>
  );
}
