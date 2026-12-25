/** The texts an admin can publish, with where everyone finds them. */
export const LEGAL_TEXTS = {
  privacy: { title: "Privacy policy", href: "/privacy" },
  terms: { title: "Terms of use", href: "/terms" },
} as const;

export type LegalKind = keyof typeof LEGAL_TEXTS;

export const LEGAL_KINDS = Object.keys(LEGAL_TEXTS) as LegalKind[];

export const isLegalKind = (value: unknown): value is LegalKind =>
  LEGAL_KINDS.some((kind) => kind === value);

/** Whether something in a draft was not filled in yet. */
export const hasOpenPoints = (text: string) => /\bTODO\b/.test(text);
