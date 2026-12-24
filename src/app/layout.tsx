import type { Metadata, Viewport } from "next";
import { Anybody, Schibsted_Grotesk } from "next/font/google";

import { ThemeColor } from "@/components/theme-color";
import { ThemeProvider } from "@/components/theme-provider";
import { DENSITY_SCRIPT } from "@/lib/settings";
import { cn } from "@/lib/utils";

import "./globals.css";

const schibstedGrotesk = Schibsted_Grotesk({
  subsets: ["latin", "latin-ext"],
  variable: "--font-sans",
});

// Only for the numbers of days, which become wider when a day opens.
const anybody = Anybody({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-date",
});

export const metadata: Metadata = {
  title: "Stratum",
  description: "A calm workspace for pages and tasks.",
};

// The background of each theme.
const themeColors = { light: "#ffffff", dark: "#151618" };

export const viewport: Viewport = {
  // The bar at the bottom keeps its distance to the edge itself.
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: themeColors.light },
    { media: "(prefers-color-scheme: dark)", color: themeColors.dark },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // next-themes sets the theme class on <html> before hydration.
    <html
      lang="en"
      className={cn(
        "font-sans antialiased",
        schibstedGrotesk.variable,
        anybody.variable,
      )}
      suppressHydrationWarning
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: DENSITY_SCRIPT }} />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <ThemeColor {...themeColors} />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
