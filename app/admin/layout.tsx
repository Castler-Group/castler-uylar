import type { Metadata } from "next";
import { fontVariables } from "../fonts";
import "../globals.css";

export const metadata: Metadata = {
  title: "Admin — Castler uy loyihalari",
  robots: { index: false, follow: false },
};

/** Its own root layout (outside [locale]): Uzbek only, no public header/footer. */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" className={fontVariables}>
      <body className="min-h-dvh bg-paper-2 text-ink">{children}</body>
    </html>
  );
}
