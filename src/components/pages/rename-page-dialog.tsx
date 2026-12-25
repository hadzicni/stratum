"use client";

import { useId, useState, useTransition, type FormEvent } from "react";

import { renamePageAction } from "@/app/page-actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
} from "@/components/ui/dialog";
import { TitleInput } from "@/components/ui/input";
import { describeFailure } from "@/lib/failure";
import { MAX_PAGE_TITLE_LENGTH } from "@/lib/pages/page-input";
import { UNTITLED, type PageNode } from "@/lib/pages/page-tree";

export function RenamePageDialog({
  page,
  open,
  onOpenChange,
}: {
  page: PageNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const errorId = useId();
  const [error, setError] = useState<string>();
  const [pending, startRename] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = String(new FormData(event.currentTarget).get("title"));
    startRename(async () => {
      try {
        const result = await renamePageAction(page.id, title);
        setError(result.status === "invalid" ? result.error : undefined);
        if (result.status !== "invalid") {
          onOpenChange(false);
        }
      } catch (error) {
        setError(describeFailure(error));
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={page.isFolder ? "Rename folder" : "Rename page"}
        titleQuiet
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <TitleInput
            name="title"
            aria-label={page.isFolder ? "Name" : "Title"}
            aria-describedby={errorId}
            placeholder={UNTITLED}
            required={page.isFolder}
            maxLength={MAX_PAGE_TITLE_LENGTH}
            defaultValue={page.title}
            onFocus={(event) => event.currentTarget.select()}
          />
          <p
            id={errorId}
            aria-live="polite"
            className="text-sm text-destructive empty:hidden"
          >
            {error}
          </p>
          <DialogActions>
            <DialogClose render={<Button variant="ghost" />}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={pending}>
              Rename
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
