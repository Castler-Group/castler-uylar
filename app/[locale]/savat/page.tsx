import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { CartPage, type CartPlan } from "@/components/CartPage";
import { PageHeader } from "@/components/PageHeader";
import { routing, type Locale } from "@/i18n/routing";
import { formatNumber } from "@/lib/format";
import { getHouses, getSettings, toSummary } from "@/lib/houses";
import { packagePrices } from "@/lib/packages";
import { housePath } from "@/lib/seo";

/**
 * «Savat»: /uz/savat, /ru/savat. The cart itself lives in the visitor's browser;
 * this page brings every plan's picture, name and set prices so it can show
 * whatever is in it. Personal — never indexed.
 */
type Props = { params: Promise<{ locale: string }> };

// New plans and price changes reach the cart page within a minute, like the plan pages.
export const revalidate = 60;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "cart" });
  return { title: `${t("title")} | Castler`, description: t("metaDescription"), robots: { index: false, follow: true } };
}

export default async function SavatPage({ params }: Props) {
  const { locale: raw } = await params;
  if (!hasLocale(routing.locales, raw)) notFound();
  const locale: Locale = raw;
  setRequestLocale(locale);

  const [t, nav, common, settings, houses] = await Promise.all([
    getTranslations("cart"),
    getTranslations("nav"),
    getTranslations("common"),
    getSettings(locale),
    getHouses(locale),
  ]);

  const plans: CartPlan[] = houses.map((h) => {
    const s = toSummary(h);
    return {
      code: h.code,
      title: h.name ?? common("projectNo", { code: h.code }),
      href: housePath(s, locale),
      cover: h.cover.url,
      position: h.cover.position,
      line: `${formatNumber(h.totalArea)} m² · ${common("floors", { count: h.floors, label: formatNumber(h.floors) })} · ${formatNumber(h.plotSotix)} ${locale === "ru" ? "сот." : "sotix"}`,
      prices: packagePrices(h),
    };
  });

  return (
    <>
      <PageHeader title={t("title")} crumbs={[{ label: nav("home"), href: "/" }, { label: nav("catalog"), href: "/loyihalar" }, { label: t("title") }]} />
      <div className="mx-auto max-w-[1100px] px-4 py-8 md:px-8 md:py-12">
        <CartPage plans={plans} phone={settings.phone} />
      </div>
    </>
  );
}
