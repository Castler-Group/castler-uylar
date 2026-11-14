import type { Metadata } from "next";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Gallery } from "@/components/Gallery";
import { HouseCard } from "@/components/HouseCard";
import { CheckIcon, ChevronRightIcon, PhoneIcon, TelegramIcon } from "@/components/icons";
import { LeadDialog } from "@/components/LeadDialog";
import { JsonLd } from "@/components/JsonLd";
import { PageHeader, SectionTitle } from "@/components/PageHeader";
import { routing, type Locale } from "@/i18n/routing";
import { formatNumber, formatUsd, telHref } from "@/lib/format";
import { getHouse, getHouses, getSettings, toSummary, type House } from "@/lib/houses";
import { alternates, breadcrumbLd, faqLd, houseAlt, houseDescription, houseFaq, houseKind, houseSlug, houseSummary, houseTitle, houseUrlPath, productLd, socialImage } from "@/lib/seo";
import { collectionHref, COLLECTIONS } from "@/lib/collections";
import { Link } from "@/i18n/navigation";
import { TIERS } from "@/lib/tiers";
import { STYLES } from "@/lib/vocab";

export const revalidate = 60;

/** "104" or "104-uychi-2-qavatli-…" → 104. Old number-only links still work: the page redirects them to the full address. */
function parseCode(raw: string): number | undefined {
  const m = /^(\d{1,6})(?:-[a-z0-9-]*)?$/.exec(decodeURIComponent(raw));
  return m ? Number(m[1]) : undefined;
}

export async function generateStaticParams({ params }: { params: { locale: string } }) {
  const locale = (routing.locales as readonly string[]).includes(params.locale) ? (params.locale as Locale) : routing.defaultLocale;
  const houses = await getHouses(locale);
  return houses.map((h) => ({ code: houseSlug(h, locale) }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; code: string }>;
}): Promise<Metadata> {
  const { locale: raw, code } = await params;
  const locale = raw as Locale;
  const n = parseCode(code);
  const house = n ? await getHouse(n, locale) : undefined;
  if (!house) return {};
  const summary = toSummary(house);
  const title = `${houseTitle(summary, locale)} | Castler`;
  const description = houseDescription(summary, locale);
  return {
    title,
    description,
    alternates: alternates(locale, (l) => houseUrlPath(house, l)),
    // Sample houses carry placeholder sizes and prices — keep them out of
    // search results until the real figures are entered (untick "Namuna").
    ...(house.isSample ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title,
      description,
      url: houseUrlPath(house, locale),
      images: [{ url: socialImage(house.cover), width: 1200, height: 630, alt: houseAlt(house, locale) }],
    },
  };
}

/** Same budget level first, then same floors, then closest in size. */
function similarTo(house: House, all: House[]): House[] {
  return all
    .filter((h) => h.code !== house.code)
    .sort(
      (a, b) =>
        Number(b.tier === house.tier) - Number(a.tier === house.tier) ||
        Number(b.floors === house.floors) - Number(a.floors === house.floors) ||
        Math.abs(a.totalArea - house.totalArea) - Math.abs(b.totalArea - house.totalArea),
    )
    .slice(0, 3);
}

export default async function HousePage({ params }: { params: Promise<{ locale: string; code: string }> }) {
  const { locale: raw, code } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);

  const n = parseCode(code);
  const house = n ? await getHouse(n, locale) : undefined;
  if (!house) notFound();
  if (decodeURIComponent(code) !== houseSlug(house, locale)) permanentRedirect(houseUrlPath(house, locale));

  const [t, common, home, nav, settings, all] = await Promise.all([
    getTranslations("house"),
    getTranslations("common"),
    getTranslations("home"),
    getTranslations("nav"),
    getSettings(locale),
    getHouses(locale),
  ]);
  const fmt = formatNumber;
  const title = house.name ?? common("projectNo", { code: house.code });
  const summary = toSummary(house);
  const images = [house.cover, ...house.gallery];
  const alts = images.map((_, i) => houseAlt(house, locale, i + 1));
  const kind = `${house.style ? `${STYLES[house.style][locale]} · ` : ""}${t("kindLine", { kind: houseKind(house.floors, locale, "gen") })}`;
  const similar = similarTo(house, all);
  const roomsTotal = Math.round(house.floorPlans.reduce((s, f) => s + f.total, 0) * 10) / 10;
  const costTotal = house.buildEstimate.reduce((s, c) => s + c.costUsd, 0);
  const faq = houseFaq(house, settings, locale);

  const specs = [
    { label: t("specPlot"), value: t("sotix", { value: fmt(house.plotSotix) }) },
    { label: t("specArea"), value: t("m2", { value: fmt(house.totalArea) }) },
    { label: t("specFloors"), value: fmt(house.floors) },
    house.bedrooms ? { label: t("specBedrooms"), value: fmt(house.bedrooms) } : null,
    house.bathrooms ? { label: t("specBathrooms"), value: fmt(house.bathrooms) } : null,
    house.minPlotWidth
      ? {
          label: t("specPlotSize"),
          value: house.minPlotLength
            ? `${fmt(house.minPlotWidth)} × ${t("m", { value: fmt(house.minPlotLength) })}`
            : t("m", { value: fmt(house.minPlotWidth) }),
        }
      : null,
  ].filter((s): s is { label: string; value: string } => Boolean(s));

  const tierPage = COLLECTIONS.find((c) => c.tier === house.tier);
  const houseRef = `№ ${house.code}${house.name ? ` «${house.name}»` : ""}`;
  const section = "mt-14 md:mt-20";

  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd([
            { name: nav("home"), path: `/${locale}` },
            { name: nav("catalog"), path: `/${locale}/loyihalar` },
            { name: houseTitle(summary, locale), path: houseUrlPath(house, locale) },
          ]),
          faqLd(faq),
          // No product data for sample houses: their prices aren't real.
          ...(house.isSample ? [] : [productLd(summary, locale, images, house.description ?? houseDescription(summary, locale))]),
        ]}
      />
      <PageHeader
        crumbs={[
          { label: nav("home"), href: "/" },
          { label: nav("catalog"), href: "/loyihalar" },
          { label: `№ ${house.code}${house.name ? ` · ${house.name}` : ""}` },
        ]}
      />

      <div className="shell pb-10 pt-5 md:pb-24 md:pt-7">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-10">
          <Gallery images={images} title={title} alts={alts} />

          <aside className="card self-start overflow-hidden lg:sticky lg:top-[100px]">
            {house.isSample && (
              <p className="bg-gold/15 px-6 py-3 text-sm text-ink md:px-7">
                <span className="mr-2 font-bold text-gold-deep">{common("sample")}</span>
                {t("sampleNotice")}
              </p>
            )}
            <div className="p-6 md:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip bg-paper-2 text-ink">№ {house.code}</span>
                {tierPage ? (
                  <Link
                    href={collectionHref(tierPage, locale)}
                    className={`chip transition-opacity hover:opacity-80 ${house.tier === "premium" ? "bg-ink text-gold-light" : "bg-paper-2 text-ink"}`}
                  >
                    {TIERS[house.tier].label[locale]}
                  </Link>
                ) : null}
              </div>
              {/* The heading says what the page is, not just the house's name. */}
              <h1 className="mt-4">
                <span className="font-display block text-[34px] leading-[1.06] text-ink md:text-[40px]">{title}</span>
                <span className="mt-2.5 block text-[15px] font-medium text-ink-soft">{kind}</span>
              </h1>

              <div className="mt-6 rounded-[18px] bg-canvas p-5">
                <p className="text-[13px] font-semibold text-ink-soft">{common("projectPrice")}</p>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
                  <p className="text-[28px] font-extrabold leading-tight tracking-tight text-ink">{common("price", { amount: fmt(house.priceUzs) })}</p>
                  {house.oldPriceUzs && (
                    <p className="text-[16px] text-ink-soft line-through">{common("price", { amount: fmt(house.oldPriceUzs) })}</p>
                  )}
                </div>
                <p className="mt-2 text-[13px] leading-snug text-ink-soft">{t("priceNote")}</p>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-2">
                {specs.map((s) => (
                  <div key={s.label} className="rounded-[14px] border border-line px-4 py-3">
                    <dt className="text-[12.5px] font-medium leading-tight text-ink-soft">{s.label}</dt>
                    <dd className="mt-1 text-[16.5px] font-bold leading-tight text-ink">{s.value}</dd>
                  </div>
                ))}
              </dl>

              <LeadDialog houseCode={house.code} houseTitle={houseRef} phone={settings.phone} className="btn btn-gold mt-6 w-full py-[17px] text-[16px]">
                {t("discuss")}
              </LeadDialog>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                {settings.telegram && (
                  <a href={`https://t.me/${settings.telegram}`} target="_blank" rel="noopener" className="btn btn-outline px-3">
                    <TelegramIcon className="h-4 w-4" /> Telegram
                  </a>
                )}
                <a href={telHref(settings.phone)} className={`btn btn-outline px-3 ${settings.telegram ? "" : "col-span-2"}`}>
                  <PhoneIcon className="h-4 w-4" /> {t("call")}
                </a>
              </div>
            </div>
          </aside>
        </div>

        <section className={`${section} grid gap-5 lg:grid-cols-[280px_1fr] lg:gap-10`}>
          <h2 className="font-display text-[30px] leading-tight text-ink md:text-[36px]">{t("about")}</h2>
          <div className="max-w-3xl space-y-4 text-[17px] leading-relaxed text-ink md:text-[18px]">
            {house.description && <p className="whitespace-pre-line">{house.description}</p>}
            {/* Generated from the house's own data, so it's always accurate. */}
            <p className={house.description ? "text-ink-soft" : ""}>{houseSummary(summary, locale)}</p>
          </div>
        </section>

        {house.floorPlans.length > 0 && (
          <section className={section}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <SectionTitle title={t("plansTitle")} />
              {roomsTotal > 0 && <p className="chip bg-paper-2 text-ink">{t("plansTotal", { value: fmt(roomsTotal) })}</p>}
            </div>
            <div className={`mt-7 grid gap-5 ${house.floorPlans.length > 1 ? "md:grid-cols-2" : "max-w-3xl"}`}>
              {house.floorPlans.map((floor, i) => (
                <article key={`${floor.level}-${i}`} className="card self-start overflow-hidden">
                  <header className="flex items-baseline justify-between gap-3 px-6 pb-4 pt-5">
                    <h3 className="font-display text-[25px] leading-none text-ink">{floor.label}</h3>
                    {floor.total > 0 && <p className="text-[15px] font-bold tabular-nums text-ink">{t("m2", { value: fmt(floor.total) })}</p>}
                  </header>
                  {floor.plan && (
                    <div data-protected="strict" className="relative mx-2 aspect-[4/3] overflow-hidden rounded-[18px] bg-canvas">
                      <Image
                        src={floor.plan.url}
                        alt={t("planAlt", { level: floor.label })}
                        fill
                        sizes="(min-width: 768px) 45vw, 100vw"
                        className="object-contain p-3"
                      />
                    </div>
                  )}
                  {floor.rooms.length > 0 && (
                    <table className="mt-2 w-full text-[15px]">
                      <tbody>
                        {floor.rooms.map((room, j) => (
                          <tr key={j} className="border-b border-line last:border-b-0">
                            <td className="py-2.5 pl-6 pr-3 text-ink">{room.name}</td>
                            <td className="whitespace-nowrap py-2.5 pl-3 pr-6 text-right font-medium tabular-nums text-ink">
                              {t("m2", { value: fmt(room.area) })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-paper-2 font-bold">
                          <td className="py-3.5 pl-6 pr-3">{t("floorTotal")}</td>
                          <td className="whitespace-nowrap py-3.5 pl-3 pr-6 text-right tabular-nums">{t("m2", { value: fmt(floor.total) })}</td>
                        </tr>
                      </tfoot>
                    </table>
                  )}
                </article>
              ))}
            </div>
            <p className="mt-4 text-[13.5px] text-ink-soft">{t("planProtected")}</p>
          </section>
        )}

        {house.buildEstimate.length > 0 && (
          <section className={section}>
            <SectionTitle title={t("costTitle")} text={t("costSubtitle")} />
            <div className="card mt-7 max-w-4xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-[15px]">
                  <thead>
                    <tr className="border-b border-line text-[12.5px] text-ink-soft">
                      <th className="px-6 py-4 font-semibold">{t("costPart")}</th>
                      <th className="px-6 py-4 text-right font-semibold">{t("costArea")}</th>
                      <th className="px-6 py-4 text-right font-semibold">{t("costSum")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {house.buildEstimate.map((c, i) => (
                      <tr key={i} className="border-b border-line">
                        <td className="px-6 py-3.5 text-ink">{c.label}</td>
                        <td className="px-6 py-3.5 text-right tabular-nums text-ink-soft">{c.area ? t("m2", { value: fmt(c.area) }) : "—"}</td>
                        <td className="px-6 py-3.5 text-right font-semibold tabular-nums text-ink">{formatUsd(c.costUsd)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-ink text-white">
                      <td className="px-6 py-4 font-bold">{t("costTotal")}</td>
                      <td />
                      <td className="px-6 py-4 text-right text-[17px] font-bold tabular-nums">{formatUsd(costTotal)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
            <p className="mt-4 text-[13.5px] text-ink-soft">{t("costNote")}</p>
          </section>
        )}

        {settings.included.length > 0 && (
          <section className={`${section} rounded-[28px] bg-paper-2 p-6 md:p-12`}>
            <SectionTitle eyebrow={home("includedEyebrow")} title={home("includedTitle")} />
            <ul className="mt-6 grid gap-x-10 sm:grid-cols-2">
              {settings.included.map((item) => (
                <li key={item} className="flex gap-3 border-b border-[#ddd8ca] py-4 text-[15.5px] font-medium text-ink">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-gold-deep text-white">
                    <CheckIcon className="h-3 w-3" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className={`${section} grid gap-5 lg:grid-cols-[280px_1fr] lg:gap-10`}>
          <h2 className="font-display text-[30px] leading-tight text-ink md:text-[36px]">{t("faqTitle")}</h2>
          <div className="flex max-w-3xl flex-col gap-2.5">
            {faq.map((x, i) => (
              <details key={x.q} open={i === 0} className="card group rounded-[18px] px-5 md:px-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[16.5px] font-bold leading-snug text-ink [&::-webkit-details-marker]:hidden">
                  {x.q}
                  <ChevronRightIcon className="h-4 w-4 shrink-0 text-ink-soft transition-transform group-open:rotate-90" />
                </summary>
                <p className="pb-5 text-[15.5px] leading-relaxed text-ink-soft">{x.a}</p>
              </details>
            ))}
          </div>
        </section>

        {similar.length > 0 && (
          <section className={section}>
            <SectionTitle title={t("similar")} />
            <div className="mt-7 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {similar.map((h) => (
                <HouseCard key={h.code} house={toSummary(h)} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Phones: the price and the button stay within reach while scrolling. */}
      <div className="sticky bottom-0 z-30 border-t border-line bg-paper/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-ink-soft">{common("projectPrice")}</p>
            <p className="truncate text-[17px] font-extrabold leading-tight text-ink">{common("price", { amount: fmt(house.priceUzs) })}</p>
          </div>
          <LeadDialog houseCode={house.code} houseTitle={houseRef} phone={settings.phone} className="btn btn-gold shrink-0 px-6">
            {t("discussShort")}
          </LeadDialog>
        </div>
      </div>
    </>
  );
}
