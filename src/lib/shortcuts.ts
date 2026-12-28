import { MAX_STATUSES } from "@/lib/tasks/board";

/** The letters after "g", and the views they open. "p" opens the last page. */
export const VIEW_KEYS = [
  { key: "b", name: "Board", href: "/board" },
  { key: "w", name: "Week", href: "/week" },
  { key: "m", name: "Month", href: "/month" },
  { key: "y", name: "Year", href: "/year" },
  { key: "j", name: "Projects", href: "/projects" },
] as const;
export const LAST_PAGE_KEY = "p";

export type Shortcut = {
  does: string;
  /**
   * Any of these does it. "+" joins keys that are pressed together, and a space
   * separates those that follow each other. "Mod" is Cmd or Ctrl.
   */
  keys: string[];
};

export type ShortcutGroup = {
  title: string;
  /** Matches the addresses of the views it belongs to. */
  view?: RegExp;
  shortcuts: Shortcut[];
};

const EVERYWHERE: ShortcutGroup = {
  title: "Everywhere",
  shortcuts: [
    { does: "Search and commands", keys: ["Mod+K", "/"] },
    { does: "New task", keys: ["n"] },
    ...VIEW_KEYS.map(({ key, name }) => ({
      does: `Go to the ${name.toLowerCase()}`,
      keys: [`g ${key}`],
    })),
    { does: "Go to the last page", keys: [`g ${LAST_PAGE_KEY}`] },
    { does: "Collapse or expand the sidebar", keys: ["Mod+B"] },
    { does: "Move a list of the sidebar", keys: ["Alt+↑", "Alt+↓"] },
    { does: "Show all shortcuts", keys: ["?"] },
  ],
};

export const TEXT_SHORTCUTS: ShortcutGroup = {
  title: "Text",
  shortcuts: [
    { does: "Bold", keys: ["Mod+B"] },
    { does: "Italic", keys: ["Mod+I"] },
    { does: "Underline", keys: ["Mod+U"] },
    { does: "Highlight", keys: ["Mod+Shift+H"] },
    { does: "Strikethrough", keys: ["Mod+Shift+S"] },
    { does: "Code", keys: ["Mod+E"] },
    { does: "Headings", keys: ["Mod+Alt+1", "2", "3"] },
    { does: "Plain text", keys: ["Mod+Alt+0"] },
    { does: "Numbered list", keys: ["Mod+Shift+7"] },
    { does: "Bulleted list", keys: ["Mod+Shift+8"] },
    { does: "Checklist", keys: ["Mod+Shift+9"] },
    { does: "Quote", keys: ["Mod+Shift+B"] },
    { does: "Block of code", keys: ["Mod+Alt+C"] },
    { does: "Undo", keys: ["Mod+Z"] },
    { does: "Redo", keys: ["Mod+Shift+Z"] },
  ],
};

const GROUPS: ShortcutGroup[] = [
  EVERYWHERE,
  {
    title: "Board",
    view: /^\/(board|lists|projects\/)/,
    shortcuts: [
      { does: "Go from card to card", keys: ["↑", "↓", "←", "→"] },
      { does: "Open the card", keys: ["Enter"] },
      {
        does: `Move to column 1 to ${MAX_STATUSES + 2}`,
        keys: [`1–${MAX_STATUSES + 2}`],
      },
      { does: "Move the card up or down", keys: ["Alt+↑", "Alt+↓"] },
      { does: "Duplicate", keys: ["d"] },
      { does: "Select", keys: ["x"] },
      { does: "Select several", keys: ["Shift+↑", "Shift+↓"] },
      { does: "End the selection", keys: ["Esc"] },
      { does: "Filter", keys: ["f"] },
    ],
  },
  {
    title: "Month",
    view: /^\/month\b/,
    shortcuts: [
      { does: "Go from day to day", keys: ["↑", "↓", "←", "→"] },
      {
        does: "Move the task",
        keys: ["Alt+↑", "Alt+↓", "Alt+←", "Alt+→"],
      },
    ],
  },
  {
    title: "Year",
    view: /^\/year\b/,
    shortcuts: [
      { does: "Go from day to day", keys: ["↑", "↓"] },
      { does: "Same day of another month", keys: ["←", "→"] },
      { does: "Open the day", keys: ["Enter"] },
    ],
  },
  {
    title: "Completed",
    view: /^\/completed\b/,
    shortcuts: [{ does: "Filter by list", keys: ["f"] }],
  },
  {
    title: "Page",
    view: /^\/pages\b/,
    shortcuts: [
      { does: "Insert a block", keys: ["/"] },
      { does: "Find and replace", keys: ["Mod+F"] },
      { does: "Link to a page or task", keys: ["[ ["] },
      { does: "Menu of the block", keys: ["Mod+/"] },
      { does: "Move the block", keys: ["Alt+Shift+↑", "Alt+Shift+↓"] },
      { does: "Formatting of the selected text", keys: ["Alt+F10"] },
      { does: "Link the selected text", keys: ["Mod+K"] },
      { does: "Fold or unfold a toggle", keys: ["Mod+Enter"] },
      { does: "Change the image or save the file", keys: ["Enter"] },
      { does: "Enlarge the image", keys: ["Space"] },
      { does: "Indent a line, or back", keys: ["Tab", "Shift+Tab"] },
    ],
  },
  TEXT_SHORTCUTS,
  {
    title: "Table",
    shortcuts: [
      { does: "Next or previous cell", keys: ["Tab", "Shift+Tab"] },
      { does: "Move the row", keys: ["Alt+Shift+↑", "Alt+Shift+↓"] },
      { does: "Move the column", keys: ["Alt+Shift+←", "Alt+Shift+→"] },
      { does: "Menu of the row and column", keys: ["Mod+/"] },
    ],
  },
  {
    title: "Task",
    shortcuts: [
      { does: "Save", keys: ["Mod+Enter"] },
      { does: "Next step", keys: ["Enter"] },
      { does: "Move the step", keys: ["Alt+↑", "Alt+↓"] },
      { does: "Complete a list or a priority", keys: ["Tab"] },
    ],
  },
];

/** All shortcuts by view, those of the current view first. */
export function getShortcutGroups(pathname: string): ShortcutGroup[] {
  const isCurrent = ({ view }: ShortcutGroup) => view?.test(pathname) ?? false;
  return [
    ...GROUPS.filter(isCurrent),
    ...GROUPS.filter((group) => !isCurrent(group)),
  ];
}

const APPLE_KEYS: Record<string, string> = { Mod: "⌘", Alt: "⌥", Shift: "⇧" };
const OTHER_KEYS: Record<string, string> = { Mod: "Ctrl" };
const SIGNS: Record<string, string> = { Enter: "↵" };

/** What is written on a key of this computer. */
export const getKeyLabel = (key: string, apple: boolean) =>
  (apple ? APPLE_KEYS : OTHER_KEYS)[key] ??
  SIGNS[key] ??
  // As on the keyboard. What is typed with Shift says so itself.
  (key.length === 1 ? key.toUpperCase() : key);

const SPOKEN: Record<string, string> = {
  "↑": "Up arrow",
  "↓": "Down arrow",
  "←": "Left arrow",
  "→": "Right arrow",
  "/": "Slash",
  "?": "Question mark",
  "[": "Opening bracket",
  Esc: "Escape",
};

/** How a screen reader says it, such as "Command Shift S". */
export const getSpokenKeys = (combination: string, apple: boolean) =>
  splitKeys(combination)
    .map((keys) =>
      keys
        .map((key) =>
          key === "Mod"
            ? apple
              ? "Command"
              : "Control"
            : key === "Alt" && apple
              ? "Option"
              : (SPOKEN[key] ?? key),
        )
        .join(" "),
    )
    .join(", then ");

/** The keys to press, one after the other, and in each step together. */
export const splitKeys = (combination: string): string[][] =>
  combination.split(" ").map((step) => step.split("+"));
