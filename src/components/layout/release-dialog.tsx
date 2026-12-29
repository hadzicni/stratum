"use client";

import { ReleaseNotes } from "@/components/layout/release-notes";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { Release } from "@/lib/release";

/** Everything that a version changed. */
export function ReleaseDialog({
  release,
  open,
  onOpenChange,
}: {
  release: Release;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={`What’s new in ${release.version}`}
        titleHidden
        className="sm:max-w-xl"
      >
        <ReleaseNotes release={release} />
      </DialogContent>
    </Dialog>
  );
}
