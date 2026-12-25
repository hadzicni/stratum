import { formatShortDate } from "@/lib/dates/due-date";

/** Up to here, a strip fills in equal steps, so that a small number looks small. */
const FULL_AT_LEAST = 6;

/** How something changed from week to week, as strips. They have no color, as no day is meant. */
export function WeekBars({
  label,
  weeks,
  today,
}: {
  label: string;
  /** The first one first, up to this week. */
  weeks: { week: string; value: number }[];
  today: string;
}) {
  const full = Math.max(FULL_AT_LEAST, ...weeks.map(({ value }) => value));
  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">
          {weeks.at(-1)?.value.toLocaleString("en-US")} this week
        </span>
      </figcaption>
      <ol className="flex gap-1 sm:gap-1.5">
        {weeks.map(({ week, value }, index) => {
          const fromEnd = weeks.length - 1 - index;
          const date = formatShortDate(week, today);
          const name = `${fromEnd === 0 ? "This week" : `Week of ${date}`}: ${value.toLocaleString("en-US")}`;
          return (
            <li key={week} title={name} className="group/strip min-w-0 flex-1">
              <span className="sr-only">{name}</span>
              <span
                aria-hidden="true"
                className="flex h-18 flex-col justify-end overflow-hidden rounded-md bg-muted"
              >
                <span
                  className="rounded-md bg-foreground/55 transition-colors group-hover/strip:bg-foreground/80"
                  style={{ height: `${(value / full) * 100}%` }}
                />
              </span>
              {/* Every date would be too close to the next one. */}
              {index % 4 === 0 && (
                <span
                  aria-hidden="true"
                  className="mt-1.5 block w-0 text-xs whitespace-nowrap text-muted-foreground"
                >
                  {date}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
