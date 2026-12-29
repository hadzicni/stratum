import { Halves, LogoInHalves } from "@/components/auth/halves";
import { cn } from "@/lib/utils";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="relative isolate grid min-h-dvh place-items-center px-6 py-10">
      <Halves />
      <main
        className={cn(
          "w-full max-w-[23rem]",
          // There is nothing else here, so the fields can be larger and need no border.
          "**:data-[slot=input]:h-12 **:data-[slot=input]:rounded-xl **:data-[slot=input]:border-transparent **:data-[slot=input]:bg-secondary **:data-[slot=input]:px-4",
        )}
      >
        <LogoInHalves className="mx-auto mb-6 size-16" />
        {children}
      </main>
    </div>
  );
}
