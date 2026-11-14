"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useTranslations } from "next-intl";
import { CloseIcon } from "./icons";
import { LeadForm } from "./LeadForm";

export function LeadDialog({
  houseCode,
  houseTitle,
  phone,
  className,
  children,
}: {
  houseCode: number;
  houseTitle: string;
  phone: string;
  className?: string;
  children: React.ReactNode;
}) {
  const t = useTranslations("lead");

  return (
    <Dialog.Root>
      <Dialog.Trigger className={className}>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-sm" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[calc(100dvh-24px)] overflow-y-auto rounded-t-[28px] bg-paper p-6 pb-8 shadow-lift sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[480px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[28px] sm:p-9">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="font-display text-[30px] leading-tight text-ink sm:text-[34px]">{t("titleHouse")}</Dialog.Title>
              <Dialog.Description className="mt-2 text-[15px] text-ink-soft">
                {t("subtitleHouse", { house: houseTitle })}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label={t("close")}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper-2 text-ink transition-colors hover:bg-ink hover:text-white"
            >
              <CloseIcon />
            </Dialog.Close>
          </div>
          <LeadForm houseCode={houseCode} phone={phone} autoFocus />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
