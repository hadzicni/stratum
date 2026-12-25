import { useOfferUndo } from "@/components/shared/undo";

/** Copies the address of a page or folder, and says so. */
export function useCopyLink() {
  const offerUndo = useOfferUndo();
  return async (id: string) => {
    try {
      await navigator.clipboard.writeText(`${location.origin}/pages/${id}`);
      offerUndo({ message: "Link copied" });
    } catch {
      // Browsers only allow it over HTTPS, and may ask first.
      offerUndo({ message: "The browser did not allow copying the link." });
    }
  };
}
