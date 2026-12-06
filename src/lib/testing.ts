import { collection, doc, getDoc, writeBatch } from "firebase/firestore";
import { db } from "./firebase";
import { track } from "./syncQueue";
import type { BloodGroup, BloodUnit } from "../types/domain";

// Screening markers: the WHO minimum for every donation. Grouping (ABO/RhD) is entered separately.
export const MARKERS = ["hiv", "hbv", "hcv", "syphilis"] as const;
export type Marker = (typeof MARKERS)[number];
export type Result = "non_reactive" | "reactive";
export type Results = Record<Marker, Result>;

// A reactive donor is deferred until confirmatory testing clears them.
// Far-future date = "indefinite" in the registry.
export const INDEFINITE = Date.UTC(9999, 11, 31);

export const outcomeOf = (results: Partial<Results>) =>
  MARKERS.every((m) => results[m] === "non_reactive") ? "release" : MARKERS.some((m) => results[m] === "reactive") ? "discard" : null;

// One batch: test record + bag released or discarded + event + donor update.
export async function recordTests(unit: BloodUnit, group: BloodGroup, results: Results, by: string) {
  const outcome = outcomeOf(results);
  if (!outcome) throw new Error("All four markers need a result.");
  const now = Date.now();

  // Find the donor behind this bag (bags from the demo data have no donation record).
  let donorId: string | null = null;
  if (unit.donationId) {
    const donation = await getDoc(doc(db, "donations", unit.donationId));
    donorId = (donation.data()?.donorId as string | undefined) ?? null;
  }

  const batch = writeBatch(db);
  batch.set(doc(collection(db, "testResults")), {
    unitId: unit.id,
    siteId: unit.siteId,
    donorId,
    group,
    results,
    outcome,
    by,
    at: now,
  });

  const to = outcome === "release" ? "available" : "discarded";
  batch.update(doc(db, "units", unit.id), { status: to, group, updatedAt: now, updatedBy: by });
  batch.set(doc(collection(db, "events")), {
    unitId: unit.id,
    siteId: unit.siteId,
    from: "quarantine",
    to,
    by,
    at: now,
    ...(outcome === "discard" ? { reason: "reactive_test" } : {}),
  });

  if (donorId) {
    batch.update(
      doc(db, "donors", donorId),
      outcome === "release" ? { group } : { group, deferredUntil: INDEFINITE, deferralReason: "reactive_test" },
    );
  }

  return { outcome, done: track(batch.commit()) };
}
