"use client";

import { Button } from "@/components/ui/button";
import { useSignOut } from "@/hooks/use-sign-out";

/** Signs out all devices, also this one. */
export function SignOutEverywhere() {
  const [pending, signOut] = useSignOut(true);
  return (
    <Button variant="secondary" onClick={signOut} disabled={pending}>
      Sign out all devices
    </Button>
  );
}
