"use client";

import { useOptimistic } from "react";

import { setSignUpOpenAction } from "@/app/admin-actions";
import { Button } from "@/components/ui/button";
import { useServerChange } from "@/lib/use-server-change";

/** Opens or closes the registration for everyone. */
export function SignUpSetting({ open }: { open: boolean }) {
  const [shown, show] = useOptimistic(open);
  const [, startChange] = useServerChange();

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div role="status" className="min-w-0 flex-1 basis-60">
        <p className="font-medium">
          {shown ? "Registration is open" : "Registration is closed"}
        </p>
        <p className="text-sm text-muted-foreground">
          {shown
            ? "Anyone who can reach this address can create an account."
            : "Nobody can create an account. Those that exist stay as they are."}
        </p>
      </div>
      <Button
        variant="outline"
        onClick={() =>
          startChange(async () => {
            show(!shown);
            await setSignUpOpenAction(!shown);
          })
        }
      >
        {shown ? "Close registration" : "Open registration"}
      </Button>
    </div>
  );
}
