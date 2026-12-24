import { AuthPreview } from "@/components/auth-preview";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <main className="flex w-full flex-1 flex-col px-6 py-8 sm:px-12 lg:max-w-xl lg:px-20 lg:py-12">
        <p className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
          <Logo className="size-5.5" />
          Stratum
        </p>
        <div className="my-auto w-full max-w-sm space-y-7 py-10">
          {children}
        </div>
      </main>
      <AuthPreview />
    </div>
  );
}
