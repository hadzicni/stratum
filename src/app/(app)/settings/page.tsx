import { Suspense } from "react";
import type { Metadata } from "next";

import { SettingsView } from "@/components/settings/settings-view";
import { LoadingSettings } from "@/components/shared/loading";
import { ViewTitle } from "@/components/shared/view-title";

export const metadata: Metadata = { title: "Settings · Stratum" };

export default function SettingsPage() {
  return (
    <>
      <ViewTitle>Settings</ViewTitle>
      <Suspense fallback={<LoadingSettings />}>
        <SettingsView />
      </Suspense>
    </>
  );
}
