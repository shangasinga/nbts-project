import { useMemo, useState } from "react";
import { useI18n } from "../lib/i18n";
import { useAvailableUnits, useRegions, useSites } from "../lib/stock";
import { loadDemoData } from "../lib/demoData";
import { displayGroup } from "../components/BloodGroupGrid";
import { BLOOD_GROUPS, levelFor, type BloodGroup } from "../types/domain";

const SHORT_BELOW = 10;

// National administrator: live stock by region, plus the demo-data loader.
export function NationalHome() {
  const { t } = useI18n();
  const { data: units, loading, error } = useAvailableUnits(null);
  const sites = useSites();
  const regions = useRegions();

  const rows = useMemo(() => {
    const byRegion: Record<string, { total: number; groups: Partial<Record<BloodGroup, number>>; siteTotals: Record<string, number> }> = {};
    for (const id of Object.keys(regions)) byRegion[id] = { total: 0, groups: {}, siteTotals: {} };
    // Every site starts at 0 so a site with no bags still counts as short.
    for (const [id, s] of Object.entries(sites)) {
      const r = byRegion[s.regionId];
      if (r) r.siteTotals[id] = 0;
    }
    for (const u of units) {
      const r = (byRegion[u.regionId] ??= { total: 0, groups: {}, siteTotals: {} });
      r.total++;
      if (u.group) r.groups[u.group] = (r.groups[u.group] ?? 0) + 1;
      r.siteTotals[u.siteId] = (r.siteTotals[u.siteId] ?? 0) + 1;
    }
    return Object.entries(byRegion)
      .map(([id, r]) => ({
        id,
        name: regions[id]?.name ?? id,
        capital: regions[id]?.capital ?? "",
        total: r.total,
        groups: r.groups,
        short: Object.values(r.siteTotals).filter((n) => n < SHORT_BELOW).length,
      }))
      .sort((a, b) => b.total - a.total);
  }, [units, sites, regions]);

  const levelText: Record<string, string> = { available: "text-ink", low: "text-low font-semibold", none: "text-plasma font-semibold" };

  return (
    <div className="space-y-10">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight">{t("nationalTitle")}</h1>
        <p className="mt-1 text-muted">
          <span className="font-semibold text-ink tabular-nums">{loading ? "…" : units.length}</span> {t("bagsAvailable")}
        </p>
        {error && <p className="mt-2 text-plasma">{t("loadError")}: {error}</p>}

        {rows.length > 0 && (
          <div className="mt-5 overflow-x-auto rounded-md border border-line bg-white">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-line text-left text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">{t("region")}</th>
                  <th className="px-3 py-3 text-right font-medium">{t("total")}</th>
                  {BLOOD_GROUPS.map((g) => (
                    <th key={g} className="px-3 py-3 text-right font-medium tabular-nums">
                      {displayGroup(g)}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right font-medium">{t("shortSites")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <span className="font-medium">{r.name}</span>
                      <span className="ml-2 text-muted">{r.capital}</span>
                    </td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums">{r.total}</td>
                    {BLOOD_GROUPS.map((g) => {
                      const n = r.groups[g] ?? 0;
                      return (
                        <td key={g} className={`px-3 py-3 text-right tabular-nums ${levelText[levelFor(n)]}`}>
                          {n}
                        </td>
                      );
                    })}
                    <td className={`px-4 py-3 text-right tabular-nums ${r.short > 0 ? "font-semibold text-plasma" : "text-muted"}`}>
                      {r.short}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-muted">{t("shortHelp")}</p>
      </section>

      <DemoLoader />
    </div>
  );
}

function DemoLoader() {
  const { t } = useI18n();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = progress !== null && result === null && error === null;

  return (
    <section className="max-w-xl rounded-md border border-line bg-white p-5">
      <h2 className="font-semibold">{t("demoTitle")}</h2>
      <p className="mt-1 text-sm text-muted">{t("demoBody")}</p>
      <button
        className="mt-4 rounded-md bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:bg-ink/90 disabled:opacity-60"
        disabled={busy}
        onClick={async () => {
          setError(null);
          setResult(null);
          setProgress({ done: 0, total: 1 });
          try {
            const r = await loadDemoData((done, total) => setProgress({ done, total }));
            setResult(`${t("demoDone")}: ${r.sites} sites, ${r.units} ${t("bagsOf").toLowerCase()}`);
          } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
          }
        }}
      >
        {busy && progress ? `${t("demoLoading")} ${Math.round((progress.done / progress.total) * 100)}%` : t("demoLoad")}
      </button>
      {result && <p className="mt-3 text-sm text-ok">{result}</p>}
      {error && <p className="mt-3 text-sm text-plasma">{error}</p>}
    </section>
  );
}
