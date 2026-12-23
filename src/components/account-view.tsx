import { ChangePasswordForm } from "@/components/change-password-form";
import { requireUser } from "@/lib/session";

export async function AccountView() {
  const user = await requireUser();

  return (
    <div className="space-y-6">
      <p className="text-sm wrap-anywhere text-muted-foreground">
        Signed in as {user.email}
      </p>
      <section aria-labelledby="password-heading" className="space-y-4">
        <h2 id="password-heading" className="text-sm font-medium">
          Change password
        </h2>
        <ChangePasswordForm email={user.email} />
      </section>
    </div>
  );
}
