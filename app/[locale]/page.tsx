import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FinderForm } from "@/components/FinderForm";
import { HouseCard } from "@/components/HouseCard";
import { ArrowRightIcon, CheckIcon, InstagramIcon, PhoneIcon, TelegramIcon } from "@/components/icons";
import { JsonLd } from "@/components/JsonLd";
import { LeadForm } from "@/components/LeadForm";
import { SectionTitle } from "@/components/PageHeader";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatNumber, telHref } from "@/lib/format";
import { getHouses, getSettings, toSummary, type HouseSummary } from "@/lib/houses";
import { collectionHref, liveCollections, liveTiers } from "@/lib/collections";
import { alternates, houseAlt, organizationLd, socialImage, websiteLd } from "@/lib/seo";
import { AREA_REALIZED_M2, DEFAULT_INSTAGRAM_URL, FOUNDING_YEAR } from "@/lib/site";
import { TIERS } from "@/lib/tiers";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const [t, houses] = await Promise.all([getTranslations({ locale, namespace: "meta" }), getHouses(locale)]);
  const hero = [...houses.filter((h) => h.featured), ...houses][0];
  return {
    title: t("title"),
    description: t("description"),
    alternates: alternates(locale, (l) => `/${l}`),
    openGraph: {
      title: t("title"),
      description: t("description"),
      url: `/${locale}`,
      ...(hero ? { images: [{ url: socialImage(hero.cover), width: 1200, height: 630, alt: houseAlt(hero, locale) }] } : {}),
    },
  };
}

/** The house that fronts a budget level: a featured one if any, the largest otherwise. */
function faceOf(list: HouseSummary[]): HouseSummary {
  return [...list].sort((a, b) => Number(b.featured) - Number(a.featured) || b.totalArea - a.totalArea)[0];
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);

  const [t, nav, meta, coll, houses, settings] = await Promise.all([
    getTranslations("home"),
    getTranslations("nav"),
    getTranslations("meta"),
    getTranslations("collection"),
    getHouses(locale),
    getSettings(locale),
  ]);
  const summaries = houses.map(toSummary);
  // Budget levels with houses in them — the visitor's first choice.
  const tiers = liveTiers(summaries).map(({ collection, houses: list }) => {
    const areas = list.map((h) => h.totalArea);
    return {
      collection,
      list,
      info: TIERS[collection.tier],
      face: faceOf(list),
      minArea: Math.min(...areas),
      maxArea: Math.max(...areas),
      minPrice: Math.min(...list.map((h) => h.priceUzs)),
    };
  });
  // Everything except the levels themselves: floors, style, plot size, pool, garage.
  const categories = liveCollections(summaries).filter((x) => x.collection.group !== "tier");
  const guide = t.raw("guide") as { title: string; text: string }[];
  const steps = t.raw("steps") as { title: string; text: string }[];
  const floorOptions = [...new Set(houses.map((h) => h.floors))].sort((a, b) => a - b);
  const backdrop = tiers[0]?.face.cover.lqip;

  const stats = [
    houses.length ? { value: formatNumber(houses.length), label: t("statProjects") } : null,
    { value: String(FOUNDING_YEAR), label: t("statSince") },
    { value: `~${formatNumber(AREA_REALIZED_M2)}`, label: t("statArea") },
  ].filter((s): s is { value: string; label: string } => Boolean(s));

  const tierCols = ["", "", "md:grid-cols-2", "md:grid-cols-3"][Math.min(tiers.length, 3)];

  return (
    <>
      <JsonLd data={[organizationLd(settings, locale), websiteLd(locale, meta("siteName"))]} />

      {/* Hero — the first screen is the choice itself: Premium, Komfort or Hamyonbop */}
      <section className="relative isolate overflow-hidden bg-ink text-cream">
        {backdrop && (
          <div
            aria-hidden
            className="absolute inset-0 -z-10 scale-125 bg-cover bg-center opacity-35 blur-3xl"
            style={{ backgroundImage: `url(${backdrop})` }}
          />
        )}
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-ink/40 via-ink/70 to-ink" />

        <div className="shell pb-8 pt-7 md:pb-14 md:pt-12">
          <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr] lg:items-end lg:gap-16">
            <div>
              {houses.length > 0 && (
                <p className="chip border border-white/15 bg-white/5 text-cream/85">
                  <span className="h-1.5 w-1.5 rounded-full bg-gold-light" />
                  {t("eyebrow", { count: houses.length, year: FOUNDING_YEAR })}
                </p>
              )}
              <h1 className="font-display mt-5 text-[37px] leading-[1.06] sm:text-[50px] lg:text-[54px] lg:leading-[1.04] xl:text-[66px]">
                {t.rich("title", { em: (chunks) => <em className="text-gold-light">{chunks}</em> })}
              </h1>
            </div>
            {/* Phones skip this line so all three levels fit on the first screen. */}
            <p className="hidden max-w-xl text-[16px] leading-relaxed text-cream/70 sm:block md:text-[17.5px] lg:pb-3">{t("subtitle")}</p>
          </div>

          {tiers.length > 0 ? (
            <>
              <p className="label-caps mt-7 text-cream/50 md:mt-9">{t("tierPrompt")}</p>
              <ul className={`mt-4 grid gap-3 md:gap-5 ${tierCols}`}>
                {tiers.map(({ collection: c, list, info, face, minArea, maxArea }, i) => (
                  <li key={c.id}>
                    <Link
                      href={collectionHref(c, locale)}
                      data-protected
                      className="group relative flex h-[150px] overflow-hidden rounded-[22px] bg-ink-2 ring-1 ring-white/10 md:h-[clamp(300px,calc(100svh-440px),430px)] md:rounded-[28px]"
                    >
                      <Image
                        src={face.cover.url}
                        alt={houseAlt(face, locale)}
                        fill
                        priority={i === 0}
                        sizes="(min-width: 768px) 33vw, 100vw"
                        placeholder={face.cover.lqip ? "blur" : "empty"}
                        blurDataURL={face.cover.lqip}
                        style={{ objectPosition: face.cover.position }}
                        className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-105"
                      />
                      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/5" />
                      <div className="relative mt-auto flex w-full items-end justify-between gap-4 p-4 md:p-7">
                        <div className="min-w-0">
                          <p
                            className={`chip mb-2 md:mb-4 ${
                              c.tier === "premium" ? "bg-gold-light text-ink" : "bg-white/15 text-white backdrop-blur"
                            }`}
                          >
                            {info.budget[locale]}
                          </p>
                          <h2 className="font-display text-[30px] leading-none text-white md:text-[46px]">{info.label[locale]}</h2>
                          <p className="mt-2.5 hidden max-w-[300px] text-[15px] leading-snug text-white/75 md:block">{info.tagline[locale]}</p>
                          <p className="mt-2 text-[13.5px] font-medium text-white/70 md:mt-4">
                            {t("tierCount", { count: list.length })} ·{" "}
                            {minArea === maxArea
                              ? t("tierAreaOne", { value: formatNumber(minArea) })
                              : t("tierArea", { from: formatNumber(minArea), to: formatNumber(maxArea) })}
                          </p>
                        </div>
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition-colors duration-300 group-hover:bg-gold-light group-hover:text-ink">
                          <ArrowRightIcon className="h-5 w-5" />
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/loyihalar" className="btn btn-gold">
                {t("viewCatalog")} <ArrowRightIcon className="h-4 w-4" />
              </Link>
              <Link href="/#aloqa" className="btn btn-glass">
                {nav("request")}
              </Link>
            </div>
          )}

          <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-white/10 pt-6 md:mt-10 md:max-w-3xl md:gap-10 md:pt-8">
            {stats.map((s) => (
              <div key={s.label}>
                <dt className="sr-only">{s.label}</dt>
                <dd className="font-display text-[26px] leading-none text-white md:text-[40px]">{s.value}</dd>
                <dd className="mt-1.5 text-[12.5px] leading-snug text-cream/55 md:text-[14px]">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* One row of houses per level */}
      {tiers.map(({ collection: c, list, info, minPrice }) => (
        <section key={c.id} className="shell pt-16 md:pt-24">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <SectionTitle eyebrow={info.budget[locale]} title={info.label[locale]} text={info.tagline[locale]} />
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <p className="text-[14.5px] font-medium text-ink-soft">{t("tierFrom", { amount: formatNumber(minPrice) })}</p>
              <Link href={collectionHref(c, locale)} className="btn btn-outline">
                {t("tierAll", { count: list.length })} <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </div>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {list.slice(0, 3).map((h) => (
              <HouseCard key={h.code} house={h} />
            ))}
          </div>
        </section>
      ))}

      {/* Search by the visitor's own plot */}
      {houses.length > 0 && (
        <section className="shell pt-16 md:pt-24">
          <div className="card grid gap-8 p-6 md:p-10 lg:grid-cols-[1fr_1.5fr] lg:items-end lg:gap-14">
            <SectionTitle eyebrow={t("finderEyebrow")} title={t("finderTitle")} text={t("finderText")} />
            <FinderForm floorOptions={floorOptions} />
          </div>
        </section>
      )}

      {/* How it works */}
      <section id="jarayon" className="shell pt-16 md:pt-24">
        <SectionTitle eyebrow={t("howEyebrow")} title={t("howTitle")} />
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {steps.map((step, i) => (
            <li key={step.title} className="card p-6 md:p-7">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-paper-2 font-display text-[20px] text-gold-deep">{i + 1}</span>
              <h3 className="mt-6 text-[18px] font-bold leading-snug text-ink">{step.title}</h3>
              <p className="mt-2 text-[15.5px] text-ink-soft">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* What's included — editable in /admin → Site settings */}
      {settings.included.length > 0 && (
        <section className="shell pt-16 md:pt-24">
          <div className="grid gap-8 rounded-[28px] bg-paper-2 p-6 md:p-12 lg:grid-cols-[1fr_1.4fr] lg:gap-14">
            <SectionTitle eyebrow={t("includedEyebrow")} title={t("includedTitle")} />
            <ul className="grid gap-x-10 sm:grid-cols-2">
              {settings.included.map((item) => (
                <li key={item} className="flex gap-3 border-b border-[#ddd8ca] py-4 text-[15.5px] font-medium text-ink">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-gold-deep text-white">
                    <CheckIcon className="h-3 w-3" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Buying guide — genuinely useful text for people (and search engines) */}
      <section className="shell pt-16 md:pt-24">
        <SectionTitle eyebrow={t("guideEyebrow")} title={t("guideTitle")} />
        <div className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
          {guide.map((g) => (
            <article key={g.title} className="border-t border-ink pt-5">
              <h3 className="font-display text-[25px] leading-tight text-ink">{g.title}</h3>
              <p className="mt-3 text-[15.5px] leading-relaxed text-ink-soft">{g.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Other ways in — real pages for common searches */}
      {categories.length > 0 && (
        <section className="shell pt-16 md:pt-24">
          <SectionTitle eyebrow={t("categoriesEyebrow")} title={t("categoriesTitle")} />
          <ul className="mt-8 flex flex-wrap gap-2.5">
            {categories.map(({ collection: c, houses: list }) => (
              <li key={c.id}>
                <Link href={collectionHref(c, locale)} className="tab-pill" title={coll("count", { count: list.length })}>
                  {c.title[locale]} <small>{list.length}</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Contact / custom project */}
      <section id="aloqa" className="shell scroll-mt-24 py-16 md:py-24">
        <div className="relative isolate grid gap-10 overflow-hidden rounded-[28px] bg-ink p-6 text-cream md:rounded-[36px] md:p-14 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          {backdrop && (
            <div
              aria-hidden
              className="absolute inset-0 -z-10 scale-125 bg-cover bg-center opacity-20 blur-3xl"
              style={{ backgroundImage: `url(${backdrop})` }}
            />
          )}
          <div>
            <SectionTitle eyebrow={t("customEyebrow")} title={t("customTitle")} tone="dark" />
            <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-cream/70">{t("customText")}</p>
            <ul className="mt-8 flex max-w-md flex-col gap-2.5">
              <li>
                <a href={telHref(settings.phone)} className="btn btn-glass w-full justify-start px-5 text-[16px]">
                  <PhoneIcon className="h-[18px] w-[18px] text-gold-light" /> {settings.phone}
                </a>
              </li>
              {settings.telegram && (
                <li>
                  <a href={`https://t.me/${settings.telegram}`} target="_blank" rel="noopener" className="btn btn-glass w-full justify-start px-5 text-[16px]">
                    <TelegramIcon className="h-[18px] w-[18px] text-gold-light" /> @{settings.telegram}
                  </a>
                </li>
              )}
              <li>
                <a
                  href={settings.instagram ?? DEFAULT_INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener"
                  className="btn btn-glass w-full justify-start px-5 text-[16px]"
                >
                  <InstagramIcon className="h-[18px] w-[18px] text-gold-light" /> Instagram
                </a>
              </li>
            </ul>
          </div>
          <div className="self-start rounded-[24px] bg-paper p-6 text-ink shadow-lift sm:p-8">
            <p className="font-display text-[26px] leading-tight text-ink">{nav("request")}</p>
            <p className="mb-6 mt-2 text-[15px] text-ink-soft">{t("contactText")}</p>
            <LeadForm phone={settings.phone} />
          </div>
        </div>
      </section>
    </>
  );
}
