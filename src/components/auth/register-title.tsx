import { connection } from "next/server";

import { AuthTitle } from "@/components/auth/auth-title";
import { hasAccounts } from "@/db/admin/server-settings";

export const DefaultRegisterTitle = () => (
  <AuthTitle text="Stratum is a calm place for your pages and tasks, only for you.">
    Make some room
  </AuthTitle>
);

/** Whoever comes first to a new server is told so, and that they will be its admin. */
export async function RegisterTitle() {
  await connection();
  return (await hasAccounts()) ? (
    <DefaultRegisterTitle />
  ) : (
    <AuthTitle text="Stratum is ready. Whoever creates this account becomes the admin, who decides whether others can register.">
      Create the first account
    </AuthTitle>
  );
}
