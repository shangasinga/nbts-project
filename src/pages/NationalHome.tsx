import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useI18n, type StringKey } from "../lib/i18n";
import { useAvailableUnits, useRegions, useSites } from "../lib/stock";
import { rankSuppliers, sendRequest, useRequests } from "../lib/requests";
import { loadDemoData } from "../lib/demoData";
import { displayGroup } from "../components/BloodGroupGrid";
import { Badge, Icon } from "../components/Icon";
import { ACCEPT_WITHIN_MIN, BLOOD_GROUPS, DAY, levelFor, type BloodGroup, type BloodRequest, type BloodUnit, type Site } from "../types/domain";

const SHORT_BELOW = 10; // a site with fewer available bags is "short" (demo threshold)

const reqId = (id: string) => `CM-REQ-${id.slice(0, 5).toUpperCase()}`;
const minutes = (from: number, to: number) => Math.max(0, Math.round((to - from) / 60_000));
const fmtWait = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`);
const isActive = (r: BloodRequest) => r.status !== "received" && r.status !== "cancelled";

type Level = "region" | "department" | "arrondissement" | "site";
type Filter = { region: string; department: string; arrondissement: string; q: string };

const urgencyTone = { life_threatening: "critical", within_6h: "warning", planned: "neutral" } as const;
const urgencyKey = { life_threatening: "uLife", within_6h: "u6h", planned: "uPlanned" } as const;
const productKey = { whole_blood: "wholeBlood", red_cells: "redCells", plasma: "plasma", platelets: "platelets" } as const;
const reasonKey = { obstetric: "rsObstetric", trauma: "rsTrauma", anaemia: "rsAnaemia", surgery: "rsSurgery", other: "rsOther" } as const;
const statusTone: Record<BloodRequest["status"], "critical" | "warning" | "success" | "neutral"> = {
  open: "critical",
  sent: "warning",
  accepted: "warning",
  dispatched: "success",
  received: "success",
  cancelled: "neutral",
};
const statusKey = {
  open: "stOpen",
  sent: "stSent",
  accepted: "stAccepted",
  dispatched: "stDispatched",
  received: "stReceived",
  cancelled: "stCancelled",
} as const;

function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

// National command view: live requests, shortages and stock, with drill-down
// region → department → arrondissement → site.
export function NationalHome() {
  const { t } = useI18n();
  const now = useNow();
  const sites = useSites();
  const regions = useRegions();
  const { data: units } = useAvailableUnits(null);
  const { items: requests } = useRequests(null, null);
  const [f, setF] = useState<Filter>({ region: "", department: "", arrondissement: "", q: "" });
  const [urgency, setUrgency] = useState<"all" | BloodRequest["urgency"]>("all");
  const [open, setOpen] = useState<BloodRequest | null>(null);

  const siteIn = (s: Site | undefined) =>
    !!s &&
    (!f.region || s.regionId === f.region) &&
    (!f.department || s.department === f.department) &&
    (!f.arrondissement || s.arrondissement === f.arrondissement);

  // ---- Derived figures, all from live data ----
  const stockBySite = useMemo(() => {
    const m: Record<string, { total: number; groups: Partial<Record<BloodGroup, number>>; expiring: number }> = {};
    for (const id of Object.keys(sites)) m[id] = { total: 0, groups: {}, expiring: 0 };
    for (const u of units) {
      const s = (m[u.siteId] ??= { total: 0, groups: {}, expiring: 0 });
      s.total++;
      if (u.group) s.groups[u.group] = (s.groups[u.group] ?? 0) + 1;
      if (u.expiresAt - Date.now() < 7 * DAY) s.expiring++;
    }
    return m;
  }, [units, sites]);

  const scopeSites = Object.entries(sites).filter(([, s]) => siteIn(s));
  const scopeIds = new Set(scopeSites.map(([id]) => id));
  const scopeUnits = units.filter((u) => scopeIds.has(u.siteId));
  const activeReqs = requests.filter((r) => isActive(r) && scopeIds.has(r.requestingSiteId));
  const critical = activeReqs.filter((r) => r.urgency === "life_threatening").length;
  const waitingDispatch = activeReqs.filter((r) => r.status !== "dispatched");
  const medianWait = median(waitingDispatch.map((r) => minutes(r.createdAt, now)));
  const shortRegions = Object.keys(regions).filter((rid) =>
    Object.entries(sites).some(([id, s]) => s.regionId === rid && (stockBySite[id]?.total ?? 0) < SHORT_BELOW),
  );
  const expiring = scopeUnits.filter((u) => u.expiresAt - Date.now() < 7 * DAY).length;

  const count = (key: keyof Site) => new Set(Object.values(sites).map((s) => s[key])).size;

  // ---- Filter options cascade from the sites that exist ----
  const options = (key: "department" | "arrondissement") =>
    [...new Set(Object.values(sites).filter((s) => (!f.region || s.regionId === f.region) && (key === "department" || !f.department || s.department === f.department)).map((s) => s[key]))].sort();

  const q = f.q.trim().toLowerCase();
  const queue = requests
    .filter(isActive)
    .filter((r) => siteIn(sites[r.requestingSiteId]))
    .filter((r) => urgency === "all" || r.urgency === urgency)
    .filter((r) => !q || `${reqId(r.id)} ${sites[r.requestingSiteId]?.name} ${sites[r.requestingSiteId]?.healthDistrict}`.toLowerCase().includes(q))
    .sort((a, b) => urgencyRank(a) - urgencyRank(b) || a.createdAt - b.createdAt);
  const byUrgency = (u: BloodRequest["urgency"]) => requests.filter((r) => isActive(r) && r.urgency === u && siteIn(sites[r.requestingSiteId])).length;

  const escalation = queue.find((r) => r.status === "open" || minutes(r.createdAt, now) > ACCEPT_WITHIN_MIN[r.urgency]);

  return (
    <div className="flex flex-col gap-6">
      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[28px] leading-[34px] font-semibold text-ink">{t("cmdTitle")}</h1>
          <p className="mt-1 text-sm text-muted">
            {t("cmdLive")} {count("regionId")} {t("cRegions")}, {count("department")} {t("cDepartments")}, {count("arrondissement")}{" "}
            {t("cArrondissements")}, {count("healthDistrict")} {t("cDistricts")}, {Object.keys(sites).length} {t("cSites")}.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 text-muted">
          <Icon name="schedule" className="!text-[18px] text-sea" />
          <span className="font-mono text-xs tabular-nums">
            {new Date(now).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" })} WAT
          </span>
        </span>
      </div>

      {/* KPI strip */}
      <section aria-label={t("kpiLabel")} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi title={t("kActive")} icon="assignment_late" iconClass="text-plasma" value={activeReqs.length}>
          {critical > 0 && <Badge tone="critical">{critical} {t("kCritical")}</Badge>}
        </Kpi>
        <Kpi title={t("kShortRegions")} icon="map" iconClass="text-low" value={`${shortRegions.length} / ${Object.keys(regions).length}`}>
          <span className="truncate text-right text-xs text-muted">{shortRegions.map((r) => regions[r]?.name).join(", ")}</span>
        </Kpi>
        <Kpi title={t("kAwaiting")} icon="local_shipping" iconClass="text-sea" value={waitingDispatch.length}>
          {waitingDispatch.length > 0 && <span className="text-xs text-muted tabular-nums">{t("kMedianWait")} {fmtWait(medianWait)}</span>}
        </Kpi>
        <Kpi title={t("kAvailable")} icon="water_drop" iconClass="text-ok" value={scopeUnits.length}>
          {expiring > 0 && <Badge tone="warning">{expiring} {t("kExpiring")}</Badge>}
        </Kpi>
      </section>

      {/* Administrative territory filter */}
      <section aria-label={t("filterTitle")} className="flex flex-col gap-3 rounded-lg border border-line bg-surface-low p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Icon name="public" className="!text-[18px] text-plasma" />
            {t("filterTitle")}
          </h2>
          {(f.region || f.department || f.arrondissement) && (
            <button className="text-xs font-semibold text-plasma hover:underline" onClick={() => setF({ ...f, region: "", department: "", arrondissement: "" })}>
              {t("filterReset")}
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Select label={`${t("region")} (${Object.keys(regions).length})`} value={f.region} onChange={(v) => setF({ ...f, region: v, department: "", arrondissement: "" })} all={t("allRegions")}>
            {Object.entries(regions)
              .sort((a, b) => a[1].name.localeCompare(b[1].name))
              .map(([id, r]) => (
                <option key={id} value={id}>
                  {r.name} ({r.capital})
                </option>
              ))}
          </Select>
          <Select label={t("department")} value={f.department} onChange={(v) => setF({ ...f, department: v, arrondissement: "" })} all={t("allDepartments")}>
            {options("department").map((d) => (
              <option key={d}>{d}</option>
            ))}
          </Select>
          <Select label={t("arrondissement")} value={f.arrondissement} onChange={(v) => setF({ ...f, arrondissement: v })} all={t("allArrondissements")}>
            {options("arrondissement").map((d) => (
              <option key={d}>{d}</option>
            ))}
          </Select>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold tracking-wide text-muted">{t("searchFacility")}</span>
            <span className="relative flex items-center">
              <Icon name="search" className="pointer-events-none absolute left-3 !text-[18px] text-muted" />
              <input
                type="search"
                value={f.q}
                onChange={(e) => setF({ ...f, q: e.target.value })}
                placeholder={t("searchPlaceholder")}
                className="w-full rounded-md border border-line bg-white py-2 pr-3 pl-9 text-sm focus:border-plasma focus:outline-none focus:ring-1 focus:ring-plasma"
              />
            </span>
          </label>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Request queue */}
        <section className="flex flex-col gap-4 lg:col-span-8" aria-label={t("queueTitle")}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="tablist" className="inline-flex items-center gap-1 rounded-md border border-line bg-surface-low p-1">
              {(
                [
                  ["all", t("tabAll"), queue.length],
                  ["life_threatening", t("uLife"), byUrgency("life_threatening")],
                  ["within_6h", t("u6h"), byUrgency("within_6h")],
                  ["planned", t("uPlanned"), byUrgency("planned")],
                ] as const
              ).map(([key, label, n]) => (
                <button
                  key={key}
                  role="tab"
                  aria-selected={urgency === key}
                  onClick={() => setUrgency(key)}
                  className={`rounded px-3 py-1.5 text-xs font-semibold ${urgency === key ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"}`}
                >
                  {label} ({n})
                </button>
              ))}
            </div>
            <span className="text-xs text-muted tabular-nums">
              {queue.length} {t("queueShowing")}
            </span>
          </div>

          <div className="overflow-hidden rounded-lg border border-line bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-line bg-surface-low text-[11px] font-semibold tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-3">{t("colReq")}</th>
                    <th className="px-4 py-3">{t("colHospital")}</th>
                    <th className="px-4 py-3">{t("colUnits")}</th>
                    <th className="px-4 py-3">{t("fReason")}</th>
                    <th className="px-4 py-3">{t("colHub")}</th>
                    <th className="px-4 py-3 text-right">{t("colStatus")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {queue.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted">
                        {t("queueEmptyNational")}
                      </td>
                    </tr>
                  )}
                  {queue.map((r) => {
                    const s = sites[r.requestingSiteId];
                    const hub = r.supplierSiteId ? sites[r.supplierSiteId] : null;
                    const late = minutes(r.createdAt, now) > ACCEPT_WITHIN_MIN[r.urgency] && r.status !== "dispatched";
                    return (
                      <tr key={r.id} onClick={() => setOpen(r)} className="cursor-pointer transition-colors hover:bg-surface-low">
                        <td className="px-4 py-3.5 font-mono text-[13px] tabular-nums">{reqId(r.id)}</td>
                        <td className="px-4 py-3.5">
                          <span className="block text-sm">{s?.name ?? r.requestingSiteId}</span>
                          <span className="text-xs text-muted">{s && `${regions[s.regionId]?.name} • ${s.department} • ${s.arrondissement}`}</span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`block text-sm font-semibold tabular-nums ${r.urgency === "life_threatening" ? "text-plasma" : "text-ink"}`}>
                            {r.units} × {r.group ? displayGroup(r.group) : "?"}
                          </span>
                          <span className="text-xs text-muted">{t(productKey[r.product])}</span>
                        </td>
                        <td className="px-4 py-3.5 text-sm">{r.reason ? t(reasonKey[r.reason]) : "—"}</td>
                        <td className="px-4 py-3.5 font-mono text-[11px] text-muted">
                          {hub ? hub.name.replace(/^Demo /, "") : t("toRoute")}
                          <span className={`block tabular-nums ${late ? "font-bold text-plasma" : ""}`}>{fmtWait(minutes(r.createdAt, now))}</span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <span className="flex flex-col items-end gap-1">
                            <Badge tone={urgencyTone[r.urgency]}>{t(urgencyKey[r.urgency])}</Badge>
                            <Badge tone={statusTone[r.status]}>{t(statusKey[r.status])}</Badge>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <StockByTerritory f={f} setF={setF} sites={sites} regions={regions} stockBySite={stockBySite} />
        </section>

        {/* Escalation and hub readiness */}
        <aside className="flex flex-col gap-4 lg:col-span-4" aria-label={t("hubsTitle")}>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{t("escalationTitle")}</h2>
            <span className="font-mono text-xs text-muted">CNTS</span>
          </div>
          {escalation ? (
            <EscalationCard req={escalation} sites={sites} units={units} now={now} />
          ) : (
            <p className="rounded-lg border border-line bg-white p-5 text-sm text-muted">{t("noEscalation")}</p>
          )}

          <article className="flex flex-col gap-3 rounded-lg border border-line bg-surface-low p-5">
            <header className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{t("hubsTitle")}</h3>
              <span className="font-mono text-xs text-muted">{Object.keys(regions).length} {t("cRegions")}</span>
            </header>
            {Object.entries(sites)
              .filter(([, s]) => (s.type === "regional_centre" || s.type === "national_centre") && (!f.region || s.regionId === f.region))
              .sort((a, b) => (a[1].type === "national_centre" ? -1 : 1) - (b[1].type === "national_centre" ? -1 : 1) || a[0].localeCompare(b[0]))
              .map(([id, s]) => {
                const st = stockBySite[id] ?? { total: 0, groups: {}, expiring: 0 };
                const served = Object.values(sites).filter((x) => x.regionId === s.regionId).length;
                const oneg = st.groups["O-"] ?? 0;
                return (
                  <div key={id} className="flex items-center justify-between gap-2 rounded-md border border-line bg-white p-3">
                    <span className="flex flex-col">
                      <span className="text-sm font-semibold">{s.name.replace(/^Demo /, "")}</span>
                      <span className="text-xs text-muted tabular-nums">
                        {st.total} {t("bagsShort")}, {served} {t("cSites")}
                      </span>
                    </span>
                    {st.total < 20 ? (
                      <Badge tone="critical">{t("hubShortage")}</Badge>
                    ) : oneg <= 2 ? (
                      <Badge tone="warning">O− {t("levelLow").toLowerCase()}</Badge>
                    ) : (
                      <Badge tone="success">{t("hubOptimal")}</Badge>
                    )}
                  </div>
                );
              })}
          </article>
        </aside>
      </div>

      <DemoLoader />

      {open && <RequestDrawer req={requests.find((r) => r.id === open.id) ?? open} sites={sites} regions={regions} units={units} onClose={() => setOpen(null)} />}
    </div>
  );
}

function urgencyRank(r: BloodRequest) {
  return r.urgency === "life_threatening" ? 0 : r.urgency === "within_6h" ? 1 : 2;
}
function median(xs: number[]) {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

function Kpi({ title, icon, iconClass, value, children }: { title: string; icon: string; iconClass: string; value: ReactNode; children?: ReactNode }) {
  return (
    <article className="flex h-full flex-col justify-between gap-3 rounded-lg border border-line bg-white p-5">
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-sans text-sm font-semibold text-muted">{title}</h2>
        <Icon name={icon} className={iconClass} />
      </header>
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-[40px] leading-[44px] font-bold tracking-tight tabular-nums">{value}</span>
        {children}
      </div>
    </article>
  );
}

function Select({ label, value, onChange, all, children }: { label: string; value: string; onChange: (v: string) => void; all: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold tracking-wide text-muted">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-line bg-white px-3 py-2 text-sm focus:border-plasma focus:outline-none focus:ring-1 focus:ring-plasma"
      >
        <option value="">{all}</option>
        {children}
      </select>
    </label>
  );
}

// Stock table one level below the current filter: regions → departments → arrondissements → sites.
function StockByTerritory({
  f,
  setF,
  sites,
  regions,
  stockBySite,
}: {
  f: Filter;
  setF: (f: Filter) => void;
  sites: Record<string, Site>;
  regions: Record<string, { name: string; capital: string }>;
  stockBySite: Record<string, { total: number; groups: Partial<Record<BloodGroup, number>> }>;
}) {
  const { t } = useI18n();
  const level: Level = f.arrondissement ? "site" : f.department ? "arrondissement" : f.region ? "department" : "region";
  const levelLabel: Record<Level, StringKey> = { region: "region", department: "department", arrondissement: "arrondissement", site: "siteLabel" };

  const rows = new Map<string, { label: string; sub: string; sites: number; total: number; groups: Partial<Record<BloodGroup, number>>; short: number }>();
  for (const [id, s] of Object.entries(sites)) {
    if (f.region && s.regionId !== f.region) continue;
    if (f.department && s.department !== f.department) continue;
    if (f.arrondissement && s.arrondissement !== f.arrondissement) continue;
    const key = level === "region" ? s.regionId : level === "department" ? s.department : level === "arrondissement" ? s.arrondissement : id;
    const label = level === "region" ? (regions[s.regionId]?.name ?? s.regionId) : level === "site" ? s.name.replace(/^Demo /, "") : key;
    const sub = level === "site" ? `${s.healthDistrict} ${t("districtSuffix")}` : level === "arrondissement" ? s.healthDistrict : "";
    const st = stockBySite[id] ?? { total: 0, groups: {} };
    const row = rows.get(key) ?? { label, sub, sites: 0, total: 0, groups: {}, short: 0 };
    row.sites++;
    row.total += st.total;
    for (const g of BLOOD_GROUPS) row.groups[g] = (row.groups[g] ?? 0) + (st.groups[g] ?? 0);
    if (st.total < SHORT_BELOW) row.short++;
    rows.set(key, row);
  }

  const drill = (key: string) => {
    if (level === "region") setF({ ...f, region: key });
    else if (level === "department") setF({ ...f, department: key });
    else if (level === "arrondissement") setF({ ...f, arrondissement: key });
  };
  const tone = (n: number) => ({ available: "text-ink", low: "font-semibold text-low", none: "font-semibold text-plasma", unknown: "" })[levelFor(n)];

  return (
    <section className="mt-2">
      <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
        <Icon name="inventory_2" className="!text-[18px] text-plasma" />
        {t("stockBy")} {t(levelLabel[level]).toLowerCase()}
      </h2>
      <div className="overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-line bg-surface-low text-left text-[11px] font-semibold tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3">{t(levelLabel[level])}</th>
              <th className="px-3 py-3 text-right">{t("cSites")}</th>
              <th className="px-3 py-3 text-right">{t("total")}</th>
              {BLOOD_GROUPS.map((g) => (
                <th key={g} className="px-2 py-3 text-right tabular-nums">
                  {displayGroup(g)}
                </th>
              ))}
              <th className="px-4 py-3 text-right">{t("shortSites")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {[...rows.entries()]
              .sort((a, b) => b[1].total - a[1].total)
              .map(([key, r]) => (
                <tr key={key} onClick={() => drill(key)} className={level !== "site" ? "cursor-pointer hover:bg-surface-low" : ""}>
                  <td className="px-4 py-3">
                    <span className="font-medium">{r.label}</span>
                    {r.sub && <span className="block text-xs text-muted">{r.sub}</span>}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-muted">{r.sites}</td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums">{r.total}</td>
                  {BLOOD_GROUPS.map((g) => (
                    <td key={g} className={`px-2 py-3 text-right tabular-nums ${tone(r.groups[g] ?? 0)}`}>
                      {r.groups[g] ?? 0}
                    </td>
                  ))}
                  <td className={`px-4 py-3 text-right tabular-nums ${r.short > 0 ? "font-semibold text-plasma" : "text-muted"}`}>{r.short}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">{t("shortHelp")}</p>
    </section>
  );
}

function EscalationCard({ req, sites, units, now }: { req: BloodRequest; sites: Record<string, Site>; units: BloodUnit[]; now: number }) {
  const { t } = useI18n();
  const s = sites[req.requestingSiteId];
  const best = rankSuppliers(req, sites, units)[0];
  const [sent, setSent] = useState(false);
  return (
    <article className="flex flex-col gap-3 rounded-lg border border-line bg-white p-5">
      <header className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold">
          {s?.arrondissement ?? req.requestingSiteId} — {req.units} × {req.group ? displayGroup(req.group) : "?"}
        </h3>
        <span className="rounded-full bg-plasma-tint px-2.5 py-0.5 font-mono text-[11px] text-[#93000a] tabular-nums">{reqId(req.id)}</span>
      </header>
      <p className="text-sm text-muted">
        {s?.name.replace(/^Demo /, "")}, {t("waitingSince")} {fmtWait(minutes(req.createdAt, now))}.{" "}
        {best ? `${t("nearestReserve")} ${best.compatible} ${t("compatibleBags")} — ${best.site.name.replace(/^Demo /, "")}, ${Math.round(best.km)} km.` : t("noSupplier")}
      </p>
      <footer className="flex items-center justify-between gap-2 border-t border-line pt-3">
        <span className="font-mono text-[11px] text-muted">{t(urgencyKey[req.urgency])}</span>
        {req.status === "open" && best ? (
          <button
            disabled={sent}
            onClick={() => {
              setSent(true);
              void sendRequest(req, best.siteId);
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${sent ? "bg-ok-tint text-[#00382b]" : "bg-plasma text-white hover:bg-plasma-dark"}`}
          >
            {sent ? t("routed") : `${t("routeFrom")} ${best.site.city}`}
          </button>
        ) : (
          <Link to={`/requests/${req.id}`} className="text-xs font-semibold text-plasma hover:underline">
            {t("openRequest")}
          </Link>
        )}
      </footer>
    </article>
  );
}

function RequestDrawer({
  req,
  sites,
  regions,
  units,
  onClose,
}: {
  req: BloodRequest;
  sites: Record<string, Site>;
  regions: Record<string, { name: string }>;
  units: BloodUnit[];
  onClose: () => void;
}) {
  const { t } = useI18n();
  const s = sites[req.requestingSiteId];
  const best = rankSuppliers(req, sites, units)[0];
  const hub = req.supplierSiteId ? sites[req.supplierSiteId] : null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const steps: [StringKey, number | null][] = [
    ["stepRaised", req.createdAt],
    ["stepSent", req.sentAt],
    ["stepAccepted", req.acceptedAt],
    ["stepDispatched", req.dispatchedAt],
    ["stepReceived", req.receivedAt],
  ];

  return (
    <>
      <div className="fixed inset-0 z-40 bg-ink/30" onClick={onClose} aria-hidden="true" />
      <aside role="dialog" aria-modal="true" aria-labelledby="drawer-id" className="fixed top-0 right-0 z-50 flex h-full w-full max-w-md flex-col justify-between gap-6 overflow-y-auto border-l border-outline bg-white p-6">
        <div className="flex flex-col gap-5">
          <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
            <div>
              <span className="text-[11px] font-semibold tracking-wide text-muted">{t("drawerLabel")}</span>
              <h2 id="drawer-id" className="font-mono text-[22px] tabular-nums">
                {reqId(req.id)}
              </h2>
            </div>
            <button onClick={onClose} aria-label={t("close")} className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line hover:bg-surface-low">
              <Icon name="close" />
            </button>
          </div>

          <dl className="grid gap-3">
            <div className="rounded-md bg-surface-low p-3">
              <dt className="text-[11px] font-semibold text-muted">{t("colHospital")}</dt>
              <dd className="mt-0.5 font-display font-semibold">{s?.name ?? req.requestingSiteId}</dd>
              <dd className="mt-0.5 text-xs text-muted">{s && `${regions[s.regionId]?.name} • ${s.department} • ${s.arrondissement} • ${s.healthDistrict}`}</dd>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-md border border-line p-3">
                <dt className="text-[11px] font-semibold text-muted">{t("requested")}</dt>
                <dd className="mt-0.5 font-display font-semibold text-plasma">
                  {req.units} × {req.group ? displayGroup(req.group) : "?"} {t(productKey[req.product])}
                </dd>
              </div>
              <div className="rounded-md border border-line p-3">
                <dt className="text-[11px] font-semibold text-muted">{t("fReason")}</dt>
                <dd className="mt-0.5 text-sm">{req.reason ? t(reasonKey[req.reason]) : "—"}</dd>
              </div>
            </div>
            <div className="rounded-md border border-line p-3">
              <dt className="text-[11px] font-semibold text-muted">{hub ? t("fulfilling") : t("recommendedHub")}</dt>
              <dd className="mt-0.5 font-mono text-[13px]">
                {hub ? hub.name : best ? `${best.site.name} • ${Math.round(best.km)} km • ${best.compatible} ${t("compatibleBags")}` : t("noSupplier")}
              </dd>
            </div>
          </dl>

          <ol className="flex flex-col gap-2">
            {steps.map(([k, at], i) => (
              <li key={k} className="flex items-center justify-between text-sm">
                <span className={at ? "font-medium" : "text-muted"}>
                  {i + 1}. {t(k)}
                </span>
                <span className="font-mono text-xs text-muted tabular-nums">
                  {at ? new Date(at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "—"}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
          <button onClick={onClose} className="rounded-md border border-line px-4 py-2 text-sm font-semibold hover:bg-surface-low">
            {t("close")}
          </button>
          {req.status === "open" && best && (
            <button
              onClick={() => {
                void sendRequest(req, best.siteId);
                onClose();
              }}
              className="rounded-md bg-plasma px-4 py-2 text-sm font-semibold text-white hover:bg-plasma-dark"
            >
              {t("routeFrom")} {best.site.city}
            </button>
          )}
        </div>
      </aside>
    </>
  );
}

function DemoLoader() {
  const { t } = useI18n();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = progress !== null && result === null && error === null;

  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-dashed border-line bg-white p-5">
      <div className="max-w-xl">
        <h2 className="text-base font-semibold">{t("demoTitle")}</h2>
        <p className="mt-1 text-sm text-muted">{t("demoBody")}</p>
        {result && <p className="mt-2 text-sm text-ok">{result}</p>}
        {error && <p className="mt-2 text-sm text-plasma">{error}</p>}
      </div>
      <button
        className="rounded-md border border-line bg-white px-4 py-2 text-sm font-semibold hover:bg-surface-low disabled:opacity-60"
        disabled={busy}
        onClick={async () => {
          setError(null);
          setResult(null);
          setProgress({ done: 0, total: 1 });
          try {
            const r = await loadDemoData((done, total) => setProgress({ done, total }));
            setResult(`${t("demoDone")}: ${r.sites} ${t("cSites")}, ${r.units} ${t("bagsShort")}`);
          } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
          }
        }}
      >
        {busy && progress ? `${t("demoLoading")} ${Math.round((progress.done / progress.total) * 100)}%` : t("demoLoad")}
      </button>
    </section>
  );
}
