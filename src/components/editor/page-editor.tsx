"use client";

import {
  Fragment,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { Extension, type JSONContent } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import { Transform } from "@tiptap/pm/transform";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { Dropcursor, Placeholder, Selection } from "@tiptap/extensions";

import { BlockHandle } from "@/components/editor/blocks/block-handle";
import { BlockMotion } from "@/components/editor/blocks/block-motion";
import { CalloutWithView } from "@/components/editor/callout";
import { CalloutIconPicker } from "@/components/editor/callout-icon-picker";
import { CodeColors } from "@/components/editor/code/code-colors";
import { CodeControls } from "@/components/editor/code/code-controls";
import { ContentsBlockWithView } from "@/components/editor/contents-block";
import { LinkCardWithView } from "@/components/editor/link-card";
import { CrossedOut } from "@/components/editor/crossed-out";
import { EmptyPageStarters } from "@/components/editor/empty-page-starters";
import { FindBar } from "@/components/editor/find-bar";
import { FileBlockWithView } from "@/components/editor/files/file-block";
import { FileUploads } from "@/components/editor/files/file-uploads";
import { ImageBlockWithView } from "@/components/editor/files/image-block";
import {
  endUpload,
  getUploadPlace,
  UploadPlaces,
} from "@/components/editor/files/upload-places";
import { PageMentionWithView } from "@/components/editor/mentions/page-mention";
import { TaskMentionWithView } from "@/components/editor/mentions/task-mention";
import { FormatToolbar } from "@/components/editor/menus/format-toolbar";
import { LinkMenu } from "@/components/editor/menus/link-menu";
import { SlashMenu } from "@/components/editor/menus/slash-menu";
import { EditorOutline } from "@/components/editor/page-outline";
import {
  PageTasksProvider,
  type PageTasks,
} from "@/components/editor/page-tasks";
import { SaveStatus } from "@/components/editor/save-status";
import { TableControls } from "@/components/editor/table/table-controls";
import {
  applyTableChange,
  CurrentCell,
} from "@/components/editor/table/table-motion";
import { TaskBlockWithView } from "@/components/editor/task-block";
import { takeCreatedPage } from "@/components/pages/new-page";
import { Button } from "@/components/ui/button";
import { useAutosave } from "@/hooks/use-autosave";
import { announceLength } from "@/hooks/use-word-count";
import { findBlockPlace } from "@/lib/editor/blocks/file-blocks";
import { getBlockAt, moveBlockByStep } from "@/lib/editor/blocks/move-block";
import { CodeKeys } from "@/lib/editor/code/code-keys";
import { contentExtensions } from "@/lib/editor/extensions";
import { Find } from "@/lib/editor/find";
import { linkQuery } from "@/lib/editor/menus/link-menu";
import { slashQuery } from "@/lib/editor/menus/slash-menu";
import { replaceContent } from "@/lib/editor/replace-content";
import { isInTable, TableKeys, TablePaste } from "@/lib/editor/table";
import { Typography } from "@/lib/editor/typography";
import { announcePageChange } from "@/lib/pages/page-changes";
import { countWords } from "@/lib/pages/page-length";
import { savePageText } from "@/lib/pages/save-page";

type Version = { revision: number; content: JSONContent | null };

// What this tab last saved. Next.js may show an older page again when the user
// goes back, because saving does not load it anew.
const savedVersions = new Map<string, Version>();

const moveWithKeyboard =
  (step: "up" | "down") =>
  ({ editor }: { editor: Editor }) => {
    const { state, view } = editor;
    const block = getBlockAt(state.doc, state.selection.from);
    const tr = block && moveBlockByStep(state, block, step);
    if (tr) {
      view.dispatch(tr);
    }
    return true;
  };

const extensions = [
  ...contentExtensions.map(
    (extension) =>
      [
        CalloutWithView,
        ImageBlockWithView,
        FileBlockWithView,
        TaskBlockWithView,
        ContentsBlockWithView,
        LinkCardWithView,
        PageMentionWithView,
        TaskMentionWithView,
      ].find(({ name }) => name === extension.name) ?? extension,
  ),
  linkQuery.extension,
  slashQuery.extension,
  BlockMotion,
  CurrentCell,
  TablePaste,
  TableKeys.configure({ apply: applyTableChange }),
  CodeColors,
  CodeKeys,
  CrossedOut,
  Typography,
  UploadPlaces,
  Selection,
  Find,
  Dropcursor.configure({ color: "var(--primary)", width: 2 }),
  Placeholder.configure({
    placeholder: ({ node, pos, editor }) =>
      isInTable(editor.state.doc.resolve(pos + 1))
        ? ""
        : node.type.name === "heading"
          ? "Heading"
          : node.type.name === "paragraph"
            ? "Write, or press / for blocks"
            : "",
  }),
  Extension.create({
    name: "moveBlock",
    addKeyboardShortcuts: () => ({
      "Alt-Shift-ArrowUp": moveWithKeyboard("up"),
      "Alt-Shift-ArrowDown": moveWithKeyboard("down"),
    }),
  }),
];

const COUNT_AFTER_MS = 400;

/** Counts the words while the user writes, for what is around the text. */
function WordCounter({ editor, pageId }: { editor: Editor; pageId: string }) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const count = () => announceLength(pageId, countWords(editor.state.doc));
    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(count, COUNT_AFTER_MS);
    }
    count();
    editor.on("update", schedule);
    return () => {
      clearTimeout(timer);
      editor.off("update", schedule);
      announceLength(pageId, undefined);
    };
  }, [editor, pageId]);
  return null;
}

export function PageEditor({
  id,
  revision,
  content,
  tasks,
  lists,
  projects,
  columns,
  today,
  children,
}: Version &
  Omit<PageTasks, "pageId"> & {
    id: string;
    /** Shown until the editor has loaded. */
    children: ReactNode;
  }) {
  const [initial] = useState<Version>(() => {
    const saved = savedVersions.get(id);
    return saved && saved.revision > revision ? saved : { revision, content };
  });
  /** The revision that the text in the editor is based on. */
  const base = useRef(initial.revision);
  /** The latest text, for when Next.js hides the page and shows it again. */
  const latest = useRef<JSONContent | Node | null>(initial.content);
  const shown = useRef<Editor>(undefined);
  const router = useRouter();
  const [conflict, setConflict] = useState<Version>();
  const [problem, setProblem] = useState<string>();

  const { autosave, status } = useAutosave<Node>(async (doc) => {
    const json = JSON.stringify(doc.toJSON());
    const result = await savePageText(id, base.current, json);
    switch (result.status) {
      case "saved":
        base.current = result.revision;
        savedVersions.set(id, {
          revision: result.revision,
          content: JSON.parse(json),
        });
        announcePageChange(id);
        if (result.tasksChanged) {
          router.refresh();
        }
        break;
      case "conflict":
        setConflict(result);
        break;
      case "refused":
        setProblem(result.reason);
    }
    return result.status;
  });

  // Destroyed while Next.js hides the page. When it is shown again, effects run once
  // more with the old editor before there is a new one, so they check for that.
  const editor = useEditor({
    extensions,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "page-content",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Page content",
      },
    },
    onBeforeCreate: ({ editor }) => {
      const current = latest.current;
      editor.options.content =
        current && "toJSON" in current ? current.toJSON() : current;
      shown.current = editor;
    },
    onUpdate: ({ editor }) => {
      latest.current = editor.state.doc;
      autosave.push(editor.state.doc);
    },
    onBlur: () => autosave.flush(),
  });

  function handleAdded(title: string, blockId: string) {
    const live = shown.current?.isDestroyed ? undefined : shown.current;
    // Typing the title made it a document.
    const doc = live?.state.doc ?? (latest.current as Node | null);
    let pos: number | undefined;
    doc?.descendants?.(({ type, attrs }, at) => {
      if (type.name === "task" && attrs.id === null && attrs.text === title) {
        pos ??= at;
      }
    });
    if (!doc || pos === undefined) {
      return;
    }
    const attrs = { id: blockId, text: "" };
    if (live) {
      // Undoing then removes the task instead of asking for it again.
      live.view.dispatch(
        live.state.tr
          .setNodeMarkup(pos, undefined, attrs)
          .setMeta("addToHistory", false),
      );
    } else {
      // The user left the page before the answer came.
      const changed = new Transform(doc).setNodeMarkup(
        pos,
        undefined,
        attrs,
      ).doc;
      latest.current = changed;
      autosave.push(changed);
      autosave.flush();
    }
  }

  function handleUploaded(id: string, block: JSONContent, from: Editor) {
    const live = shown.current?.isDestroyed ? undefined : shown.current;
    const current = latest.current;
    const doc =
      live?.state.doc ??
      (current && "toJSON" in current
        ? (current as Node)
        : current
          ? // An editor that is gone still has its last state, but nothing else.
            from.state.schema.nodeFromJSON(current)
          : from.state.doc);
    // Each editor has a schema of its own.
    const node = doc.type.schema.nodeFromJSON(block);
    const pos = findBlockPlace(
      doc,
      getUploadPlace((live ?? from).state, id) ??
        getUploadPlace(from.state, id) ??
        doc.content.size,
      node.type,
    );
    if (live) {
      live.view.dispatch(endUpload(live.state.tr.insert(pos, node), id));
    } else {
      // The user left the page before the file was sent.
      const changed = new Transform(doc).insert(pos, node).doc;
      latest.current = changed;
      autosave.push(changed);
      autosave.flush();
    }
  }

  function show(version: Version) {
    base.current = version.revision;
    latest.current = version.content;
    const tr = editor && replaceContent(editor.state, version.content);
    if (tr) {
      editor.view.dispatch(tr);
    }
  }

  // The page was changed in another tab or on another device.
  const showNewer = useEffectEvent((version: Version) => {
    if (autosave.clean && version.revision > base.current) {
      show(version);
    }
  });
  useEffect(() => {
    if (editor && !editor.isDestroyed) {
      showNewer({ revision, content });
    }
  }, [editor, revision, content]);

  useEffect(() => {
    if (editor && !editor.isDestroyed && takeCreatedPage(id)) {
      editor.commands.focus();
    }
  }, [editor, id]);

  function resolveConflict(keepMine: boolean) {
    if (!conflict) {
      return;
    }
    if (keepMine) {
      base.current = conflict.revision;
    } else {
      show(conflict);
    }
    setConflict(undefined);
    autosave.resolve(keepMine);
  }

  return (
    <div className="relative">
      <div data-editor-frame="" className="relative min-h-48">
        {status === "conflict" && conflict && (
          <div
            role="alert"
            className="sticky top-3 z-20 mb-4 flex flex-wrap items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm text-accent-foreground"
          >
            <p className="mr-auto min-w-48 flex-1">
              This page was changed somewhere else while you were writing. Only
              one of the two versions can stay.
            </p>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                className="hover:bg-background"
                size="sm"
                onClick={() => resolveConflict(false)}
              >
                Use the other
              </Button>
              <Button size="sm" onClick={() => resolveConflict(true)}>
                Keep mine
              </Button>
            </div>
          </div>
        )}
        {editor ? (
          // What is around the editor must not look into one that is gone.
          <Fragment key={editor.instanceId}>
            <PageTasksProvider
              pageId={id}
              tasks={tasks}
              lists={lists}
              projects={projects}
              columns={columns}
              today={today}
              unsaved={status !== "saved"}
              onAdded={handleAdded}
            >
              <div className="relative">
                <EditorContent editor={editor} />
                <EmptyPageStarters editor={editor} pageId={id} />
              </div>
            </PageTasksProvider>
            <SlashMenu editor={editor} />
            <LinkMenu editor={editor} pageId={id} />
            <FormatToolbar editor={editor} />
            <BlockHandle editor={editor} />
            <CodeControls editor={editor} />
            <TableControls editor={editor} />
            <CalloutIconPicker editor={editor} />
            <FileUploads editor={editor} onUploaded={handleUploaded} />
            <FindBar editor={editor} />
            <WordCounter editor={editor} pageId={id} />
          </Fragment>
        ) : (
          children
        )}
        <SaveStatus id={id} status={status} problem={problem} />
      </div>
      {editor && <EditorOutline key={editor.instanceId} editor={editor} />}
    </div>
  );
}
