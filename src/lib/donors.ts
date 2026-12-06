import { collection, doc, getDocs, limit, query, where, writeBatch } from "firebase/firestore";
import { db } from "./firebase";
import { track } from "./syncQueue";
import { DAY, Donor, type BloodGroup } from "../types/domain";

// ---------- Eligibility ----------
// DEMO RULES, based on common WHO guidance. Replace with NBTS's own criteria before any real use.
export const RULES = {
  minAge: 18,
  maxAge: 60,
  minWeightKg: 50,
  minHb: { F: 12.5, M: 13.0 }, // g/dL
  minDaysBetween: { F: 112, M: 84 }, // 16 weeks women, 12 weeks men
  shortDeferralDays: 14, // for a failed check that can change soon (feeling unwell, low Hb)
};

export type Answers = { feelsWell: boolean; recentIllness: boolean; pregnantOrBreastfeeding: boolean };
export type Reason = "age" | "weight" | "hb" | "interval" | "unwell" | "illness" | "pregnancy" | "deferred";

export function ageOn(dateOfBirth: string, at: number) {
  const dob = new Date(dateOfBirth + "T00:00:00");
  const now = new Date(at);
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
  return age;
}

export function checkEligibility(
  donor: Pick<Donor, "sex" | "dateOfBirth" | "lastDonationAt" | "deferredUntil">,
  weightKg: number,
  hb: number,
  answers: Answers,
  now = Date.now(),
) {
  const reasons: Reason[] = [];
  let until = now; // date the donor can come back

  if (donor.deferredUntil && donor.deferredUntil > now) {
    reasons.push("deferred");
    until = Math.max(until, donor.deferredUntil);
  }
  const age = ageOn(donor.dateOfBirth, now);
  if (age < RULES.minAge || age > RULES.maxAge) reasons.push("age");
  if (weightKg < RULES.minWeightKg) reasons.push("weight");
  if (hb < RULES.minHb[donor.sex]) {
    reasons.push("hb");
    until = Math.max(until, now + RULES.shortDeferralDays * DAY);
  }
  if (donor.lastDonationAt) {
    const next = donor.lastDonationAt + RULES.minDaysBetween[donor.sex] * DAY;
    if (next > now) {
      reasons.push("interval");
      until = Math.max(until, next);
    }
  }
  if (!answers.feelsWell) {
    reasons.push("unwell");
    until = Math.max(until, now + RULES.shortDeferralDays * DAY);
  }
  if (answers.recentIllness) {
    reasons.push("illness");
    until = Math.max(until, now + RULES.shortDeferralDays * DAY);
  }
  if (donor.sex === "F" && answers.pregnantOrBreastfeeding) reasons.push("pregnancy");

  return { eligible: reasons.length === 0, reasons, until: until > now ? until : null, age };
}

// ---------- Registry ----------
export const normalisePhone = (input: string) => "+237" + input.replace(/\D/g, "").slice(-9);

export async function findDonors(input: string): Promise<Donor[]> {
  const raw = input.trim();
  const q = /^D-/i.test(raw)
    ? query(collection(db, "donors"), where("code", "==", raw.toUpperCase()), limit(5))
    : query(collection(db, "donors"), where("phone", "==", normalisePhone(raw)), limit(5));
  const snap = await getDocs(q);
  const out: Donor[] = [];
  snap.forEach((d) => {
    const p = Donor.safeParse(d.data());
    if (p.success) out.push({ ...p.data, id: d.id });
  });
  return out;
}

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const newDonorCode = () =>
  "D-" + Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");

export type NewDonor = Pick<Donor, "firstName" | "lastName" | "sex" | "dateOfBirth" | "phone"> & {
  group: BloodGroup | null;
};

// ---------- Recording ----------
// One batch: donor (created or updated) + donation + bag in quarantine + event.
// Works offline: the batch is queued on the device and sent later.
export function recordVisit(args: {
  donor: Donor | null; // null = new donor
  newDonor?: NewDonor;
  siteId: string;
  regionId: string;
  by: string;
  weightKg: number;
  hb: number;
  answers: Answers;
  result: ReturnType<typeof checkEligibility>;
  barcode: string | null; // null when not eligible
}) {
  const now = Date.now();
  const batch = writeBatch(db);
  const donorRef = args.donor ? doc(db, "donors", args.donor.id) : doc(collection(db, "donors"));
  const donationRef = doc(collection(db, "donations"));
  const collected = args.result.eligible && args.barcode;

  if (!args.donor && args.newDonor) {
    batch.set(donorRef, {
      ...args.newDonor,
      code: newDonorCode(),
      lastDonationAt: collected ? now : null,
      deferredUntil: args.result.until,
      deferralReason: args.result.eligible ? null : args.result.reasons.join(","),
      donations: collected ? 1 : 0,
      createdAt: now,
      createdBy: args.by,
      siteId: args.siteId,
    });
  } else if (args.donor) {
    batch.update(
      donorRef,
      collected
        ? { lastDonationAt: now, donations: args.donor.donations + 1, deferredUntil: null, deferralReason: null }
        : { deferredUntil: args.result.until, deferralReason: args.result.reasons.join(",") },
    );
  }

  batch.set(donationRef, {
    donorId: donorRef.id,
    siteId: args.siteId,
    at: now,
    weightKg: args.weightKg,
    hb: args.hb,
    answers: args.answers,
    eligible: args.result.eligible,
    reasons: args.result.reasons,
    unitId: collected ? args.barcode : null,
    volumeMl: collected ? 450 : null,
    by: args.by,
  });

  if (collected && args.barcode) {
    batch.set(doc(db, "units", args.barcode), {
      barcode: args.barcode,
      group: args.donor?.group ?? args.newDonor?.group ?? null, // confirmed by the lab in slice 5
      component: "whole_blood",
      status: "quarantine",
      siteId: args.siteId,
      regionId: args.regionId,
      collectedAt: now,
      expiresAt: now + 35 * DAY,
      updatedAt: now,
      updatedBy: args.by,
      donationId: donationRef.id,
    });
    batch.set(doc(collection(db, "events")), {
      unitId: args.barcode,
      siteId: args.siteId,
      from: "collected",
      to: "quarantine",
      by: args.by,
      at: now,
    });
  }

  return { done: track(batch.commit()), donorId: donorRef.id };
}

export const newBarcode = (siteId: string) =>
  `${siteId}-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${String(Math.floor(Math.random() * 10000)).padStart(4, "0")}`;
