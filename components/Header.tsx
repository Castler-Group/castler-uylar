import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { collectionHref, liveTiers } from "@/lib/collections";
import { telHref } from "@/lib/format";
import { getHouses, getSettings, toSummary } from "@/lib/houses";
import { MAIN_SITE_URL } from "@/lib/site";
import { PhoneIcon } from "./icons";
import { LanguageSwitch } from "./LanguageSwitch";
import { MobileMenu } from "./MobileMenu";
import { NavLinks } from "./NavLinks";
import { Wordmark } from "./Wordmark";

export async function Header() {
  const locale = (await getLocale()) as Locale;
  const [t, settings, houses] = await Promise.all([getTranslations("nav"), getSettings(locale), getHouses(locale)]);
  // The budget levels are the main way into the catalog, so they sit in the menu.
  const tiers = liveTiers(houses.map(toSummary)).map(({ collection: c }) => ({
    href: collectionHref(c, locale),
    label: c.short[locale],
  }));
  const items = [{ href: "/loyihalar", label: t("catalog") }, ...tiers, { href: "/#jarayon", label: t("how") }];

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-canvas/85 backdrop-blur-md">
      <div className="shell flex h-16 items-center gap-6 md:h-[76px]">
        <Link href="/" className="flex shrink-0 items-center gap-3.5" aria-label="Castler">
          <Wordmark height={22} />
          <span className="hidden h-6 w-px bg-line sm:block lg:hidden 2xl:block" />
          <span className="hidden text-[13px] font-medium leading-tight text-ink-soft sm:block lg:hidden 2xl:block">{t("brand")}</span>
        </Link>

        <NavLinks items={items} />

        <div className="ml-auto flex items-center gap-3 xl:gap-5">
          <a
            href={telHref(settings.phone)}
            className="hidden items-center gap-2 text-[15px] font-semibold text-ink transition-colors hover:text-gold-deep xl:inline-flex"
          >
            <PhoneIcon className="h-4 w-4 text-gold-deep" />
            {settings.phone}
          </a>
          <LanguageSwitch className="hidden md:flex" />
          <Link href="/#aloqa" className="btn btn-ink hidden px-5 py-3 md:inline-flex">
            {t("request")}
          </Link>
          <MobileMenu
            items={[{ href: "/", label: t("home") }, ...items, { href: "/#aloqa", label: t("contact") }]}
            phone={settings.phone}
            mainSite={{ href: `${MAIN_SITE_URL}/${locale}`, label: t("mainSite") }}
          />
        </div>
      </div>
    </header>
  );
}
