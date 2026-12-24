import { ChangePasswordForm } from "@/components/change-password-form";
import { requireUser } from "@/lib/session";

export async function AccountView() {
  const user = await requireUser();

  return (
    <div className="space-y-10">
      <dl className="grid max-w-md grid-cols-[6rem_1fr] gap-y-2">
        <dt className="text-muted-foreground">Name</dt>
        <dd className="wrap-anywhere">{user.name}</dd>
        <dt className="text-muted-foreground">Email</dt>
        <dd className="wrap-anywhere">{user.email}</dd>
      </dl>
      <section aria-labelledby="password-heading" className="space-y-4">
        <h2 id="password-heading" className="text-lg font-semibold">
          Change password
        </h2>
        <ChangePasswordForm email={user.email} />
      </section>
    </div>
  );
}
