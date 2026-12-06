import { useState } from "react";
import { useI18n, type StringKey } from "../lib/i18n";
import { useUnits } from "../lib/stock";
import { MARKERS, outcomeOf, recordTests, type Marker, type Results } from "../lib/testing";
import { displayGroup } from "../components/BloodGroupGrid";
import { BLOOD_GROUPS, DAY, type BloodGroup, type BloodUnit } from "../types/domain";

const markerLabel: Record<Marker, StringKey> = {
  hiv: "mHiv",
  hbv: "mHbv",
  hcv: "mHcv",
  syphilis: "mSyphilis",
};

// Regional centre lab: bags in quarantine wait here for grouping and screening results.
export function Tests({ siteId, uid }: { siteId: string; uid: string }) {
  const { t } = useI18n();
  const { data: units, loading, error } = useUnits(siteId, "quarantine");
  const [open, setOpen] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const queue = [...units].sort((a, b) => a.collectedAt - b.collectedAt); // oldest first

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight">{t("testsTitle")}</h1>
      <p className="mt-1 text-muted">
        <span className="font-semibold text-ink tabular-nums">{loading ? "…" : queue.length}</span> {t("inQuarantine")}
      </p>
      <p className="mt-1 max-w-prose text-sm text-muted">{t("testsHelp")}</p>
      {error && <p className="mt-3 text-plasma">{t("loadError")}: {error}</p>}

      {!loading && queue.length === 0 && (
        <p className="mt-6 rounded-md border border-dashed border-line p-6 text-muted">{t("queueEmpty")}</p>
      )}

      <ul className="mt-6 divide-y divide-line overflow-hidden rounded-md border border-line bg-white">
        {queue.map((u) => (
          <li key={u.id}>
            <button
              className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-paper"
              aria-expanded={open === u.id}
              onClick={() => setOpen(open === u.id ? null : u.id)}
            >
              <span>
                <span className="block font-medium tabular-nums">{u.barcode}</span>
                <span className="text-sm text-muted">
                  {t("collected")} {Math.max(0, Math.floor((Date.now() - u.collectedAt) / DAY))} {t("daysAgo")},{" "}
                  {u.group ? `${t("declared")} ${displayGroup(u.group)}` : t("groupUnknown")}
                </span>
              </span>
              <span className="shrink-0 text-sm font-medium text-plasma">{open === u.id ? t("close") : t("enterResults")}</span>
            </button>
            {open === u.id && (
              <ResultForm
                unit={u}
                onSaved={(released) => {
                  setOpen(null);
                  setToast(released ? t("releasedToast") : t("discardedReactiveToast"));
                  setTimeout(() => setToast(null), 3000);
                }}
                uid={uid}
              />
            )}
          </li>
        ))}
      </ul>

      {toast && (
        <div role="status" className="fixed inset-x-4 bottom-4 mx-auto max-w-sm rounded-md bg-ink px-4 py-3 text-center text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

function ResultForm({ unit, uid, onSaved }: { unit: BloodUnit; uid: string; onSaved: (released: boolean) => void }) {
  const { t } = useI18n();
  const [group, setGroup] = useState<BloodGroup | null>(unit.group);
  const [results, setResults] = useState<Partial<Results>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const outcome = outcomeOf(results);
  const complete = group !== null && MARKERS.every((m) => results[m]);

  return (
    <div className="space-y-5 border-t border-line bg-paper/60 px-4 py-5">
      <fieldset>
        <legend className="text-sm font-medium">{t("groupingResult")}</legend>
        <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-8">
          {BLOOD_GROUPS.map((g) => (
            <button
              type="button"
              key={g}
              aria-pressed={group === g}
              onClick={() => setGroup(g)}
              className={`rounded-md border py-2 font-semibold tabular-nums ${group === g ? "border-plasma bg-plasma-tint text-plasma-dark" : "border-line bg-white"}`}
            >
              {displayGroup(g)}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t("screening")}</legend>
        {MARKERS.map((m) => (
          <div key={m} className="flex items-center justify-between gap-4 rounded-md border border-line bg-white px-4 py-2.5">
            <span>{t(markerLabel[m])}</span>
            <div className="flex shrink-0 gap-1">
              {(["non_reactive", "reactive"] as const).map((r) => (
                <button
                  type="button"
                  key={r}
                  aria-pressed={results[m] === r}
                  onClick={() => setResults({ ...results, [m]: r })}
                  className={`rounded px-3 py-1.5 text-sm font-medium ${
                    results[m] === r ? (r === "reactive" ? "bg-plasma text-white" : "bg-ok text-white") : "text-muted hover:text-ink"
                  }`}
                >
                  {r === "reactive" ? t("reactive") : t("nonReactive")}
                </button>
              ))}
            </div>
          </div>
        ))}
      </fieldset>

      {complete && outcome && (
        <div
          role="status"
          className={`rounded-md border p-4 text-sm ${outcome === "release" ? "border-ok/30 bg-emerald-50" : "border-plasma/30 bg-plasma-tint"}`}
        >
          <p className={`font-semibold ${outcome === "release" ? "text-ok" : "text-plasma-dark"}`}>
            {outcome === "release" ? `${t("willRelease")} ${displayGroup(group!)}` : t("willDiscard")}
          </p>
          {outcome === "discard" && <p className="mt-1 text-ink">{t("discardNote")}</p>}
        </div>
      )}

      {error && <p className="text-sm text-plasma">{error}</p>}

      <button
        disabled={!complete || busy}
        className={`rounded-md px-5 py-3 font-semibold text-white disabled:opacity-50 ${outcome === "discard" ? "bg-plasma hover:bg-plasma-dark" : "bg-ok hover:bg-ok/90"}`}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            const r = await recordTests(unit, group!, results as Results, uid);
            r.done.catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
            onSaved(r.outcome === "release");
          } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {outcome === "discard" ? t("discardAndDefer") : t("releaseToStock")}
      </button>
    </div>
  );
}
