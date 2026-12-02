import type { Metadata } from "next";
import Image from "next/image";
import { preload } from "react-dom";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/JsonLd";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { browsePath } from "@/lib/browse";
import { collectionHref, liveCollections } from "@/lib/collections";
import { focusPosition } from "@/lib/focus";
import { formatNumber } from "@/lib/format";
import { getHouses, getSettings, toSummary } from "@/lib/houses";
import { houseAlt, housePath, organizationLd, pageMetadata, websiteLd } from "@/lib/seo";
import { STYLES } from "@/lib/vocab";

type Props = { params: Promise<{ locale: string }> };
const HERO = {
  full: "/brand/home-afsona-hd.webp",
  phone: "/brand/home-afsona-hd-phone.webp",
  phoneMedia: "(max-width: 560px)",
  fullMedia: "(min-width: 561px)",
};
type Entry = { title: string; text: string };
export const revalidate = 60;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata(locale as Locale, (language) => `/${language}`, t("title"), t("description"));
}

export default async function HomePage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const [t, home, browse, meta, common, calc, houses, settings] = await Promise.all([
    getTranslations("referenceHome"), getTranslations("home"), getTranslations("browse"),
    getTranslations("meta"), getTranslations("common"), getTranslations("calc"), getHouses(locale), getSettings(locale),
  ]);
  const picked = [...houses].sort((a, b) => Number(b.featured) - Number(a.featured)).slice(0, 6);
  const categories = liveCollections(houses.map(toSummary));
  const styles = categories.filter(({ collection }) => collection.group === "style");
  const tiles = [...styles, ...categories.filter(({ collection }) => collection.group !== "style")].slice(0, 6);
  const guide = home.raw("guide") as Entry[];
  const steps = home.raw("steps") as Entry[];
  const faq = browse.raw("faqItems") as Entry[];
  const consult = browsePath("consult", locale);
  const contact = settings.telegram ? `https://t.me/${settings.telegram}` : undefined;
  // The hero photo is the page's largest paint: the <head> asks for it before anything else.
  preload(HERO.phone, { as: "image", fetchPriority: "high", media: HERO.phoneMedia });
  preload(HERO.full, { as: "image", fetchPriority: "high", media: HERO.fullMedia });

  return (
    <div className="reference-home">
      <JsonLd data={[organizationLd(settings, locale), websiteLd(locale, meta("siteName"))]} />
      <section className="hero">
        {/* The full 1920 px render, loaded first (the page's largest paint). Phones get the part of it
            a phone shows, at the same sharpness (1000×1080, half the bytes). */}
        <picture>
          <source media={HERO.phoneMedia} srcSet={HERO.phone} />
          <img src={HERO.full} alt="" width={1920} height={1080} fetchPriority="high" loading="eager" decoding="async" className="hero-photo" />
        </picture>
        <div className="wrap">
          <p className="eyebrow">{t("heroLabel")}</p>
          <h1>{t("heroTitle")}</h1>
        </div>
      </section>
      <div className="strip"><div className="wrap">
        <p><strong>{t("help")}</strong> {t("helpText")}</p><Link href={consult}>{t("contact")} →</Link>
      </div></div>

      {tiles.length > 0 && <section className="wrap section reveal" id="uslublar">
        <p className="eyebrow">{t("start")}</p><h2>{t("styleTitle")}</h2><p className="intro">{t("styleIntro")}</p>
        <div className="collections stagger">
          {tiles.map(({ collection, houses: [house] }) => (
            <Link key={collection.id} className="collection" href={collectionHref(collection, locale)}>
              <Image src={house.cover.url} alt={houseAlt(house, locale, 1, house.cover.caption)} fill sizes="(min-width: 980px) 210px, 33vw" placeholder={house.cover.lqip ? "blur" : "empty"} blurDataURL={house.cover.lqip} style={{ objectPosition: focusPosition(house.cover, 5 / 4) }} />
              <strong>{collection.short[locale]} →</strong>
            </Link>
          ))}
        </div>
        <div className="inline-links">
          <Link href={browsePath("styles", locale)}>{browse("styles")} →</Link>
          <Link href={browsePath("collections", locale)}>{browse("collections")}</Link>
          <Link href={browsePath("size", locale)}>{browse("size")}</Link>
        </div>
      </section>}

      {settings.included.length > 0 && <section className="band" id="hujjatlar"><div className="wrap section reveal">
        <h2>{t("docsTitle")}</h2>
        <ul className="document-list comparison">{settings.included.map((item) => <li key={item}>{item}</li>)}</ul>
        <Link className="button" href={consult}>{t("docAction")} →</Link>
      </div></section>}

      <section className="wrap section reveal" id="loyihalar">
        <p className="eyebrow">{t("picks")}</p><h2>{home("featuredTitle")}</h2><p className="intro">{t("picksIntro")}</p>
        <div className="cards stagger">
          {picked.map((house) => (
            <article key={house.code} className="card">
              <Link href={housePath(house, locale)}>
                <div className="photo-frame"><Image src={house.cover.url} alt={houseAlt(house, locale)} fill sizes="(min-width: 690px) 33vw, 50vw" placeholder={house.cover.lqip ? "blur" : "empty"} blurDataURL={house.cover.lqip} style={{ objectPosition: house.cover.position }} /></div>
                <div className="card-body">
                  {house.style && <p className="tag">{STYLES[house.style][locale]}{house.isSample ? ` · ${common("sample")}` : ""}</p>}
                  <h3>№{house.code} · {house.name}</h3><strong>{common("price", { amount: formatNumber(house.priceUzs) })}</strong>
                  <p>{formatNumber(house.totalArea)} m² · {common("floors", { count: house.floors, label: formatNumber(house.floors) })}</p>
                </div>
              </Link>
            </article>
          ))}
        </div>
        <Link className="button more" href="/loyihalar">{home("allProjects")} →</Link>
      </section>

      <section className="band" id="xarajat"><div className="wrap section reveal">
        <p className="eyebrow">{browse("cost")}</p><h2>{t("costTitle")}</h2><p className="intro">{browse("costIntro")}</p>
        <div className="cost">
          <div><h3>{t("costFactors")}</h3><ul className="consult-list">{(t.raw("factors") as string[]).map((item) => <li key={item}>{item}</li>)}</ul></div>
          <div className="grid content-center gap-4">
            <p className="text-ink-soft">{calc("teaser")}</p>
            <Link href={browsePath("cost", locale)} className="btn justify-self-start bg-gold text-paper hover:bg-ink">{calc("open")} →</Link>
          </div>
        </div>
      </div></section>

      {picked.length > 0 && <section className="wrap section reveal">
        <p className="eyebrow">{t("portfolio")}</p><h2>{t("portfolioTitle")}</h2><p className="intro">{t("portfolioIntro")}</p>
        <div className="portfolio stagger">{picked.slice(0, 4).map((house) => (
          <Link key={house.code} href={housePath(house, locale)}>
            <Image src={house.cover.url} alt={houseAlt(house, locale, 1, house.cover.caption)} fill sizes="(min-width: 690px) 25vw, 50vw" placeholder={house.cover.lqip ? "blur" : "empty"} blurDataURL={house.cover.lqip} style={{ objectPosition: house.cover.position }} /><strong>{house.name} →</strong>
          </Link>
        ))}</div>
      </section>}

      <section className="dark" id="jarayon"><div className="wrap section reveal">
        <h2>{t("why")}</h2><div className="benefits">{steps.map((step, index) => (
          <article key={step.title}><b aria-hidden="true">{["⌂", "✎", "▤", "↗"][index]}</b><h3>{step.title}</h3><p>{step.text}</p></article>
        ))}</div>
      </div></section>

      <section className="wrap section reveal" id="fikrlar">
        <p className="eyebrow">{t("review")}</p><h2>{t("reviewTitle")}</h2>
        <div className="review"><p>{t("reviewIntro")}</p><Link href={consult}>{t("contact")} →</Link></div>
      </section>

      <section className="band" id="aloqa"><div className="wrap section reveal consult">
        <Image src="/brand/home-consult.jpg" alt="" width={1050} height={788} />
        <div><p className="eyebrow">{browse("consult")}</p><h2>{t("consultTitle")}</h2><p className="intro">{browse("consultIntro")}</p>
          <ul className="consult-list">{(t.raw("consultItems") as string[]).map((item) => <li key={item}>{item}</li>)}</ul>
          {contact ? <a className="button" href={contact}>Telegram ↗</a> : <Link className="button" href={consult}>{browse("consult")} →</Link>}
        </div>
      </div></section>

      <section className="wrap section reveal" id="maqolalar">
        <p className="eyebrow">{browse("guides")}</p><h2>{t("guideTitle")}</h2><p className="intro">{browse("guidesIntro")}</p>
        <div className="cards">{guide.map((item, index) => {
          const house = picked[index];
          return <article className="card" key={item.title}>
            {house && <div className="photo-frame"><Image src={house.cover.url} alt={houseAlt(house, locale, 1, house.cover.caption)} fill sizes="(min-width: 690px) 33vw, 50vw" placeholder={house.cover.lqip ? "blur" : "empty"} blurDataURL={house.cover.lqip} style={{ objectPosition: house.cover.position }} /></div>}
            <div className="card-body"><h3>{item.title}</h3><p>{item.text}</p></div>
          </article>;
        })}</div>
      </section>

      <section className="band" id="faq"><div className="wrap section reveal faq">
        <p className="eyebrow">{browse("faq")}</p><h2>{t("faqTitle")}</h2>
        {faq.map((item, index) => <details key={item.title} open={index === 0}><summary>{item.title}</summary><p>{item.text}</p></details>)}
      </div></section>

      <section className="closing section"><div className="wrap">
        <h2>{t("closing")}</h2><p className="intro">{t("closingIntro")}</p>
        <Link className="button" href="/loyihalar">{home("viewCatalog")} →</Link>{" "}
        <Link className="button outline" href={consult}>{browse("consult")} →</Link>
      </div></section>
    </div>
  );
}
