import Link from "next/link";

import { Logo } from "@/components/logo";

/** What everyone may read, also without an account. */
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto w-full max-w-2xl px-6 pt-[max(1.75rem,env(safe-area-inset-top))] pb-20 sm:px-8">
      <Link
        href="/"
        className="mb-12 flex w-fit items-center gap-2.5 rounded-sm text-lg font-bold tracking-tight"
      >
        <Logo className="size-5.5" />
        Stratum
      </Link>
      <main>{children}</main>
    </div>
  );
}
