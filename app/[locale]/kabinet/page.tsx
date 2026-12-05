import type { Metadata } from "next";
import Image from "next/image";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { KabinetSignIn, SignOutButton } from "@/components/KabinetActions";
import { PageHeader } from "@/components/PageHeader";
import { ArrowRightIcon } from "@/components/icons";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { currentCustomer, customerOrders, planDocuments, type PlanDocument } from "@/lib/account";
import { plansSections, prettyPhone, type Order } from "@/lib/accountRules";
import { isAuthor } from "@/lib/authors";
import { db } from "@/lib/db";
import { formatNumber } from "@/lib/format";
import { getHouse, getSettings } from "@/lib/houses";
import { PACKAGE_RANK, packageOf, type PackageId } from "@/lib/packages";
import { housePath } from "@/lib/seo";

/**
 * The cabinet: /uz/kabinet and /ru/kabinet. Signed out — the Telegram sign-in.
 * Signed in — the plans they bought (with their documents, for good) and their
 * requests. Personal, so never indexed and never cached.
 */
type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "account" });
  return { title: `${t("title")} | Castler`, description: t("metaDescription"), robots: { index: false, follow: false } };
}

const day = (iso: string) => new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Tashkent" }).format(new Date(iso));
const size = (bytes: number) => (bytes >= 1_048_576 ? `${formatNumber(Math.round(bytes / 104_857.6) / 10)} MB` : `${formatNumber(Math.max(1, Math.round(bytes / 1024)))} KB`);

export default async function KabinetPage({ params }: Props) {
  const { locale: raw } = await params;
  if (!hasLocale(routing.locales, raw)) notFound();
  const locale: Locale = raw;
  setRequestLocale(locale);

  const [t, nav, pk, settings, customer] = await Promise.all([getTranslations("account"), getTranslations("nav"), getTranslations("packages"), getSettings(locale), currentCustomer()]);
  const header = <PageHeader title={t("title")} crumbs={[{ label: nav("home"), href: "/" }, { label: t("title") }]} />;
  const wrap = "mx-auto grid max-w-[960px] gap-8 px-4 py-10 md:px-8 md:py-14";

  if (!customer) {
    return (
      <>
        {header}
        <div className={wrap}>
          {db() ? <KabinetSignIn phone={settings.phone} /> : <p className="text-ink-soft">{t("unavailable", { phone: settings.phone })}</p>}
        </div>
      </>
    );
  }

  const [orders, author, authorT] = await Promise.all([customerOrders(customer), isAuthor(customer.id), getTranslations("author")]);
  const requests = orders.filter((o) => o.status !== "paid");
  // One card per bought plan, with its biggest set (a later upgrade adds to an earlier purchase).
  const paidByPlan = new Map<number, Order>();
  for (const o of orders) {
    if (o.status !== "paid" || !o.house_code) continue;
    const prev = paidByPlan.get(o.house_code);
    if (!prev || PACKAGE_RANK[packageOf(o.package)] > PACKAGE_RANK[packageOf(prev.package)]) paidByPlan.set(o.house_code, o);
  }
  const bought = await Promise.all(
    [...paidByPlan.values()].map(async (order) => {
      const code = order.house_code as number;
      return { order, house: await getHouse(code, locale), folders: await planDocuments(code, plansSections(orders, code)) };
    }),
  );

  return (
    <>
      {header}
      <div className={wrap}>
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-paper px-5 py-4">
          <div>
            <p className="text-xl font-black">{customer.name ? t("hello", { name: customer.name }) : t("helloNoName")}</p>
            {customer.phone && <p className="mt-0.5 text-sm text-ink-soft tabular-nums">{prettyPhone(customer.phone)}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {author && (
              <Link href="/kabinet/muallif" className="btn bg-accent px-4 py-2.5 text-sm font-black text-[#21150e] hover:bg-accent-hover">
                {authorT("cabinetLink")} →
              </Link>
            )}
            <SignOutButton />
          </div>
        </section>

        <section>
          <h2 className="text-[clamp(1.4rem,3vw,1.8rem)] leading-tight font-black">{t("plansTitle")}</h2>
          {bought.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-line bg-paper-2 px-5 py-8">
              <p className="max-w-xl text-ink-soft">{t("plansEmpty")}</p>
              <Link href="/loyihalar" className="mt-4 inline-flex items-center gap-2 font-bold underline underline-offset-4">
                {t("plansEmptyCta")} <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <ul className="mt-4 grid gap-4">
              {bought.map(({ order, house, folders }) => (
                <li key={order.id} className="overflow-hidden rounded-xl border border-line bg-paper sm:grid sm:grid-cols-[220px_minmax(0,1fr)]">
                  <div className="relative aspect-[4/3] bg-paper-2 sm:aspect-auto">
                    {house && <Image src={house.cover.url} alt="" fill sizes="(min-width: 640px) 220px, 100vw" className="object-cover" />}
                  </div>
                  <div className="grid gap-3 p-4 md:p-5">
                    <div>
                      <p className="text-lg leading-tight font-black">{house?.name ?? order.house_name ?? `№ ${order.house_code}`}</p>
                      <p className="mt-1 text-sm text-ink-soft">
                        № {order.house_code} · {pk(packageOf(order.package))} · {t("boughtOn", { date: day(order.paid_at ?? order.created_at) })}
                      </p>
                    </div>
                    <Documents code={order.house_code as number} folders={folders} t={t} label={(set) => pk(set)} />
                    {house && (
                      <Link href={housePath(house, locale)} className="w-fit text-sm font-bold text-gold underline-offset-4 hover:underline">
                        {t("openPlan")} →
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {requests.length > 0 && (
          <section>
            <h2 className="text-[clamp(1.4rem,3vw,1.8rem)] leading-tight font-black">{t("requestsTitle")}</h2>
            <ul className="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
              {requests.map((o) => (
                <RequestRow key={o.id} order={o} t={t} setLabel={o.house_code ? pk(packageOf(o.package)) : null} />
              ))}
            </ul>
            <p className="mt-3 text-sm text-ink-soft">{t("requestsHint", { phone: settings.phone })}</p>
          </section>
        )}

        <p className="text-sm text-ink-soft">{t("help", { phone: settings.phone })}</p>
      </div>
    </>
  );
}

type T = (key: string, values?: Record<string, string | number>) => string;

/** The files of each set the customer has; a set with nothing uploaded yet says it is being prepared. */
function Documents({ code, folders, t, label }: { code: number; folders: { set: PackageId; docs: PlanDocument[] }[]; t: T; label: (set: PackageId) => string }) {
  const many = folders.length > 1;
  return (
    <div className="grid gap-3">
      {folders.map(({ set, docs }) => (
        <div key={set}>
          {many && <p className="mb-1.5 text-xs font-black tracking-wide text-ink-soft uppercase">{label(set)}</p>}
          {docs.length === 0 ? (
            <p className="rounded-lg bg-paper-2 px-3 py-2 text-sm text-ink-soft">{t("docsPreparing")}</p>
          ) : (
            <ul className="divide-y divide-line rounded-lg border border-line">
              {docs.map((d) => (
                <li key={d.name} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <span className="min-w-0 truncate text-sm font-bold" title={d.name}>
                    {d.name}
                    <span className="ml-2 font-normal text-ink-soft">{size(d.size)}</span>
                  </span>
                  {/* A plain link: the route checks the purchase, then hands over a 10-minute download address. */}
                  <a href={`/api/kabinet/fayl?code=${code}&s=${set}&f=${encodeURIComponent(d.name)}`} className="shrink-0 rounded-md bg-ink px-3 py-1.5 text-sm font-bold text-paper hover:bg-gold">
                    {t("download")}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

function RequestRow({ order, t, setLabel }: { order: Order; t: T; setLabel: string | null }) {
  const what = order.house_code ? `№ ${order.house_code}${order.house_name ? ` · ${order.house_name}` : ""}${setLabel ? ` · ${setLabel}` : ""}` : t("requestIndividual");
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
      <span className="min-w-0">
        <span className="font-bold">{what}</span>
        <span className="ml-2 text-sm text-ink-soft tabular-nums">{day(order.created_at)}</span>
      </span>
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${order.status === "new" ? "bg-gold/15 text-gold" : "bg-paper-2 text-ink-soft"}`}>
        {order.status === "new" ? t("requestNew") : t("requestCancelled")}
      </span>
    </li>
  );
}
