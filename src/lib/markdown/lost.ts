/** What an import can lose, as the report about it says. */
export const LOST = {
  page: "Pages that are too long or cannot be read",
  title: "The end of titles that are too long",
  icon: "Icons that Stratum does not have",
  values: "Values above the title of a page, such as tags",
  file: "Images and files that are not there",
  upload: "Images and files that could not be added",
  unused: "Files that no page links to",
  link: "Links to pages and files that are not there",
  heading: "Links to a heading",
  embedded: "Videos and other things that a page cannot show",
  template: "Templates",
  profile: "Your picture and date of birth",
  data: "Files with projects, lists or tasks that cannot be read",
  list: "Lists that cannot be read",
  project: "Projects that cannot be read",
  column: "Columns of the board that cannot be read",
  task: "Tasks that cannot be read",
  order: "What the tasks wait for",
} as const;

/** One thing that was lost. The name says which one it was, or where. */
export type Lost = { what: keyof typeof LOST; name?: string };

/** Puts what was lost for the same reason together. */
export const groupLost = (
  lost: Lost[],
): { title: string; count: number; names: string[] }[] =>
  [...Map.groupBy(lost, ({ what }) => what)].map(([what, items]) => ({
    title: LOST[what],
    count: items.length,
    names: items.flatMap(({ name }) => name ?? []),
  }));
