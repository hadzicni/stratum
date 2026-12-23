"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const views = [
  { href: "/", label: "Today" },
  { href: "/upcoming", label: "Upcoming" },
] as const;

export function ViewNav() {
  return <ViewLinks pathname={usePathname()} />;
}

/** The links without a current page, for while the path is not known yet. */
export function ViewLinks({ pathname }: { pathname?: string }) {
  return (
    <nav aria-label="Views" className="flex gap-5">
      {views.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className="rounded-sm text-2xl font-semibold tracking-tight text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:text-foreground"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
