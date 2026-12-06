import { z } from "zod";

// Entities from the pre-build pack, section 3 (data model).
// Dates are stored as milliseconds since epoch to keep them simple to sort and compare.

export const BLOOD_GROUPS = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"] as const;
export const BloodGroup = z.enum(BLOOD_GROUPS);
export type BloodGroup = z.infer<typeof BloodGroup>;

export const Component = z.enum(["whole_blood", "red_cells", "plasma", "platelets"]);
export type Component = z.infer<typeof Component>;

export const UnitStatus = z.enum([
  "collected",
  "quarantine",
  "available",
  "reserved",
  "issued",
  "transfused",
  "discarded",
]);
export type UnitStatus = z.infer<typeof UnitStatus>;

export const Region = z.object({
  name: z.string(),
  capital: z.string(),
});
export type Region = z.infer<typeof Region>;

export const SiteType = z.enum(["national_centre", "regional_centre", "hospital"]);
export const Site = z.object({
  name: z.string(),
  type: SiteType,
  regionId: z.string(),
  city: z.string(),
  lat: z.number(),
  lng: z.number(),
});
export type Site = z.infer<typeof Site>;

export const BloodUnit = z.object({
  barcode: z.string(),
  group: BloodGroup.nullable(), // null until grouping is confirmed by the lab (slice 5)
  component: Component,
  status: UnitStatus,
  siteId: z.string(),
  regionId: z.string(),
  collectedAt: z.number(),
  expiresAt: z.number(),
  updatedAt: z.number(),
  updatedBy: z.string().optional(),
  donationId: z.string().optional(),
});
export type BloodUnit = z.infer<typeof BloodUnit> & { id: string };

// Append-only history of every status change (audit trail, later the offline sync record).
export const StatusEvent = z.object({
  unitId: z.string(),
  siteId: z.string(),
  from: UnitStatus,
  to: UnitStatus,
  reason: z.string().optional(),
  by: z.string(),
  at: z.number(),
});
export type StatusEvent = z.infer<typeof StatusEvent>;

// Stock level shown to people: thresholds are a demo assumption, to agree with NBTS.
export type Level = "available" | "low" | "none" | "unknown";
export const LOW_THRESHOLD = 3;
export const levelFor = (count: number | undefined): Level =>
  count === undefined ? "unknown" : count === 0 ? "none" : count <= LOW_THRESHOLD ? "low" : "available";

export const DAY = 86_400_000;

// National donor registry: one record per person, shared by every site.
export const Sex = z.enum(["F", "M"]);
export const Donor = z.object({
  code: z.string(), // printed on the donor card
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  sex: Sex,
  dateOfBirth: z.string(), // YYYY-MM-DD
  phone: z.string(), // +237XXXXXXXXX
  group: BloodGroup.nullable(),
  lastDonationAt: z.number().nullable(),
  deferredUntil: z.number().nullable(),
  deferralReason: z.string().nullable(),
  donations: z.number(),
  createdAt: z.number(),
  createdBy: z.string(),
  siteId: z.string(), // where the donor was registered
});
export type Donor = z.infer<typeof Donor> & { id: string };

export const Donation = z.object({
  donorId: z.string(),
  siteId: z.string(),
  at: z.number(),
  weightKg: z.number(),
  hb: z.number(),
  answers: z.record(z.boolean()),
  eligible: z.boolean(),
  reasons: z.array(z.string()),
  unitId: z.string().nullable(),
  volumeMl: z.number().nullable(),
  by: z.string(),
});
export type Donation = z.infer<typeof Donation>;
