import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useI18n, type StringKey } from "../lib/i18n";
import { useAvailableUnits, useSites } from "../lib/stock";
import {
  acceptRequest,
  cancelRequest,
  compatibleGroups,
  createRequest,
  dispatchRequest,
  rankSuppliers,
  receiveRequest,
  sendRequest,
  useRequest,
  useRequests,
  type NewRequest,
} from "../lib/requests";
import { displayGroup } from "../components/BloodGroupGrid";
import {
  ACCEPT_WITHIN_MIN,
  BLOOD_GROUPS,
  type BloodRequest,
  type Component,
  type RequestReason,
  type Urgency,
} from "../types/domain";

const primary = "rounded-md bg-plasma px-5 py-3 font-semibold text-white hover:bg-plasma-dark disabled:opacity-50";
const secondary = "rounded-md border border-line bg-white px-5 py-3 font-medium text-ink hover:bg-paper disabled:opacity-50";

const productKey: Record<Component, StringKey> = {
  whole_blood: "wholeBlood",
  red_cells: "redCells",
  plasma: "plasma",
  platelets: "platelets",
};
const urgencyKey: Record<Urgency, StringKey> = {
  life_threatening: "uLife",
  within_6h: "u6h",
  planned: "uPlanned",
};
const reasonKey: Record<RequestReason, StringKey> = {
  obstetric: "rsObstetric",
  trauma: "rsTrauma",
  anaemia: "rsAnaemia",
  surgery: "rsSurgery",
  other: "rsOther",
};
const statusKey: Record<BloodRequest["status"], StringKey> = {
  open: "stOpen",
  sent: "stSent",
  accepted: "stAccepted",
  dispatched: "stDispatched",
  received: "stReceived",
  cancelled: "stCancelled",
};

function useNow(everyMs = 30_000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

const minutes = (from: number, to: number) => Math.max(0, Math.round((to - from) / 60_000));
function duration(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h} h ${String(min % 60).padStart(2, "0")}`;
}
const isLate = (r: BloodRequest, now: number) =>
  !["accepted", "dispatched", "received", "cancelled"].includes(r.status) && minutes(r.createdAt, now) > ACCEPT_WITHIN_MIN[r.urgency];

function UrgencyBadge({ u }: { u: Urgency }) {
  const { t } = useI18n();
  const cls =
    u === "life_threatening" ? "bg-plasma text-white" : u === "within_6h" ? "bg-amber-100 text-amber-900" : "bg-paper text-muted";
  return <span className={`rounded px-2 py-0.5 text-xs font-semibold ${cls}`}>{t(urgencyKey[u])}</span>;
}

const what = (r: Pick<BloodRequest, "units" | "group" | "product">, t: (k: StringKey) => string) =>
  `${r.units} × ${r.group ? displayGroup(r.group) : t("groupUnknownShort")}, ${t(productKey[r.product]).toLowerCase()}`;

// ---------- List ----------
export function RequestsHome({ siteId }: { siteId: string }) {
  const { t } = useI18n();
  const sites = useSites();
  const now = useNow();
  const outgoing = useRequests("requestingSiteId", siteId);
  const incoming = useRequests("supplierSiteId", siteId);

  const active = (r: BloodRequest) => r.status !== "received" && r.status !== "cancelled";

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t("requestsTitle")}</h1>
        <Link to="/requests/new" className={primary}>
          {t("newRequest")}
        </Link>
      </div>

      <RequestList
        title={t("incoming")}
        empty={t("noIncoming")}
        items={incoming.items.filter(active)}
        other={(r) => sites[r.requestingSiteId]?.name ?? r.requestingSiteId}
        now={now}
        highlight
      />
      <RequestList
        title={t("outgoing")}
        empty={t("noOutgoing")}
        items={outgoing.items.filter(active)}
        other={(r) => (r.supplierSiteId ? sites[r.supplierSiteId]?.name ?? r.supplierSiteId : t("noSupplierYet"))}
        now={now}
      />
      <RequestList
        title={t("closedRequests")}
        empty={t("noClosed")}
        items={[...outgoing.items, ...incoming.items].filter((r) => !active(r)).slice(0, 10)}
        other={(r) => sites[r.requestingSiteId]?.name ?? r.requestingSiteId}
        now={now}
      />
    </div>
  );
}

function RequestList({
  title,
  empty,
  items,
  other,
  now,
  highlight = false,
}: {
  title: string;
  empty: string;
  items: BloodRequest[];
  other: (r: BloodRequest) => string;
  now: number;
  highlight?: boolean;
}) {
  const { t } = useI18n();
  return (
    <section>
      <h2 className="text-lg font-semibold">
        {title} <span className="font-normal text-muted tabular-nums">{items.length}</span>
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted">{empty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line overflow-hidden rounded-md border border-line bg-white">
          {items.map((r) => (
            <li key={r.id}>
              <Link
                to={`/requests/${r.id}`}
                className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-paper ${highlight && r.status === "sent" ? "bg-plasma-tint/40" : ""}`}
              >
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold tabular-nums">{what(r, t)}</span>
                    <UrgencyBadge u={r.urgency} />
                    {r.channel === "ussd" && <span className="rounded bg-ink px-2 py-0.5 text-xs font-semibold text-white">USSD</span>}
                  </span>
                  <span className="block truncate text-sm text-muted">{other(r)}</span>
                </span>
                <span className="text-right text-sm">
                  <span className="block font-medium">{t(statusKey[r.status])}</span>
                  <span className={`tabular-nums ${isLate(r, now) ? "font-semibold text-plasma" : "text-muted"}`}>
                    {duration(minutes(r.createdAt, r.receivedAt ?? now))}
                    {isLate(r, now) && ` · ${t("late")}`}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------- New request: six fields ----------
export function NewRequestForm({ siteId, uid }: { siteId: string; uid: string }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [f, setF] = useState<NewRequest>({
    group: "O+",
    product: "red_cells",
    units: 2,
    urgency: "life_threatening",
    patientRef: "",
    reason: null,
  });
  const [unknown, setUnknown] = useState(false);

  const chip = (on: boolean) =>
    `rounded-md border px-3 py-2.5 text-sm font-medium ${on ? "border-plasma bg-plasma-tint text-plasma-dark" : "border-line bg-white text-ink hover:border-plasma/50"}`;

  return (
    <form
      className="mx-auto max-w-2xl space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        const { id } = createRequest(siteId, uid, { ...f, group: unknown ? null : f.group, patientRef: f.patientRef.trim() });
        navigate(`/requests/${id}`);
      }}
    >
      <h1 className="text-2xl font-semibold tracking-tight">{t("newRequest")}</h1>

      <Row label={t("fGroup")}>
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-9">
          {BLOOD_GROUPS.map((g) => (
            <button type="button" key={g} className={`${chip(!unknown && f.group === g)} tabular-nums`} onClick={() => { setUnknown(false); setF({ ...f, group: g }); }}>
              {displayGroup(g)}
            </button>
          ))}
          <button type="button" className={chip(unknown)} onClick={() => setUnknown(true)}>
            {t("unknown")}
          </button>
        </div>
        {unknown && <p className="mt-2 text-sm text-muted">{t("unknownHelp")}</p>}
      </Row>

      <Row label={t("fProduct")}>
        <div className="flex flex-wrap gap-2">
          {(["red_cells", "whole_blood", "plasma", "platelets"] as const).map((p) => (
            <button type="button" key={p} className={chip(f.product === p)} onClick={() => setF({ ...f, product: p })}>
              {t(productKey[p])}
            </button>
          ))}
        </div>
      </Row>

      <Row label={t("fUnits")}>
        <div className="flex items-center gap-3">
          <button type="button" className={secondary} aria-label="−" onClick={() => setF({ ...f, units: Math.max(1, f.units - 1) })}>
            −
          </button>
          <span className="w-10 text-center text-2xl font-semibold tabular-nums">{f.units}</span>
          <button type="button" className={secondary} aria-label="+" onClick={() => setF({ ...f, units: Math.min(6, f.units + 1) })}>
            +
          </button>
        </div>
      </Row>

      <Row label={t("fUrgency")}>
        <div className="flex flex-wrap gap-2">
          {(["life_threatening", "within_6h", "planned"] as const).map((u) => (
            <button type="button" key={u} className={chip(f.urgency === u)} onClick={() => setF({ ...f, urgency: u })}>
              {t(urgencyKey[u])}
            </button>
          ))}
        </div>
      </Row>

      <Row label={t("fPatientRef")}>
        <input
          className="w-full rounded-md border border-line bg-white px-3.5 py-2.5 focus:border-plasma focus:outline-none focus:ring-2 focus:ring-plasma/20"
          placeholder={t("fPatientRefHint")}
          value={f.patientRef}
          onChange={(e) => setF({ ...f, patientRef: e.target.value })}
          required
        />
        <p className="mt-1.5 text-xs text-muted">{t("fPatientRefHelp")}</p>
      </Row>

      <Row label={`${t("fReason")} (${t("optional")})`}>
        <div className="flex flex-wrap gap-2">
          {(["obstetric", "trauma", "anaemia", "surgery", "other"] as const).map((r) => (
            <button type="button" key={r} className={chip(f.reason === r)} onClick={() => setF({ ...f, reason: f.reason === r ? null : r })}>
              {t(reasonKey[r])}
            </button>
          ))}
        </div>
      </Row>

      <div className="flex gap-3">
        <Link to="/requests" className={secondary}>
          {t("cancel")}
        </Link>
        <button className={primary} disabled={f.patientRef.trim().length < 2}>
          {t("findBlood")}
        </button>
      </div>
    </form>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      {children}
    </fieldset>
  );
}

// ---------- Detail: the tracked journey ----------
export function RequestDetail({ siteId, uid }: { siteId: string; uid: string }) {
  const { id = "" } = useParams();
  const { t } = useI18n();
  const req = useRequest(id);
  const sites = useSites();
  const { data: available } = useAvailableUnits(null);
  const now = useNow(15_000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const candidates = useMemo(() => (req ? rankSuppliers(req, sites, available) : []), [req, sites, available]);

  if (req === undefined) return <p className="text-muted">…</p>;
  if (req === null) return <p className="text-muted">{t("requestNotFound")}</p>;

  const mine = req.requestingSiteId === siteId;
  const supplying = req.supplierSiteId === siteId;
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const fire = (p: Promise<unknown>) => p.catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));

  const steps: { key: StringKey; at: number | null }[] = [
    { key: "stepRaised", at: req.createdAt },
    { key: "stepSent", at: req.sentAt },
    { key: "stepAccepted", at: req.acceptedAt },
    { key: "stepDispatched", at: req.dispatchedAt },
    { key: "stepReceived", at: req.receivedAt },
  ];
  const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <Link to="/requests" className="text-sm text-muted hover:text-ink">
          ← {t("requestsTitle")}
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight tabular-nums">{what(req, t)}</h1>
          <UrgencyBadge u={req.urgency} />
        </div>
        <p className="mt-1 text-muted">
          {sites[req.requestingSiteId]?.name ?? req.requestingSiteId}, {t("patient")} {req.patientRef}
          {req.reason && `, ${t(reasonKey[req.reason]).toLowerCase()}`}
        </p>
        <p className={`mt-2 text-lg font-semibold tabular-nums ${isLate(req, now) ? "text-plasma" : "text-ink"}`}>
          {t(statusKey[req.status])}, {duration(minutes(req.createdAt, req.receivedAt ?? now))}
          {isLate(req, now) && ` · ${t("lateHelp")} ${ACCEPT_WITHIN_MIN[req.urgency]} min`}
        </p>
        {!req.group && <p className="mt-1 text-sm text-muted">{t("unknownHelp")}</p>}
      </div>

      {/* Every step time-stamped: this is the clock NBTS sees. */}
      <ol className="grid grid-cols-5 gap-2 text-sm">
        {steps.map((s, i) => (
          <li key={s.key} className={`border-t-2 pt-2 ${s.at ? "border-plasma" : "border-line text-muted"}`}>
            <span className="block font-medium">
              {i + 1}. {t(s.key)}
            </span>
            <span className="tabular-nums text-muted">{s.at ? time(s.at) : "—"}</span>
          </li>
        ))}
      </ol>

      {error && <p className="rounded-md bg-plasma-tint p-3 text-sm text-plasma-dark">{error}</p>}

      {/* Requesting hospital: choose a supplier */}
      {mine && req.status === "open" && (
        <section>
          <h2 className="text-lg font-semibold">{t("whoHasIt")}</h2>
          <p className="text-sm text-muted">
            {t("compatibleShown")} {compatibleGroups(req.group).map(displayGroup).join(", ")}
          </p>
          {candidates.length === 0 ? (
            <p className="mt-3 rounded-md border border-dashed border-line p-4 text-muted">{t("noSupplier")}</p>
          ) : (
            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-md border border-line bg-white">
              {candidates.slice(0, 6).map((c, i) => (
                <li key={c.siteId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <span>
                    <span className="block font-medium">{c.site.name}</span>
                    <span className="text-sm text-muted tabular-nums">
                      {Math.round(c.km)} km, {c.site.arrondissement}, {c.compatible} {t("compatibleBags")}
                      {req.group && c.exact > 0 && ` (${c.exact} ${displayGroup(req.group)})`}
                      {c.compatible < req.units && ` · ${t("partial")}`}
                    </span>
                  </span>
                  <button
                    className={i === 0 ? primary : secondary}
                    disabled={busy}
                    onClick={() => fire(sendRequest(req, c.siteId))}
                  >
                    {t("sendHere")}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Supplier: accept, then dispatch */}
      {supplying && req.status === "sent" && (
        <ActionCard text={t("acceptHelp")}>
          <button className={primary} disabled={busy} onClick={() => run(async () => fire((await acceptRequest(req, uid)).done))}>
            {t("acceptReserve")}
          </button>
        </ActionCard>
      )}
      {supplying && req.status === "accepted" && (
        <ActionCard text={`${t("dispatchHelp")} ${req.unitIds.join(", ")}`}>
          <button className={primary} disabled={busy} onClick={() => fire(dispatchRequest(req, uid))}>
            {t("dispatch")}
          </button>
        </ActionCard>
      )}

      {/* Requesting hospital: receive */}
      {mine && req.status === "dispatched" && (
        <ActionCard text={`${t("receiveHelp")} ${req.unitIds.join(", ")}`}>
          <button className={primary} disabled={busy} onClick={() => fire(receiveRequest(req, sites, uid))}>
            {t("receive")}
          </button>
        </ActionCard>
      )}

      {req.status === "sent" && !supplying && (
        <p className="text-muted">
          {t("waitingFor")} {sites[req.supplierSiteId ?? ""]?.name}
          {sites[req.supplierSiteId ?? ""]?.phone && `, ${sites[req.supplierSiteId ?? ""]?.phone}`}
        </p>
      )}

      {mine && ["open", "sent", "accepted"].includes(req.status) && (
        <button className="text-sm font-medium text-muted underline hover:text-ink" disabled={busy} onClick={() => fire(cancelRequest(req, uid))}>
          {t("cancelRequest")}
        </button>
      )}
    </div>
  );
}

function ActionCard({ text, children }: { text: string; children: ReactNode }) {
  return (
    <section className="rounded-md border border-line bg-white p-5">
      <p className="mb-4 text-ink">{text}</p>
      {children}
    </section>
  );
}

