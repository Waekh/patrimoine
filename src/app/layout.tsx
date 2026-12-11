import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistPixelSquare } from "geist/font/pixel";
import { GeistSans } from "geist/font/sans";
import { getPreferences } from "@/lib/preferences";
import "./globals.css";

export const metadata: Metadata = {
  title: "Atlas",
  robots: { index: false, follow: false, nocache: true },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { theme, accent } = await getPreferences();
  return (
    <html
      lang="fr"
      data-theme={theme}
      data-accent={accent}
      className={`${GeistSans.variable} ${GeistMono.variable} ${GeistPixelSquare.variable} h-full antialiased`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
