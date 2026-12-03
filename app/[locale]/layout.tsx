import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { PageEntrance } from "@/components/PageEntrance";
import { ScrollReveal } from "@/components/ScrollReveal";
import { Header } from "@/components/Header";
import { routing } from "@/i18n/routing";
import { SITE_URL } from "@/lib/site";
import { preconnect, preload } from "react-dom";
import { Analytics } from "@/components/Analytics";
import { Track } from "@/components/Track";
import "../globals.css";
import "../reference-home.css";
import "../fonts.css";

// The fonts live in /public/fonts (app/fonts.css), not on Google: a build that can't reach
// fonts.googleapis.com used to fail (2026-12-03). Uzbek pages use Lato + Marcellus; Russian
// pages need Cyrillic, so they use Inter + Cormorant Garamond.
const FONT_FILES = {
  uz: ["lato-8e451580", "lato-345c85a4", "lato-9be384ea", "marcellus-ec2f4458"],
  ru: ["inter-83afe278", "inter-9c72aa0f", "cormorant-01e4147c", "cormorant-b0947914"],
} as const;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const google = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
  const yandex = process.env.NEXT_PUBLIC_YANDEX_VERIFICATION;
  // Defaults for every page; each page sets its own title, description,
  // canonical/hreflang and share image on top.
  return {
    metadataBase: new URL(SITE_URL),
    title: t("title"),
    description: t("description"),
    applicationName: t("siteName"),
    openGraph: {
      siteName: t("siteName"),
      locale: locale === "ru" ? "ru_RU" : "uz_UZ",
      alternateLocale: locale === "ru" ? ["uz_UZ"] : ["ru_RU"],
      type: "website",
    },
    twitter: { card: "summary_large_image" },
    // Let Google show our photos big in Images and Discover. A page that sets its own
    // robots (the noindex sample houses) replaces this whole object.
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
    formatDetection: { telephone: false },
    ...(google || yandex ? { verification: { ...(google ? { google } : {}), ...(yandex ? { yandex } : {}) } } : {}),
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const messages = await getMessages();
  // Every photo comes from Sanity's CDN — open that connection early.
  preconnect("https://cdn.sanity.io");
  // Fetch this language's fonts at once, as next/font did.
  for (const file of FONT_FILES[locale === "ru" ? "ru" : "uz"]) preload(`/fonts/${file}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });

  return (
    // data-scroll-behavior: the page scrolls smoothly for in-page links, but a
    // page change jumps straight to the top (Next 16 no longer does this on its own).
    <html lang={locale} data-scroll-behavior="smooth" className={locale === "ru" ? "fonts-cyrillic" : "fonts-latin"}>
      <body className="flex min-h-dvh flex-col">
        <NextIntlClientProvider messages={messages}>
          <Header />
          <main className="flex-1"><PageEntrance>{children}</PageEntrance></main>
          <ScrollReveal />
          <Footer />
        </NextIntlClientProvider>
        <Analytics />
        <Track />
      </body>
    </html>
  );
}
