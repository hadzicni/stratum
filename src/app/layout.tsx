import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Newsreader } from "next/font/google";

import { ThemeColor } from "@/components/layout/theme-color";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { SETTINGS_SCRIPT } from "@/lib/settings";
import { cn } from "@/lib/utils";

import "./globals.css";

// `subsets` are only what every view loads right away. The browser gets the others itself, once
// there is a letter such as "š".
const hankenGrotesk = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
});

// For titles and the numbers of days. It is drawn finer the larger it is (`opsz`).
const newsreader = Newsreader({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-title",
});

export const metadata: Metadata = {
  title: "Stratum",
  description: "A calm workspace for pages and tasks.",
};

// The background of each theme.
const themeColors = { light: "#ffffff", dark: "#18191c" };

export const viewport: Viewport = {
  // The bar at the bottom keeps its distance to the edge itself.
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // next-themes sets the theme class on <html> before hydration.
    <html
      lang="en"
      className={cn(
        "font-sans antialiased",
        hankenGrotesk.variable,
        newsreader.variable,
      )}
      suppressHydrationWarning
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: SETTINGS_SCRIPT }} />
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
