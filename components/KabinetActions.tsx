"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { TelegramIcon } from "./icons";

type Login = { token: string; code: string; url: string };
type State = { kind: "loading" } | { kind: "ready"; login: Login } | { kind: "waiting"; login: Login } | { kind: "expired" } | { kind: "error" };

/**
 * «Telegram orqali kirish». A one-time login is made as soon as the page opens,
 * so the button is a plain link to t.me (one tap opens Telegram — no pop-up
 * blockers). After the tap the page asks every 2.5 s, and right away whenever
 * the visitor comes back to the tab, whether the bot has confirmed it.
 */
export function KabinetSignIn({ phone }: { phone: string }) {
  const t = useTranslations("account");
  const locale = useLocale();
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const busy = useRef(false);

  const start = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const res = await fetch("/api/kirish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale }) });
      if (!res.ok) throw new Error(String(res.status));
      setState({ kind: "ready", login: (await res.json()) as Login });
    } catch {
      setState({ kind: "error" });
    }
  }, [locale]);

  useEffect(() => {
    // Making the login is the effect's whole job; the state it sets is what the page shows.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void start();
  }, [start]);

  const token = state.kind === "waiting" ? state.login.token : null;
  useEffect(() => {
    if (!token) return;
    let stopped = false;
    const check = async () => {
      if (busy.current || stopped) return;
      busy.current = true;
      try {
        const res = await fetch(`/api/kirish?t=${encodeURIComponent(token)}`, { cache: "no-store" });
        const { status } = (await res.json()) as { status: string };
        if (stopped) return;
        if (status === "ok") {
          stopped = true;
          router.refresh();
        } else if (status === "expired") {
          stopped = true;
          setState({ kind: "expired" });
        }
      } catch {
        // A blip on the phone's connection — the next round tries again.
      } finally {
        busy.current = false;
      }
    };
    const timer = setInterval(check, 2500);
    const onVisible = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [token, router]);

  const button = "inline-flex min-h-12 items-center justify-center gap-2.5 rounded-lg bg-[#229ED9] px-6 font-bold text-white hover:bg-[#1c8cc2]";

  return (
    <div className="rounded-xl border border-line bg-paper p-6 md:p-8">
      <h2 className="text-[clamp(1.5rem,3vw,1.9rem)] leading-tight font-black">{state.kind === "waiting" ? t("waitingTitle") : t("signInTitle")}</h2>

      {state.kind === "waiting" ? (
        <div className="mt-4 grid gap-5" role="status" aria-live="polite">
          <p className="text-ink-soft">{t("waitingText")}</p>
          <div className="flex items-center gap-4 rounded-lg border border-line bg-paper-2 px-5 py-4">
            <span className="label-caps text-ink-soft">{t("codeLabel")}</span>
            <strong className="text-[32px] leading-none tracking-[0.18em] tabular-nums">{state.login.code}</strong>
            <span className="text-sm text-ink-soft">{t("codeHint")}</span>
          </div>
          <a href={state.login.url} target="_blank" rel="noopener" className="w-fit text-sm font-bold underline underline-offset-4">
            {t("openAgain")}
          </a>
        </div>
      ) : (
        <div className="mt-3 grid gap-5">
          <p className="max-w-xl text-ink-soft">{t("signInText")}</p>
          {state.kind === "ready" && (
            <a href={state.login.url} target="_blank" rel="noopener" onClick={() => setState({ kind: "waiting", login: state.login })} className={`${button} w-full sm:w-fit`}>
              <TelegramIcon className="h-5 w-5" /> {t("signInButton")}
            </a>
          )}
          {state.kind === "loading" && (
            <span className={`${button} w-full cursor-wait opacity-70 sm:w-fit`} aria-busy="true">
              <TelegramIcon className="h-5 w-5" /> {t("preparing")}
            </span>
          )}
          {state.kind === "expired" && (
            <div className="grid gap-3">
              <p className="font-bold">{t("expired")}</p>
              <button type="button" onClick={() => void start()} className={`${button} w-full sm:w-fit`}>
                {t("retry")}
              </button>
            </div>
          )}
          {state.kind === "error" && (
            <p className="border-l-2 border-red-700 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
              {t("unavailable", { phone })}
            </p>
          )}
          <p className="text-sm text-ink-soft">{t("signInNote")}</p>
        </div>
      )}
    </div>
  );
}

/** «Chiqish»: this browser's session ends and the page shows the sign-in again. */
export function SignOutButton() {
  const t = useTranslations("account");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/kirish", { method: "DELETE" }).catch(() => undefined);
        router.refresh();
      }}
      className="min-h-11 rounded-lg border border-line bg-paper px-4 text-sm font-bold hover:border-ink disabled:opacity-60"
    >
      {t("signOut")}
    </button>
  );
}
