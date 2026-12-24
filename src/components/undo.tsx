"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useTransition,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";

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
  const [offer, setOffer] = useState<UndoOffer>();
  // Someone about to undo should not see the button disappear.
  const [paused, setPaused] = useState(false);
  const [undoing, startUndo] = useTransition();

  useEffect(() => {
    if (!offer || paused || undoing) {
      return;
    }
    const timer = setTimeout(() => setOffer(undefined), VISIBLE_FOR_MS);
    return () => clearTimeout(timer);
  }, [offer, paused, undoing]);

  function handleUndo() {
    if (offer?.undo) {
      const { undo } = offer;
      startUndo(async () => {
        await undo();
        setOffer(undefined);
        setPaused(false);
      });
    }
  }

  return (
    <UndoContext value={setOffer}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-6"
      >
        {offer && (
          <div
            className="pointer-events-auto flex max-w-full animate-in items-center gap-3 rounded-lg bg-foreground py-1.5 pr-1.5 pl-4 text-sm text-background shadow-raised duration-200 fade-in slide-in-from-bottom-3"
            onPointerEnter={() => setPaused(true)}
            onPointerLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            <span className="truncate">{offer.message}</span>
            {offer.undo && (
              <Button
                variant="ghost"
                size="sm"
                className="text-background underline underline-offset-4 hover:bg-background/15 hover:text-background focus-visible:outline-background"
                onClick={handleUndo}
                disabled={undoing}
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
