import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { LangSwitch, useI18n, type StringKey } from "../lib/i18n";
import { useAuth, type ViewAs } from "../lib/auth";
import { useOnline } from "../lib/useOnline";
import { useWaitingWrites } from "../lib/syncQueue";
import { useSites } from "../lib/stock";
import { useRequests } from "../lib/requests";
import { Wordmark } from "./Wordmark";
import { Icon } from "./Icon";

// Demo personas an admin can switch to. Site IDs match the demo data.
const PERSONAS: { key: string; label: StringKey; value: ViewAs }[] = [
  { key: "national", label: "asNational", value: null },
  { key: "regional", label: "asRegional", value: { role: "regional_staff", siteId: "CE-RC" } },
  { key: "lab", label: "asLab", value: { role: "lab_tech", siteId: "CE-H01" } },
  { key: "labShort", label: "asLabShort", value: { role: "lab_tech", siteId: "CE-H02" } },
];

type Tab = { to: string; label: StringKey; icon: string; badge?: number };

// Frame for every signed-in screen, after the Stitch top-navigation shell.
export function Layout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const auth = useAuth();
  const navigate = useNavigate();
  const online = useOnline();
  const waiting = useWaitingWrites();
  const sites = useSites();

  const ready = auth.status === "ready";
  const role = ready ? auth.profile.role : null;
  const siteId = ready ? auth.profile.siteId : null;
  const isRealAdmin = ready && auth.realProfile.role === "national_admin";
  const currentPersona = PERSONAS.find((p) => JSON.stringify(p.value) === JSON.stringify(auth.viewAs))?.key ?? "national";

  // Requests sent to this site that still need an answer.
  const incoming = useRequests("supplierSiteId", siteId ?? "-");
  const toHandle = siteId ? incoming.items.filter((r) => r.status === "sent").length : 0;

  const tabs: Tab[] =
    role === "regional_staff"
      ? [
          { to: "/", label: "navStock", icon: "inventory_2" },
          { to: "/requests", label: "navRequests", icon: "emergency", badge: toHandle },
          { to: "/donate", label: "navDonate", icon: "volunteer_activism" },
          { to: "/tests", label: "navTests", icon: "biotech" },
        ]
      : role === "lab_tech"
        ? [
            { to: "/", label: "navStock", icon: "inventory_2" },
            { to: "/requests", label: "navRequests", icon: "emergency", badge: toHandle },
          ]
        : role === "national_admin"
          ? [{ to: "/", label: "navNational", icon: "public" }]
          : [];

  const subtitle = siteId ? (sites[siteId]?.name ?? siteId) : role === "national_admin" ? t("nationalLevel") : undefined;

  const personaSelect = (cls: string) => (
    <select
      className={cls}
      aria-label={t("viewAs")}
      value={currentPersona}
      onChange={(e) => {
        auth.setViewAs(PERSONAS.find((x) => x.key === e.target.value)?.value ?? null);
        navigate("/");
      }}
    >
      {PERSONAS.map((p) => (
        <option key={p.key} value={p.key}>
          {t(p.label)}
        </option>
      ))}
    </select>
  );

  return (
    <div className="flex min-h-full flex-col">
      {/* Required on every screen: this is a prototype, not an official NBTS tool. */}
      <div className="bg-ink px-4 py-1.5 text-center text-xs text-white/80">{t("banner")}</div>

      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-6">
          <div className="flex min-w-0 items-center gap-8">
            <Wordmark subtitle={subtitle} />
            <nav aria-label={t("navMain")} className="hidden items-center gap-1 md:flex">
              {tabs.map((tab) => (
                <TabLink key={tab.to} tab={tab} />
              ))}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span
              className={`hidden items-center gap-1.5 text-xs font-semibold sm:inline-flex ${online ? "text-ok" : "text-low"}`}
              aria-live="polite"
              title={online ? t("online") : t("offline")}
            >
              <Icon name={online ? "cloud_done" : "cloud_off"} className="!text-[18px]" />
              {online ? t("online") : t("offlineShort")}
              {waiting > 0 && (
                <span className="font-normal text-muted">
                  , {waiting} {t("waiting")}
                </span>
              )}
            </span>
            {isRealAdmin && (
              <label className="hidden items-center gap-2 text-sm lg:flex">
                <span className="text-muted">{t("viewAs")}</span>
                {personaSelect(
                  "max-w-[240px] rounded-md border border-line bg-white px-2.5 py-1.5 text-sm font-medium text-ink focus:border-plasma focus:outline-none",
                )}
              </label>
            )}
            <LangSwitch />
            {auth.status !== "loading" && auth.status !== "signed_out" && (
              <button
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line text-muted hover:bg-surface-low hover:text-ink"
                onClick={auth.logout}
                title={t("signOut")}
                aria-label={t("signOut")}
              >
                <Icon name="logout" className="!text-[18px]" />
              </button>
            )}
          </div>
        </div>

        {/* Small screens: tabs and persona switch under the header. */}
        {(tabs.length > 0 || isRealAdmin) && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-2 lg:hidden">
            <div className="flex flex-wrap gap-1 md:hidden">
              {tabs.map((tab) => (
                <TabLink key={tab.to} tab={tab} />
              ))}
            </div>
            {isRealAdmin && personaSelect("ml-auto rounded-md border border-line bg-white px-2 py-1.5 text-sm")}
          </div>
        )}
      </header>

      {!online && (
        <div className="border-b border-low/30 bg-low-tint px-4 py-2 text-center text-sm text-[#6e3200]">{t("offline")}</div>
      )}

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}

function TabLink({ tab }: { tab: Tab }) {
  const { t } = useI18n();
  return (
    <NavLink
      to={tab.to}
      end={tab.to === "/"}
      className={({ isActive }) =>
        `inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
          isActive ? "bg-surface-variant text-plasma" : "text-muted hover:bg-surface-low hover:text-ink"
        }`
      }
    >
      <Icon name={tab.icon} className="!text-[18px]" />
      {t(tab.label)}
      {!!tab.badge && (
        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-plasma px-1.5 text-[11px] font-semibold text-white tabular-nums">
          {tab.badge}
        </span>
      )}
    </NavLink>
  );
}
