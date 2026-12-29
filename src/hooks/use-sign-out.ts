import { signOutDeviceAction } from "@/actions/account";
import { useOfferUndo } from "@/components/shared/undo";
import { useServerChange } from "@/hooks/use-server-change";
import { settleSaves } from "@/lib/pages/save-page";

/** Signs out this device, or all of them, and leads to the sign-in. */
export function useSignOut(everywhere = false) {
  const offerUndo = useOfferUndo();
  const [pending, start] = useServerChange();

  const signOut = () =>
    start(async () => {
      // What was just typed is on its way since the editor lost the focus.
      if (!(await settleSaves())) {
        offerUndo({
          message: "Not signed out, since a page is not saved yet.",
        });
        return;
      }
      try {
        if (everywhere) {
          // This device comes last, since nothing could be asked for after it.
          await signOutDeviceAction();
        }
        // Only loaded now, since every view has the button.
        const { authClient } = await import("@/lib/auth/auth-client");
        const { error } = await authClient.signOut();
        if (error) {
          throw new Error("The session did not end", { cause: error });
        }
      } catch (error) {
        console.error(error);
        offerUndo({
          message: "Not signed out. Check your connection and try again.",
        });
        return;
      }
      // A full page load drops anything cached for this user.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/login");
    });

  return [pending, signOut] as const;
}
