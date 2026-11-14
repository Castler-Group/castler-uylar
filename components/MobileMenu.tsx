"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { telHref } from "@/lib/format";
import { ArrowRightIcon, CloseIcon, MenuIcon, PhoneIcon } from "./icons";
import { LanguageSwitch } from "./LanguageSwitch";
import type { NavItem } from "./NavLinks";

export function MobileMenu({
  items,
  phone,
  mainSite,
}: {
  items: NavItem[];
  phone: string;
  mainSite: { href: string; label: string };
}) {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const round = "grid h-11 w-11 place-items-center rounded-full border border-line bg-paper text-ink";

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger aria-label={t("menu")} className={`${round} lg:hidden`}>
        <MenuIcon />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm" />
        <Dialog.Content className="fixed inset-x-0 top-0 z-50 max-h-dvh overflow-y-auto rounded-b-[28px] bg-canvas shadow-lift">
          <div className="flex h-16 items-center justify-between px-5">
            <Dialog.Title className="text-[15px] font-semibold text-ink-soft">{t("menu")}</Dialog.Title>
            <Dialog.Close aria-label={t("close")} className={round}>
              <CloseIcon />
            </Dialog.Close>
          </div>
          <nav className="flex flex-col px-5">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={close}
                className="flex items-center justify-between border-b border-line py-4 text-[19px] font-semibold text-ink"
              >
                {item.label}
                <ArrowRightIcon className="h-4 w-4 text-ink-soft" />
              </Link>
            ))}
            <a
              href={mainSite.href}
              target="_blank"
              rel="noopener"
              className="flex items-center justify-between py-4 text-[15px] font-medium text-ink-soft"
            >
              {mainSite.label}
              <ArrowRightIcon className="h-4 w-4 -rotate-45 text-gold-deep" />
            </a>
          </nav>
          <div className="flex items-center justify-between gap-3 px-5 pb-6 pt-2">
            <LanguageSwitch />
            <a href={telHref(phone)} className="btn btn-ink px-5">
              <PhoneIcon className="h-4 w-4" />
              {phone}
            </a>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
