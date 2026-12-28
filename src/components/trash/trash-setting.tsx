"use client";

import { useOptimistic } from "react";

import { setTrashExpiresAction } from "@/actions/account";
import { Button } from "@/components/ui/button";
import { useServerChange } from "@/hooks/use-server-change";
import { TRASH_DAYS } from "@/lib/pages/trash-days";

/** Says how long things stay in the trash, and changes that. */
export function TrashSetting({ expires }: { expires: boolean }) {
  const [shown, show] = useOptimistic(expires);
  const [, startChange] = useServerChange();

  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <p
        role="status"
        className="min-w-0 flex-1 basis-60 text-pretty text-muted-foreground"
      >
        {shown
          ? `Pages and tasks are deleted for good after ${TRASH_DAYS} days in here.`
          : "Pages and tasks stay here until you delete them for good."}
      </p>
      <Button
        variant="outline"
        size="sm"
        onClick={() =>
          startChange(async () => {
            show(!shown);
            await setTrashExpiresAction(!shown);
          })
        }
      >
        {shown ? "Keep everything" : `Delete after ${TRASH_DAYS} days`}
      </Button>
    </div>
  );
}
