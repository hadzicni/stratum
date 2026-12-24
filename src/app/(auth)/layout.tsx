import { AuthStrips } from "@/components/auth-strips";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 sm:px-8">
      <AuthStrips />
      <main className="my-auto space-y-7 py-10">
        <p className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
          <Logo className="size-5.5" />
          Stratum
        </p>
        {children}
      </main>
    </div>
  );
}
