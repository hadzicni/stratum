import { cn } from "@/lib/utils";

const Bar = ({ className }: { className?: string }) => (
  <div className={cn("h-3.5 rounded-sm bg-muted", className)} />
);

const LAYERS = [["w-3/5", "w-2/5", "w-1/2"], ["w-1/2", "w-2/3"], ["w-2/5"]];

/** The outline of a view with tasks. */
export function LoadingTasks({
  title,
  form,
}: {
  /** With room for a title or the form above the tasks. */
  title?: boolean;
  form?: boolean;
}) {
  return (
    <div role="status" className="loading">
      <span className="sr-only">Loading tasks…</span>
      <div aria-hidden="true">
        {title && <Bar className="mb-7 h-9 w-48 rounded-md" />}
        {form && <Bar className="mb-7 h-11 rounded-lg" />}
        {LAYERS.map((rows, index) => (
          <div
            key={index}
            className="relative space-y-4 pt-1 pb-7 pl-6 sm:pl-8"
          >
            <div className="core-segment absolute top-0 -bottom-1 left-0 w-2.5 bg-muted" />
            <Bar className="w-20" />
            {rows.map((width) => (
              <div key={width} className="flex items-center gap-3">
                <Bar className="size-[1.125rem] rounded-[5px]" />
                <Bar className={width} />
              </div>
            ))}
          </div>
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
      <div aria-hidden="true" className="space-y-3.5 pt-8 md:pt-14">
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
