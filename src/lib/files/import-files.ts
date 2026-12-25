import type { JSONContent } from "@tiptap/core";

import { mapContent } from "@/lib/editor/copy-content";
import type { Attachment } from "@/lib/markdown/import-limits";
import type { PlannedFile, PlannedPage } from "@/lib/markdown/import";
import { toFileBlock, uploadFile, UploadError } from "@/lib/files/upload-file";

/** Null for what the browser cannot show. */
const getImageId = (block: JSONContent | undefined): string | null =>
  block?.type === "image" ? block.attrs!.id : null;

/** How many are sent at once. */
const AT_ONCE = 3;

/**
 * Sends the images and files of an import and puts them into the pages. One that could
 * not be added leaves its name there.
 */
export async function addPlannedFiles(
  pages: PlannedPage[],
  files: PlannedFile[],
  onProgress: (done: number) => void,
  // Only a browser can read images and send files.
  { upload = uploadFile, toBlock = toFileBlock } = {},
): Promise<{ pages: PlannedPage[]; problems: string[] }> {
  const blocks = new Map<string, JSONContent>();
  const problems: string[] = [];
  // Several pages can have the same file.
  const waiting = [
    ...Map.groupBy(files, ({ attachment }) => attachment).entries(),
  ];
  let done = 0;

  async function add(attachment: Attachment, uses: PlannedFile[]) {
    const [{ name }] = uses;
    try {
      const file = await attachment.read();
      const stored = await upload(name, file);
      for (const { id, alt, width, isImage } of uses) {
        const block = await toBlock(stored, file, {
          asFile: !isImage,
          isShown: false,
        });
        blocks.set(
          id,
          block.type === "image"
            ? {
                ...block,
                attrs: { ...block.attrs, alt, ...(width && { width }) },
              }
            : block,
        );
      }
    } catch (error) {
      if (!(error instanceof UploadError)) {
        console.error(error);
      }
      problems.push(
        error instanceof UploadError
          ? error.message
          : `"${name}" could not be read.`,
      );
      for (const { id, alt, name } of uses) {
        blocks.set(id, {
          type: "paragraph",
          content: [{ type: "text", text: alt || name }],
        });
      }
    }
    done += 1;
    onProgress(done);
  }

  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let next = waiting.shift(); next; next = waiting.shift()) {
        await add(...next);
      }
    }),
  );
  return {
    pages:
      blocks.size === 0
        ? pages
        : pages.map((page) => ({
            ...page,
            coverId: getImageId(blocks.get(page.coverId ?? "")),
            content:
              page.content &&
              mapContent(
                page.content,
                (node) =>
                  (node.type === "file" && blocks.get(node.attrs?.id)) || node,
              ),
          })),
    problems,
  };
}
