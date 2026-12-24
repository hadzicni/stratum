import { ChangePasswordForm } from "@/components/change-password-form";
import { requireUser } from "@/lib/session";

export async function AccountView() {
  const user = await requireUser();

  return (
    <>
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="grid size-14 shrink-0 place-items-center rounded-full bg-foreground text-2xl font-semibold text-background"
        >
          {[...user.name][0]?.toUpperCase()}
        </span>
        <dl className="min-w-0">
          <dt className="sr-only">Name</dt>
          <dd className="text-lg font-semibold tracking-tight wrap-anywhere">
            {user.name}
          </dd>
          <dt className="sr-only">Email</dt>
          <dd className="wrap-anywhere text-muted-foreground">{user.email}</dd>
        </dl>
      </div>
      <section
        aria-labelledby="password-heading"
        className="mt-8 grid gap-x-10 gap-y-5 border-t pt-8 md:grid-cols-[13rem_minmax(0,1fr)]"
      >
        <div>
          <h2
            id="password-heading"
            className="text-lg font-semibold tracking-tight"
          >
            Password
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Changing it signs out all your other devices.
          </p>
        </div>
        <ChangePasswordForm email={user.email} />
      </section>
    </>
  );
}
