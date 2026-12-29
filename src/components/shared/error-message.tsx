import { Drawing } from "@/components/shared/drawing";
import { Button } from "@/components/ui/button";

export function ErrorMessage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div
      role="alert"
      className="mx-auto w-full max-w-[44rem] space-y-4 md:wide:pt-13"
    >
      <Drawing name="missing" className="-ml-3.5" />
      <h1 className="font-title text-title">Something went wrong</h1>
      <p className="max-w-md text-muted-foreground">
        Your workspace could not be loaded or saved. What was saved before is
        safe.
      </p>
      {/* Only an error on the server has one. */}
      {error.digest && (
        <p className="text-sm text-muted-foreground">
          The log of the server has more about it, with the reference{" "}
          <span className="select-all">{error.digest}</span>.
        </p>
      )}
      <Button onClick={() => retry()}>Try again</Button>
    </div>
  );
}
