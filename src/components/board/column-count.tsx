import { Count } from "@/components/shared/count";
import { cn } from "@/lib/utils";

/** How many tasks are in a column, and how many should be at most. */
export const ColumnCount = ({
  count,
  limit,
  className,
}: {
  count: number;
  limit?: number | null;
  className?: string;
}) => {
  const over = !!limit && count > limit;
  return (
    <span
      className={cn(
        "shrink-0 font-normal text-muted-foreground",
        over &&
          "rounded-md bg-foreground/10 px-1.5 font-medium text-foreground",
        className,
      )}
      title={over ? "More than the limit" : undefined}
    >
      <Count value={count} />
      {!!limit && (
        <>
          <span aria-hidden="true"> / {limit}</span>
          <span className="sr-only">
            {" "}
            of at most {limit}
            {over && ", more than the limit"}
          </span>
        </>
      )}
    </span>
  );
};
