/**
 * The cart («Savat») — what it holds and how it changes. Kept in the visitor's
 * own browser (lib/useCart.ts), so it works without an account; prices are
 * never stored here — they are worked out from the plan at show and order time.
 */
import { DEFAULT_PACKAGE, isPackage, type PackageId } from "./packages.ts";

export interface CartItem {
  code: number;
  package: PackageId;
}

export const CART_KEY = "uylar-savat";
export const CART_MAX = 20;

/** Whatever is in storage → a clean list: valid entries only, one per plan (the latest choice), at most CART_MAX. */
export function parseCart(raw: string | null | undefined): CartItem[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const byCode = new Map<number, CartItem>();
  for (const entry of data) {
    const code = (entry as { code?: unknown })?.code;
    if (typeof code !== "number" || !Number.isInteger(code) || code <= 0) continue;
    const pkg = (entry as { package?: unknown }).package;
    byCode.delete(code);
    byCode.set(code, { code, package: isPackage(pkg) ? pkg : DEFAULT_PACKAGE });
  }
  return [...byCode.values()].slice(-CART_MAX);
}

/** Adding a plan that is already in the cart just changes its set. */
export function withItem(items: CartItem[], item: CartItem): CartItem[] {
  const at = items.findIndex((i) => i.code === item.code);
  if (at >= 0) return items.map((i, n) => (n === at ? item : i));
  return [...items, item].slice(-CART_MAX);
}

export const withoutItem = (items: CartItem[], code: number): CartItem[] => items.filter((i) => i.code !== code);

/** What the order API accepts from the browser: only plan numbers and set names. */
export function cleanOrderItems(raw: unknown): CartItem[] {
  return Array.isArray(raw) ? parseCart(JSON.stringify(raw)) : [];
}
