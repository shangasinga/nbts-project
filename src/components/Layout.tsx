import type { ReactNode } from "react";
import { useI18n } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { useOnline } from "../lib/useOnline";

export function Layout({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useI18n();
  const auth = useAuth();
  const online = useOnline();

  return (
    <div className="flex min-h-full flex-col">
      {/* Required on every screen: this is a prototype, not an official NBTS tool. */}
      <div className="bg-amber-100 px-3 py-1 text-center text-xs font-medium text-amber-900">{t("banner")}</div>

      <header className="flex items-center justify-between gap-2 bg-red-700 px-4 py-3 text-white">
        <span className="font-semibold">{t("appName")}</span>
        <div className="flex items-center gap-3 text-sm">
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${online ? "bg-green-600" : "bg-slate-600"}`}
            aria-live="polite"
          >
            {online ? t("online") : t("offline")}
          </span>
          <button
            className="rounded border border-white/40 px-2 py-0.5 text-xs"
            onClick={() => setLang(lang === "fr" ? "en" : "fr")}
          >
            {lang === "fr" ? "EN" : "FR"}
          </button>
          {auth.status !== "loading" && auth.status !== "signed_out" && (
            <button className="text-xs underline" onClick={auth.logout}>
              {t("signOut")}
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 p-4">{children}</main>
    </div>
  );
}
