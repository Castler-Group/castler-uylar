import type { Metadata } from "next";
import "../globals.css";
import "../fonts.css";

// The same two typefaces as the public site (Lato for text, Marcellus for headings), served
// from /public/fonts — see app/fonts.css.

export const metadata: Metadata = {
  title: "Admin — Castler uy loyihalari",
  robots: { index: false, follow: false },
};

/** Its own root layout (outside [locale]): Uzbek only, no public header/footer. */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" className="fonts-latin">
      <body className="min-h-dvh bg-paper-2 text-ink">{children}</body>
    </html>
  );
}
