import { AuthStrips } from "@/components/auth/auth-strips";
import { Wordmark } from "@/components/shared/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 sm:px-8">
      <AuthStrips />
      <main className="my-auto space-y-7 py-10">
        <p>
          <Wordmark />
        </p>
        {children}
      </main>
    </div>
  );
}
