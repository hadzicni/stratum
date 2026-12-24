import { version } from "../../package.json";

/** Where the source code is. */
export const REPOSITORY_HREF = "https://github.com/hadzicni/stratum";

/** The release notes of a version. */
export const getReleaseHref = (version: string) =>
  `${REPOSITORY_HREF}/releases/tag/v${version}`;

export { version };
