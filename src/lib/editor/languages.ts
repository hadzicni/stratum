/** The languages that code can have, with the names they are also written with. */
export const LANGUAGES = [
  { id: "bash", name: "Shell", aliases: ["sh", "shell", "zsh", "console"] },
  { id: "c", name: "C", aliases: ["h"] },
  { id: "csharp", name: "C#", aliases: ["cs", "c#"] },
  { id: "cpp", name: "C++", aliases: ["c++", "cc", "hpp"] },
  { id: "css", name: "CSS", aliases: [] },
  { id: "diff", name: "Diff", aliases: ["patch"] },
  { id: "dockerfile", name: "Dockerfile", aliases: ["docker"] },
  { id: "go", name: "Go", aliases: ["golang"] },
  { id: "xml", name: "HTML", aliases: ["html", "svg", "xhtml"] },
  { id: "java", name: "Java", aliases: [] },
  { id: "javascript", name: "JavaScript", aliases: ["js", "jsx", "mjs"] },
  { id: "json", name: "JSON", aliases: ["jsonc"] },
  { id: "kotlin", name: "Kotlin", aliases: ["kt"] },
  { id: "markdown", name: "Markdown", aliases: ["md"] },
  { id: "php", name: "PHP", aliases: [] },
  { id: "python", name: "Python", aliases: ["py"] },
  { id: "ruby", name: "Ruby", aliases: ["rb"] },
  { id: "rust", name: "Rust", aliases: ["rs"] },
  { id: "sql", name: "SQL", aliases: ["postgres", "postgresql"] },
  { id: "swift", name: "Swift", aliases: [] },
  { id: "typescript", name: "TypeScript", aliases: ["ts", "tsx"] },
  { id: "yaml", name: "YAML", aliases: ["yml"] },
] as const;

export type LanguageId = (typeof LANGUAGES)[number]["id"];

/** Finds a language by any of its names. */
export function getLanguage(name: string | null) {
  const wanted = name?.toLowerCase();
  return LANGUAGES.find(
    ({ id, aliases }) =>
      id === wanted || aliases.some((alias) => alias === wanted),
  );
}

/** What a code block shows as its language, which may be one without colors. */
export const getLanguageName = (name: string | null): string | null =>
  getLanguage(name)?.name ?? name;
