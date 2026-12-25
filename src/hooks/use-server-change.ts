import { useTransition } from "react";

import { useOfferUndo } from "@/components/shared/undo";
import { describeFailure } from "@/lib/failure";

/**
 * Like `useTransition`, for something that the server does. If it fails, the view stays,
 * what was only shown so far goes back, and the user is told.
 */
export function useServerChange() {
  const offerUndo = useOfferUndo();
  const [pending, startTransition] = useTransition();

  const change = (action: () => Promise<void>, onFail?: () => void) =>
    startTransition(async () => {
      try {
        await action();
      } catch (error) {
        offerUndo({ message: describeFailure(error) });
        onFail?.();
      }
    });

  return [pending, change] as const;
}
