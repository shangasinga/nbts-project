import { useMemo, useState } from "react";
import { useI18n } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { changeStatus, countByGroup, useAvailableUnits, useSites } from "../lib/stock";
import { BloodGroupGrid, displayGroup } from "../components/BloodGroupGrid";
import { DAY, type BloodGroup, type BloodUnit } from "../types/domain";

// Lab technician / regional staff: the site's live stock, by blood group.
// Issue a bag in 2 taps (group, Issue); discard in 3 (group, Discard, reason).
export function LabStock({ siteId, uid }: { siteId: string; uid: string }) {
  const { t } = useI18n();
  const { data: units, loading, error } = useAvailableUnits(siteId);
  const sites = useSites();
  const [selected, setSelected] = useState<BloodGroup | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const counts = useMemo(() => countByGroup(units), [units]);
  const now = Date.now();
  const expiringSoon = units.filter((u) => u.expiresAt - now < 7 * DAY).length;
  const bags = units
    .filter((u) => u.group === selected)
    .sort((a, b) => a.expiresAt - b.expiresAt); // oldest first: use before it expires

  const say = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  if (error) return <p className="text-plasma">{t("loadError")}: {error}</p>;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight">{sites[siteId]?.name ?? siteId}</h1>
        <p className="mt-1 text-muted">
          <span className="font-semibold text-ink tabular-nums">{loading ? "…" : units.length}</span> {t("bagsAvailable")}
          {expiringSoon > 0 && (
            <>
              {", "}
              <span className="font-medium text-low">
                {expiringSoon} {t("expiringSoon").toLowerCase()}
              </span>
            </>
          )}
        </p>

        <div className="mt-5">
          <BloodGroupGrid counts={loading ? undefined : counts} selected={selected} onSelect={setSelected} />
        </div>
        {!loading && units.length === 0 && <p className="mt-4 text-sm text-muted">{t("noStockYet")}</p>}
      </section>

      <section aria-live="polite">
        {!selected ? (
          <p className="rounded-md border border-dashed border-line p-6 text-muted lg:mt-16">{t("pickGroup")}</p>
        ) : (
          <>
            <h2 className="text-lg font-semibold lg:mt-12">
              {t("bagsOf")} {displayGroup(selected)}
              <span className="ml-2 font-normal text-muted tabular-nums">{bags.length}</span>
            </h2>
            {bags.length === 0 ? (
              <p className="mt-3 text-muted">{t("noBags")}</p>
            ) : (
              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-md border border-line bg-white">
                {bags.map((u) => (
                  <BagRow
                    key={u.id}
                    unit={u}
                    now={now}
                    onIssue={() => {
                      void changeStatus(u, "issued", uid);
                      say(t("issuedToast"));
                    }}
                    onDiscard={(reason) => {
                      void changeStatus(u, "discarded", uid, reason);
                      say(t("discardedToast"));
                    }}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      {toast && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-4 mx-auto max-w-sm rounded-md bg-ink px-4 py-3 text-center text-sm font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

function BagRow({
  unit,
  now,
  onIssue,
  onDiscard,
}: {
  unit: BloodUnit;
  now: number;
  onIssue: () => void;
  onDiscard: (reason: string) => void;
}) {
  const { t } = useI18n();
  const [asking, setAsking] = useState(false);
  const daysLeft = Math.floor((unit.expiresAt - now) / DAY);
  const urgent = daysLeft < 7;

  return (
    <li className="px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium tabular-nums">{unit.barcode}</p>
          <p className="text-sm text-muted">
            {unit.component === "whole_blood" ? t("wholeBlood") : t("redCells")},{" "}
            <span className={urgent ? "font-medium text-low" : ""}>
              {daysLeft < 0 ? t("expired") : `${t("expiresIn")} ${daysLeft} ${t("days")}`}
            </span>
          </p>
        </div>
        {!asking && (
          <div className="flex shrink-0 gap-2">
            <button
              className="rounded-md border border-line px-3 py-2 text-sm font-medium text-muted hover:text-ink"
              onClick={() => setAsking(true)}
            >
              {t("discard")}
            </button>
            <button
              className="rounded-md bg-plasma px-4 py-2 text-sm font-semibold text-white hover:bg-plasma-dark"
              onClick={onIssue}
            >
              {t("issue")}
            </button>
          </div>
        )}
      </div>

      {asking && (
        <div className="mt-3">
          <p className="text-sm font-medium">{t("discardWhy")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(["reasonExpired", "reasonDamaged", "reasonColdChain"] as const).map((k) => (
              <button
                key={k}
                className="rounded-md border border-plasma/30 bg-plasma-tint px-3 py-2 text-sm font-medium text-plasma-dark"
                onClick={() => onDiscard(k.replace("reason", "").toLowerCase())}
              >
                {t(k)}
              </button>
            ))}
            <button className="px-3 py-2 text-sm text-muted hover:text-ink" onClick={() => setAsking(false)}>
              {t("cancel")}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
