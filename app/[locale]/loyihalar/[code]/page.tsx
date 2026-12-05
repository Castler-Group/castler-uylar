import type { Metadata } from "next";
import { FloorPlans } from "@/components/FloorPlans";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Gallery } from "@/components/Gallery";
import { HouseCard } from "@/components/HouseCard";
import { IndividualSticker, SealIcon } from "@/components/IndividualBadge";
import { CheckIcon } from "@/components/icons";
import { PackagePicker } from "@/components/PackagePicker";
import { PlotCheck } from "@/components/PlotCheck";
import { Link } from "@/i18n/navigation";
import { browsePath } from "@/lib/browse";
import { JsonLd } from "@/components/JsonLd";
import { PageHeader, SectionTitle } from "@/components/PageHeader";
import { routing, type Locale } from "@/i18n/routing";
import { formatNumber, formatUsd } from "@/lib/format";
import { DEFAULT_PACKAGE, packagePrices } from "@/lib/packages";
import { authorForPlan } from "@/lib/authors";
import { getHouse, getHouses, getSettings, toSummary, type House } from "@/lib/houses";
import { pageMetadata, breadcrumbLd, faqLd, houseAlt, planAlt, houseDescription, houseFaq, houseKind, houseMetaTitle, houseSlug, houseSummary, houseTitle, houseUrlPath, productLd } from "@/lib/seo";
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
  const title = `${houseMetaTitle(summary, locale)} | Castler`;
  const description = houseDescription(summary, locale);
  return {
    ...pageMetadata(locale, (l) => houseUrlPath(house, l), title, description, house.cover, houseAlt(house, locale)),
    ...(house.isSample ? { robots: { index: false, follow: true } } : {}),
  };
}

/** Same floors first, then closest in size. */
function similarTo(house: House, all: House[]): House[] {
  return all
    .filter((h) => h.code !== house.code)
    .sort(
      (a, b) =>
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

  const [t, common, pk, nav, browse, settings, all, author] = await Promise.all([
    getTranslations("house"),
    getTranslations("common"),
    getTranslations("packages"),
    getTranslations("nav"),
    getTranslations("browse"),
    getSettings(locale),
    getHouses(locale),
    // A partner architect's plan names its author (Castler's own plans name no one).
    authorForPlan(house.code),
  ]);
  const fmt = formatNumber;
  const calc = await getTranslations("calc");
  const calcHref = `${browsePath("cost", locale)}?${new URLSearchParams({ area: String(Math.round(house.totalArea)), floors: String(house.floors), plot: String(house.plotSotix), ...(house.style ? { style: house.style } : {}) })}`;
  const title = house.name ?? common("projectNo", { code: house.code });
  const summary = toSummary(house);
  const images = [house.cover, ...house.gallery];
  // What each photo shows ("kechki fasad va basseyn") when it has a caption, else its number.
  const alts = images.map((img, i) => houseAlt(house, locale, i + 1, img.caption));
  const planAlts = house.floorPlans.map((f) => planAlt(house, locale, f.label));
  const kind = `${house.style ? `${STYLES[house.style][locale]} · ` : ""}${t("kindLine", { kind: houseKind(house.floors, locale, "gen") })}`;
  const similar = similarTo(house, all);
  const roomsTotal = Math.round(house.floorPlans.reduce((s, f) => s + f.total, 0) * 10) / 10;
  const costTotal = house.buildEstimate.reduce((s, c) => s + c.costUsd, 0);
  const faq = houseFaq(house, settings, locale);
  const prices = packagePrices(house);
  // One labelled line under the title: "5 sotix · 770 m² · 1 qavatli · 5 yotoqxona".
  const quick = [
    t("sotix", { value: fmt(house.plotSotix) }),
    t("m2", { value: fmt(house.totalArea) }),
    common("floors", { count: house.floors, label: fmt(house.floors) }),
    house.bedrooms ? `${fmt(house.bedrooms)} ${common("specBedrooms").toLowerCase()}` : null,
  ].filter((x): x is string => Boolean(x));

  const specs = [
    { label: t("specPlot"), value: t("sotix", { value: fmt(house.plotSotix) }) },
    { label: t("specArea"), value: t("m2", { value: fmt(house.totalArea) }) },
    { label: t("specFloors"), value: fmt(house.floors) },
    house.rooms ? { label: t("specRooms"), value: fmt(house.rooms) } : null,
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

  const container = "mx-auto max-w-[1280px] px-4 md:px-8";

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
          ...(house.isSample
            ? []
            : [productLd(summary, locale, images.map((img, i) => ({ url: img.url, alt: alts[i] })), house.description ?? houseDescription(summary, locale))]),
        ]}
      />
      <PageHeader
        crumbs={[
          { label: nav("home"), href: "/" },
          { label: nav("catalog"), href: "/loyihalar" },
          { label: `№ ${house.code}${house.name ? ` · ${house.name}` : ""}` },
        ]}
      />

      <div className="plan-page bg-paper-2">
        <div className={`pb-24 pt-6 md:pt-7 ${container}`}>
          <div id="overview" className="grid items-start gap-6 lg:grid-cols-[minmax(0,2.08fr)_minmax(0,1fr)] lg:gap-10">
            <div className="relative min-w-0">
              <Gallery images={images} title={title} alts={alts} />
              {house.individual && <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-center gap-2">
                {house.individual && <IndividualSticker label={browse("individualPlan")} className="ml-auto" />}
              </div>}
              {house.floorPlans.length > 0 && <a href="#floor-plans" className="btn mt-3 border border-line bg-paper hover:border-gold">{browse("photoShortcut")} ↓</a>}
            </div>

            {/* Selling first: what it is, the three sets, the price, the cart. Everything else is further down. */}
            <aside className="min-w-0">
              <h1 className="font-display text-[clamp(1.5rem,2vw,1.85rem)] leading-[1.15]">{houseTitle(summary, locale)}</h1>
              <p className="mt-2 text-sm text-ink-soft">№ {house.code} · {kind}</p>
              {author && (
                <p className="mt-1 text-xs text-ink-soft">
                  {t("author", { name: author })} · {t("checkedByCastler")}
                </p>
              )}
              <p className="mt-1 text-sm font-bold">{quick.join(" · ")}</p>
              {house.isSample && <p className="mt-3 rounded-md border border-gold/30 bg-gold/10 p-3 text-sm">{t("sampleNotice")}</p>}
              <div className="mt-5 border-t border-dashed border-line pt-4">
                <PackagePicker code={house.code} prices={prices} phone={settings.phone} telegram={settings.telegram} />
              </div>
            </aside>
          </div>

          <nav aria-label={browse("overview")} className="plan-toolbar no-scrollbar sticky top-0 z-20 mt-5 flex items-center gap-1 overflow-x-auto rounded-lg border border-line bg-paper p-1 shadow-sm md:flex-wrap md:overflow-visible">
            {[
              { href: "overview", label: browse("overview") },
              ...(house.floorPlans.length > 0 ? [{ href: "floor-plans", label: t("plansTitle") }] : []),
              { href: "full-specs", label: browse("specifications") },
              { href: "modifications", label: browse("adapt") },
              { href: "build-cost", label: browse("cost") },
              { href: "project-faq", label: browse("faq") },
            ].map(({ href, label }) => <a key={href} href={`#${href}`} className="shrink-0 whitespace-nowrap rounded-md px-3 py-3 text-[13px] font-bold hover:bg-paper-2 active:bg-paper-2 sm:text-sm md:py-2">{label}</a>)}
            <a href="#project-package" className="ml-auto hidden shrink-0 rounded-md bg-gold px-3 py-2 text-xs font-bold text-white sm:text-sm md:block">{pk("buy")}</a>
          </nav>

          <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3 lg:flex">
            {specs.map(({ label, value }) => <div key={label} className="bg-paper p-3 text-center lg:flex-1">
              <dt className="text-xs font-bold text-ink-soft">{label}</dt><dd className="font-display text-xl md:text-2xl">{value}</dd>
            </div>)}
          </dl>

          <section className="mt-10 rounded-lg border border-line bg-paper p-5 md:p-7">
            <SectionTitle title={t("about")} />
            {house.individual && <div className="mt-4 flex max-w-3xl gap-3 rounded-md border border-gold/40 bg-gold/10 p-3.5">
              <SealIcon className="mt-0.5 h-7 w-7 shrink-0 text-gold" check="#fff" />
              <div>
                <p className="font-bold">{browse("individualTitle")}</p>
                <p className="mt-0.5 text-sm text-ink-soft">{browse("individualText")}</p>
              </div>
            </div>}
            <div className="mt-4 max-w-3xl space-y-3 leading-relaxed">
              {house.description && <p className="whitespace-pre-line">{house.description}</p>}
              <p className="text-ink-soft">{houseSummary(summary, locale)}</p>
            </div>
          </section>

          {house.floorPlans.length > 0 && (
            <section id="floor-plans" className="mt-12 rounded-lg border border-line bg-paper p-5 md:p-7">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <SectionTitle title={t("plansTitle")} />
                {roomsTotal > 0 && <p className="text-ink-soft">{t("plansTotal", { value: fmt(roomsTotal) })}</p>}
              </div>
              <FloorPlans floors={house.floorPlans} alts={planAlts} />
            </section>
          )}

          <section id="full-specs" className="mt-12 rounded-lg border border-line bg-paper p-5 md:p-7">
            <SectionTitle title={browse("specifications")} />
            <dl className="mt-5 grid gap-x-8 md:grid-cols-2">
              {specs.map(({ label, value }) => <div key={label} className="flex justify-between gap-4 border-b border-line py-3"><dt>{label}</dt><dd className="text-right font-bold">{value}</dd></div>)}
            </dl>
            {house.minPlotWidth && house.minPlotLength ? (
              <div className="mt-6 max-w-md">
                <PlotCheck width={house.minPlotWidth} length={house.minPlotLength} area={house.plotSotix * 100} />
              </div>
            ) : null}
          </section>

          <section id="modifications" className="mt-12 rounded-lg border border-line bg-[#e9e4d9] p-5 md:p-7">
            <SectionTitle title={browse("adapt")} />
            <p className="my-4 max-w-2xl text-ink-soft">{browse("adaptText")}</p>
            <Link href={browsePath("consult", locale)} className="btn bg-gold text-paper">{browse("consult")} →</Link>
          </section>

          {house.buildEstimate.length > 0 ? (
            <section id="build-cost" className="mt-12 rounded-lg border border-line bg-paper p-5 md:p-7">
              <SectionTitle title={t("costTitle")} />
              <p className="mt-3 text-ink-soft">{t("costSubtitle")}</p>
              <div className="mt-10 overflow-x-auto border border-line">
                <table className="w-full min-w-[420px] text-left text-[15px]">
                  <thead className="border-b border-line bg-paper-2">
                    <tr>
                      <th className="label-caps px-5 py-3.5 text-ink-soft">{t("costPart")}</th>
                      <th className="label-caps px-5 py-3.5 text-right text-ink-soft">{t("costArea")}</th>
                      <th className="label-caps px-5 py-3.5 text-right text-ink-soft">{t("costSum")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {house.buildEstimate.map((c, i) => (
                      <tr key={i} className="border-b border-line">
                        <td className="px-5 py-3.5 text-ink">{c.label}</td>
                        <td className="px-5 py-3.5 text-right tabular-nums text-ink-soft">
                          {c.area ? t("m2", { value: fmt(c.area) }) : "—"}
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums text-ink">{formatUsd(c.costUsd)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-ink font-semibold text-paper">
                      <td className="px-5 py-4">{t("costTotal")}</td>
                      <td />
                      <td className="px-5 py-4 text-right tabular-nums">{formatUsd(costTotal)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className="mt-3 text-sm text-ink-soft">{t("costNote")}</p>
              <Link href={calcHref} className="btn mt-6 bg-gold text-paper hover:bg-ink">{calc("houseLink")} →</Link>
            </section>
          ) : (
            <section id="build-cost" className="mt-12 rounded-lg border border-line bg-paper p-5 md:p-7">
              <SectionTitle title={browse("cost")} />
              <p className="mt-3 max-w-2xl text-ink-soft">{calc("houseText")}</p>
              <Link href={calcHref} className="btn mt-5 bg-gold text-paper hover:bg-ink">{calc("houseLink")} →</Link>
            </section>
          )}

          {/* What each set holds, side by side (the same lists as the picker at the top). */}
          <section id="included" className="mt-12 rounded-lg border border-line bg-paper p-5 md:p-7">
            <SectionTitle title={pk("legend")} />
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {prices.map((p) => (
                <div key={p.id} className={`rounded-lg p-4 ${p.id === DEFAULT_PACKAGE ? "border-2 border-ink" : "border border-line"}`}>
                  <p className="font-black">{pk(p.id)}</p>
                  <p className="mt-1 font-display text-2xl tabular-nums">{common("price", { amount: fmt(p.price) })}</p>
                  <ul className="mt-3 grid gap-1.5 text-sm">
                    {(pk.raw(`${p.id}Items`) as string[]).map((item) => (
                      <li key={item} className="flex gap-2">
                        <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm text-ink-soft">{t("priceNote")}</p>
          </section>

          <section id="project-faq" className="mt-12 rounded-lg border border-line bg-paper p-5 md:p-7">
            <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
              <h2 className="label-caps flex items-center gap-3 text-gold">
                <span className="h-px w-10 bg-current" />
                {t("faqTitle")}
              </h2>
              <div className="max-w-3xl divide-y divide-line border-y border-line">
                {faq.map((x) => (
                  <details key={x.q} className="py-4">
                    <summary className="cursor-pointer font-bold">{x.q}</summary>
                    <p className="mt-2 leading-relaxed text-ink-soft">{x.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>

          {similar.length > 0 && (
            <section className="mt-16 border-t border-line pt-12 md:mt-20">
              <SectionTitle title={t("similar")} />
              <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-6 xl:grid-cols-3">
                {similar.map((h) => (
                  <HouseCard key={h.code} house={toSummary(h)} />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

    </>
  );
}
