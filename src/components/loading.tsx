import { COLUMNS } from "@/lib/board";
import { cn } from "@/lib/utils";

const Bar = ({ className }: { className?: string }) => (
  <div className={cn("h-3.5 rounded-sm bg-muted", className)} />
);

const GROUPS = [["w-3/5", "w-2/5", "w-1/2"], ["w-1/2", "w-2/3"], ["w-2/5"]];

/** The outline of a view with tasks. */
export function LoadingTasks() {
  return (
    <div role="status" className="loading">
      <span className="sr-only">Loading tasks…</span>
      <div aria-hidden="true">
        {GROUPS.map((rows, index) => (
          <div key={index} className="space-y-5 pt-1 pb-8">
            <Bar className="w-20" />
            {rows.map((width) => (
              <div key={width} className="flex items-center gap-3">
                <Bar className="size-5 rounded-full" />
                <Bar className={width} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The outline of the board. */
export function LoadingBoard() {
  return (
    <div role="status" className="loading lg:flex lg:flex-1 lg:flex-col">
      <span className="sr-only">Loading board…</span>
      <div
        aria-hidden="true"
        className="mb-3 ml-1 flex h-12 flex-col justify-center gap-2 md:mb-2.5"
      >
        <Bar className="w-40" />
        <Bar className="h-3 w-28" />
      </div>
      <div
        aria-hidden="true"
        className="@container/board lg:flex lg:flex-1 lg:flex-col"
      >
        <div className="grid gap-2 lg:flex-1 @2xl/board:grid-cols-3">
          {COLUMNS.map(({ id }) => (
            <div
              key={id}
              className="h-72 rounded-xl bg-column last:bg-transparent nth-2:bg-column-doing lg:h-auto not-first:@max-2xl/board:hidden"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** The outline of the week. */
export function LoadingWeek() {
  return (
    <div role="status" className="loading lg:flex lg:flex-1 lg:flex-col">
      <span className="sr-only">Loading week…</span>
      <div aria-hidden="true" className="mb-3 flex h-8 items-center md:mb-2.5">
        <Bar className="w-28" />
      </div>
      <div
        aria-hidden="true"
        className="flex flex-col gap-1 lg:flex-1 lg:flex-row lg:gap-1.5"
      >
        {Array.from({ length: 7 }, (_, index) => (
          <div
            key={index}
            className="h-12 rounded-xl bg-muted lg:h-auto lg:flex-1"
          />
        ))}
      </div>
    </div>
  );
}

/** The outline of a page with text. */
export function LoadingPage() {
  return (
    <div role="status" className="loading">
      <span className="sr-only">Loading page…</span>
      <div aria-hidden="true" className="space-y-3.5 pt-8 md:pt-2">
        <Bar className="mb-8 h-9 w-3/5 rounded-md" />
        <Bar className="w-full" />
        <Bar className="w-11/12" />
        <Bar className="w-2/3" />
        <Bar className="mt-9! h-5 w-1/3" />
        <Bar className="w-5/6" />
        <Bar className="w-3/4" />
      </div>
    </div>
  );
}

/** The outline of the account. */
export function LoadingAccount() {
  return (
    <div role="status" className="loading">
      <span className="sr-only">Loading account…</span>
      <div aria-hidden="true" className="flex items-center gap-4">
        <Bar className="size-14 rounded-full" />
        <div className="space-y-3">
          <Bar className="w-32" />
          <Bar className="w-48" />
        </div>
      </div>
    </div>
  );
}

/** The outline of a section in the sidebar. */
export function LoadingNav({ title }: { title: string }) {
  return (
    <div role="status">
      <span className="sr-only">Loading {title.toLowerCase()}…</span>
      <div aria-hidden="true">
        <p className="flex h-7 items-center px-2 text-sm font-medium text-muted-foreground">
          {title}
        </p>
        <div className="loading space-y-4.5 px-2 pt-3">
          {["w-32", "w-24", "w-28"].map((width) => (
            <Bar key={width} className={cn("bg-sidebar-accent", width)} />
          ))}
        </div>
      </div>
    </div>
  );
}
