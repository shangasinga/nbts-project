/**
 * MVP data model (spec §4). One Firestore collection per entity unless noted.
 * Terminology and fields are provisional until reviewed with NBTS (spec §10).
 *
 * TASK (phase 2 start): add `region` to InventoryRecord, add StockLine and
 * stockLineId, rename Allocation.sourceInventoryRecordId → stockLineId.
 * See docs/tasks/phase-2-inventory.md → "The data design for this phase".
 *
 * Collections:
 *   facilities/{facilityId}
 *   users/{uid}
 *   inventoryRecords/{recordId}
 *   inventoryMovements/{movementId}      written by Cloud Functions only
 *   bloodRequests/{requestId}
 *   bloodRequests/{requestId}/items/{itemId}
 *   bloodRequests/{requestId}/events/{eventId}   comments and decisions
 *   allocations/{allocationId}           written by Cloud Functions only
 *   deliveries/{deliveryId}              written by Cloud Functions only
 *   auditLog/{entryId}                   written by Cloud Functions only
 *   ussdSessions/{sessionId}             simulated channel only
 */
import type { Timestamp } from "firebase/firestore";

/* ---------- Reference values ---------- */

export const REGIONS = [
  "Adamaoua",
  "Centre",
  "Est",
  "Extrême-Nord",
  "Littoral",
  "Nord",
  "Nord-Ouest",
  "Ouest",
  "Sud",
  "Sud-Ouest",
] as const;
export type Region = (typeof REGIONS)[number];

export const BLOOD_GROUPS = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

/** Product components. Final list to be confirmed with NBTS. */
export const COMPONENTS = {
  WB: "Whole blood",
  RBC: "Red cell concentrate",
  PLT: "Platelet concentrate",
  FFP: "Fresh frozen plasma",
  CRYO: "Cryoprecipitate",
} as const;
export type ComponentCode = keyof typeof COMPONENTS;

/* ---------- Facility and user ---------- */

export type FacilityType =
  | "national_centre"
  | "regional_centre"
  | "regional_hospital"
  | "district_hospital"
  | "health_centre";

export type ConnectivityMode = "online" | "offline_template";

export interface Facility {
  id: string;
  name: string;
  type: FacilityType;
  region: Region;
  department: string;
  healthDistrict: string;
  connectivity: ConnectivityMode;
  /** Facility that records offline templates on this facility's behalf. */
  reportingViaFacilityId: string | null;
  /** Expected days between inventory reports; drives the stale flag. */
  reportingIntervalDays: number;
  lastReportedAt: Timestamp | null;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/** Fields an administrator edits; the rest are maintained by the system. */
export type FacilityInput = Omit<Facility, "id" | "lastReportedAt" | "createdAt" | "updatedAt">;

export const FACILITY_TYPES: Record<FacilityType, string> = {
  national_centre: "National transfusion centre",
  regional_centre: "Regional transfusion centre",
  regional_hospital: "Regional hospital",
  district_hospital: "District hospital",
  health_centre: "Health centre",
};

export type Role =
  | "facility_user"
  | "regional_reporter"
  | "coordinator"
  | "administrator"
  | "auditor";

export interface AppUser {
  uid: string;
  displayName: string;
  email: string;
  /** null until an administrator assigns a role. */
  role: Role | null;
  /** facility_user: own facility. */
  facilityId: string | null;
  /** regional_reporter / coordinator: regions they may act on. Empty = national. */
  regions: Region[];
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/* ---------- Inventory ---------- */

/** Release / availability status as reported by the facility. */
export type StockStatus = "available" | "quarantined" | "reserved" | "expired" | "discarded";

/** How the figure entered the platform. */
export type SourceChannel = "web" | "offline_template" | "ussd_simulated" | "ussd_live";

/** Reported stock is what a facility declared; verified stock was physically checked. */
export type VerificationLevel = "reported" | "verified";

export interface InventoryRecord {
  id: string;
  facilityId: string;
  component: ComponentCode;
  bloodGroup: BloodGroup;
  quantity: number;
  /** Units already held against approved allocations (server-maintained). */
  reservedQuantity: number;
  status: StockStatus;
  verification: VerificationLevel;
  source: SourceChannel;
  /** When the stock was counted at the facility (template date for offline reports). */
  reportedAt: Timestamp;
  /** When the figure was typed into the platform. */
  enteredAt: Timestamp;
  enteredBy: string;
  /** Set when a regional user entered it on the facility's behalf. */
  enteredViaFacilityId: string | null;
  supersededBy: string | null;
}

export type MovementType =
  | "addition"
  | "reservation"
  | "reservation_release"
  | "dispatch"
  | "receipt"
  | "correction"
  | "write_off";

export interface InventoryMovement {
  id: string;
  type: MovementType;
  inventoryRecordId: string;
  quantity: number;
  fromFacilityId: string | null;
  toFacilityId: string | null;
  reference: string | null;
  actorUid: string;
  at: Timestamp;
  note: string | null;
}

/* ---------- Requests ---------- */

export const REQUEST_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "approved",
  "partially_fulfilled",
  "fulfilled",
  "rejected",
  "cancelled",
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

/** Recorded as given by an authorised health professional; never computed. */
export type ClinicalUrgency = "emergency" | "urgent" | "routine";

/** TASK T4.2: add region, itemsSummary and totals (docs/tasks/phase-4-requests.md → Data design). */
export interface BloodRequest {
  id: string;
  reference: string;
  requestingFacilityId: string;
  channel: SourceChannel;
  status: RequestStatus;
  urgency: ClinicalUrgency;
  urgencyRecordedBy: string;
  requiredBy: Timestamp | null;
  createdBy: string;
  createdAt: Timestamp;
  submittedAt: Timestamp | null;
  updatedAt: Timestamp;
  /** Test data flag: always true for simulated USSD and demo seed. */
  synthetic: boolean;
}

export interface RequestItem {
  id: string;
  component: ComponentCode;
  bloodGroup: BloodGroup;
  quantityRequested: number;
  quantityAllocated: number;
  quantityReceived: number;
}

export interface RequestEvent {
  id: string;
  kind: "comment" | "status_change" | "decision";
  fromStatus: RequestStatus | null;
  toStatus: RequestStatus | null;
  text: string;
  actorUid: string;
  at: Timestamp;
}

/* ---------- Allocation and delivery ---------- */

export interface Allocation {
  id: string;
  requestId: string;
  requestItemId: string;
  sourceInventoryRecordId: string;
  originFacilityId: string;
  destinationFacilityId: string;
  quantity: number;
  productIdentifiers: string[];
  approvedBy: string;
  approvedAt: Timestamp;
  status: "allocated" | "dispatched" | "received" | "cancelled";
}

export type DeliveryException = "short_delivery" | "damaged" | "temperature_breach" | "delayed" | "other";

export interface Delivery {
  id: string;
  allocationId: string;
  quantityDispatched: number;
  dispatchedBy: string;
  dispatchedAt: Timestamp;
  transportNote: string | null;
  quantityReceived: number | null;
  receivedBy: string | null;
  receivedAt: Timestamp | null;
  exception: DeliveryException | null;
  exceptionNote: string | null;
}

/* ---------- Audit ---------- */

export interface AuditEntry {
  id: string;
  actorUid: string;
  action: string;
  collection: string;
  docId: string;
  at: Timestamp;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}
