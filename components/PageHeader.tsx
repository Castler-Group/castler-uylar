import { Link } from "@/i18n/navigation";

export interface Crumb {
  label: string;
  href?: string;
}

/** Top of inner pages: breadcrumbs, then a large title and an optional line. */
export function PageHeader({ crumbs, title, subtitle }: { crumbs: Crumb[]; title?: string; subtitle?: string }) {
  return (
    <section className={`shell ${title ? "pb-2 pt-6 md:pt-8" : "pt-5 md:pt-6"}`}>
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-ink-soft">
          {crumbs.map((c, i) => (
            <li key={i} className="flex min-w-0 items-center gap-2">
              {i > 0 && <span className="text-[#c9c4b6]">/</span>}
              {c.href ? (
                <Link href={c.href} className="transition-colors hover:text-ink">
                  {c.label}
                </Link>
              ) : (
                <span className="truncate text-ink" aria-current="page">
                  {c.label}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
      {title && <h1 className="font-display mt-5 max-w-4xl text-[38px] leading-[1.06] text-ink md:mt-7 md:text-[60px]">{title}</h1>}
      {subtitle && <p className="mt-3 max-w-2xl text-[17px] text-ink-soft md:text-lg">{subtitle}</p>}
    </section>
  );
}

/** Small gold eyebrow over a serif section heading, with an optional line of text. */
export function SectionTitle({
  eyebrow,
  title,
  text,
  tone = "light",
  className = "",
}: {
  eyebrow?: string;
  title: string;
  text?: string;
  tone?: "light" | "dark";
  className?: string;
}) {
  const dark = tone === "dark";
  return (
    <div className={className}>
      {eyebrow && <p className={`label-caps ${dark ? "text-gold-light" : "text-gold-deep"}`}>{eyebrow}</p>}
      <h2 className={`font-display text-[32px] leading-[1.08] md:text-[46px] ${eyebrow ? "mt-3" : ""} ${dark ? "text-cream" : "text-ink"}`}>
        {title}
      </h2>
      {text && <p className={`mt-3 max-w-xl text-[17px] ${dark ? "text-cream/70" : "text-ink-soft"}`}>{text}</p>}
    </div>
  );
}
