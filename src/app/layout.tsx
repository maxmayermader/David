import type { Metadata } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import { LibraryBanner } from "@/components/library/LibraryBanner";
import { LibraryUpkeep } from "@/components/LibraryUpkeep";
import { Sidebar } from "@/components/marble/Sidebar";
import { THEME_SCRIPT } from "@/lib/prefs/theme-script";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "The David", template: "%s · The David" },
  description:
    "See your strength carved in marble. Garmin workouts → muscle ratings, e1RM progress and overload targets. Your data stays on your device.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${cormorant.variable} ${inter.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="marble-bg flex min-h-full flex-col md:flex-row">
        <Sidebar />
        <LibraryUpkeep />
        <main className="min-w-0 flex-1 px-4 py-6 md:px-6 md:py-8 lg:px-12 lg:py-10">
          <div className="mx-auto max-w-6xl">
            <LibraryBanner />
            {children}
          </div>
        </main>
      </body>
    </html>
  );
}
