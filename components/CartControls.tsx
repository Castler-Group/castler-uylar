"use client";

import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { DEFAULT_PACKAGE } from "@/lib/packages";
import { track } from "@/lib/track";
import { useCart } from "@/lib/useCart";
import { BagIcon, CheckIcon } from "./icons";

/** The header's «Savat» with the number of plans in it. The same for everyone, so pages stay cached. */
export function CartLink({ label }: { label: string }) {
  const t = useTranslations("cart");
  const { items } = useCart();
  return (
    <Link href="/savat" className="mast-cart" aria-label={items.length ? t("headerLabel", { count: items.length }) : label}>
      <BagIcon />
      <span className="mast-cart-label">{label}</span>
      {items.length > 0 && (
        <span className="mast-cart-count" aria-hidden="true">
          {items.length}
        </span>
      )}
    </Link>
  );
}

/**
 * «Savatga» on a catalogue card: adds the plan in its main set (Ishchi). Once
 * it's in, the button opens the cart. Phones get a round icon on the photo;
 * bigger screens a full-width button under the card.
 */
export function CardCartButton({ code, variant }: { code: number; variant: "icon" | "full" }) {
  const t = useTranslations("packages");
  const router = useRouter();
  const { add, has } = useCart();
  const inCart = has(code);
  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (inCart) return router.push("/savat");
    add({ code, package: DEFAULT_PACKAGE });
    track("click", { la: `Savatga №${code} (katalog)` });
  };
  const label = inCart ? t("inCartLabel", { code }) : t("addToCartLabel", { code });

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className={`grid h-9 w-9 place-items-center rounded-full shadow-md ${inCart ? "bg-ink text-paper" : "bg-white/95 text-ink"}`}
      >
        {inCart ? <CheckIcon className="h-4 w-4" /> : <BagIcon className="h-[18px] w-[18px]" />}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-black ${inCart ? "border border-ink/20 bg-paper-2 text-ink" : "bg-accent/15 text-gold hover:bg-accent/25"}`}
    >
      {inCart ? <CheckIcon className="h-4 w-4" /> : <BagIcon className="h-4 w-4" />}
      {inCart ? t("inCart") : t("addToCart")}
    </button>
  );
}
