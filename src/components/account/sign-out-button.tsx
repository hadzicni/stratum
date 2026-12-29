"use client";

import { useState } from "react";
import { LogOutIcon } from "lucide-react";

import { signOutDeviceAction } from "@/actions/account";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/auth-client";

async function signOut(everywhere: boolean): Promise<boolean> {
  try {
    if (everywhere) {
      // This device comes last, since nothing could be asked for after it.
      await signOutDeviceAction();
    }
    const { error } = await authClient.signOut();
    return !error;
  } catch {
    return false;
  }
}

/** Signs out this device, or all of them, and leads to the sign-in. */
export function SignOutButton({
  everywhere = false,
}: {
  everywhere?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleSignOut() {
    setPending(true);
    setFailed(false);
    if (!(await signOut(everywhere))) {
      setFailed(true);
      setPending(false);
      return;
    }
    // A full page load drops anything cached for this user.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }

  return (
    <div className="flex items-center gap-3">
      <Button
        variant={everywhere ? "secondary" : "ghost"}
        // Its text ends where everything else does, on either side.
        className={everywhere ? undefined : "-mx-3.5"}
        onClick={handleSignOut}
        disabled={pending}
      >
        {everywhere ? (
          "Sign out all devices"
        ) : (
          <>
            <LogOutIcon />
            Sign out
          </>
        )}
      </Button>
      <span role="alert" className="text-sm text-destructive empty:hidden">
        {failed ? "Could not sign out." : null}
      </span>
    </div>
  );
}
