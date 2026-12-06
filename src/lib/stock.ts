import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, query, where, writeBatch, type QueryConstraint } from "firebase/firestore";
import { z } from "zod";
import { db } from "./firebase";
import { track } from "./syncQueue";
import { BloodUnit, Region, Site, type BloodGroup, type UnitStatus } from "../types/domain";

type Live<T> = { data: T; loading: boolean; error: string | null; fromCache: boolean };

// Live list of available bags: one site's, or the whole country's when siteId is null.
export const useAvailableUnits = (siteId: string | null) => useUnits(siteId, "available");

// Live list of bags in one status, for one site or the whole country.
export function useUnits(siteId: string | null, status: UnitStatus): Live<BloodUnit[]> {
  const [state, setState] = useState<Live<BloodUnit[]>>({ data: [], loading: true, error: null, fromCache: false });

  useEffect(() => {
    const constraints: QueryConstraint[] = [where("status", "==", status)];
    if (siteId) constraints.push(where("siteId", "==", siteId));
    return onSnapshot(
      query(collection(db, "units"), ...constraints),
      (snap) => {
        const data: BloodUnit[] = [];
        snap.forEach((d) => {
          const parsed = BloodUnit.safeParse(d.data());
          if (parsed.success) data.push({ ...parsed.data, id: d.id });
        });
        setState({ data, loading: false, error: null, fromCache: snap.metadata.fromCache });
      },
      (e) => setState((s) => ({ ...s, loading: false, error: e.message })),
    );
  }, [siteId, status]);

  return state;
}

function useCollection<T>(name: string, schema: z.ZodType<T>) {
  const [items, setItems] = useState<Record<string, T>>({});
  useEffect(
    () =>
      onSnapshot(collection(db, name), (snap) => {
        const next: Record<string, T> = {};
        snap.forEach((d) => {
          const p = schema.safeParse(d.data());
          if (p.success) next[d.id] = p.data;
        });
        setItems(next);
      }),
    [name, schema],
  );
  return items;
}

export const useSites = () => useCollection("sites", Site);
export const useRegions = () => useCollection("regions", Region);

export function countByGroup(units: BloodUnit[]) {
  const counts: Partial<Record<BloodGroup, number>> = {};
  for (const u of units) if (u.group) counts[u.group] = (counts[u.group] ?? 0) + 1;
  return counts;
}

// One status change = the unit update + an event in the audit trail, written together.
export function changeStatus(unit: BloodUnit, to: UnitStatus, by: string, reason?: string) {
  const at = Date.now();
  const batch = writeBatch(db);
  batch.update(doc(db, "units", unit.id), { status: to, updatedAt: at, updatedBy: by });
  batch.set(doc(collection(db, "events")), {
    unitId: unit.id,
    siteId: unit.siteId,
    from: unit.status,
    to,
    by,
    at,
    ...(reason ? { reason } : {}),
  });
  // Not awaited by the screen: offline, the change shows at once and syncs later.
  return track(batch.commit());
}
