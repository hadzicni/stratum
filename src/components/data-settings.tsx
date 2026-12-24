import { DownloadIcon } from "lucide-react";

import { Drawing } from "@/components/drawing";
import { SettingsSection } from "@/components/settings-section";
import { buttonVariants } from "@/components/ui/button";
import { EXPORT_HREF } from "@/lib/download";
import { cn } from "@/lib/utils";

const count = (value: number, name: string) =>
  `${value} ${name}${value === 1 ? "" : "s"}`;

/** Everything the user has written, to take along. */
export function DataSettings({
  pages,
  tasks,
}: {
  pages: number;
  tasks: number;
}) {
  return (
    <SettingsSection
      title="Your data"
      description="It is yours, in files that other apps can read."
    >
      <div className="group/drawing flex items-center gap-x-7 gap-y-4 max-sm:flex-col max-sm:items-start">
        <Drawing name="archive" className="-ml-3.5 w-34 shrink-0" />
        <div>
          <p className="max-w-sm text-pretty text-muted-foreground">
            {count(pages, "page")} in folders and {count(tasks, "task")}, as
            Markdown. The tasks are also there as JSON.
          </p>
          <a
            href={EXPORT_HREF}
            download
            className={cn(buttonVariants({ variant: "outline" }), "mt-3")}
          >
            <DownloadIcon />
            Download everything
          </a>
        </div>
      </div>
    </SettingsSection>
  );
}
