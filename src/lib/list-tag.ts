type NamedList = { id: string; name: string };

type ListTag = {
  /** The text without the list. */
  title: string;
  /** Missing while the name could still become several lists. */
  listId?: string;
};

/**
 * Finds "#" and the name of a list in a new task, such as "Call Anna #Work", also one
 * that has spaces. Returns null if there is none.
 */
export function parseListTag(text: string, lists: NamedList[]): ListTag | null {
  const input = text.trim().replace(/\s+/g, " ");
  // "Work trips" goes before "Work".
  const byLength = lists.toSorted((a, b) => b.name.length - a.name.length);
  for (const { index } of input.matchAll(/(?<!\S)#/g)) {
    const after = `${input.slice(index + 1)} `;
    const list = byLength.find(({ name }) =>
      after.toLowerCase().startsWith(`${normalize(name)} `),
    );
    if (list) {
      const end = index + 1 + normalize(list.name).length;
      const title = `${input.slice(0, index).trim()} ${input.slice(end).trim()}`;
      // Without anything else, it is the title.
      return title.trim() ? { title: title.trim(), listId: list.id } : null;
    }
  }
  // While the name is being typed, it is the first one that fits.
  const [first] = suggestLists(input, lists);
  const [typed, start] = LIST_START.exec(input) ?? [""];
  const title = input.slice(0, -typed.length).trim();
  return first && title
    ? { title, listId: start ? first.id : undefined }
    : null;
}

const normalize = (name: string) =>
  name.trim().replace(/\s+/g, " ").toLowerCase();

const LIST_START = /(?<!\S)#([^#]*)$/;

/** The lists that the "#" at the end of a text could become. */
export function suggestLists<T extends NamedList>(
  text: string,
  lists: T[],
): T[] {
  const start = LIST_START.exec(text)?.[1].toLowerCase();
  return start === undefined
    ? []
    : lists.filter(
        ({ name }) =>
          normalize(name).startsWith(start) && normalize(name) !== start,
      );
}

/** Writes the name of a list in place of what was typed after the "#". */
export function completeList(text: string, { name }: NamedList): string {
  return text.replace(LIST_START, () => `#${name} `);
}
