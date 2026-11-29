"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";
import { privacyPath } from "@/content/privacy";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatNumber, formatUzPhoneInput } from "@/lib/format";
import { PACKAGES, type PackageId, type PackagePrice } from "@/lib/packages";
import { track } from "@/lib/track";
import { useCart } from "@/lib/useCart";
import { ArrowRightIcon, CheckIcon, CloseIcon, UserIcon } from "./icons";

export interface CartPlan {
  code: number;
  title: string;
  href: string;
  cover: string;
  position: string;
  /** "770 m² · 1 qavatli · 5 sotix" */
  line: string;
  prices: PackagePrice[];
}

type Status = "idle" | "sending" | "invalid" | "error" | "done";
type Me = { signedIn: boolean; name?: string | null; phone?: string | null };

const noop = () => () => {};
/** False while the server's HTML is being taken over — the cart (in this browser) isn't known yet. */
const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

/**
 * The cart: each plan with its set (changeable) and price, the total, and the
 * checkout form — name, phone, how to get in touch, a comment. No payment:
 * the manager calls back. Signed-in customers get their details filled in and
 * the order in their cabinet.
 */
export function CartPage({ plans, phone: officePhone }: { plans: CartPlan[]; phone: string }) {
  const t = useTranslations("cart");
  const pk = useTranslations("packages");
  const lead = useTranslations("lead");
  const common = useTranslations("common");
  const locale = useLocale() as Locale;
  const hydrated = useHydrated();
  const { items, add, remove, clear } = useCart();
  const [me, setMe] = useState<Me | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+998 ");
  const [via, setVia] = useState<"call" | "telegram">("call");
  const [comment, setComment] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [doneSignedIn, setDoneSignedIn] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/kabinet/men", { cache: "no-store" })
      .then((res) => res.json().catch(() => ({ signedIn: false })))
      .then((data: Me) => {
        if (!alive) return;
        setMe(data);
        if (data.name) setName((v) => v || (data.name as string));
        if (data.phone) setPhone((v) => (v.replace(/\D/g, "").length > 3 ? v : formatUzPhoneInput(data.phone as string)));
      })
      .catch(() => alive && setMe({ signedIn: false }));
    return () => {
      alive = false;
    };
  }, []);

  const byCode = new Map(plans.map((p) => [p.code, p]));
  const rows = items.map((item) => {
    const plan = byCode.get(item.code);
    return { item, plan, price: plan?.prices.find((p) => p.id === item.package) };
  });
  const live = rows.filter((r) => r.plan && r.price);
  const total = live.reduce((sum, r) => sum + (r.price?.price ?? 0), 0);
  const money = (n: number) => common("price", { amount: formatNumber(n) });
  const valid = name.trim().length >= 2 && phone.replace(/\D/g, "").length === 12;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return setStatus("invalid");
    setStatus("sending");
    try {
      const res = await fetch("/api/buyurtma", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, contactVia: via, comment, items: live.map((r) => r.item), locale, website }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; signedIn?: boolean };
      if (!res.ok || !data.ok) return setStatus("error");
      track("lead", { la: `Savat: ${live.map((r) => `№${r.item.code} ${r.item.package}`).join(", ")}` });
      setDoneSignedIn(Boolean(data.signedIn));
      clear();
      setStatus("done");
    } catch {
      setStatus("error");
    }
  }

  if (status === "done") {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-line bg-paper p-8 text-center" role="status">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-accent text-[#21150e]">
          <CheckIcon className="h-7 w-7" />
        </span>
        <h2 className="mt-4 font-display text-3xl">{t("doneTitle")}</h2>
        <p className="mt-2 text-ink-soft">{t("doneText")}</p>
        {doneSignedIn && <p className="mt-1 text-ink-soft">{t("doneCabinet")}</p>}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {doneSignedIn && (
            <Link href="/kabinet" className="btn bg-ink text-paper hover:bg-gold">
              {t("openCabinet")}
            </Link>
          )}
          <Link href="/loyihalar" className="btn border border-line bg-paper text-ink hover:border-ink">
            {t("backToCatalog")}
          </Link>
        </div>
      </div>
    );
  }

  if (!hydrated) return <div className="h-64 animate-pulse rounded-xl bg-paper-2" aria-hidden="true" />;

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line bg-paper-2 px-6 py-12 text-center">
        <p className="text-lg text-ink-soft">{t("empty")}</p>
        <Link href="/loyihalar" className="btn mt-5 bg-accent text-[#21150e] hover:bg-accent-hover">
          {t("emptyCta")} <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  const labelCls = "mb-1.5 block text-sm text-ink-soft";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <section aria-label={t("title")}>
        <ul className="divide-y divide-line border-y border-line">
          {rows.map(({ item, plan, price }) => (
            <li key={item.code} className="grid grid-cols-[96px_minmax(0,1fr)] gap-4 py-4 sm:grid-cols-[132px_minmax(0,1fr)_auto]">
              <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-paper-2">
                {plan && <Image src={plan.cover} alt="" fill sizes="132px" className="object-cover" style={{ objectPosition: plan.position }} />}
              </div>
              <div className="min-w-0">
                {plan ? (
                  <>
                    <Link href={plan.href} className="font-black leading-tight hover:text-gold">
                      {plan.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      № {plan.code} · {plan.line}
                    </p>
                    <label className="mt-2 block text-xs font-bold text-ink-soft" htmlFor={`pkg-${item.code}`}>
                      {t("package")}
                    </label>
                    <select
                      id={`pkg-${item.code}`}
                      value={item.package}
                      onChange={(e) => add({ code: item.code, package: e.target.value as PackageId })}
                      className="field-input mt-1 max-w-xs py-2 text-sm"
                    >
                      {PACKAGES.map((id) => (
                        <option key={id} value={id}>
                          {pk(id)}
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <p className="text-sm text-ink-soft">
                    № {item.code} — {t("gone")}
                  </p>
                )}
              </div>
              <div className="col-start-2 flex items-center justify-between gap-3 sm:col-start-auto sm:flex-col sm:items-end sm:justify-between">
                {price && (
                  <span className="text-right">
                    {price.oldPrice && <span className="block text-xs text-ink-soft line-through tabular-nums">{money(price.oldPrice)}</span>}
                    <strong className="tabular-nums">{money(price.price)}</strong>
                  </span>
                )}
                <button type="button" onClick={() => remove(item.code)} className="inline-flex items-center gap-1 text-sm text-ink-soft hover:text-red-700">
                  <CloseIcon className="h-3.5 w-3.5" /> {t("remove")}
                </button>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-ink-soft">{t("total", { count: live.length })}</span>
          <strong className="font-display text-[clamp(1.8rem,3vw,2.3rem)] tabular-nums">{money(total)}</strong>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-paper p-5 md:p-6">
        <h2 className="text-xl font-black">{t("checkout")}</h2>
        {me && !me.signedIn && (
          <p className="mt-3 flex items-start gap-2 rounded-lg bg-paper-2 px-3 py-2.5 text-sm">
            <UserIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {t("signInHint")}{" "}
              <Link href="/kabinet" className="font-bold underline underline-offset-4">
                {t("signIn")}
              </Link>
            </span>
          </p>
        )}
        {me?.signedIn && <p className="mt-3 rounded-lg bg-paper-2 px-3 py-2.5 text-sm">{t("signedIn")}</p>}

        <form onSubmit={submit} noValidate className="mt-4 grid gap-4">
          <div>
            <label htmlFor="cart-name" className={labelCls}>
              {t("name")}
            </label>
            <input id="cart-name" className="field-input" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label htmlFor="cart-phone" className={labelCls}>
              {t("phone")}
            </label>
            <input id="cart-phone" className="field-input" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(formatUzPhoneInput(e.target.value))} />
          </div>
          <fieldset>
            <legend className={labelCls}>{t("contactVia")}</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["call", "telegram"] as const).map((v) => (
                <label
                  key={v}
                  className={`flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-3 text-center text-sm font-bold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${via === v ? "border-2 border-ink bg-paper-2" : "border border-line"}`}
                >
                  <input type="radio" name="contact-via" value={v} checked={via === v} onChange={() => setVia(v)} className="sr-only" />
                  {v === "call" ? t("viaCall") : t("viaTelegram")}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="cart-comment" className={labelCls}>
              {t("comment")}
            </label>
            <textarea id="cart-comment" className="field-input resize-none" rows={2} maxLength={1000} placeholder={t("commentPlaceholder")} value={comment} onChange={(e) => setComment(e.target.value)} />
          </div>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" value={website} onChange={(e) => setWebsite(e.target.value)} />

          {(status === "invalid" || status === "error") && (
            <p className="border-l-2 border-red-700 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
              {status === "invalid" ? t("invalid") : t("error", { phone: officePhone })}
            </p>
          )}

          <button type="submit" disabled={status === "sending" || live.length === 0} className="btn w-full bg-accent py-4 font-black text-[#21150e] hover:bg-accent-hover disabled:opacity-60">
            {status === "sending" ? t("sending") : t("submit", { amount: formatNumber(total) })}
          </button>
          <p className="text-sm text-ink-soft">{t("noPayment")}</p>
          <p className="text-xs text-ink-soft">
            {lead.rich("privacy", {
              link: (chunks) => (
                <Link href={privacyPath(locale)} target="_blank" className="underline underline-offset-2 hover:text-gold">
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </form>
      </section>
    </div>
  );
}
