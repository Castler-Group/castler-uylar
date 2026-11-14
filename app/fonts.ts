import { Manrope, Noto_Serif_Display } from "next/font/google";

// Cyrillic subsets matter here: the site is fully bilingual (uz / ru).
// Manrope's geometric shapes sit next to the Castler wordmark; the display
// serif carries the headlines.
export const bodyFont = Manrope({
  variable: "--font-body",
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
});

export const headingFont = Noto_Serif_Display({
  variable: "--font-heading",
  subsets: ["latin", "latin-ext", "cyrillic"],
  style: ["normal", "italic"],
  display: "swap",
});

export const fontVariables = `${bodyFont.variable} ${headingFont.variable}`;
