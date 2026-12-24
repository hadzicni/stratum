"use client";

import { useState } from "react";
import { LogOutIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleSignOut() {
    setPending(true);
    setFailed(false);
    const result = await authClient
      .signOut()
      .catch(() => ({ error: { status: 0 } }));
    if (result.error) {
      setFailed(true);
      setPending(false);
      return;
    }
    // A full page load drops anything cached for this user.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }

  return (
    <>
      <span role="alert" className="text-sm text-destructive empty:hidden">
        {failed ? "Could not sign out." : null}
      </span>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Sign out"
        title="Sign out"
        onClick={handleSignOut}
        disabled={pending}
      >
        <LogOutIcon />
      </Button>
    </>
  );
}
