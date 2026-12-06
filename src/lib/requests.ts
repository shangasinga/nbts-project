import { useEffect, useState } from "react";
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  where,
  writeBatch,
  type DocumentReference,
} from "firebase/firestore";
import { db } from "./firebase";
import { track } from "./syncQueue";
import {
  BloodRequest,
  BloodUnit,
  type BloodGroup,
  type Component,
  type RequestReason,
  type Site,
  type Urgency,
} from "../types/domain";

// ---------- Matching ----------
// Red-cell compatibility: which donor groups a recipient can receive.
// ILLUSTRATIVE ONLY; the clinical rules are set by NBTS.
const RBC_COMPATIBLE: Record<BloodGroup, BloodGroup[]> = {
  "O-": ["O-"],
  "O+": ["O+", "O-"],
  "A-": ["A-", "O-"],
  "A+": ["A+", "A-", "O+", "O-"],
  "B-": ["B-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"],
  "AB-": ["AB-", "A-", "B-", "O-"],
  "AB+": ["AB+", "AB-", "A+", "A-", "B+", "B-", "O+", "O-"],
};

/** Groups that can be sent, exact group first. Unknown group → O− only. */
export const compatibleGroups = (group: BloodGroup | null): BloodGroup[] => (group ? RBC_COMPATIBLE[group] : ["O-"]);

/** Whole blood and red cells are interchangeable for this demo; plasma and platelets are not. */
const productMatches = (want: Component, have: Component) =>
  want === have || (want !== "plasma" && want !== "platelets" && (have === "whole_blood" || have === "red_cells"));

export function distanceKm(a: Pick<Site, "lat" | "lng">, b: Pick<Site, "lat" | "lng">) {
  const r = (d: number) => (d * Math.PI) / 180;
  const dLat = r(b.lat - a.lat);
  const dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export type Candidate = { siteId: string; site: Site; km: number; exact: number; compatible: number };

/** Sites that can meet the request, nearest first; sites that cover all units come before partial ones. */
export function rankSuppliers(
  req: Pick<BloodRequest, "requestingSiteId" | "group" | "product" | "units">,
  sites: Record<string, Site>,
  available: BloodUnit[],
): Candidate[] {
  const from = sites[req.requestingSiteId];
  if (!from) return [];
  const groups = compatibleGroups(req.group);
  const bySite = new Map<string, { exact: number; compatible: number }>();
  for (const u of available) {
    if (u.siteId === req.requestingSiteId || !u.group || !groups.includes(u.group)) continue;
    if (!productMatches(req.product, u.component)) continue;
    const c = bySite.get(u.siteId) ?? { exact: 0, compatible: 0 };
    c.compatible++;
    if (u.group === req.group) c.exact++;
    bySite.set(u.siteId, c);
  }
  return [...bySite.entries()]
    .filter(([id]) => sites[id])
    .map(([siteId, c]) => ({ siteId, site: sites[siteId], km: distanceKm(from, sites[siteId]), ...c }))
    .sort((a, b) => Number(b.compatible >= req.units) - Number(a.compatible >= req.units) || a.km - b.km);
}

// ---------- Live lists ----------
export function useRequests(field: "requestingSiteId" | "supplierSiteId" | null, siteId: string | null) {
  const [items, setItems] = useState<BloodRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const q = field && siteId ? query(collection(db, "requests"), where(field, "==", siteId)) : collection(db, "requests");
    return onSnapshot(
      q,
      (snap) => {
        const out: BloodRequest[] = [];
        snap.forEach((d) => {
          const p = BloodRequest.safeParse(d.data());
          if (p.success) out.push({ ...p.data, id: d.id });
        });
        setItems(out.sort((a, b) => b.createdAt - a.createdAt));
        setLoading(false);
      },
      (e) => {
        setError(e.message);
        setLoading(false);
      },
    );
  }, [field, siteId]);
  return { items, loading, error };
}

export function useRequest(id: string) {
  const [item, setItem] = useState<BloodRequest | null | undefined>(undefined);
  useEffect(
    () =>
      onSnapshot(
        doc(db, "requests", id),
        (d) => {
          const p = BloodRequest.safeParse(d.data());
          setItem(p.success ? { ...p.data, id: d.id } : null);
        },
        () => setItem(null),
      ),
    [id],
  );
  return item;
}

// ---------- Steps ----------
const event = (batch: ReturnType<typeof writeBatch>, unitId: string, siteId: string, from: string, to: string, by: string, requestId: string) =>
  batch.set(doc(collection(db, "events")), { unitId, siteId, from, to, by, at: Date.now(), reason: `request:${requestId}` });

export type NewRequest = {
  group: BloodGroup | null;
  product: Component;
  units: number;
  urgency: Urgency;
  patientRef: string;
  reason: RequestReason | null;
};

/** Step 1: the hospital records the need. */
export function createRequest(siteId: string, by: string, r: NewRequest, channel: "app" | "ussd" = "app") {
  const ref = doc(collection(db, "requests"));
  const value: Omit<BloodRequest, "id"> = {
    ...r,
    requestingSiteId: siteId,
    status: "open",
    channel,
    supplierSiteId: null,
    unitIds: [],
    createdBy: by,
    createdAt: Date.now(),
    sentAt: null,
    acceptedAt: null,
    dispatchedAt: null,
    receivedAt: null,
  };
  const batch = writeBatch(db);
  batch.set(ref, value);
  return { id: ref.id, done: track(batch.commit()) };
}

/** Step 2: the hospital sends it to the chosen supplier. */
export function sendRequest(req: BloodRequest, supplierSiteId: string) {
  const batch = writeBatch(db);
  batch.update(doc(db, "requests", req.id), { supplierSiteId, status: "sent", sentAt: Date.now() });
  return track(batch.commit());
}

/** Step 3: the supplier accepts; the oldest compatible bags (first expiry, first out) are reserved. */
export async function acceptRequest(req: BloodRequest, by: string) {
  if (!req.supplierSiteId) throw new Error("No supplier on this request.");
  const snap = await getDocs(
    query(collection(db, "units"), where("siteId", "==", req.supplierSiteId), where("status", "==", "available")),
  );
  const groups = compatibleGroups(req.group);
  const pool: BloodUnit[] = [];
  snap.forEach((d) => {
    const p = BloodUnit.safeParse(d.data());
    if (p.success && p.data.group && groups.includes(p.data.group) && productMatches(req.product, p.data.component)) {
      pool.push({ ...p.data, id: d.id });
    }
  });
  // Exact group first, then first expiry.
  pool.sort((a, b) => Number(b.group === req.group) - Number(a.group === req.group) || a.expiresAt - b.expiresAt);
  const chosen = pool.slice(0, req.units);
  if (chosen.length === 0) throw new Error("No compatible bags left at this site.");

  const now = Date.now();
  const batch = writeBatch(db);
  for (const u of chosen) {
    batch.update(doc(db, "units", u.id), { status: "reserved", requestId: req.id, updatedAt: now, updatedBy: by });
    event(batch, u.id, u.siteId, "available", "reserved", by, req.id);
  }
  batch.update(doc(db, "requests", req.id), { status: "accepted", acceptedAt: now, unitIds: chosen.map((u) => u.id) });
  return { reserved: chosen.length, done: track(batch.commit()) };
}

/** Step 4: the supplier sends the bags. */
export function dispatchRequest(req: BloodRequest, by: string) {
  const now = Date.now();
  const batch = writeBatch(db);
  for (const id of req.unitIds) {
    batch.update(doc(db, "units", id), { status: "in_transit", updatedAt: now, updatedBy: by });
    event(batch, id, req.supplierSiteId!, "reserved", "in_transit", by, req.id);
  }
  batch.update(doc(db, "requests", req.id), { status: "dispatched", dispatchedAt: now });
  return track(batch.commit());
}

/** Step 5: the hospital scans the bags in; they join its stock. */
export function receiveRequest(req: BloodRequest, sites: Record<string, Site>, by: string) {
  const now = Date.now();
  const to = sites[req.requestingSiteId];
  const batch = writeBatch(db);
  for (const id of req.unitIds) {
    batch.update(doc(db, "units", id) as DocumentReference, {
      status: "available",
      siteId: req.requestingSiteId,
      regionId: to?.regionId ?? req.requestingSiteId.slice(0, 2),
      updatedAt: now,
      updatedBy: by,
    });
    event(batch, id, req.requestingSiteId, "in_transit", "available", by, req.id);
  }
  batch.update(doc(db, "requests", req.id), { status: "received", receivedAt: now });
  return track(batch.commit());
}

/** The requesting hospital can cancel before the bags leave. Reserved bags go back to stock. */
export function cancelRequest(req: BloodRequest, by: string) {
  const now = Date.now();
  const batch = writeBatch(db);
  if (req.status === "accepted") {
    for (const id of req.unitIds) {
      batch.update(doc(db, "units", id), { status: "available", updatedAt: now, updatedBy: by });
      event(batch, id, req.requestingSiteId, "reserved", "available", by, req.id);
    }
  }
  batch.update(doc(db, "requests", req.id), { status: "cancelled" });
  return track(batch.commit());
}
