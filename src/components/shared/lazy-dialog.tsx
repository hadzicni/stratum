"use client";

import { useEffect, useEffectEvent, useState, type ComponentType } from "react";
import { flushSync } from "react-dom";

import { useOfferUndo } from "@/components/shared/undo";

type DialogProps = { open: boolean; onOpenChange: (open: boolean) => void };

/** Waits until the browser has nothing else to do. Safari cannot say when that is. */
function whenIdle(callback: () => void) {
  if (typeof requestIdleCallback === "function") {
    requestIdleCallback(callback);
  } else {
    setTimeout(callback, 200);
  }
}

/**
 * Makes a dialog whose code is not part of the view: it only comes once that is there, and
 * so before anyone opens it. The dialog is in the page from the first time on that it opens.
 */
export function lazyDialog<Props extends DialogProps>(
  load: () => Promise<ComponentType<Props>>,
): ComponentType<Props> {
  let loading: Promise<ComponentType<Props>> | undefined;

  function start() {
    loading ??= load();
    // Tried again the next time, for example after being offline.
    loading.catch(() => (loading = undefined));
    return loading;
  }

  return function LazyDialog(props: Props) {
    const { open, onOpenChange } = props;
    const offerUndo = useOfferUndo();
    const [Dialog, setDialog] = useState<ComponentType<Props>>();
    const [ready, setReady] = useState(false);

    const handleFail = useEffectEvent(() => {
      onOpenChange(false);
      offerUndo({
        message: "This did not load. Check your connection and try again.",
      });
    });

    useEffect(() => whenIdle(() => start().catch(() => {})), []);

    useEffect(() => {
      if (!open || Dialog) {
        return;
      }
      let left = false;
      start().then(
        (Dialog) => {
          if (!left) {
            // Closed at first, since it only comes in with a motion when it opens.
            flushSync(() => setDialog(() => Dialog));
            setReady(true);
          }
        },
        () => !left && handleFail(),
      );
      return () => {
        left = true;
      };
    }, [open, Dialog]);

    return Dialog && <Dialog {...props} open={open && ready} />;
  };
}
