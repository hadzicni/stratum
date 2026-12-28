import { SquareArrowOutUpRightIcon } from "lucide-react";

import { MenuItem } from "@/components/ui/menu";

/** What the menu of the browser has for a link, for the one that replaces it. */
export const NewTabItem = ({ href }: { href: string }) => (
  <MenuItem onClick={() => window.open(href, "_blank", "noopener")}>
    <SquareArrowOutUpRightIcon />
    Open in new tab
  </MenuItem>
);
