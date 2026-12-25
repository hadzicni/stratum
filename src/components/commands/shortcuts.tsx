"use client";

import {
  createContext,
  Fragment,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useIsApple } from "@/hooks/use-is-apple";
import { useShortcut } from "@/hooks/use-shortcut";
import {
  getKeyLabel,
  getShortcutGroups,
  getSpokenKeys,
  splitKeys,
} from "@/lib/shortcuts";

type State = { open: boolean; setOpen: (open: boolean) => void };

const Context = createContext<State>({ open: false, setOpen: () => {} });

export const useShortcuts = () => useContext(Context);

/** Lets the whole app open the list of shortcuts, also with "?". */
export function ShortcutsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useShortcut("?", () => setOpen(true));

  return (
    <Context value={useMemo(() => ({ open, setOpen }), [open])}>
      {children}
    </Context>
  );
}

/** Opens the list with a click. Without a keyboard, nobody needs it. */
export function ShortcutsButton() {
  const { setOpen } = useShortcuts();
  return (
    <Button
      variant="outline"
      className="pointer-coarse:hidden"
      onClick={() => setOpen(true)}
    >
      Keyboard shortcuts
    </Button>
  );
}

/** All shortcuts, those of the current view first. */
export function ShortcutsDialog() {
  const { open, setOpen } = useShortcuts();
  const pathname = usePathname();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent title="Keyboard shortcuts" className="sm:max-w-3xl">
        <div
          // Can be scrolled by keyboard.
          tabIndex={0}
          role="group"
          aria-label="Shortcuts by view"
          className="-mx-5 -mb-5 min-h-0 overflow-y-auto overscroll-contain px-5 pb-5 outline-none sm:columns-2 sm:gap-10"
        >
          {getShortcutGroups(pathname).map(({ title, shortcuts }) => (
            <section key={title} className="mb-6 break-inside-avoid">
              <h3 className="mb-1.5 text-sm font-medium text-muted-foreground">
                {title}
              </h3>
              <dl>
                {shortcuts.map(({ does, keys }) => (
                  <div
                    key={does}
                    className="flex min-h-8 items-center gap-4 py-1"
                  >
                    <dt className="min-w-0 flex-1">{does}</dt>
                    <dd className="flex max-w-3/5 shrink-0 flex-wrap justify-end gap-x-3 gap-y-1.5">
                      {keys.map((combination) => (
                        <Keys key={combination}>{combination}</Keys>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** A combination such as "Mod+K" or "g b" as it is on the keyboard. */
export function Keys({ children }: { children: string }) {
  const apple = useIsApple() ?? true;
  return (
    <span className="inline-flex items-center gap-[3px] whitespace-nowrap">
      <span className="sr-only">{getSpokenKeys(children, apple)}</span>
      {splitKeys(children).map((step, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <span
              aria-hidden="true"
              className="px-1 text-xs text-muted-foreground"
            >
              then
            </span>
          )}
          {step.map((key) => (
            <kbd key={key} aria-hidden="true" className="key">
              {getKeyLabel(key, apple)}
            </kbd>
          ))}
        </Fragment>
      ))}
    </span>
  );
}
