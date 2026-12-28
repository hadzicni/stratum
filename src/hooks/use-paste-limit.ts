"use client";

import { useCallback, type ClipboardEvent } from "react";

import { useOfferUndo } from "@/components/shared/undo";

/**
 * For the `onPaste` of a field with a `maxLength`: says that the end of a pasted text did not
 * fit, which the browser leaves out without a word.
 */
export function usePasteLimit() {
  const notify = useOfferUndo();
  return useCallback(
    (event: ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { value, maxLength, selectionStart, selectionEnd } =
        event.currentTarget;
      const pasted = event.clipboardData.getData("text/plain");
      const selected = (selectionEnd ?? 0) - (selectionStart ?? 0);
      const over = value.length - selected + pasted.length - maxLength;
      if (maxLength >= 0 && over > 0) {
        notify({
          message: `There is room for ${maxLength} characters here. The end of what you pasted was left out.`,
        });
      }
    },
    [notify],
  );
}
