"use client";

import type { ReactNode } from "react";

import { SidebarProvider } from "@/components/ui/sidebar";
import { useSidebarOpen } from "@/hooks/use-sidebar-open";

/** Lets the whole app collapse the sidebar, and remembers it on this device. */
export function AppSidebarProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useSidebarOpen();
  return (
    <SidebarProvider open={open} onOpenChange={setOpen}>
      {children}
    </SidebarProvider>
  );
}
