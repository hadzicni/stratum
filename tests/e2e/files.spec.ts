import { readFile } from "node:fs/promises";

import type { Page } from "@playwright/test";

import {
  createPage,
  expect,
  openWith,
  signUp,
  test as base,
  userTest as test,
  waitForSave,
} from "./fixtures";

/** Draws an image, since its size matters and no file has to be there for it. */
const drawImage = async (page: Page, width: number, height: number) =>
  Buffer.from(
    await page.evaluate(
      ([width, height]) => {
        const canvas = document.createElement("canvas");
        Object.assign(canvas, { width, height });
        canvas.getContext("2d")!.fillRect(0, 0, width, height);
        return canvas.toDataURL("image/png").split(",")[1];
      },
      [width, height],
    ),
    "base64",
  );

/** Gives files to the element at a place in the way that the browser does. */
async function transfer(
  page: Page,
  type: "paste" | "drop",
  name: string,
  at = { x: 0, y: 0 },
) {
  await page.evaluate(
    ({ type, name, at }) => {
      const data = new DataTransfer();
      data.items.add(new File(["Some text"], name, { type: "text/plain" }));
      const options = { bubbles: true, cancelable: true };
      if (type === "paste") {
        document.activeElement!.dispatchEvent(
          new ClipboardEvent("paste", { ...options, clipboardData: data }),
        );
        return;
      }
      for (const name of ["dragover", "drop"]) {
        document.elementFromPoint(at.x, at.y)!.dispatchEvent(
          new DragEvent(name, {
            ...options,
            clientX: at.x,
            clientY: at.y,
            dataTransfer: data,
          }),
        );
      }
    },
    { type, name, at },
  );
}

test("puts images and files into a page", async ({ page }) => {
  await page.goto("/board");
  const content = await createPage(page, "Trip to Norway");
  await page.keyboard.type("Before");
  await page.keyboard.press("Enter");
  await page.keyboard.type("/image");
  await expect(page.getByRole("option", { name: "Image" })).toBeVisible();
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.keyboard.press("Enter"),
  ]);
  await chooser.setFiles({
    name: "fjord.png",
    mimeType: "image/png",
    buffer: await drawImage(page, 400, 200),
  });
  const image = content.getByRole("img");
  await expect(image).toBeVisible();

  // Goes on below the image, and the file comes after the line.
  await page.keyboard.type("After");
  await transfer(page, "paste", "pasted.txt");
  await expect(content.getByRole("link", { name: "pasted.txt" })).toBeVisible();
  const line = (await content.getByText("Before").boundingBox())!;
  await transfer(page, "drop", "dropped.svg", {
    x: line.x + 5,
    y: line.y + line.height,
  });
  await expect(
    content.getByRole("link", { name: "dropped.svg" }),
  ).toBeVisible();

  // By keyboard, from the line above.
  await content.getByText("After").click();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(
    content.getByRole("button", { name: "Add description" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByRole("textbox", { name: "Description" }).fill("A fjord");
  const described = waitForSave(page);
  await page.keyboard.press("Enter");
  await expect(content.getByRole("img", { name: "A fjord" })).toBeVisible();
  await described;
  await content.getByRole("button", { name: "Width: 100%" }).click();
  // The description may still be on its way, so only this change counts.
  const saved = page.waitForResponse(
    (response) =>
      response.request().postData()?.includes('width":50') === true &&
      response.ok(),
  );
  await page.getByRole("menuitemcheckbox", { name: "50%" }).click();
  await saved;

  await page.reload();
  await expect(content.locator(":scope > *")).toContainText([
    "Before",
    "dropped.svg",
    "Change description",
    "After",
    "pasted.txt",
  ]);
  const { width } = (await image.boundingBox())!;
  const all = (await content.boundingBox())!;
  expect(width).toBeCloseTo(all.width / 2, 0);
});

test("writes below an image, and enlarges it", async ({ page }) => {
  await page.goto("/board");
  const content = await createPage(page, "Trip to Norway");
  await page.keyboard.type("/image");
  await expect(page.getByRole("option", { name: "Image" })).toBeVisible();
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.keyboard.press("Enter"),
  ]);
  await chooser.setFiles({
    name: "fjord.png",
    mimeType: "image/png",
    buffer: await drawImage(page, 400, 200),
  });
  await content.getByRole("img").click();
  await content.getByRole("button", { name: "Caption" }).click();
  const caption = content.getByRole("textbox", { name: "Caption" });
  await expect(caption).toBeFocused();
  // Nothing typed right after Enter may end up in it.
  await page.keyboard.type("Early in the morning");
  await page.keyboard.press("Enter");
  await page.keyboard.type("After");
  await expect(caption).toHaveValue("Early in the morning");
  await expect(content.getByText("After", { exact: true })).toBeVisible();
  // Not only the image, which may just be on its way.
  await waitForSave(page, "After");

  await page.reload();
  await expect(caption).toHaveValue("Early in the morning");
  await content.getByRole("img").click();
  await page.keyboard.press("Space");
  const viewer = page.getByRole("dialog");
  await expect(viewer.getByRole("img")).toBeVisible();
  await expect(viewer).toContainText("Early in the morning");
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(content).toBeFocused();
});

test("takes images and files along, and brings them back", async ({ page }) => {
  await page.goto("/board");
  const content = await createPage(page, "Trip to Norway");
  await page.keyboard.type("/image");
  await expect(page.getByRole("option", { name: "Image" })).toBeVisible();
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.keyboard.press("Enter"),
  ]);
  await chooser.setFiles({
    name: "fjord.png",
    mimeType: "image/png",
    buffer: await drawImage(page, 400, 200),
  });
  await content.getByRole("img").click();
  await content.getByRole("button", { name: "Add description" }).click();
  await page.getByRole("textbox", { name: "Description" }).fill("A fjord");
  await page.keyboard.press("Enter");
  await content.getByRole("button", { name: "Width: 100%" }).click();
  await page.getByRole("menuitemcheckbox", { name: "25%" }).click();
  await content.locator("p").last().click();
  // A text could be a page as well.
  const saved = waitForSave(page);
  await transfer(page, "paste", "packing (1).txt");
  await expect(
    content.getByRole("link", { name: "packing (1).txt" }),
  ).toBeVisible();
  await saved;
  await expect(page.getByText(/^Saved at/)).toBeVisible();

  for (const download of ["Download as Markdown", "Download everything"]) {
    const isPage = download === "Download as Markdown";
    if (isPage) {
      await page.getByRole("button", { name: "Page actions" }).click();
    } else {
      await page.goto("/profile");
    }
    const [archive] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole(isPage ? "menuitem" : "link", { name: download }).click(),
    ]);
    expect(archive.suggestedFilename()).toMatch(
      isPage ? /^Trip to Norway\.zip$/ : /^stratum-.*\.zip$/,
    );
    const path = await archive.path();
    await page.goto("/profile");
    const [importer] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.getByRole("button", { name: "Import" }).click(),
    ]);
    await importer.setFiles({
      name: "archive.zip",
      mimeType: "application/zip",
      buffer: await readFile(path),
    });
    await expect(
      page.getByText(`Imported ${isPage ? "1 page" : "2 pages"}`),
    ).toBeVisible();
    if (isPage) {
      await page.waitForURL(/\/pages\//);
      await expect(content.getByRole("img", { name: "A fjord" })).toBeVisible();
      await expect(
        content.getByRole("button", { name: "Width: 25%" }),
      ).toBeAttached();
      const file = content.getByRole("link", { name: "packing (1).txt" });
      const response = await page.request.get(
        (await file.getAttribute("href"))!,
      );
      expect(await response.text()).toBe("Some text");
    }
  }
});

test("says which file is too large", async ({ page }) => {
  await page.goto("/board");
  const content = await createPage(page, "Notes");
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(10_000_001)], "movie.mp4"));
    document.activeElement!.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: data,
      }),
    );
  });
  await expect(page.getByText('"movie.mp4" is too large.')).toBeVisible();
  await expect(content.getByText("movie.mp4")).toBeHidden();
});

base("gives files only to their owner", async ({ browser, baseURL }) => {
  const [owner, other, nobody] = await Promise.all(
    [0, 1, 2].map(async () => (await browser.newContext()).newPage()),
  );
  await signUp(owner, baseURL!);
  await signUp(other, baseURL!);
  await owner.goto("/board");
  const upload = async (name: string, data: Buffer) => {
    const response = await owner.request.post("/api/files", {
      data,
      headers: {
        "content-type": "application/octet-stream",
        "x-file-name": encodeURIComponent(name),
      },
    });
    expect(response.status()).toBe(201);
    return `/api/files/${(await response.json()).id}`;
  };
  const image = await upload("a.png", await drawImage(owner, 4, 4));
  // Not what its name says.
  const page = await upload("b.png", Buffer.from("<script>alert(1)</script>"));

  const shown = await owner.request.get(image);
  expect(shown.headers()).toMatchObject({
    "content-type": "image/png",
    "x-content-type-options": "nosniff",
    "cache-control": "private, no-cache",
  });
  expect(shown.headers()["content-disposition"]).toMatch(/^inline/);
  const saved = await owner.request.get(page);
  expect(saved.headers()).toMatchObject({
    "content-type": "application/octet-stream",
    "x-content-type-options": "nosniff",
  });
  expect(saved.headers()["content-disposition"]).toMatch(/^attachment/);

  expect((await other.request.get(image)).status()).toBe(404);
  const { etag } = shown.headers();
  const again = { headers: { "if-none-match": etag }, maxRedirects: 0 };
  expect((await owner.request.get(image, again)).status()).toBe(304);
  expect((await other.request.get(image, again)).status()).toBe(404);
  expect((await nobody.request.get(image, again)).ok()).toBe(false);
  expect(
    (
      await owner.request.post("/api/files", {
        data: Buffer.alloc(10_000_001),
        headers: { "x-file-name": "large" },
      })
    ).status(),
  ).toBe(413);
});

test("gives a page a cover", async ({ page }) => {
  await page.goto("/board");
  await createPage(page, "Trip to Norway");
  const cover = page.locator("header img").filter({ visible: true });
  const actions = page.getByRole("button", { name: "Page actions" });
  await actions.click();
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("menuitem", { name: "Add cover" }).click(),
  ]);
  await chooser.setFiles({
    name: "fjord.png",
    mimeType: "image/png",
    buffer: await drawImage(page, 800, 300),
  });
  await expect(page.getByText("Added the cover")).toBeVisible();
  await page.reload();
  await expect(cover).toBeVisible();
  await expect
    .poll(() => cover.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBe(800);

  await actions.click();
  await page.getByRole("menuitem", { name: "Remove cover" }).click();
  await expect(cover).toBeHidden();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(cover).toBeVisible();
});

test("adds files to a task", async ({ page }) => {
  await page.goto("/board");
  const dialog = await openWith(page, "n", "New task");
  await dialog.getByRole("textbox", { name: "Task" }).fill("Move house");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    dialog.getByRole("button", { name: "Add a file" }).click(),
  ]);
  await chooser.setFiles({
    name: "plan.png",
    mimeType: "image/png",
    buffer: await drawImage(page, 40, 20),
  });
  const files = page.getByRole("list", { name: "Files" });
  await expect(files.getByRole("link", { name: /plan\.png/ })).toBeVisible();
  await dialog.getByRole("textbox", { name: "Task" }).focus();
  await transfer(page, "paste", "notes.txt");
  await expect(files.getByRole("link", { name: /notes\.txt/ })).toBeVisible();
  await dialog.getByRole("button", { name: "Add task" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("2 files")).toBeAttached();

  await page.getByRole("button", { name: "Move house", exact: true }).click();
  await files.getByRole("button", { name: 'Remove "plan.png"' }).click();
  await expect(files.getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("1 file", { exact: true })).toBeAttached();
  await page.getByRole("button", { name: "Move house", exact: true }).click();
  const download = page.waitForEvent("download");
  await files.getByRole("link", { name: /notes\.txt/ }).click();
  expect((await download).suggestedFilename()).toBe("notes.txt");
});

test("says what an import could not take over", async ({ page }) => {
  await page.goto("/profile");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Import" }).click(),
  ]);
  await chooser.setFiles({
    name: "Trip.md",
    mimeType: "text/markdown",
    buffer: Buffer.from("---\nicon: 🏔\n---\n\n# Trip\n\n![Fjord](a.png)"),
  });
  const report = page.getByRole("dialog", {
    name: "Not everything was imported",
  });
  await expect(report).toContainText("Icons that Stratum does not have");
  await expect(report).toContainText('a.png, in "Trip"');
  await report.getByRole("button", { name: "Done" }).click();
  await expect(report).toBeHidden();
  await expect(page).toHaveURL(/\/pages\//);
});
