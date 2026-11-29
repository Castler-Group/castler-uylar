"use client";

import { useCallback, useSyncExternalStore } from "react";
import { CART_KEY, parseCart, withItem, withoutItem, type CartItem } from "./cartRules";

/**
 * The cart in this browser (localStorage), shared by the header badge, the
 * cards, the plan page and the cart page. Every tab updates together; with
 * storage blocked (private mode) the cart simply stays empty.
 */
const CHANGED = "uylar-savat-changed";
const EMPTY: CartItem[] = [];

let lastRaw: string | null = null;
let lastItems: CartItem[] = EMPTY;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(CART_KEY);
  } catch {
    return null;
  }
}

function snapshot(): CartItem[] {
  const raw = readRaw();
  if (raw !== lastRaw) {
    lastRaw = raw;
    lastItems = parseCart(raw);
  }
  return lastItems;
}

function subscribe(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => e.key === CART_KEY && onChange();
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGED, onChange);
  };
}

function save(items: CartItem[]) {
  try {
    if (items.length) window.localStorage.setItem(CART_KEY, JSON.stringify(items));
    else window.localStorage.removeItem(CART_KEY);
  } catch {
    // Storage blocked — nothing to keep it in.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function useCart() {
  const items = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  const add = useCallback((item: CartItem) => save(withItem(snapshot(), item)), []);
  const remove = useCallback((code: number) => save(withoutItem(snapshot(), code)), []);
  const clear = useCallback(() => save([]), []);
  return { items, add, remove, clear, has: (code: number) => items.some((i) => i.code === code) };
}
