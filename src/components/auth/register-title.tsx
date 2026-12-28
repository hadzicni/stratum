import { connection } from "next/server";

import { hasAccounts } from "@/db/admin/server-settings";

const Title = ({ children, text }: { children: string; text: string }) => (
  <div className="space-y-2">
    <h1 className="font-title text-title">{children}</h1>
    <p className="text-muted-foreground">{text}</p>
  </div>
);

export const DefaultRegisterTitle = () => (
  <Title text="A calm place for your pages and tasks, only for you.">
    Create account
  </Title>
);

/** Whoever comes first to a new server is told so, and that they will be its admin. */
export async function RegisterTitle() {
  await connection();
  return (await hasAccounts()) ? (
    <DefaultRegisterTitle />
  ) : (
    <Title text="Stratum is ready. Whoever creates this account becomes the admin, who decides whether others can register.">
      Create the first account
    </Title>
  );
}
