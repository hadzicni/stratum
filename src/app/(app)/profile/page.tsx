import { Suspense } from "react";
import type { Metadata } from "next";

import { ProfileView } from "@/components/account/profile-view";
import { LoadingProfile } from "@/components/shared/loading";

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
