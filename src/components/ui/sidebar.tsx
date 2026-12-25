"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { PanelLeftIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useIsMobile } from "@/lib/use-is-mobile";
import { cn } from "@/lib/utils";

/*
 * The sidebar of shadcn/ui, with its "inset" look: the content is a sheet next to it.
 * Whether it is collapsed is an attribute of <html>, which is there before the first
 * paint. Style what changes then with `collapsed:`.
 */

type SidebarState = {
  /** Whether it has its full width next to the content. */
  open: boolean;
  isMobile: boolean;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  toggleSidebar: () => void;
};

const SidebarContext = createContext<SidebarState | null>(null);

function useSidebar() {
  const context = useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.");
  }
  return context;
}

function SidebarProvider({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const isMobile = useIsMobile();
  const [openMobile, setOpenMobile] = useState(false);
  const toggleSidebar = useCallback(() => {
    if (isMobile) {
      setOpenMobile((open) => !open);
    } else {
      onOpenChange(!open);
    }
  }, [isMobile, open, onOpenChange]);

  // Cmd+B or Ctrl+B.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.key.toLowerCase() === "b" &&
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        !event.altKey &&
        // The editor uses it for bold text.
        !event.defaultPrevented &&
        // What is behind a dialog stays as it is.
        !document.querySelector("[data-shade]:not([style*='display: none'] *)")
      ) {
        event.preventDefault();
        toggleSidebar();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar]);

  return (
    <SidebarContext
      value={useMemo(
        () => ({
          open,
          isMobile,
          openMobile: isMobile && openMobile,
          setOpenMobile,
          toggleSidebar,
        }),
        [open, isMobile, openMobile, toggleSidebar],
      )}
    >
      <TooltipProvider delay={200}>{children}</TooltipProvider>
    </SidebarContext>
  );
}

/** Lies next to the content, or in a sheet on a phone. */
function Sidebar({ children }: { children: ReactNode }) {
  const { isMobile, openMobile, setOpenMobile } = useSidebar();

  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={setOpenMobile}>
        <SheetContent
          title="Sidebar"
          className="bg-sidebar text-sidebar-foreground [view-transition-name:sidebar]"
          onClick={(event) => {
            // Also covers links to the page that is already open.
            if ((event.target as Element).closest("a")) {
              setOpenMobile(false);
            }
          }}
        >
          {children}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <aside
      data-slot="sidebar"
      aria-label="Sidebar"
      // A phone gets the sheet once the browser knows that it is one.
      className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-[width] duration-calm ease-settle md:flex collapsed:w-12"
    >
      {children}
    </aside>
  );
}

/** The sheet with the content. */
function SidebarInset({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-inset"
      className={cn(
        "relative isolate flex min-w-0 flex-1 flex-col bg-background md:my-2 md:mr-2 md:rounded-sheet",
        className,
      )}
      {...props}
    />
  );
}

/** Collapses the sidebar to its icons, or shows all of it again. */
function SidebarTrigger({ className }: { className?: string }) {
  const { open, toggleSidebar } = useSidebar();
  const label = open ? "Collapse sidebar" : "Expand sidebar";
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            aria-keyshortcuts="Meta+B Control+B"
            className={cn("max-md:hidden", className)}
            onClick={toggleSidebar}
          />
        }
      >
        <PanelLeftIcon />
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

function SidebarHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-header"
      className={cn(
        "flex h-13 shrink-0 items-center gap-2 pr-2 pl-4 md:h-16 collapsed:gap-0 collapsed:pl-2",
        className,
      )}
      {...props}
    />
  );
}

/** The part that scrolls. */
function SidebarContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-content"
      className={cn(
        // The marks lie behind all links, on the way from one to another.
        "isolate flex-1 space-y-6 overflow-x-clip overflow-y-auto overscroll-contain px-2 pt-1 pb-6 not-hover:not-focus-within:[scrollbar-color:transparent_transparent] collapsed:[scrollbar-width:none]",
        className,
      )}
      {...props}
    />
  );
}

function SidebarFooter({ className, ...props }: ComponentProps<"footer">) {
  return (
    <footer
      data-slot="sidebar-footer"
      className={cn(
        "isolate mx-2 shrink-0 border-t border-sidebar-border pt-2 pb-2.5 max-md:pb-[max(0.625rem,env(safe-area-inset-bottom))]",
        className,
      )}
      {...props}
    />
  );
}

/** A part of the sidebar with a name. */
function SidebarGroup({ className, ...props }: ComponentProps<"nav">) {
  return (
    <nav
      data-slot="sidebar-group"
      className={cn("min-w-0", className)}
      {...props}
    />
  );
}

function SidebarGroupLabel({ className, ...props }: ComponentProps<"h2">) {
  return (
    <h2
      data-slot="sidebar-group-label"
      className={cn("text-sm font-medium text-muted-foreground", className)}
      {...props}
    />
  );
}

/** Adds something to a group, next to its label. */
function SidebarGroupAction(
  props: ComponentProps<typeof Button> & { "aria-label": string },
) {
  return (
    <Button
      data-slot="sidebar-group-action"
      variant="ghost"
      size="icon-xs"
      title={props["aria-label"]}
      {...props}
    />
  );
}

function SidebarMenu({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu"
      className={cn("space-y-px", className)}
      {...props}
    />
  );
}

function SidebarMenuItem(props: ComponentProps<"li">) {
  return <li data-slot="sidebar-menu-item" {...props} />;
}

/** Apart from the rows, so that not all pages render again when the sidebar changes. */
function CollapsedTooltip({
  text,
  children,
}: {
  text: string;
  children: ReactNode;
}) {
  const { open, isMobile } = useSidebar();
  return (
    <Tooltip disabled={open || isMobile}>
      {children}
      <TooltipContent side="right">{text}</TooltipContent>
    </Tooltip>
  );
}

/** A row, with an icon and a name. */
function SidebarMenuButton({
  render,
  isActive = false,
  tooltip,
  className,
  children,
  ...props
}: useRender.ComponentProps<"button"> & {
  /** Marks the current view. The mark glides from one to the next. */
  isActive?: boolean;
  /** Its name, for while only the icons are there. */
  tooltip?: string;
}) {
  const button = useRender({
    defaultTagName: "button",
    render: tooltip ? <TooltipTrigger render={render} /> : render,
    props: mergeProps<"button">(
      {
        "aria-current": isActive ? "page" : undefined,
        className: cn(
          "relative flex h-8 w-full min-w-0 items-center gap-2.5 rounded-lg px-2 text-left text-sm transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground aria-[current=page]:bg-transparent aria-[current=page]:font-semibold aria-[current=page]:text-sidebar-primary pointer-coarse:h-10 pointer-coarse:text-base [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground aria-[current=page]:[&_svg]:text-sidebar-primary",
          className,
        ),
        children,
      },
      props,
    ),
    state: { slot: "sidebar-menu-button" },
  });
  return tooltip ? (
    <CollapsedTooltip text={tooltip}>{button}</CollapsedTooltip>
  ) : (
    button
  );
}

/** Does something with the row that it lies on. */
function SidebarMenuAction({
  className,
  ...props
}: ComponentProps<typeof Button>) {
  return (
    <Button
      data-slot="sidebar-menu-action"
      variant="ghost"
      size="icon-xs"
      className={cn(
        "hover:bg-[color-mix(in_oklab,var(--foreground)_10%,transparent)] pointer-coarse:size-8",
        className,
      )}
      {...props}
    />
  );
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
};
