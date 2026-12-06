import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { LangSwitch, useI18n, type StringKey } from "../lib/i18n";
import { useAuth, type ViewAs } from "../lib/auth";
import { useOnline } from "../lib/useOnline";
import { useWaitingWrites } from "../lib/syncQueue";
import { Wordmark } from "./Wordmark";

// Demo personas an admin can switch to. Site IDs match the demo data.
const PERSONAS: { key: string; label: StringKey; value: ViewAs }[] = [
  { key: "national", label: "asNational", value: null },
  { key: "regional", label: "asRegional", value: { role: "regional_staff", siteId: "CE-RC" } },
  { key: "lab", label: "asLab", value: { role: "lab_tech", siteId: "CE-H01" } },
  { key: "labShort", label: "asLabShort", value: { role: "lab_tech", siteId: "CE-H02" } },
];

// Frame for every signed-in screen.
export function Layout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const auth = useAuth();
  const navigate = useNavigate();
  const online = useOnline();
  const waiting = useWaitingWrites();

  const ready = auth.status === "ready";
  const role = ready ? auth.profile.role : null;
  const isRealAdmin = ready && auth.realProfile.role === "national_admin";
  const currentPersona = PERSONAS.find((p) => JSON.stringify(p.value) === JSON.stringify(auth.viewAs))?.key ?? "national";

  // Tabs per role. Each later slice adds its screen here.
  const tabs: [string, StringKey][] =
    role === "regional_staff"
      ? [
          ["/", "navStock"],
          ["/requests", "navRequests"],
          ["/donate", "navDonate"],
          ["/tests", "navTests"],
        ]
      : role === "lab_tech"
        ? [
            ["/", "navStock"],
            ["/requests", "navRequests"],
          ]
        : role === "national_admin"
          ? [["/", "navNational"]]
          : [];

  return (
    <div className="flex min-h-full flex-col">
      {/* Required on every screen: this is a prototype, not an official NBTS tool. */}
      <div className="bg-ink px-4 py-1.5 text-center text-xs text-white/75">{t("banner")}</div>

      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Wordmark />
          <div className="flex flex-wrap items-center gap-4">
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

      {tabs.length > 0 && (
        <nav className="border-b border-line bg-white">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 px-4 sm:px-6">
            <div className="flex gap-6">
              {tabs.map(([to, key]) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === "/"}
                  className={({ isActive }) =>
                    `-mb-px border-b-2 py-3 text-sm font-medium ${isActive ? "border-plasma text-ink" : "border-transparent text-muted hover:text-ink"}`
                  }
                >
                  {t(key)}
                </NavLink>
              ))}
            </div>

            {isRealAdmin && (
              <label className="flex items-center gap-2 py-2 text-sm">
                <span className="text-muted">{t("viewAs")}</span>
                <select
                  className="rounded-md border border-line bg-white px-2.5 py-1.5 font-medium text-ink focus:border-plasma focus:outline-none"
                  value={currentPersona}
                  onChange={(e) => {
                    const p = PERSONAS.find((x) => x.key === e.target.value);
                    auth.setViewAs(p?.value ?? null);
                    navigate("/");
                  }}
                >
                  {PERSONAS.map((p) => (
                    <option key={p.key} value={p.key}>
                      {t(p.label)}
                    </option>
                  ))}
                </select>
              </label>
            )}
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
