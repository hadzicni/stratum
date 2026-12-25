"use client";

import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { XIcon } from "lucide-react";

import type { SeenReleaseResponse } from "@/app/api/release/seen/route";
import { saveSeenReleaseAction } from "@/app/account-actions";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { getNotice, summarize, type Notice, type Release } from "@/lib/release";
import { getReleaseHref } from "@/lib/repository";

const CHECK_EVERY_MS = 10 * 60 * 1000;

type State = { open: boolean; setOpen: (open: boolean) => void };

const Context = createContext<State>({ open: false, setOpen: () => {} });

export const useWhatsNew = () => useContext(Context);

/** Lets the whole app open what is new. */
export function WhatsNewProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Context value={useMemo(() => ({ open, setOpen }), [open])}>
      {children}
    </Context>
  );
}

export function WhatsNewButton() {
  const { setOpen } = useWhatsNew();
  return (
    <Button variant="outline" onClick={() => setOpen(true)}>
      What&rsquo;s new
    </Button>
  );
}

async function load<T>(path: string): Promise<T> {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`${path} answered with ${response.status}.`);
  }
  return response.json();
}

/**
 * Asks the server for its version, which may be newer than the one of this tab, and
 * for the one the user has seen, maybe on another device.
 */
async function loadRelease() {
  try {
    const [release, { seen }] = await Promise.all([
      load<Release>("/api/release"),
      load<SeenReleaseResponse>("/api/release/seen"),
    ]);
    return { release, seen };
  } catch {
    // Offline, signed out, or the server is just starting again.
    return undefined;
  }
}

/** The buttons of the card leave with it. */
const focusContent = () =>
  document.getElementById("content")?.focus({ preventScroll: true });

/**
 * A card that comes once after an update, or when this tab is older than the server,
 * and the dialog with everything that is new.
 */
export function WhatsNew({ version }: { version: string }) {
  const { open, setOpen } = useWhatsNew();
  const [release, setRelease] = useState<Release>();
  const [notice, setNotice] = useState<Notice>();
  const [leaving, setLeaving] = useState(false);
  /** The version whose card the user has closed in this tab. */
  const [dismissed, setDismissed] = useState<string>();

  const check = useEffectEvent(async () => {
    const loaded = await loadRelease();
    if (!loaded) {
      return;
    }
    const { release: latest, seen } = loaded;
    const next = getNotice({ running: version, latest: latest.version, seen });
    setRelease(latest);
    if (next && latest.version !== dismissed) {
      setNotice(next);
      setLeaving(false);
    } else {
      // Seen in another tab or on another device.
      setLeaving(true);
    }
  });

  useEffect(() => {
    const checkIfVisible = () => {
      if (document.visibilityState === "visible") {
        void check();
      }
    };
    checkIfVisible();
    const timer = setInterval(checkIfVisible, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", checkIfVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", checkIfVisible);
    };
  }, []);

  function dismiss() {
    setDismissed(release?.version);
    setLeaving(true);
    if (notice === "new") {
      // If this fails, the card comes back with the next visit.
      saveSeenReleaseAction().catch(() => {});
    }
  }

  return (
    <>
      <div
        role="status"
        className="pointer-events-none fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-20 flex justify-center md:top-auto md:right-6 md:bottom-6 md:left-auto"
      >
        {release && notice && (
          <div
            key={`${notice} ${release.version}`}
            data-leaving={leaving ? "" : undefined}
            className="pointer-events-auto flex w-full max-w-sm animate-in gap-3.5 rounded-xl bg-popover p-4 text-popover-foreground shadow-raised ring-1 ring-foreground/8 duration-calm ease-settle zoom-in-95 fade-in slide-in-from-top-4 data-leaving:pointer-events-none data-leaving:animate-out data-leaving:duration-quick data-leaving:fill-mode-forwards data-leaving:zoom-out-95 data-leaving:fade-out data-leaving:slide-out-to-top-2 md:w-80 md:slide-in-from-bottom-4 md:data-leaving:slide-out-to-bottom-2"
            onAnimationEnd={(event) => {
              if (leaving && event.target === event.currentTarget) {
                setNotice(undefined);
              }
            }}
          >
            <Logo className="size-10 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="font-medium">
                Stratum {release.version} is{" "}
                {notice === "outdated" ? "ready" : "here"}
              </p>
              <p className="text-sm text-muted-foreground">
                {notice === "outdated"
                  ? "Reload the page to use it."
                  : summarize(release)}
              </p>
              <Button
                size="sm"
                className="mt-3"
                onClick={() => {
                  if (notice === "outdated") {
                    location.reload();
                  } else {
                    setOpen(true);
                  }
                }}
              >
                {notice === "outdated" ? "Reload" : "See what’s new"}
              </Button>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={notice === "outdated" ? "Later" : "Close"}
              className="-mt-1.5 -mr-1.5"
              onClick={() => {
                dismiss();
                focusContent();
              }}
            >
              <XIcon />
            </Button>
          </div>
        )}
      </div>
      <Dialog
        open={open}
        onOpenChange={(open) => {
          setOpen(open);
          // Whoever has seen the news, from wherever, does not need the card.
          if (!open && notice === "new") {
            dismiss();
          }
        }}
      >
        <DialogContent
          title={`What’s new in ${release?.version ?? version}`}
          className="sm:max-w-lg"
        >
          <ReleaseNotes release={release ?? { version, sections: [] }} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function ReleaseNotes({ release }: { release: Release }) {
  return (
    <div
      // Can be scrolled by keyboard.
      tabIndex={0}
      role="group"
      aria-label="Changes"
      className="-mx-5 -mb-5 min-h-0 overflow-y-auto overscroll-contain px-5 pb-5 outline-none"
    >
      {release.sections.map(({ title, changes }) => (
        <section key={title} className="mb-6">
          <h3 className="mb-1.5 text-sm font-medium text-muted-foreground">
            {title}
          </h3>
          <ul>
            {changes.map((change) => (
              <li key={change} className="py-1.5">
                {change}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <a
        href={getReleaseHref(release.version)}
        target="_blank"
        rel="noreferrer"
        className="rounded-sm text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        Release notes on GitHub
      </a>
    </div>
  );
}
