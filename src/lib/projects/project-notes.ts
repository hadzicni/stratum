/** The part of the address that opens a project with its notes, where only one fits. */
export const SHOW_NOTES = "show=notes";

/** Shows the notes of a project instead of its board, or the other way round. */
export function toggleNotes(params: URLSearchParams): string {
  const next = new URLSearchParams(params);
  if (isShowingNotes(params)) {
    next.delete("show");
  } else {
    next.set("show", "notes");
  }
  const query = next.toString();
  return query && `?${query}`;
}

export const isShowingNotes = (params: Pick<URLSearchParams, "get">) =>
  params.get("show") === "notes";
