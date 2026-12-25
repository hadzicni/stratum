"use client";

import { useId, useState } from "react";
import { XIcon } from "lucide-react";

import {
  applyTemplateAction,
  deleteTemplateAction,
  restoreTemplateAction,
} from "@/app/page-actions";
import { PageContent } from "@/components/editor/page-content";
import { PageIcon } from "@/components/pages/page-icon";
import { useOfferUndo } from "@/components/shared/undo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useServerChange } from "@/hooks/use-server-change";
import { getPageTitle } from "@/lib/pages/page-tree";
import { BUILT_IN_TEMPLATES, type Template } from "@/lib/pages/templates";

/** Lets the user choose what an empty page starts with. */
export function TemplateDialog({
  pageId,
  templates,
  open,
  onOpenChange,
  onChange,
}: {
  pageId: string;
  /** Those that the user saved. */
  templates: Template[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called when the list of templates is another one. */
  onChange: () => Promise<void>;
}) {
  const [applying, startApply] = useServerChange();
  const [, startDelete] = useServerChange();
  const [chosen, setChosen] = useState<string>();
  const offerUndo = useOfferUndo();

  function choose({ id }: Template) {
    setChosen(id);
    startApply(async () => {
      await applyTemplateAction(pageId, id);
      onOpenChange(false);
    });
  }

  function remove(template: Template) {
    startDelete(async () => {
      offerUndo(null);
      await deleteTemplateAction(template.id);
      await onChange();
      offerUndo({
        message: `Deleted the template "${getPageTitle(template)}"`,
        async undo() {
          await restoreTemplateAction(template.id);
          await onChange();
        },
      });
    });
  }

  const props = {
    chosen: applying ? chosen : undefined,
    onChoose: choose,
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Start from a template" className="sm:max-w-2xl">
        {templates.length > 0 && (
          <TemplateGroup
            title="Yours"
            templates={templates}
            onDelete={remove}
            {...props}
          />
        )}
        <TemplateGroup
          title={templates.length > 0 ? "From Stratum" : undefined}
          templates={BUILT_IN_TEMPLATES}
          {...props}
        />
        {templates.length === 0 && (
          <p className="text-sm text-muted-foreground">
            To make your own, write a page and choose &ldquo;Save as
            template&rdquo; in its menu.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

function TemplateGroup({
  title,
  templates,
  chosen,
  onChoose,
  onDelete,
}: {
  title?: string;
  templates: Template[];
  /** The one that the page is being filled from. */
  chosen?: string;
  onChoose: (template: Template) => void;
  onDelete?: (template: Template) => void;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={title && titleId}>
      {title && (
        <h3 id={titleId} className="mb-2 text-sm text-muted-foreground">
          {title}
        </h3>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {templates.map((template) => (
          <li
            key={template.id}
            data-chosen={chosen === template.id ? "" : undefined}
            className="group relative"
          >
            <div
              aria-hidden="true"
              inert
              className="h-36 overflow-hidden rounded-xl bg-muted px-3 pt-4 sm:h-44 dark:bg-background"
            >
              <div className="template-sheet rounded-t-lg bg-card px-4 pt-4 shadow-raised ring-1 ring-foreground/8 transition-transform duration-calm ease-settle group-hover:-translate-y-1.5 group-active:translate-y-0 group-data-chosen:-translate-y-1.5">
                <PageContent
                  content={template.content}
                  tasks={[]}
                  lists={[]}
                  projects={[]}
                  columns={[]}
                  today=""
                />
              </div>
            </div>
            <button
              type="button"
              disabled={chosen !== undefined}
              // All of the card is the button.
              className="mt-2 flex w-full items-center gap-1.5 text-left text-sm font-medium outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ring"
              onClick={() => onChoose(template)}
            >
              <PageIcon
                icon={template.icon}
                className="[&_svg]:size-4 [&_svg]:text-muted-foreground"
              />
              <span className="truncate">{getPageTitle(template)}</span>
            </button>
            {onDelete && (
              <Button
                variant="outline"
                size="icon-xs"
                aria-label={`Delete the template "${getPageTitle(template)}"`}
                title="Delete template"
                className="absolute top-2 right-2 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
                onClick={() => onDelete(template)}
              >
                <XIcon />
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
