"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { FileIcon, PaperclipIcon, XIcon } from "lucide-react";

import { ImageViewer } from "@/components/shared/image-viewer";
import { useOfferUndo } from "@/components/shared/undo";
import { Button } from "@/components/ui/button";
import { useFileDrop } from "@/hooks/use-file-drop";
import { formatSize, getFileHref, type StoredFile } from "@/lib/files/files";
import { getFiles } from "@/lib/files/transferred-files";
import { uploadFile, UploadError } from "@/lib/files/upload-file";
import { MAX_TASK_FILES } from "@/lib/tasks/task-input";

/** The images and files of a task, which can be chosen, dropped or pasted. */
export function FilesField({
  files,
  onChange,
  onUploading,
}: {
  files: StoredFile[];
  onChange: (files: StoredFile[]) => void;
  onUploading: (uploading: boolean) => void;
}) {
  const field = useRef<HTMLDivElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const notify = useOfferUndo();
  /** The files on their way to the server. */
  const [waiting, setWaiting] = useState<{ id: string; name: string }[]>([]);

  /** The image that is shown large. */
  const [enlarged, setEnlarged] = useState<string>();

  // They may have changed until a file has arrived.
  const latest = useRef({ files, onChange });
  useEffect(() => {
    latest.current = { files, onChange };
  });
  const isGone = useRef(false);
  useEffect(() => {
    isGone.current = false;
    return () => {
      isGone.current = true;
    };
  }, []);

  async function add(chosen: File[]) {
    const room = MAX_TASK_FILES - files.length - waiting.length;
    const uploads = chosen
      .slice(0, Math.max(room, 0))
      .map((file) => ({ id: crypto.randomUUID(), name: file.name, file }));
    const problems =
      uploads.length < chosen.length
        ? [`A task has room for ${MAX_TASK_FILES} files.`]
        : [];
    if (uploads.length > 0) {
      setWaiting((waiting) => [...waiting, ...uploads]);
      onUploading(true);
    }
    // One after the other, so that they come in their order.
    for (const { id, name, file } of uploads) {
      try {
        const stored = await uploadFile(name, file);
        if (!isGone.current) {
          latest.current.onChange([...latest.current.files, stored]);
        }
      } catch (error) {
        if (!(error instanceof UploadError)) {
          console.error(error);
        }
        problems.push(
          error instanceof UploadError
            ? error.message
            : `"${name}" was not added. Try again.`,
        );
      }
      setWaiting((waiting) => waiting.filter((other) => other.id !== id));
    }
    if (problems.length > 0) {
      notify({ message: problems[0] });
    }
  }

  const isUploading = waiting.length > 0;
  const reportUploading = useEffectEvent(onUploading);
  useEffect(() => reportUploading(isUploading), [isUploading]);

  const held = useFileDrop({
    onDrop: (event) => void add(getFiles(event.dataTransfer!)),
  });

  const handlePaste = useEffectEvent((event: ClipboardEvent) => {
    const pasted = event.clipboardData ? getFiles(event.clipboardData) : [];
    if (pasted.length > 0) {
      event.preventDefault();
      event.stopPropagation();
      add(pasted);
    }
  });
  useEffect(() => {
    const form = field.current!.closest("form")!;
    const onPaste = (event: ClipboardEvent) => handlePaste(event);
    // Before the editor of the notes, which only takes text.
    form.addEventListener("paste", onPaste, { capture: true });
    return () => form.removeEventListener("paste", onPaste, { capture: true });
  }, []);

  function choose() {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.onchange = () => void add([...(input.files ?? [])]);
    input.click();
  }

  function remove(id: string) {
    onChange(files.filter((file) => file.id !== id));
    addButton.current?.focus();
  }

  return (
    <div ref={field} className="pr-3 pb-3">
      {files.length + waiting.length > 0 && (
        <ul aria-label="Files" className="grid gap-1 pb-1.5 pl-(--start)">
          {files.map(({ id, name, size, type }) => (
            <li key={id} className="group/file flex items-center gap-2.5">
              <a
                href={getFileHref(id)}
                {...(type
                  ? { target: "_blank", rel: "noopener" }
                  : { download: name })}
                onClick={(event) => {
                  // With a key, it still opens in a new tab.
                  if (
                    type &&
                    !(event.metaKey || event.ctrlKey || event.shiftKey)
                  ) {
                    event.preventDefault();
                    setEnlarged(id);
                  }
                }}
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md"
              >
                <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-md bg-layer text-muted-foreground [&_svg]:size-4">
                  {type ? (
                    // It is private, so next/image could not get it.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={getFileHref(id)}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover"
                    />
                  ) : (
                    <FileIcon aria-hidden="true" />
                  )}
                </span>
                <span className="truncate underline decoration-foreground/25 underline-offset-4 transition-colors hover:decoration-foreground">
                  {name}
                </span>
                <span className="ml-auto shrink-0 text-sm text-muted-foreground">
                  {formatSize(size)}
                </span>
              </a>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove "${name}"`}
                className="opacity-0 group-focus-within/file:opacity-100 group-hover/file:opacity-100 pointer-coarse:opacity-100"
                onClick={() => remove(id)}
              >
                <XIcon />
              </Button>
              {type && (
                <ImageViewer
                  open={enlarged === id}
                  onOpenChange={(open) => setEnlarged(open ? id : undefined)}
                  src={getFileHref(id)}
                  href={getFileHref(id)}
                  name={name}
                />
              )}
            </li>
          ))}
          {waiting.map(({ id, name }) => (
            <li
              key={id}
              role="status"
              className="flex min-h-9 items-center gap-2.5 text-muted-foreground"
            >
              <span className="truncate">{name}</span>
              <span className="ml-auto shrink-0 pr-9 text-sm">Uploading…</span>
            </li>
          ))}
        </ul>
      )}
      <button
        ref={addButton}
        type="button"
        data-held={held || undefined}
        className="ml-(--start) flex h-8 items-center gap-2.5 rounded-sm pr-2 text-muted-foreground transition-colors hover:text-foreground data-held:text-foreground pointer-coarse:h-10"
        onClick={choose}
      >
        <PaperclipIcon className="size-4.5" />
        {held ? "Drop to add to the task" : "Add a file"}
      </button>
    </div>
  );
}
