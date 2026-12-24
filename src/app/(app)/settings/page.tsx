import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingSettings } from "@/components/loading";
import { SettingsView } from "@/components/settings-view";
import { ViewTitle } from "@/components/view-title";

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
