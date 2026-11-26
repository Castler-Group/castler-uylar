import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, permanentRedirect } from "next/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { OPERATOR, PRIVACY_TEXT, PRIVACY_UPDATED, privacyPath } from "@/content/privacy";
import { breadcrumbLd, pageMetadata } from "@/lib/seo";
import { JsonLd } from "./JsonLd";
import { PageHeader } from "./PageHeader";

/** The privacy policy, at /uz/maxfiylik-siyosati and /ru/politika-konfidentsialnosti (see content/privacy.ts). */

export function privacyMetadata(locale: Locale): Metadata {
  const t = PRIVACY_TEXT[locale];
  return pageMetadata(locale, (l) => `/${l}${privacyPath(l)}`, `${t.title} | Castler`, t.description);
}

export async function PrivacyPage({ locale: raw, slugLocale }: { locale: string; slugLocale: Locale }) {
  if (!hasLocale(routing.locales, raw)) notFound();
  const locale: Locale = raw;
  // /ru/<Uzbek slug> or /uz/<Russian slug> (the language switch keeps the path) → the right one.
  if (locale !== slugLocale) permanentRedirect(`/${locale}${privacyPath(locale)}`);
  setRequestLocale(locale);

  const nav = await getTranslations("nav");
  const t = PRIVACY_TEXT[locale];
  const path = `/${locale}${privacyPath(locale)}`;
  const operator = [OPERATOR.name, OPERATOR.stir && `${locale === "ru" ? "ИНН" : "STIR"} ${OPERATOR.stir}`, OPERATOR.address]
    .filter(Boolean)
    .join(", ");

  return (
    <>
      <JsonLd data={[breadcrumbLd([{ name: nav("home"), path: `/${locale}` }, { name: t.title, path }])]} />
      <PageHeader title={t.title} crumbs={[{ label: nav("home"), href: "/" }, { label: t.title }]} />

      <article className="mx-auto max-w-[760px] px-4 py-10 text-[17px] leading-relaxed text-ink md:px-8 md:py-14">
        <p className="text-ink-soft">{t.intro}</p>
        {operator && (
          <p className="mt-3 text-ink-soft">
            {locale === "ru" ? "Оператор данных: " : "Ma’lumotlar operatori: "}
            {operator}
          </p>
        )}

        {t.sections.map((s) => (
          <section key={s.h} className="mt-9">
            <h2 className="font-display text-[clamp(1.4rem,3vw,1.8rem)] leading-tight text-ink">{s.h}</h2>
            {s.list && (
              <ul className="mt-3 grid list-disc gap-2 pl-5 marker:text-gold">
                {s.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {s.p?.map((para) => (
              <p key={para} className="mt-3">
                {para}
              </p>
            ))}
          </section>
        ))}

        <p className="mt-10 border-t border-line pt-5 text-sm text-ink-soft">
          {locale === "ru" ? "Последнее обновление: " : "Oxirgi yangilanish: "}
          {PRIVACY_UPDATED[locale]}
        </p>
      </article>
    </>
  );
}
