import { expect, it, vi } from "vitest";

import { addPlannedFiles } from "./import-files";
import type { PlannedFile, PlannedPage } from "./markdown/import";
import { UploadError } from "./upload-file";

const file = (id: string, name: string, more: Partial<PlannedFile> = {}) => ({
  id,
  name,
  alt: "",
  isImage: false,
  attachment: { name, size: 1, read: async () => new Blob([name]) },
  ...more,
});

const page = (...ids: string[]): PlannedPage => ({
  id: "p",
  parentId: null,
  isFolder: false,
  title: "Page",
  icon: null,
  content: {
    type: "doc",
    content: ids.map((id) => ({ type: "file", attrs: { id } })),
  },
});

it("puts what was sent into the pages, and names what was not", async () => {
  const photo = file("1", "a.jpg", { alt: "A", isImage: true, width: 25 });
  const again = { ...photo, id: "2", alt: "B", width: undefined };
  const large = file("3", "b.zip");
  const upload = vi.fn(async (name: string) => {
    if (name === "b.zip") {
      throw new UploadError("Too large.");
    }
    return { id: `stored ${name}`, name, size: 1, type: null };
  });
  const onProgress = vi.fn();

  const { pages, problems } = await addPlannedFiles(
    [page("1", "2"), page("3"), { ...page(), content: null }],
    [photo, again, large],
    onProgress,
    {
      upload,
      toBlock: async ({ id }) => ({
        type: "image",
        attrs: { id, alt: "", width: 50 },
      }),
    },
  );

  // Once, even if several places have it.
  expect(upload).toHaveBeenCalledTimes(2);
  expect(onProgress).toHaveBeenLastCalledWith(2);
  expect(problems).toEqual(["Too large."]);
  expect(pages.map(({ content }) => content?.content)).toEqual([
    [
      { type: "image", attrs: { id: "stored a.jpg", alt: "A", width: 25 } },
      { type: "image", attrs: { id: "stored a.jpg", alt: "B", width: 50 } },
    ],
    [{ type: "paragraph", content: [{ type: "text", text: "b.zip" }] }],
    undefined,
  ]);
});
