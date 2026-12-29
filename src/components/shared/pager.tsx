import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";

/** Leads to what comes before and after the page that is shown, if there is more. */
export function Pager({
  label,
  page,
  perPage,
  total,
  getHref,
}: {
  label: string;
  /** Starts at 1. */
  page: number;
  perPage: number;
  total: number;
  getHref: (page: number) => string;
}) {
  if (total <= perPage) {
    return null;
  }
  const last = Math.min(page * perPage, total);
  const link = (
    name: string,
    icon: ReactNode,
    to: number,
    possible: boolean,
  ) =>
    possible ? (
      <Link
        href={getHref(to)}
        aria-label={name}
        title={name}
        className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
      >
        {icon}
      </Link>
    ) : (
      <Button variant="ghost" size="icon-sm" aria-label={name} disabled>
        {icon}
      </Button>
    );
  return (
    <nav aria-label={label} className="flex items-center gap-1 border-t pt-4">
      <p className="mr-auto text-sm text-muted-foreground">
        {((page - 1) * perPage + 1).toLocaleString("en-US")}–
        {last.toLocaleString("en-US")} of {total.toLocaleString("en-US")}
      </p>
      {link("Previous", <ChevronLeftIcon />, page - 1, page > 1)}
      {link("Next", <ChevronRightIcon />, page + 1, last < total)}
    </nav>
  );
}
