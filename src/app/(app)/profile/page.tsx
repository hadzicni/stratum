import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingProfile } from "@/components/loading";
import { ProfileView } from "@/components/profile-view";

export const metadata: Metadata = { title: "Profile · Stratum" };

export default function ProfilePage() {
  return (
    <>
      <h1 className="sr-only">Profile</h1>
      <Suspense fallback={<LoadingProfile />}>
        <ProfileView />
      </Suspense>
    </>
  );
}
