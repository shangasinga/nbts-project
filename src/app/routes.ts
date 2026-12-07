import type { IconName } from "../ui/icons";
import type { PageMount } from "./page";
import { mountAdmin } from "../pages/admin";

export interface RouteDef {
  id: string;
  label: string;
  icon: IconName;
  title: string;
  summary: string;
  /** Build step that delivers this module (see docs/build-plan.md). */
  step: number;
  plan: string[];
  /** Real page once built; otherwise the placeholder lists what is coming. */
  mount?: PageMount;
}

export const ROUTES: RouteDef[] = [
  {
    // TASK T7.1: create src/pages/dashboard.ts and add `mount: mountDashboard` below.
    id: "dashboard",
    label: "Overview",
    icon: "dashboard",
    title: "National blood supply overview",
    summary:
      "Reported stock, report freshness and outstanding requests across participating facilities.",
    step: 8,
    plan: [
      "Facilities reporting, and stale or missing reports",
      "Total reported available stock, with its freshness shown beside it",
      "Facilities with low or no reported stock",
      "Requests awaiting review or allocation, partially fulfilled, or awaiting receipt",
      "Filters by region, facility, component, blood group and reporting period",
    ],
  },
  {
    // TASK T2.4: create src/pages/inventory.ts and add `mount: mountInventory` below.
    id: "inventory",
    label: "Inventory",
    icon: "inventory",
    title: "Facility inventory",
    summary: "Stock reported by each facility, kept apart from physically verified stock.",
    step: 3,
    plan: [
      "Report stock by component, blood group, quantity and release status",
      "Reported and verified stock shown separately",
      "Stale reports flagged and never counted as confirmed stock",
      "Movement history for every addition, reservation, dispatch, receipt and correction",
    ],
  },
  {
    // TASK T3.1 / T3.2: create src/pages/offline.ts and add `mount: mountOffline` below.
    id: "offline",
    label: "Offline reports",
    icon: "offline",
    title: "Offline template and regional entry",
    summary:
      "A printable template for facilities without internet, entered by the regional hospital on their behalf.",
    step: 4,
    plan: [
      "Printable inventory and request template",
      "Regional entry limited to facilities in the user's authorised area",
      "Keeps the source facility, original report date, entry date and the person who entered it",
      "Late entries flagged so the count date and entry date are never confused",
    ],
  },
  {
    // TASK T4.3: create src/pages/requests.ts and add `mount: mountRequests` below.
    id: "requests",
    label: "Requests",
    icon: "requests",
    title: "Hospital blood requests",
    summary:
      "Structured requests from web, offline template and USSD channels, in one controlled queue.",
    step: 5,
    plan: [
      "Requesting facility, component, blood group, quantity and required-by date",
      "Clinical urgency as recorded by an authorised professional, never computed",
      "Draft → Submitted → Under review → Approved → Partially fulfilled / Fulfilled, plus Rejected and Cancelled",
      "Comments, decisions and an ageing view for coordinators",
    ],
  },
  {
    // TASK T5.3: create src/pages/fulfilment.ts and add `mount: mountFulfilment` below.
    id: "allocations",
    label: "Fulfilment",
    icon: "allocation",
    title: "Allocation, dispatch and receipt",
    summary: "Approved allocations against requests, then confirmed dispatch and receipt.",
    step: 6,
    plan: [
      "Allocations written by a Cloud Function in a single transaction, so no unit is allocated twice",
      "Origin, destination, product identifiers, quantity and approver",
      "Dispatch and receipt each confirmed by an authorised user",
      "Partial fulfilment and delivery exceptions",
    ],
  },
  {
    // TASK T6.2: create src/pages/ussd.ts and add `mount: mountUssd` below.
    id: "ussd",
    label: "USSD simulator",
    icon: "ussd",
    title: "USSD request simulator",
    summary: "A basic-phone menu that creates test requests in the same queue. Nothing goes over a mobile network.",
    step: 7,
    plan: [
      "Realistic menu flow on a phone frame",
      "Field validation, confirmation and a reference number",
      "Scenarios: new, incomplete, duplicate and awaiting review",
      "Every simulated request clearly marked as test data",
    ],
  },
  {
    // TASK T5.4: create src/pages/audit.ts and add `mount: mountAudit` below.
    id: "audit",
    label: "Audit",
    icon: "audit",
    title: "Audit log",
    summary: "Who did what, to which record, and when.",
    step: 6,
    plan: ["Written only by Cloud Functions", "Readable by auditors and administrators within their scope"],
  },
  {
    id: "admin",
    label: "Administration",
    icon: "admin",
    title: "Facilities, users and roles",
    summary: "Register participating facilities and their responsible users.",
    step: 2,
    plan: [
      "Facility registry with region, department, health district and connectivity",
      "Roles: facility user, regional reporter, coordinator, administrator, auditor",
      "Scopes: own facility, one or more regions, or national",
    ],
    mount: mountAdmin,
  },
];

export const DEFAULT_ROUTE = "dashboard";

export function currentRouteId(): string {
  const id = location.hash.replace(/^#/, "");
  return ROUTES.some((r) => r.id === id) ? id : DEFAULT_ROUTE;
}
