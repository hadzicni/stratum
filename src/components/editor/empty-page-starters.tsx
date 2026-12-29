import { useEffect, useId, useState, type ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { LayoutTemplateIcon } from "lucide-react";

import { applyTemplateAction, listTemplatesAction } from "@/actions/pages";
import { PageIcon } from "@/components/pages/page-icon";
import { TemplateDialog } from "@/components/shared/dialogs";
import { useServerChange } from "@/hooks/use-server-change";
import { getPageTitle } from "@/lib/pages/page-tree";
import { BUILT_IN_TEMPLATES, type Template } from "@/lib/pages/templates";

/** How many are offered by their name. An empty page has room for that many. */
const SHOWN = 3;

/** Offers templates to start with, until something is on the page. */
export function EmptyPageStarters({
  editor,
  pageId,
}: {
  editor: Editor;
  pageId: string;
}) {
  const empty = useEditorState({
    editor,
    selector: ({ editor: { state } }) =>
      state.doc.childCount === 1 &&
      state.doc.firstChild?.type.name === "paragraph" &&
      state.doc.firstChild.content.size === 0,
  });
  const titleId = useId();
  const [open, setOpen] = useState(false);
  /** Those that the user saved, once they are known. */
  const [templates, setTemplates] = useState<Template[]>();
  const [applying, startApply] = useServerChange();

  const load = async () => setTemplates(await listTemplatesAction());

  useEffect(() => {
    if (!empty) {
      return;
    }
    let ignore = false;
    listTemplatesAction().then(
      (found) => !ignore && setTemplates(found),
      // Without a connection, there are still the others.
      () => !ignore && setTemplates([]),
    );
    return () => {
      ignore = true;
    };
  }, [empty]);

  return (
    <>
      {empty && templates && (
        <div
          role="group"
          aria-labelledby={titleId}
          className="absolute top-10 left-0 w-56 max-w-full animate-in duration-calm fade-in"
        >
          <p id={titleId} className="mb-1 text-sm text-muted-foreground">
            Or start from a template
          </p>
          {[...templates, ...BUILT_IN_TEMPLATES]
            .slice(0, SHOWN)
            .map((template) => (
              <Starter
                key={template.id}
                icon={<PageIcon icon={template.icon} />}
                disabled={applying}
                onClick={() =>
                  startApply(() => applyTemplateAction(pageId, template.id))
                }
              >
                {getPageTitle(template)}
              </Starter>
            ))}
          <Starter icon={<LayoutTemplateIcon />} onClick={() => setOpen(true)}>
            All templates
          </Starter>
        </div>
      )}
      <TemplateDialog
        pageId={pageId}
        templates={templates ?? []}
        open={open}
        onOpenChange={setOpen}
        onChange={load}
      />
    </>
  );
}

const Starter = ({
  icon,
  disabled,
  onClick,
  children,
}: {
  icon: ReactNode;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    disabled={disabled}
    className="-ml-1.5 flex h-7.5 w-full items-center gap-2 rounded-md px-1.5 text-left text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none [&_svg]:size-4"
    onClick={onClick}
  >
    <span
      aria-hidden="true"
      className="grid size-5 shrink-0 place-items-center"
    >
      {icon}
    </span>
    <span className="truncate">{children}</span>
  </button>
);
