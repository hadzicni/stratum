"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import { describeFailure } from "@/lib/failure";

type UndoOffer = {
  message: string;
  /** Missing if there is nothing to undo. */
  undo?: () => Promise<void>;
};

const VISIBLE_FOR_MS = 10_000;

const UndoContext = createContext<(offer: UndoOffer) => void>(() => {});

/** Returns a function that offers to undo what the user just did. */
export const useOfferUndo = () => useContext(UndoContext);

export function UndoProvider({ children }: { children: ReactNode }) {
  // It stays while it leaves, so that it can be seen going.
  const [{ offer, leaving, count }, setState] = useState<{
    offer?: UndoOffer;
    leaving?: boolean;
    count: number;
  }>({ count: 0 });
  // Someone about to undo should not see the button disappear.
  const [paused, setPaused] = useState(false);
  const [undoing, startUndo] = useTransition();
  /** Where the focus was before it came to the button, which leaves. */
  const origin = useRef<HTMLElement>(undefined);

  const showOffer = useCallback(
    (offer: UndoOffer) =>
      setState(({ count }) => ({ offer, count: count + 1 })),
    [],
  );
  const leave = () => setState((state) => ({ ...state, leaving: true }));

  useEffect(() => {
    if (!offer || leaving || paused || undoing) {
      return;
    }
    const timer = setTimeout(leave, VISIBLE_FOR_MS);
    return () => clearTimeout(timer);
  }, [offer, leaving, paused, undoing]);

  function handleUndo() {
    if (offer?.undo) {
      const { undo } = offer;
      startUndo(async () => {
        try {
          await undo();
        } catch (error) {
          const message = describeFailure(error);
          setState((state) => ({ ...state, offer: { message, undo } }));
          return;
        }
        leave();
        setPaused(false);
        origin.current?.focus();
      });
    }
  }

  return (
    <UndoContext value={showOffer}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-60 flex justify-center px-6 transition-[translate] duration-calm ease-settle max-md:bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.75rem)] max-md:px-3 in-[:root:has([data-selection])]:md:-translate-y-14"
      >
        {offer && (
          <div
            // The next message comes in anew.
            key={count}
            data-leaving={leaving ? "" : undefined}
            className="pointer-events-auto flex max-w-full animate-in items-center gap-3 rounded-xl bg-foreground py-1.5 pr-1.5 pl-4 text-sm text-background shadow-raised duration-calm ease-settle zoom-in-95 fade-in slide-in-from-bottom-4 data-leaving:pointer-events-none data-leaving:animate-out data-leaving:duration-quick data-leaving:fill-mode-forwards data-leaving:zoom-out-95 data-leaving:fade-out data-leaving:slide-out-to-bottom-2"
            onAnimationEnd={(event) => {
              if (leaving && event.target === event.currentTarget) {
                setState(({ count }) => ({ count }));
              }
            }}
            onPointerEnter={() => setPaused(true)}
            onPointerLeave={() => setPaused(false)}
            onFocus={({ relatedTarget }) => {
              setPaused(true);
              origin.current =
                relatedTarget instanceof HTMLElement
                  ? relatedTarget
                  : undefined;
            }}
            onBlur={() => setPaused(false)}
          >
            <span className="line-clamp-2 py-1 wrap-anywhere">
              {offer.message}
            </span>
            {offer.undo && (
              <Button
                variant="ghost"
                size="sm"
                className="text-background underline underline-offset-4 hover:bg-background/15 hover:text-background focus-visible:outline-background"
                onClick={handleUndo}
                disabled={undoing || leaving}
              >
                Undo
              </Button>
            )}
          </div>
        )}
      </div>
    </UndoContext>
  );
}
