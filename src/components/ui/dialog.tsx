"use client";

import {
  useEffect,
  useEffectEvent,
  useRef,
  type ComponentProps,
  type ReactNode,
} from "react";
import { Drawer as DialogPrimitive } from "@base-ui/react/drawer";

import { cn } from "@/lib/utils";

type RootProps = ComponentProps<typeof DialogPrimitive.Root>;

/**
 * Closes when Next.js hides the view it belongs to, so that it is not there again when
 * the user comes back. Like after a click next to it, what was typed stays.
 */
function Dialog({ open, onOpenChange, ...props }: RootProps) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const handleHide = useEffectEvent(() => {
    if (open) {
      const details = { reason: "outside-press" };
      onOpenChange?.(false, details as DialogPrimitive.Root.ChangeEventDetails);
    }
  });

  useEffect(() => {
    // Strict Mode runs effects twice, without hiding anything.
    clearTimeout(timer.current);
    return () => {
      timer.current = setTimeout(() => handleHide());
    };
  }, []);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange} {...props} />
  );
}

const DialogClose = DialogPrimitive.Close;

/**
 * Whether the user means to leave a dialog, or may only have missed it. The latter
 * should not discard what was typed.
 */
export const isCasualClose = (reason: string) =>
  reason === "outside-press" || reason === "swipe";

/**
 * A dialog in the upper half of the window. On a phone it is a sheet that comes from
 * the bottom and leaves with a swipe, see `.dialog`.
 */
function DialogContent({
  title,
  titleHidden,
  titleQuiet,
  description,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof DialogPrimitive.Popup>, "title"> & {
  title: ReactNode;
  /** Leaves the title to screen readers. */
  titleHidden?: boolean;
  /** Steps back behind a `TitleInput`. */
  titleQuiet?: boolean;
  description?: ReactNode;
}) {
  const popup = useRef<HTMLDivElement>(null);
  return (
    <DialogPrimitive.VirtualKeyboardProvider>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop
          data-shade=""
          className="fixed inset-0 z-50 bg-shade opacity-[calc(1-var(--drawer-swipe-progress,0))] transition-opacity duration-calm data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0"
        />
        <DialogPrimitive.Viewport className="fixed inset-0 z-50 flex justify-center max-sm:items-end max-sm:pt-10 max-sm:pb-[var(--drawer-keyboard-inset,0px)] sm:items-start sm:px-4 sm:pt-[12dvh] sm:pb-[12dvh]">
          <DialogPrimitive.Popup
            ref={popup}
            // The first field, but without opening the keyboard of a phone.
            initialFocus={(by) => by !== "touch" || popup.current}
            className={cn(
              "dialog relative z-50 flex max-h-full w-full pop flex-col rounded-t-sheet bg-popover pb-[env(safe-area-inset-bottom)] text-popover-foreground shadow-raised outline-none [--pop-y:0.75rem] sm:max-w-md sm:rounded-xl",
              className,
            )}
            {...props}
          >
            <span
              aria-hidden="true"
              className="absolute top-2 left-1/2 z-10 h-1 w-9 -translate-x-1/2 rounded-full bg-foreground/20 sm:hidden"
            />
            <DialogPrimitive.Content
              className={cn(
                "flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain rounded-[inherit]",
                titleHidden ? "max-sm:pt-3" : "gap-4 p-5 max-sm:pt-7",
              )}
            >
              <div
                className={cn(
                  titleHidden ? "sr-only" : "space-y-1.5",
                  titleQuiet && "-mb-2.5",
                )}
              >
                <DialogPrimitive.Title
                  className={cn(
                    "wrap-anywhere",
                    titleQuiet
                      ? "text-sm text-muted-foreground"
                      : "text-lg font-semibold",
                  )}
                >
                  {title}
                </DialogPrimitive.Title>
                {description && (
                  <DialogPrimitive.Description className="wrap-anywhere text-muted-foreground">
                    {description}
                  </DialogPrimitive.Description>
                )}
              </div>
              {children}
            </DialogPrimitive.Content>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Viewport>
      </DialogPrimitive.Portal>
    </DialogPrimitive.VirtualKeyboardProvider>
  );
}

function DialogActions({ children }: { children: ReactNode }) {
  return <div className="flex justify-end gap-2">{children}</div>;
}

export { Dialog, DialogActions, DialogClose, DialogContent };
