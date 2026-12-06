import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { LangSwitch, useI18n } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { useOnline } from "../lib/useOnline";
import { useWaitingWrites } from "../lib/syncQueue";
import { Wordmark } from "./Wordmark";

// Frame for every signed-in screen.
export function Layout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const auth = useAuth();
  const online = useOnline();
  const waiting = useWaitingWrites();

  return (
    <div className="flex min-h-full flex-col">
      {/* Required on every screen: this is a prototype, not an official NBTS tool. */}
      <div className="bg-ink px-4 py-1.5 text-center text-xs text-white/75">{t("banner")}</div>

      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Wordmark />
          <div className="flex items-center gap-4">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${online ? "text-ok" : "text-low"}`}
              aria-live="polite"
              title={online ? t("online") : t("offline")}
            >
              <span className={`h-2 w-2 rounded-full ${online ? "bg-ok" : "bg-low"}`} />
              {online ? t("online") : t("offlineShort")}
              {waiting > 0 && (
                <span className="font-normal text-muted">
                  , {waiting} {t("waiting")}
                </span>
              )}
            </span>
            <LangSwitch />
            {auth.status !== "loading" && auth.status !== "signed_out" && (
              <button className="text-sm font-medium text-muted hover:text-ink" onClick={auth.logout}>
                {t("signOut")}
              </button>
            )}
          </div>
        </div>
      </header>

      {auth.status === "ready" && auth.profile.role === "regional_staff" && (
        <nav className="border-b border-line bg-white">
          <div className="mx-auto flex max-w-5xl gap-6 px-4 sm:px-6">
            {([
              ["/", "navStock"],
              ["/donate", "navDonate"],
            ] as const).map(([to, key]) => (
              <NavLink
                key={to}
                to={to}
                end
                className={({ isActive }) =>
                  `-mb-px border-b-2 py-3 text-sm font-medium ${isActive ? "border-plasma text-ink" : "border-transparent text-muted hover:text-ink"}`
                }
              >
                {t(key)}
              </NavLink>
            ))}
          </div>
        </nav>
      )}

      {!online && (
        <div className="border-b border-low/30 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">{t("offline")}</div>
      )}

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
