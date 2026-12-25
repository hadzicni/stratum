import Link from "next/link";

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
  const link = (name: string, to: number, possible: boolean) =>
    possible ? (
      <Link
        href={getHref(to)}
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        {name}
      </Link>
    ) : (
      <Button variant="outline" size="sm" disabled>
        {name}
      </Button>
    );
  return (
    <nav
      aria-label={label}
      className="flex flex-wrap items-center gap-2 border-t pt-5"
    >
      <p className="mr-auto text-sm text-muted-foreground">
        {((page - 1) * perPage + 1).toLocaleString("en-US")}–
        {last.toLocaleString("en-US")} of {total.toLocaleString("en-US")}
      </p>
      {link("Previous", page - 1, page > 1)}
      {link("Next", page + 1, last < total)}
    </nav>
  );
}
