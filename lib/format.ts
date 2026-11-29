/**
 * 6600000 → "6 600 000"; 5.4 → "5,4" — the convention in both Uzbek and
 * Russian. Done by hand rather than Intl.NumberFormat("uz-UZ"): browsers
 * without Uzbek locale data fall back to "6,600,000", which then disagrees
 * with the server-rendered page.
 */
export function formatNumber(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  const [int, frac] = Math.abs(rounded).toString().split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  return `${rounded < 0 ? "−" : ""}${grouped}${frac ? `,${frac}` : ""}`;
}

/** 4800000 → "4,8 mln" (uz) / "4,8 млн" (ru): short prices for page titles. Under a million, the full number. */
export function formatMillions(n: number, locale: "uz" | "ru"): string {
  if (n < 1_000_000) return formatNumber(n);
  return `${formatNumber(Math.round(n / 100_000) / 10)} ${locale === "ru" ? "млн" : "mln"}`;
}

export function formatUsd(n: number): string {
  return `$${new Intl.NumberFormat("en-US").format(n)}`;
}

/** "+998 77 000 16 00" → "tel:+998770001600" */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** A phone box as the visitor types: "901234567" / "+998 90 123…" → "+998 90 123 45 67". */
export function formatUzPhoneInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").replace(/^998/, "").slice(0, 9);
  const parts = [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 7), digits.slice(7, 9)].filter(Boolean);
  return `+998 ${parts.join(" ")}`.trimEnd();
}
