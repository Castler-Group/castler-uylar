import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { AuthorInvite } from "@/components/AuthorInvite";
import { AuthorPanel } from "@/components/AuthorPanel";
import { KabinetSignIn } from "@/components/KabinetActions";
import { PageHeader } from "@/components/PageHeader";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { authorPanelData, type Period } from "@/lib/authorPanel";
import { currentAuthor, inviteFor } from "@/lib/authors";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/houses";

/**
 * «Muallif kabineti»: /uz/kabinet/muallif and /ru/kabinet/muallif — a partner
 * architect's own numbers. Signed out: the Telegram sign-in. Signed in with an
 * invite (?taklif=…): «Taklifni qabul qilish». An author: the panel. Anyone
 * else: "this page is for partner architects". Personal — never indexed or cached.
 */
type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ davr?: string; taklif?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "author" });
  return { title: `${t("title")} | Castler`, description: t("metaDescription"), robots: { index: false, follow: false } };
}

export default async function AuthorPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  if (!hasLocale(routing.locales, raw)) notFound();
  const locale: Locale = raw;
  setRequestLocale(locale);

  const [{ davr, taklif }, t, acc, nav, settings, { customer, author }] = await Promise.all([
    searchParams,
    getTranslations("author"),
    getTranslations("account"),
    getTranslations("nav"),
    getSettings(locale),
    currentAuthor(),
  ]);
  const header = <PageHeader title={t("title")} crumbs={[{ label: nav("home"), href: "/" }, { label: acc("title"), href: "/kabinet" }, { label: t("title") }]} />;
  const wrap = "mx-auto grid max-w-[1040px] gap-8 px-4 py-10 md:px-8 md:py-14";

  if (!db()) {
    return (
      <>
        {header}
        <div className={wrap}>
          <p className="text-ink-soft">{acc("unavailable", { phone: settings.phone })}</p>
        </div>
      </>
    );
  }

  if (!customer) {
    return (
      <>
        {header}
        <div className={wrap}>
          <p className="max-w-xl text-ink-soft">{t("signInText")}</p>
          <KabinetSignIn phone={settings.phone} />
        </div>
      </>
    );
  }

  if (!author) {
    const invite = taklif ? await inviteFor(taklif) : null;
    return (
      <>
        {header}
        <div className={wrap}>
          {invite ? (
            <AuthorInvite code={taklif as string} name={invite.display_name} />
          ) : (
            <section className="rounded-xl border border-line bg-paper px-5 py-6 md:px-7">
              <p className="font-bold">{taklif ? t("inviteInvalid") : t("notAuthor")}</p>
              <p className="mt-2 text-ink-soft">{t("contactUs", { phone: settings.phone })}</p>
              <Link href="/kabinet" className="mt-4 inline-block font-bold underline underline-offset-4">
                {t("toCabinet")}
              </Link>
            </section>
          )}
        </div>
      </>
    );
  }

  // The panel.
  const period: Period = davr === "7" ? "7" : davr === "hammasi" ? "all" : "30";
  const { cards, months, submissions } = await authorPanelData(author, period, locale);

  return (
    <>
      {header}
      <div className={wrap}>
        <AuthorPanel
          locale={locale}
          name={author.display_name}
          period={period}
          cards={cards}
          months={months}
          submissions={submissions}
          phone={settings.phone}
        />
      </div>
    </>
  );
}
