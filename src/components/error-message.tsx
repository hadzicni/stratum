import { Drawing } from "@/components/drawing";
import { Button } from "@/components/ui/button";

export function ErrorMessage({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="space-y-4">
      <Drawing name="missing" className="-ml-3.5" />
      <h1 className="text-title font-bold">Something went wrong</h1>
      <p className="max-w-md text-muted-foreground">
        Your workspace could not be loaded or saved. What was saved before is
        safe.
      </p>
      <Button onClick={() => retry()}>Try again</Button>
    </div>
  );
}
