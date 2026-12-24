import { AuthPreview, AuthStrips } from "@/components/auth-preview";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row lg:bg-sidebar">
      <AuthStrips />
      <main className="flex w-full flex-1 flex-col px-6 py-8 sm:px-12 lg:max-w-sm lg:px-10 lg:py-12 xl:max-w-lg xl:px-16">
        <p className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
          <Logo className="size-5.5" />
          Stratum
        </p>
        <div className="w-full max-w-sm space-y-7 py-10 lg:my-auto">
          {children}
        </div>
      </main>
      <AuthPreview />
    </div>
  );
}
