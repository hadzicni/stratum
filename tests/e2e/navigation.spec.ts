import { expect, userTest as test } from "./fixtures";

// The transition from one view to the next is what this is about.
test.use({ contextOptions: { reducedMotion: "no-preference" } });

test("marks a view as soon as its link is clicked", async ({ page }) => {
  await page.goto("/board");
  await page.waitForLoadState("networkidle");
  const views = page.getByRole("navigation", { name: "Views" });
  // The next one is clicked while the view before is still coming in.
  for (const name of ["Week", "Projects", "Board"]) {
    const current = await views
      .getByRole("link", { name, exact: true })
      .evaluate(async (link: HTMLElement) => {
        link.click();
        await new Promise((resolve) => setTimeout(resolve));
        return link.ariaCurrent;
      });
    expect(current, name).toBe("page");
    await expect(page).toHaveURL(`/${name.toLowerCase()}`);
  }

  await views.getByRole("link", { name: "Week", exact: true }).click();
  await expect(page).toHaveURL("/week");
  await page.goBack();
  await expect(
    views.getByRole("link", { name: "Board", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});
