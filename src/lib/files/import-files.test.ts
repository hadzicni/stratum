import { expect, it, vi } from "vitest";

import { addPlannedFiles } from "./import-files";
import type { PlannedFile, PlannedPage } from "@/lib/markdown/import";
import type { NewTask } from "@/lib/markdown/new-import";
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
  coverId: null,
  isWide: false,
  isLocked: false,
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

  const inTask = { ...photo, id: "4" };
  const task = {
    title: "Pack",
    files: [
      { id: "4", name: "a.jpg", size: 1, type: null },
      { id: "3", name: "b.zip", size: 1, type: null },
    ],
  } as NewTask;
  const { pages, tasks, lost } = await addPlannedFiles(
    {
      pages: [page("1", "2"), page("3"), { ...page(), content: null }],
      tasks: [task],
    },
    [photo, again, large, inTask],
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
  expect(lost).toEqual([{ what: "upload", name: "Too large." }]);
  expect(tasks).toEqual([
    {
      title: "Pack",
      files: [{ id: "stored a.jpg", name: "a.jpg", size: 1, type: null }],
    },
  ]);
  expect(pages.map(({ content }) => content?.content)).toEqual([
    [
      {
        type: "image",
        attrs: { id: "stored a.jpg", alt: "A", caption: "", width: 25 },
      },
      {
        type: "image",
        attrs: { id: "stored a.jpg", alt: "B", caption: "", width: 50 },
      },
    ],
    [{ type: "paragraph", content: [{ type: "text", text: "b.zip" }] }],
    undefined,
  ]);
});

it("only takes an image as a cover", async () => {
  const { pages } = await addPlannedFiles(
    {
      pages: [
        { ...page(), coverId: "1" },
        { ...page(), coverId: "2" },
      ],
      tasks: [],
    },
    [
      file("1", "a.jpg", { isImage: true }),
      file("2", "b.txt", { isImage: true }),
    ],
    () => {},
    {
      upload: async (name) => ({ id: name, name, size: 1, type: null }),
      toBlock: async ({ id }) => ({
        type: id.endsWith(".jpg") ? "image" : "file",
        attrs: { id },
      }),
    },
  );
  expect(pages.map(({ coverId }) => coverId)).toEqual(["a.jpg", null]);
});
