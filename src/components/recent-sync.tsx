"use client";

import { useEffect } from "react";

import type { RecentResponse } from "@/app/api/recent/route";
import { receiveRecent } from "@/lib/recent";

/** Takes over what is recent from the server, also what was used on other devices. */
export function RecentSync({ recent }: { recent: string[] }) {
  useEffect(() => receiveRecent(recent), [recent]);

  useEffect(() => {
    async function load() {
      if (document.visibilityState !== "visible") {
        return;
      }
      try {
        const response = await fetch("/api/recent", { cache: "no-store" });
        if (response.ok) {
          const { recent }: RecentResponse = await response.json();
          receiveRecent(recent);
        }
      } catch {
        // Offline or signed out: what is known stays.
      }
    }
    document.addEventListener("visibilitychange", load);
    return () => document.removeEventListener("visibilitychange", load);
  }, []);

  return null;
}
