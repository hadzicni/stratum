import { ViewLink } from "@/components/shared/view-link";
import { getMonthHref } from "@/lib/dates/month";
import { getDayHref } from "@/lib/dates/week";
import { getYearHref } from "@/lib/dates/year";
import { cn } from "@/lib/utils";

/** Below this, the switch has a row of its own under the head of the view. */
const placeClass = {
  head: "max-xl:hidden",
  row: "-mt-1 mb-3 md:-mt-3 md:mb-4 md:w-fit xl:hidden",
};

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
  return (
    <nav
      aria-label="Calendar"
      className={cn(
        "grid shrink-0 grid-cols-3 gap-0.5 rounded-lg bg-muted p-0.5",
        placeClass[place],
      )}
    >
      {views.map(({ id, label, href }) => (
        <ViewLink
          key={id}
          href={href}
          aria-current={id === current ? "page" : undefined}
          className="flex h-7 items-center justify-center rounded-md px-3 text-sm text-muted-foreground hover:text-foreground aria-[current=page]:bg-background aria-[current=page]:font-medium aria-[current=page]:text-foreground pointer-coarse:h-9"
        >
          {label}
        </ViewLink>
      ))}
    </nav>
  );
}
