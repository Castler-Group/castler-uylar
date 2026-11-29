"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { formatNumber, telHref } from "@/lib/format";
import { DEFAULT_PACKAGE, type PackageId, type PackagePrice } from "@/lib/packages";
import { track } from "@/lib/track";
import { useCart } from "@/lib/useCart";
import { BagIcon, CheckIcon, PhoneIcon } from "./icons";

/**
 * The selling block at the top of a plan page: the three document sets, the
 * chosen set's price, «Savatga» and «Loyihani sotib olish» (= into the cart and
 * on to checkout). On phones the chosen set, its price and «Sotib olish» also
 * stay at the bottom of the screen while the visitor scrolls.
 */
export function PackagePicker({ code, prices, phone, telegram }: { code: number; prices: PackagePrice[]; phone: string; telegram?: string }) {
  const t = useTranslations("packages");
  const common = useTranslations("common");
  const router = useRouter();
  const { items, add } = useCart();
  const [chosen, setChosen] = useState<PackageId>(DEFAULT_PACKAGE);
  const current = prices.find((p) => p.id === chosen) ?? prices[0];
  const inCart = items.find((i) => i.code === code);
  const sameInCart = inCart?.package === chosen;
  const money = (n: number) => common("price", { amount: formatNumber(n) });

  const toCart = () => {
    add({ code, package: chosen });
    track("click", { la: `Savatga №${code} ${chosen}` });
  };
  const buy = () => {
    add({ code, package: chosen });
    track("click", { la: `Sotib olish №${code} ${chosen}` });
    router.push("/savat");
  };

  return (
    <div id="project-package" className="scroll-mt-24">
      <fieldset>
        <legend className="mb-2 text-sm font-black">{t("legend")}</legend>
        <div className="grid gap-2">
          {prices.map((p) => {
            const on = p.id === chosen;
            return (
              <label
                key={p.id}
                className={`block cursor-pointer rounded-lg bg-paper px-4 py-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${on ? "border-2 border-ink shadow-sm" : "border border-line hover:border-ink/40"}`}
              >
                <input type="radio" name={`package-${code}`} value={p.id} checked={on} onChange={() => setChosen(p.id)} className="sr-only" />
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-black">
                    {t(p.id)}
                    {p.id === DEFAULT_PACKAGE && <span className="ml-2 inline-block rounded-sm bg-accent/15 px-1.5 py-0.5 align-[2px] text-[11px] font-bold text-gold">{t("popular")}</span>}
                  </span>
                  <span className="shrink-0 font-bold tabular-nums">{money(p.price)}</span>
                </span>
                {on && (
                  <ul className="mt-2 grid gap-1 text-sm text-ink-soft">
                    {(t.raw(`${p.id}Items`) as string[]).map((item) => (
                      <li key={item} className="flex gap-2">
                        <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                        {item}
                      </li>
                    ))}
                  </ul>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-4">
        <p className="text-sm text-ink-soft">{t(current.id)}</p>
        <div className="flex flex-wrap items-baseline gap-x-3">
          <p className="font-display text-[clamp(2rem,3.2vw,2.5rem)] leading-tight tabular-nums">{money(current.price)}</p>
          {current.oldPrice && <p className="text-sm text-ink-soft line-through tabular-nums">{money(current.oldPrice)}</p>}
        </div>
      </div>

      <div className="mt-3 grid gap-2">
        {sameInCart ? (
          <Link href="/savat" className="btn w-full border border-ink/25 bg-paper-2 text-ink">
            <CheckIcon className="h-4 w-4" /> {t("inCart")}
          </Link>
        ) : (
          <button type="button" onClick={toCart} className="btn w-full border border-ink bg-paper text-ink hover:bg-paper-2">
            <BagIcon className="h-4 w-4" /> {t("addToCart")}
          </button>
        )}
        <button type="button" onClick={buy} className="btn w-full bg-accent py-4 font-black text-[#21150e] hover:bg-accent-hover">
          {t("buy")}
        </button>
      </div>
      <p className="mt-3 text-sm text-ink-soft">{t("noPrepay")}</p>
      <p className="mt-2 text-sm">
        {t("question")}{" "}
        <a href={telHref(phone)} className="font-bold underline underline-offset-4">
          {t("call")}
        </a>
        {telegram && (
          <>
            {" · "}
            <a href={`https://t.me/${telegram}`} className="font-bold underline underline-offset-4">
              Telegram
            </a>
          </>
        )}
      </p>

      {/* Phones: the choice and «Sotib olish» stay at the bottom of the screen. */}
      <div className="action-bar fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <div className="flex items-center gap-2 px-4 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold text-ink-soft">{t(current.id)}</p>
            <p className="font-display text-[17px] leading-tight whitespace-nowrap tabular-nums">{money(current.price)}</p>
          </div>
          <a href={telHref(phone)} aria-label={`${t("call")}: ${phone}`} className="grid h-12 w-11 shrink-0 place-items-center rounded-lg border border-ink/25 bg-white text-ink active:bg-paper-2">
            <PhoneIcon className="h-5 w-5" />
          </a>
          <button type="button" onClick={buy} className="h-12 shrink-0 rounded-lg bg-accent px-4 text-[14px] font-black text-[#21150e] active:bg-accent-hover">
            {t("buy")}
          </button>
        </div>
      </div>
    </div>
  );
}
