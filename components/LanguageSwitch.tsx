"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { locales } from "@/i18n/routing";

/** "UZ · RU" switch: two small pills, the current language filled in. */
export function LanguageSwitch({ className = "" }: { className?: string }) {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("nav");

  return (
    <div role="group" aria-label={t("language")} className={`flex items-center rounded-full border border-line bg-paper p-1 ${className}`}>
      {locales.map((l) => {
        const active = l === locale;
        return (
          <button
            key={l}
            type="button"
            aria-pressed={active}
            // Keep the catalog filters (?sotix=…) when switching language.
            onClick={() => router.replace(`${pathname}${window.location.search}`, { locale: l, scroll: false })}
            className={`rounded-full px-2.5 py-1 text-[12.5px] font-bold uppercase tracking-wide transition-colors ${
              active ? "bg-ink text-white" : "text-ink-soft hover:text-ink"
            }`}
          >
            {l}
          </button>
        );
      })}
    </div>
  );
}
