"use client";

import { useState, useTransition, type ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
} from "@/components/ui/dialog";
import { describeFailure } from "@/lib/failure";

/** Asks before something that cannot be undone. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  finalFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
} & Pick<ComponentProps<typeof DialogContent>, "finalFocus">) {
  const [pending, startConfirm] = useTransition();
  const [error, setError] = useState<string>();

  return (
    <Dialog
      open={open}
      onOpenChange={(open) => {
        setError(undefined);
        onOpenChange(open);
      }}
    >
      <DialogContent
        title={title}
        description={description}
        role="alertdialog"
        finalFocus={finalFocus}
      >
        <p aria-live="polite" className="text-sm text-destructive empty:hidden">
          {error}
        </p>
        <DialogActions>
          <DialogClose render={<Button variant="ghost" />} disabled={pending}>
            Cancel
          </DialogClose>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() =>
              startConfirm(async () => {
                try {
                  await onConfirm();
                  setError(undefined);
                  onOpenChange(false);
                } catch (error) {
                  setError(describeFailure(error));
                }
              })
            }
          >
            {confirmLabel}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
