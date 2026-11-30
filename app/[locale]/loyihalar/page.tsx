import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { Catalog } from "@/components/Catalog";
import { HouseCard } from "@/components/HouseCard";
import { JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@/components/PageHeader";
import { ArrowRightIcon } from "@/components/icons";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { collectionHref, liveCollections } from "@/lib/collections";
import { getHouses, toSummary } from "@/lib/houses";
import { pageMetadata, breadcrumbLd, itemListLd } from "@/lib/seo";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const [meta, houses] = await Promise.all([getTranslations({ locale, namespace: "meta" }), getHouses(locale)]);
  const title = meta("catalogTitle", { count: houses.length });
  const description = meta("catalogDescription", { count: houses.length });
  const cover = [...houses.filter((h) => h.featured), ...houses][0]?.cover;
  return pageMetadata(locale, (l) => `/${l}/loyihalar`, title, description, cover);
}

export default async function CatalogPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);

  const [t, home, nav, browse, houses] = await Promise.all([
    getTranslations("catalog"),
    getTranslations("home"),
    getTranslations("nav"),
    getTranslations("browse"),
    getHouses(locale),
  ]);
  const summaries = houses.map(toSummary);
  const categories = liveCollections(summaries);

  const customLink = (
    <Link href="/#aloqa" className="btn bg-ink text-paper hover:bg-gold">
      {home("customEyebrow")} <ArrowRightIcon className="h-4 w-4" />
    </Link>
  );

  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd([
            { name: nav("home"), path: `/${locale}` },
            { name: t("eyebrow"), path: `/${locale}/loyihalar` },
          ]),
          itemListLd(locale, summaries),
        ]}
      />
      <PageHeader crumbs={[{ label: nav("home"), href: "/" }, { label: t("eyebrow") }]} />
      <div className="bg-paper-2">
        <div className="mx-auto max-w-[1280px] px-4 pt-7 pb-20 md:px-8 md:pt-9">
          <h1 className="text-[clamp(2rem,4vw,2.65rem)] leading-tight font-black">{t("title")}</h1>
          <p className="mt-1.5 mb-6 text-sm text-ink-soft">{browse("catalogIntro")}</p>
          {/* The filters read the URL, which isn't known while the page is
              pre-built — until the browser takes over, show the full list so
              the page is never empty (and search engines see every house). */}
          <Suspense
            fallback={
              <div className="grid gap-6 lg:grid-cols-[248px_minmax(0,1fr)] lg:gap-10">
                <div className="hidden lg:block" />
                <div className="mt-12 grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
                  {summaries.map((h) => (
                    <HouseCard key={h.code} house={h} />
                  ))}
                </div>
              </div>
            }
          >
            <Catalog houses={summaries} emptyAction={customLink} />
          </Suspense>

          {/* Every category page, one tap away — and plain links for search engines to follow. */}
          <nav aria-label={browse("collections")} className="mt-16 border-t border-line pt-8">
            <h2 className="text-lg font-black">{browse("collections")}</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {categories.map(({ collection: c, houses: list }) => (
                <li key={c.id}>
                  <Link href={collectionHref(c, locale)} className="block rounded-full bg-paper px-3.5 py-2 text-sm text-ink ring-1 ring-line hover:ring-ink">
                    {c.title[locale]} <span className="text-ink-soft">· {list.length}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Link className="font-bold underline underline-offset-4" href="/browse/collections">
                {browse("collections")} →
              </Link>
              <Link className="font-bold underline underline-offset-4" href="/#finder">
                {browse("describeMode")} →
              </Link>
            </p>
            {/* Uzbek Cyrillic — many people still search «уй лойиҳалари». */}
            {locale === "uz" && (
              <p lang="uz-Cyrl" className="mt-6 max-w-3xl text-sm text-ink-soft">
                Тайёр уй лойиҳалари (уй проектлари): 1 ва 2 қаватли уйлар чизмалари, нархлари ва расмлари. Ер майдони (сотих), қаватлар сони, хоналар сони ва услуб бўйича танланг.
              </p>
            )}
          </nav>
        </div>
      </div>
    </>
  );
}
