import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatNumber } from "@/lib/format";
import type { HouseSummary } from "@/lib/houses";
import { houseAlt, housePath } from "@/lib/seo";
import { TIERS } from "@/lib/tiers";
import { STYLES } from "@/lib/vocab";
import { ArrowRightIcon } from "./icons";

/** Catalog tile. Works in both server pages and the client-side Catalog. */
export function HouseCard({ house, priority = false }: { house: HouseSummary; priority?: boolean }) {
  const t = useTranslations("common");
  const th = useTranslations("house");
  const locale = useLocale() as Locale;
  const n = formatNumber;
  const title = house.name ?? t("projectNo", { code: house.code });

  const facts = [
    th("m2", { value: n(house.totalArea) }),
    th("sotix", { value: n(house.plotSotix) }),
    house.bedrooms ? t("bedrooms", { count: house.bedrooms }) : null,
  ].filter((f): f is string => Boolean(f));

  return (
    <Link
      href={housePath(house, locale)}
      className="group card flex flex-col overflow-hidden transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-lift"
    >
      <div data-protected className="relative m-2 aspect-[4/3] overflow-hidden rounded-[18px] bg-paper-2">
        <Image
          src={house.cover.url}
          alt={houseAlt(house, locale)}
          fill
          priority={priority}
          sizes="(min-width: 1280px) 420px, (min-width: 640px) 50vw, 100vw"
          placeholder={house.cover.lqip ? "blur" : "empty"}
          blurDataURL={house.cover.lqip}
          style={{ objectPosition: house.cover.position }}
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <span className="chip bg-white/90 text-ink backdrop-blur">№ {house.code}</span>
          <span className={`chip backdrop-blur ${house.tier === "premium" ? "bg-ink/85 text-gold-light" : "bg-white/90 text-ink"}`}>
            {TIERS[house.tier].label[locale]}
          </span>
        </div>
        {house.isSample && <span className="chip absolute bottom-3 left-3 bg-gold-deep text-white">{t("sample")}</span>}
      </div>

      <div className="flex flex-1 flex-col px-5 pb-5 pt-3 md:px-6 md:pb-6">
        <p className="text-[13.5px] font-medium text-ink-soft">
          {[house.style ? STYLES[house.style][locale] : null, t("floors", { count: house.floors, label: n(house.floors) })]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {/* Two full lines for the name — long names wrap instead of being cut off. */}
        <h3 className="font-display mt-1.5 line-clamp-2 min-h-[2.3em] text-[24px] leading-[1.15] text-ink">{title}</h3>

        <ul className="mt-4 flex flex-wrap gap-2">
          {facts.map((f) => (
            <li key={f} className="rounded-full bg-canvas px-3 py-1.5 text-[13.5px] font-semibold text-ink">
              {f}
            </li>
          ))}
        </ul>

        <div className="mt-auto pt-5">
          <div className="flex items-end justify-between gap-4 border-t border-line pt-4">
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-ink-soft">{t("projectPrice")}</p>
              <p className="whitespace-nowrap text-[19px] font-bold leading-tight text-ink">{t("price", { amount: n(house.priceUzs) })}</p>
              {house.oldPriceUzs && (
                <p className="whitespace-nowrap text-[13.5px] text-ink-soft line-through">{t("price", { amount: n(house.oldPriceUzs) })}</p>
              )}
            </div>
            <span
              aria-label={th("details")}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-paper-2 text-ink transition-colors duration-300 group-hover:bg-ink group-hover:text-white"
            >
              <ArrowRightIcon className="h-[18px] w-[18px]" />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
