"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { SearchIcon } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { useShortcut } from "@/lib/use-shortcut";
import { cn } from "@/lib/utils";

const views = [
  { href: "/", label: "Today" },
  { href: "/upcoming", label: "Upcoming" },
  { href: "/completed", label: "Completed" },
] as const;

export function ViewNav() {
  const pathname = usePathname();
  const router = useRouter();

  useShortcut("/", () => {
    // The search page moves the focus to its field instead.
    if (pathname !== "/search") {
      router.push("/search");
    }
  });

  return <ViewLinks pathname={pathname} />;
}

/** The links without a current page, for while the path is not known yet. */
export function ViewLinks({ pathname }: { pathname?: string }) {
  return (
    <nav aria-label="Views" className="flex items-start justify-between gap-2">
      <div className="flex flex-wrap gap-x-3 sm:gap-x-5">
        {views.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            className="rounded-sm text-xl font-semibold tracking-tight text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:text-foreground sm:text-2xl"
          >
            {label}
          </Link>
        ))}
      </div>
      <Link
        href="/search"
        aria-label="Search"
        aria-current={pathname === "/search" ? "page" : undefined}
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon-sm" }),
          "text-muted-foreground aria-[current=page]:text-foreground",
        )}
      >
        <SearchIcon />
      </Link>
    </nav>
  );
}
