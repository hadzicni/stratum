import { viewHeadClass } from "@/components/shared/view-head";
import { pageGridClass } from "@/lib/pages/page-grid";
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

/** The head of the wide views, which all have the same height. */
const WideHead = () => (
  <div
    aria-hidden="true"
    className={cn(viewHeadClass, "flex-col items-start justify-end pb-1")}
  >
    <Bar className="h-7 w-40 rounded-md" />
    <Bar className="w-28" />
  </div>
);

/** Where the switch between the week, the month and the year has its own row. */
const SwitchRow = () => (
  <Bar className="-mt-1 mb-3 h-8 rounded-lg md:-mt-3 md:mb-4 md:w-52 xl:hidden pointer-coarse:h-10" />
);

/** The outline of the board. */
export function LoadingBoard() {
  return (
    <div role="status" className="loading lg:flex lg:flex-1 lg:flex-col">
      <span className="sr-only">Loading board…</span>
      <WideHead />
      <div aria-hidden="true" className="@container/board">
        <div className="grid gap-5.5 @2xl/board:grid-cols-3">
          {[4, 2, 3].map((count, index) => (
            <div
              key={index}
              className="space-y-0.5 not-first:@max-2xl/board:hidden"
            >
              <Bar className="mt-1.5 mb-5 h-4 w-24" />
              {Array.from({ length: count }, (_, index) => (
                <Bar
                  key={index}
                  className="h-16 rounded-sm last:rounded-b-xl nth-2:rounded-t-xl"
                />
              ))}
            </div>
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
      <WideHead />
      <SwitchRow />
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

/** The outline of the month. */
export function LoadingMonth() {
  return (
    <div role="status" className="loading lg:flex lg:flex-1 lg:flex-col">
      <span className="sr-only">Loading month…</span>
      <WideHead />
      <SwitchRow />
      <div
        aria-hidden="true"
        className="grid grid-cols-7 gap-0.75 lg:flex-1 lg:gap-1.5"
      >
        {Array.from({ length: 7 }, (_, index) => (
          <div
            key={index}
            className="h-78 rounded-lg bg-muted lg:h-auto lg:rounded-xl"
          />
        ))}
      </div>
    </div>
  );
}

/** The outline of the year. */
export function LoadingYear() {
  return (
    <div role="status" className="loading lg:flex lg:flex-1 lg:flex-col">
      <span className="sr-only">Loading year…</span>
      <WideHead />
      <SwitchRow />
      <div
        aria-hidden="true"
        className="grid grid-cols-6 gap-x-0.75 gap-y-5 pt-7 sm:grid-cols-12 lg:flex-1 lg:gap-x-1.5"
      >
        {Array.from({ length: 12 }, (_, index) => (
          <div
            key={index}
            className="h-193 rounded-lg bg-muted lg:h-auto lg:rounded-xl"
          />
        ))}
      </div>
    </div>
  );
}

/** The outline of a page with text. */
export function LoadingPage() {
  return (
    <div role="status" data-info="" className={cn("loading", pageGridClass)}>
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

/** The outline of the profile. */
export function LoadingProfile() {
  return (
    <div role="status" className="loading">
      <span className="sr-only">Loading profile…</span>
      <div aria-hidden="true">
        <div className="mb-10 flex items-center gap-4 sm:gap-5 md:mb-12">
          <Bar className="size-14 rounded-full sm:size-18" />
          <div className="flex-1 space-y-3">
            <Bar className="h-8 w-48 max-w-full rounded-md" />
            <Bar className="w-36" />
          </div>
        </div>
        <div className="divide-y *:py-8 *:first:pt-0">
          {[1, 2, 1].map((count, section) => (
            <div
              key={section}
              className="grid gap-x-10 gap-y-4 lg:grid-cols-[13rem_minmax(0,1fr)]"
            >
              <Bar className="my-1 h-4.5 w-24" />
              <div className="max-w-sm space-y-4">
                {Array.from({ length: count }, (_, index) => (
                  <Bar key={index} className="h-10 rounded-md" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The outline of the admin view. */
export function LoadingAdmin() {
  return (
    <div role="status" className="loading">
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true">
        <Bar className="mb-8 h-8 w-28 rounded-md md:mb-10" />
        <div className="divide-y *:py-8 *:first:pt-0">
          {[4, 2, 3, 5].map((count) => (
            <div
              key={count}
              className="grid gap-x-10 gap-y-4 lg:grid-cols-[13rem_minmax(0,1fr)]"
            >
              <Bar className="my-1 h-4.5 w-24" />
              <div className="max-w-sm space-y-4">
                {Array.from({ length: count }, (_, index) => (
                  <Bar key={index} className={index % 2 ? "w-3/5" : "w-4/5"} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The outline of the accounts. */
export function LoadingAccounts() {
  return (
    <div role="status" className="loading">
      <span className="sr-only">Loading accounts…</span>
      <div aria-hidden="true">
        <Bar className="mb-6 h-8 w-40 rounded-md md:mb-8" />
        <Bar className="mb-3 h-11 rounded-md" />
        <Bar className="mb-8 h-8 w-64 max-w-full rounded-md" />
        <div className="divide-y">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex items-center gap-3.5 py-3">
              <Bar className="size-8 rounded-full" />
              <div className="flex-1 space-y-2">
                <Bar className="w-36" />
                <Bar className="w-52 max-w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The outline of the settings. */
export function LoadingSettings() {
  return (
    <div role="status" className="loading">
      <span className="sr-only">Loading settings…</span>
      <div aria-hidden="true" className="divide-y *:py-8 *:first:pt-0">
        {[3, 2, 3].map((count, section) => (
          <div
            key={section}
            className="grid gap-x-10 gap-y-4 lg:grid-cols-[13rem_minmax(0,1fr)]"
          >
            <Bar className="my-1 h-4.5 w-24" />
            <div className="mb-7.5 grid grid-cols-3 gap-3">
              {Array.from({ length: count }, (_, index) => (
                <Bar key={index} className="aspect-3/2 h-auto rounded-lg" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The outline of a section in the sidebar. */
export function LoadingNav({ title }: { title: string }) {
  return (
    <div role="status" className="collapsed:hidden">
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
