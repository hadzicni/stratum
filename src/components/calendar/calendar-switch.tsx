import { useLayoutEffect, useRef } from "react";

import { ViewLink } from "@/components/shared/view-link";
import { getMonthHref } from "@/lib/dates/month";
import { getDayHref } from "@/lib/dates/week";
import { getYearHref } from "@/lib/dates/year";
import { getTiming } from "@/lib/motion/motion";
import { cn } from "@/lib/utils";

/** Below this, the switch has a row of its own under the head of the view. */
const placeClass = {
  head: "max-xl:hidden",
  row: "-mt-1 mb-3 md:-mt-3 md:mb-4 md:w-fit xl:hidden",
};

/** Where the mark was when the user chose another view, whose switch lets it go on from there. */
let left: { place: keyof typeof placeClass; column: number } | undefined;

/** Leads from the week, the month or the year to the other two, at the same date. */
export function CalendarSwitch({
  current,
  date,
  today,
  place,
}: {
  current: "week" | "month" | "year";
  date: string;
  today: string;
  place: keyof typeof placeClass;
}) {
  const views = [
    { id: "week", label: "Week", href: getDayHref(date, today) },
    {
      id: "month",
      label: "Month",
      href: getMonthHref(date.slice(0, 7), today),
    },
    { id: "year", label: "Year", href: getYearHref(date.slice(0, 4), today) },
  ] as const;
  const column = views.findIndex(({ id }) => id === current);
  const mark = useRef<HTMLSpanElement>(null);

  // Also when Next.js shows a view again that it kept.
  useLayoutEffect(() => {
    if (left?.place !== place) {
      return;
    }
    const steps = left.column - column;
    left = undefined;
    const timing = getTiming("travel");
    if (steps && timing) {
      mark.current?.animate(
        // One column and the gap next to it.
        { translate: [`calc(${steps} * (100% + 0.125rem)) 0`, "0 0"] },
        timing,
      );
    }
  }, [place, column]);

  return (
    <nav
      aria-label="Calendar"
      className={cn(
        "grid shrink-0 grid-cols-3 gap-0.5 rounded-lg bg-muted p-0.5",
        placeClass[place],
      )}
    >
      <span
        ref={mark}
        style={{ gridColumn: column + 1 }}
        className="row-start-1 rounded-md bg-background"
      />
      {views.map(({ id, label, href }, index) => (
        <ViewLink
          key={id}
          href={href}
          aria-current={id === current ? "page" : undefined}
          style={{ gridColumn: index + 1 }}
          className="relative row-start-1 flex h-7 items-center justify-center rounded-md px-3 text-sm text-muted-foreground hover:text-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground pointer-coarse:h-9"
          onNavigate={() => {
            left = { place, column };
          }}
        >
          {label}
        </ViewLink>
      ))}
    </nav>
  );
}
