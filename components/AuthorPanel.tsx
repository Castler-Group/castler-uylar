import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { PhoneIcon } from "@/components/icons";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { AuthorMonth, AuthorPlanCard, Period } from "@/lib/authorPanel";
import type { Submission, SubmissionStatus } from "@/lib/authors";
import { formatNumber, telHref } from "@/lib/format";
import { housePath } from "@/lib/seo";

/**
 * The partner architect's panel (app/[locale]/kabinet/muallif): the period
 * switch, one card per plan with its numbers and 30 daily bars, earnings by
 * month and the projects they've sent. Only counts and amounts — never a
 * buyer's name or phone.
 */

const MONTHS: Record<Locale, string[]> = {
  uz: ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"],
  ru: ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"],
};
const monthLabel = (month: string, locale: Locale) => `${MONTHS[locale][Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
const day = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}.${m}.${y}`;
};

const STATUS_STYLE: Record<SubmissionStatus, string> = {
  sent: "bg-paper-2 text-ink-soft",
  reviewing: "bg-sky-50 text-sky-900",
  changes: "bg-amber-50 text-amber-900",
  accepted: "bg-emerald-50 text-emerald-900",
  rejected: "bg-red-50 text-red-800",
  listed: "bg-accent/15 text-gold",
};

export async function AuthorPanel({
  locale,
  name,
  period,
  cards,
  months,
  submissions,
  phone,
}: {
  locale: Locale;
  name: string;
  period: Period;
  cards: AuthorPlanCard[];
  months: AuthorMonth[];
  submissions: Submission[];
  phone: string;
}) {
  const t = await getTranslations("author");
  const n = (v: number) => formatNumber(v);
  const sum = (v: number) => t("sum", { amount: formatNumber(v) });
  const duration = (s: number | null) => (s === null ? "—" : s < 60 ? t("seconds", { s }) : t("minutes", { m: Math.floor(s / 60), s: s % 60 }));

  const total = cards.reduce(
    (a, c) => ({ views: a.views + c.stats.views, requests: a.requests + c.requests, sold: a.sold + c.sold, earned: a.earned + c.earned }),
    { views: 0, requests: 0, sold: 0, earned: 0 },
  );
  const periods: [Period, string, string][] = [
    ["7", t("period7"), "/kabinet/muallif?davr=7"],
    ["30", t("period30"), "/kabinet/muallif"],
    ["all", t("periodAll"), "/kabinet/muallif?davr=hammasi"],
  ];

  return (
    <>
      <section className="grid gap-4 rounded-xl border border-line bg-paper px-5 py-5 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xl font-black">{name}</p>
          <nav aria-label={t("periodLabel")} className="flex gap-1 rounded-lg border border-line bg-paper-2 p-1">
            {periods.map(([id, label, href]) => (
              <Link
                key={id}
                href={href}
                aria-current={period === id ? "page" : undefined}
                className={`rounded-md px-3 py-1.5 text-sm font-bold ${period === id ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink"}`}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Total label={t("views")} value={n(total.views)} />
          <Total label={t("requests")} value={n(total.requests)} />
          <Total label={t("sold")} value={n(total.sold)} />
          <Total label={t("earned")} value={sum(total.earned)} />
        </dl>
        {period === "all" && <p className="text-xs text-ink-soft">{t("since")}</p>}
      </section>

      <section>
        <h2 className="text-[clamp(1.4rem,3vw,1.8rem)] leading-tight font-black">{t("plansTitle")}</h2>
        {cards.length === 0 ? (
          <p className="mt-4 max-w-xl rounded-xl border border-dashed border-line bg-paper-2 px-5 py-8 text-ink-soft">{t("plansEmpty")}</p>
        ) : (
          <ul className="mt-4 grid gap-4">
            {cards.map((c) => {
              const max = Math.max(1, ...c.days.map((d) => d.views));
              const compare =
                c.ratio === null ? null : c.ratio > 1.05 ? t("compareMore", { x: formatNumber(c.ratio) }) : c.ratio < 0.95 ? t("compareLess", { x: formatNumber(c.ratio) }) : t("compareSame");
              return (
                <li key={c.code} className="overflow-hidden rounded-xl border border-line bg-paper md:grid md:grid-cols-[240px_minmax(0,1fr)]">
                  <div className="relative aspect-[4/3] bg-paper-2 md:aspect-auto">
                    {c.house && <Image src={c.house.cover.url} alt="" fill sizes="(min-width: 768px) 240px, 100vw" className="object-cover" />}
                  </div>
                  <div className="grid gap-4 p-4 md:p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <p className="text-lg leading-tight font-black">{c.house?.name ?? `№ ${c.code}`}</p>
                        <p className="mt-1 text-sm text-ink-soft">
                          № {c.code} · {t("share", { pct: c.ratePct })}
                        </p>
                      </div>
                      {c.house && (
                        <Link href={housePath(c.house, locale)} className="text-sm font-bold text-gold underline-offset-4 hover:underline">
                          {t("openPlan")} →
                        </Link>
                      )}
                    </div>

                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
                      <Stat label={t("views")} value={n(c.stats.views)} />
                      <Stat label={t("people")} value={n(c.stats.people)} />
                      <Stat label={t("time")} value={duration(c.stats.medianSeconds)} />
                      <Stat label={t("scroll")} value={c.stats.medianScroll === null ? "—" : t("percent", { pct: c.stats.medianScroll })} />
                      <Stat label={t("photos")} value={n(c.stats.photoClicks)} />
                      <Stat label={t("cart")} value={n(c.stats.cartAdds)} />
                      <Stat label={t("requests")} value={n(c.requests)} />
                      <Stat label={t("sold")} value={n(c.sold)} />
                      <Stat label={t("earned")} value={sum(c.earned)} wide />
                    </dl>

                    <div>
                      <p className="text-xs font-bold text-ink-soft">{t("daysTitle")}</p>
                      <div className="mt-2 flex h-14 items-end gap-[3px]" role="img" aria-label={`${t("daysTitle")}: ${c.days.map((d) => d.views).join(", ")}`}>
                        {c.days.map((d) => (
                          <span
                            key={d.day}
                            title={t("dayBar", { day: day(d.day), views: d.views })}
                            className={`min-h-[2px] flex-1 rounded-t-sm ${d.views ? "bg-gold" : "bg-line"}`}
                            style={{ height: `${Math.max(4, (d.views / max) * 100)}%` }}
                          />
                        ))}
                      </div>
                      {compare && <p className="mt-2 text-sm text-ink-soft">{compare}</p>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-[clamp(1.4rem,3vw,1.8rem)] leading-tight font-black">{t("earningsTitle")}</h2>
        {months.length === 0 ? (
          <p className="mt-4 max-w-xl rounded-xl border border-dashed border-line bg-paper-2 px-5 py-8 text-ink-soft">{t("earningsEmpty")}</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-paper">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="border-b border-line text-ink-soft">
                <tr>
                  <th className="px-4 py-3 font-bold">{t("month")}</th>
                  <th className="px-4 py-3 text-right font-bold">{t("sales")}</th>
                  <th className="px-4 py-3 text-right font-bold">{t("amount")}</th>
                  <th className="px-4 py-3 font-bold">{t("status")}</th>
                </tr>
              </thead>
              <tbody>
                {months.map((m) => (
                  <tr key={m.month} className="border-b border-line last:border-0">
                    <td className="px-4 py-3 font-bold">{monthLabel(m.month, locale)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{n(m.sales)}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-bold">{sum(m.amount)}</td>
                    <td className="px-4 py-3">
                      {m.payout ? (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900">{t("paid", { date: day(m.payout.paid_on) })}</span>
                      ) : (
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900">{t("waiting")}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-ink-soft">{t("earningsNote")}</p>
      </section>

      <section className="grid gap-4 md:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <h2 className="text-[clamp(1.4rem,3vw,1.8rem)] leading-tight font-black">{t("submissionsTitle")}</h2>
          {submissions.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line bg-paper-2 px-5 py-6 text-ink-soft">{t("submissionsEmpty")}</p>
          ) : (
            <ul className="mt-4 grid gap-2">
              {submissions.map((s) => (
                <li key={s.id} className="rounded-xl border border-line bg-paper px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold">{s.title}</p>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_STYLE[s.status]}`}>{t(`status_${s.status}`)}</span>
                  </div>
                  <p className="mt-1 text-xs text-ink-soft">{t("sentOn", { date: day(s.sent_on) })}</p>
                  {s.note && <p className="mt-2 text-sm">{s.note}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
        <aside className="h-fit rounded-xl border border-line bg-paper-2 px-5 py-5 md:mt-[3.25rem]">
          <p className="font-black">{t("sendTitle")}</p>
          <p className="mt-2 text-sm text-ink-soft">{t("sendText")}</p>
          {/* The site's Telegram contact is the channel, which can't receive files — files go to whoever sent the invite. */}
          <a href={telHref(phone)} aria-label={t("sendButton", { phone })} className="btn mt-4 w-full border border-line bg-paper py-3 font-black tabular-nums hover:bg-paper-2">
            <PhoneIcon className="h-4 w-4 shrink-0" /> {phone}
          </a>
        </aside>
      </section>

      <p className="text-xs text-ink-soft">{t("privacyNote")}</p>
    </>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-paper-2 px-4 py-3">
      <dt className="text-xs font-bold text-ink-soft">{label}</dt>
      <dd className="mt-1 text-xl leading-tight font-black tabular-nums">{value}</dd>
    </div>
  );
}

function Stat({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2 sm:col-span-1 lg:col-span-1" : undefined}>
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="mt-0.5 text-base font-black tabular-nums">{value}</dd>
    </div>
  );
}
