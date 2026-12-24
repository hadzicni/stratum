import { CheckIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];

const TASKS = [
  { title: "Book the ferry to Bergen", detail: "Tomorrow", weekday: 4 },
  { title: "Ask Anna for her tent", detail: "Sat, Jun 6", weekday: 6 },
  { title: "Renew the passport", weekday: 3, done: true },
];

/** A page in front of a week, to show what waits behind the form. Decorative. */
export function AuthPreview() {
  return (
    <div
      aria-hidden="true"
      className="relative m-2 hidden flex-1 overflow-hidden rounded-sheet select-none lg:block"
    >
      <div className="flex h-full gap-1.5">
        {WEEKDAYS.map((weekday) => (
          <div
            key={weekday}
            data-weekday={weekday}
            className="flex-1 rounded-xl bg-day-line"
          />
        ))}
      </div>
      <div className="absolute top-[28%] -right-24 -bottom-8 left-[12%] rounded-sheet bg-background px-12 pt-12 shadow-raised">
        <p className="text-[3.25rem] leading-none">🏔️</p>
        <p className="mt-5 text-title font-bold">Trip to Norway</p>
        <p className="mt-4 max-w-sm text-[1rem] leading-[1.65]">
          Two weeks in June, by train and ferry. We start in Oslo and follow the
          coast to the north.
        </p>
        <p className="mt-8 mb-3 text-lg font-semibold tracking-tight">
          Before we leave
        </p>
        <ul className="max-w-sm space-y-3.5">
          {TASKS.map(({ title, detail, weekday, done }) => (
            <li
              key={title}
              data-weekday={weekday}
              className="flex items-center gap-3"
            >
              <span
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] border-day/75",
                  done && "border-day bg-day text-primary-foreground",
                )}
              >
                {done && <CheckIcon className="size-3.5 stroke-[3]" />}
              </span>
              <span
                className={cn(done && "text-muted-foreground line-through")}
              >
                {title}
              </span>
              <span className="ml-auto rounded-md bg-day-tint px-1.5 text-sm font-medium text-day empty:hidden">
                {detail}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
