import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatNumber } from "@/lib/format";
import type { HouseSummary } from "@/lib/houses";
import { houseAlt, housePath } from "@/lib/seo";
import { STYLES } from "@/lib/vocab";
import { CardCartButton } from "./CartControls";
import { IndividualSticker } from "./IndividualBadge";

/**
 * Catalog tile. Works in both server pages and the client-side Catalog.
 * Phones show two per row, so below `sm` the card is compact: price first, then
 * the name and a short spec line. From `sm` up it is the full card. Each card
 * has «Savatga» (the plan's main set straight into the cart).
 */
export function HouseCard({ house, priority = false }: { house: HouseSummary; priority?: boolean }) {
  const t = useTranslations("common");
  const locale = useLocale() as Locale;
  const n = formatNumber;
  const title = house.name ?? t("projectNo", { code: house.code });

  const browse = useTranslations("browse");
  const specs = [
    `${n(house.totalArea)} m²`,
    house.bedrooms ? n(house.bedrooms) + " " + t("specBedrooms").toLowerCase() : null,
    t("floors", { count: house.floors, label: n(house.floors) }),
    `${n(house.plotSotix)} ${locale === "ru" ? "сот." : "sotix"}`,
  ].filter((s): s is string => Boolean(s));

  return (
    <div
      className={`lift group relative flex flex-col overflow-hidden rounded-xl border bg-paper hover:shadow-[0_22px_44px_-24px_rgba(26,29,22,0.5)] ${house.individual ? "border-gold/60 ring-1 ring-gold/25 hover:border-gold" : "border-line hover:border-ink/30"}`}
    >
      <Link href={housePath(house, locale)} className="flex flex-1 flex-col">
        <div className="relative aspect-[4/3] overflow-hidden bg-paper-2">
          <Image src={house.cover.url} alt={houseAlt(house, locale, 1, house.cover.caption)} fill fetchPriority={priority ? "high" : "auto"} loading={priority ? "eager" : "lazy"}
            sizes="(min-width: 1280px) 392px, (min-width: 1024px) 31vw, (min-width: 640px) 47vw, calc(50vw - 22px)"
            placeholder={house.cover.lqip ? "blur" : "empty"} blurDataURL={house.cover.lqip}
            style={{ objectPosition: house.cover.position }}
            className="object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out motion-safe:group-hover:scale-[1.045]" />
          {(house.isSample || house.individual) && <div className="pointer-events-none absolute inset-x-2 top-2 flex flex-wrap items-center gap-2 sm:inset-x-3 sm:top-3">
            {house.isSample && <span className="rounded-sm bg-ink px-2 py-1 text-[10px] font-black tracking-wide text-white uppercase">
              {t("sample")}
            </span>}
            {house.individual && <IndividualSticker label={browse("individualPlan")} compact className="ml-auto" />}
          </div>}
        </div>
        <div className="flex flex-1 flex-col p-3 sm:p-4">
          {house.style && <p className="label-caps hidden text-gold sm:block">{STYLES[house.style][locale]}</p>}
          <h3 className="order-2 mt-1 line-clamp-2 text-[15px] leading-snug font-black sm:order-none sm:line-clamp-none sm:text-xl sm:leading-tight">{title}</h3>
          {house.name && <p className="order-3 mt-0.5 text-[11px] text-ink-soft sm:order-none sm:mt-1 sm:text-xs">№ {house.code}</p>}
          <div className="order-1 flex flex-wrap items-baseline justify-between gap-x-2 sm:order-none sm:mt-3 sm:rounded sm:border sm:border-line sm:bg-paper-2 sm:px-3 sm:py-2">
            <span className="label-caps hidden text-ink-soft sm:inline">{browse("planPrice")}</span>
            <div className="flex flex-wrap items-baseline gap-x-2">
              {house.oldPriceUzs && <span className="text-[11px] text-ink-soft line-through sm:text-xs">{t("price", { amount: n(house.oldPriceUzs) })}</span>}
              <strong className="text-[16px] leading-tight sm:text-base">{t("price", { amount: n(house.priceUzs) })}</strong>
            </div>
          </div>
          <p className="order-4 mt-2 text-[12px] leading-snug text-ink-soft sm:order-none sm:mt-3 sm:text-sm">{specs.map((s) => s.replace(/ /g, "\u00a0")).join(" · ")}</p>
        </div>
      </Link>
      {/* «Savatga» sits outside the link (a button can't live inside one). Phones: a round icon on the photo's corner. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[4/3] sm:hidden">
        <div className="pointer-events-auto absolute right-2 bottom-2">
          <CardCartButton code={house.code} variant="icon" />
        </div>
      </div>
      <div className="hidden px-4 pb-4 sm:block">
        <CardCartButton code={house.code} variant="full" />
      </div>
    </div>
  );
}
