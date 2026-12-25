import { cache } from "react";

import { getPage, listPages } from "@/db/pages/page-queries";

// The sidebar, the page and its title all ask for the same data.
export const getUserPages = cache(listPages);
export const getUserPage = cache(getPage);
