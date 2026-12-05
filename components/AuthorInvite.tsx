"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** «Taklifni qabul qilish» — links the signed-in Telegram account to the invited architect, then shows the panel. */
export function AuthorInvite({ code, name }: { code: string; name: string }) {
  const t = useTranslations("author");
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "invalid" | "taken" | "error">("idle");

  const accept = async () => {
    setState("busy");
    try {
      const res = await fetch("/api/kabinet/muallif", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const { status } = (await res.json()) as { status?: string };
      if (status === "ok") {
        // The panel, without the used code in the address.
        router.replace(window.location.pathname);
        router.refresh();
        return;
      }
      setState(status === "taken" ? "taken" : status === "invalid" ? "invalid" : "error");
    } catch {
      setState("error");
    }
  };

  return (
    <section className="rounded-xl border border-gold/40 bg-paper px-5 py-6 md:px-7">
      <h2 className="text-xl font-black">{t("inviteTitle")}</h2>
      <p className="mt-2 max-w-xl text-ink-soft">{t("inviteText", { name })}</p>
      {state === "invalid" || state === "taken" || state === "error" ? (
        <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm font-bold text-red-800" role="status">
          {t(state === "invalid" ? "inviteInvalid" : state === "taken" ? "inviteTaken" : "inviteError")}
        </p>
      ) : (
        <button type="button" onClick={accept} disabled={state === "busy"} className="btn mt-5 bg-accent px-6 py-3 font-black text-[#21150e] hover:bg-accent-hover disabled:opacity-60">
          {t("inviteAccept")}
        </button>
      )}
    </section>
  );
}
