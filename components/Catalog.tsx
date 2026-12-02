"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import type { Locale } from "@/i18n/routing";
import {
  applyFilters,
  AREA_BUCKETS,
  filtersToQuery,
  hasActiveFilters,
  parseFilters,
  PLOT_OPTIONS,
  PRICE_BUCKETS,
  SORT_KEYS,
  usefulLimits,
  WIDTH_OPTIONS,
  type Filters,
  type SortKey,
} from "@/lib/filters";
import { formatNumber } from "@/lib/format";
import type { HouseSummary } from "@/lib/houses";
import { STYLES, type Style } from "@/lib/vocab";
import { CloseIcon } from "./icons";
import { HouseCard } from "./HouseCard";

const SORT_LABEL: Record<SortKey, string> = {
  new: "sortNew",
  cheap: "sortCheap",
  expensive: "sortExpensive",
  small: "sortSmall",
  large: "sortLarge",
};

const EMPTY: Partial<Filters> = { sotix: undefined, qavat: undefined, eni: undefined, xona: undefined, uslub: undefined, q: undefined, min: undefined, max: undefined, narx: undefined };

interface Option {
  id: string;
  label: string;
  selected: boolean;
  /** The filter values this button sets (undefined = clears its group). */
  patch: Partial<Filters>;
}
interface Group {
  id: string;
  title: string;
  options: Option[];
}

/**
 * The catalogue: filter groups as buttons in a column on the left (phones: a
 * «Filtrlar» button opens the same panel), houses on the right. Filtering
 * happens in the browser — the catalogue is a few dozen small records — so
 * every tap is instant and the address (?sotix=…&narx=…) stays shareable.
 */
export function Catalog({ houses, emptyAction }: { houses: HouseSummary[]; emptyAction: React.ReactNode }) {
  const t = useTranslations("filters");
  const tc = useTranslations("catalog");
  const locale = useLocale() as Locale;
  const searchParams = useSearchParams();
  const filters = useMemo(() => parseFilters(new URLSearchParams(searchParams.toString())), [searchParams]);
  const results = useMemo(() => applyFilters(houses, filters), [houses, filters]);
  const [sheet, setSheet] = useState(false);
  const n = formatNumber;

  function update(patch: Partial<Filters>) {
    const qs = filtersToQuery({ ...filters, ...patch });
    // Next.js keeps useSearchParams in sync with the native History API.
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }

  const groups = useMemo<Group[]>(() => {
    const total = houses.length;
    const plots = usefulLimits(PLOT_OPTIONS, (v) => houses.filter((h) => h.plotSotix <= v).length, total);
    const widths = usefulLimits(WIDTH_OPTIONS, (v) => houses.filter((h) => h.minPlotWidth != null && h.minPlotWidth <= v).length, total);
    const floors = [...new Set(houses.map((h) => h.floors))].sort((a, b) => a - b);
    const styles = (Object.keys(STYLES) as Style[]).filter((s) => houses.some((h) => h.style === s));
    const areaLabel = ({ min, max }: { min?: number; max?: number }) =>
      min && max ? t("areaRange", { min: n(min - 1), max: n(max) }) : max ? t("areaUpTo", { max: n(max) }) : t("areaFrom", { min: n((min ?? 1) - 1) });
    const priceLabel = (id: string) => {
      const [lo, hi] = id.split("-");
      return lo && hi ? t("priceRange", { min: lo, max: hi }) : hi ? t("priceUpTo", { max: hi }) : t("priceFrom", { min: lo });
    };
    const list: Group[] = [
      {
        id: "sotix",
        title: t("plotTitle"),
        options: plots.map((v) => ({ id: String(v), label: t("upTo", { value: n(v) }), selected: filters.sotix === v, patch: { sotix: v } })),
      },
      {
        id: "qavat",
        title: t("floors"),
        options: floors.map((v) => ({ id: String(v), label: t("floorsOption", { count: v, label: n(v) }), selected: filters.qavat === v, patch: { qavat: v } })),
      },
      {
        id: "maydon",
        title: t("area"),
        options: AREA_BUCKETS.filter((b) => houses.some((h) => (!b.min || h.totalArea >= b.min) && (!b.max || h.totalArea <= b.max))).map((b) => ({
          id: `${b.min ?? ""}-${b.max ?? ""}`,
          label: areaLabel(b),
          selected: filters.min === b.min && filters.max === b.max,
          patch: { min: b.min, max: b.max },
        })),
      },
      {
        id: "narx",
        title: t("price"),
        options: PRICE_BUCKETS.map((id) => ({ id, label: priceLabel(id), selected: filters.narx === id, patch: { narx: id } })),
      },
      {
        id: "uslub",
        title: t("style"),
        options: styles.map((s) => ({ id: s, label: STYLES[s][locale], selected: filters.uslub === s, patch: { uslub: s } })),
      },
      {
        id: "xona",
        title: t("bedrooms"),
        options: [3, 4, 5].map((v) => ({ id: String(v), label: t("bedroomsShort", { value: v }), selected: filters.xona === v, patch: { xona: v } })),
      },
      {
        id: "eni",
        title: t("widthTitle"),
        options: widths.map((v) => ({ id: String(v), label: t("upTo", { value: n(v) }), selected: filters.eni === v, patch: { eni: v } })),
      },
    ];
    return list.filter((g) => g.options.length > 1);
  }, [houses, filters, locale, t, n]);

  /** "Clear this group" — every key the group's buttons can set. */
  const clearOf = (g: Group): Partial<Filters> => Object.fromEntries(g.options.flatMap((o) => Object.keys(o.patch)).map((k) => [k, undefined]));
  const chosen = groups.flatMap((g) => g.options.filter((o) => o.selected).map((o) => ({ group: g, option: o })));
  const active = hasActiveFilters(filters);
  const reset = () => update(EMPTY);

  const panel = (
    <div className="grid gap-6">
      {groups.map((g) => {
        const none = !g.options.some((o) => o.selected);
        return (
          <fieldset key={g.id}>
            <legend className="mb-2.5 text-[15px] font-black">{g.title}</legend>
            <div className="flex flex-wrap gap-2">
              <FilterChip label={t("any")} selected={none} onClick={() => update(clearOf(g))} />
              {g.options.map((o) => (
                <FilterChip key={o.id} label={o.label} selected={o.selected} onClick={() => update(o.selected ? clearOf(g) : { ...clearOf(g), ...o.patch })} />
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[248px_minmax(0,1fr)] lg:gap-10">
      {/* Pinned: the filters stay in view while the list scrolls (a tall panel scrolls on its own). */}
      <aside aria-label={t("title")} className="catalog-filters hidden lg:block">
        {panel}
      </aside>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p aria-live="polite" className="text-sm text-ink-soft">
            {t("foundLine", { count: results.length })}
          </p>
          <Dialog.Root open={sheet} onOpenChange={setSheet}>
            <Dialog.Trigger className="catalog-toggle font-bold lg:hidden">
              {t("open")}
              {chosen.length > 0 && <span className="ml-1.5 rounded-full bg-ink px-1.5 text-xs text-paper">{chosen.length}</span>}
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="anim-overlay fixed inset-0 z-50 bg-ink/50" />
              <Dialog.Content className="anim-sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-2xl bg-paper pb-[env(safe-area-inset-bottom)] shadow-2xl">
                <div className="flex items-center justify-between border-b border-line px-5 py-3">
                  <Dialog.Title className="text-lg font-black">{t("title")}</Dialog.Title>
                  <Dialog.Close aria-label={t("close")} className="grid h-11 w-11 place-items-center rounded-lg border border-line">
                    <CloseIcon />
                  </Dialog.Close>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{panel}</div>
                <div className="flex gap-2 border-t border-line px-5 py-3">
                  {active && (
                    <button type="button" onClick={reset} className="btn border border-line bg-paper text-ink">
                      {t("reset")}
                    </button>
                  )}
                  <Dialog.Close className="btn flex-1 bg-ink text-paper">{t("showResults", { count: results.length })}</Dialog.Close>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <label className="ml-auto flex items-center gap-2 text-sm text-ink-soft">
            <span className="hidden sm:inline">{t("sort")}</span>
            <select className="catalog-select field-select" value={filters.sort} onChange={(event) => update({ sort: event.target.value as SortKey })}>
              {SORT_KEYS.map((key) => (
                <option key={key} value={key}>
                  {t(SORT_LABEL[key])}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* What's on, each removable — and «Tozalash» even when a link set a value no button shows. */}
        {active && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {chosen.map(({ group, option }) => {
              const label = `${group.title}: ${option.label}`;
              return (
                <button key={group.id} type="button" onClick={() => update(clearOf(group))} aria-label={t("removeChip", { label })} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-paper px-3 text-sm font-bold ring-1 ring-line hover:ring-ink">
                  {label} <CloseIcon className="h-3.5 w-3.5" />
                </button>
              );
            })}
            {filters.q && (
              <button type="button" onClick={() => update({ q: undefined })} aria-label={t("removeChip", { label: filters.q })} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-paper px-3 text-sm font-bold ring-1 ring-line hover:ring-ink">
                «{filters.q}» <CloseIcon className="h-3.5 w-3.5" />
              </button>
            )}
            <button type="button" onClick={reset} className="px-2 text-sm font-bold text-gold">
              {t("reset")}
            </button>
          </div>
        )}

        {results.length > 0 ? (
          <div className="stagger mt-5 grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
            {results.map((h, i) => (
              <HouseCard key={h.code} house={h} priority={i < 4} />
            ))}
          </div>
        ) : (
          <div className="mt-5 rounded-xl border border-line bg-paper px-6 py-16 text-center">
            <p className="font-display text-[34px] text-ink">{houses.length ? tc("emptyTitle") : tc("noHouses")}</p>
            {houses.length > 0 && <p className="mx-auto mt-3 max-w-md text-ink-soft">{tc("emptyText")}</p>}
            <div className="mt-8 flex justify-center gap-3">
              {active && (
                <button type="button" onClick={reset} className="btn border border-ink text-ink hover:bg-ink hover:text-paper">
                  {t("reset")}
                </button>
              )}
              {emptyAction}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function FilterChip({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-h-10 rounded-full px-4 text-sm whitespace-nowrap transition-colors ${selected ? "bg-ink font-bold text-paper" : "bg-paper text-ink ring-1 ring-line hover:ring-ink"}`}
    >
      {label}
    </button>
  );
}
