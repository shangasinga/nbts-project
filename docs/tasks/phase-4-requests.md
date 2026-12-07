# Phase 4 — Hospital requests (spec §2C)

Before starting: read spec §2C and rule 1 of §6. **The app records urgency; it never computes it, and never suggests compatible groups.**

## Data design

```
bloodRequests/{autoId}
  reference           REQ-2026-000123 (from a counter, T4.2)
  requestingFacilityId, region           region copied for scope queries
  channel             web | offline_template | ussd_simulated | ussd_live
  status              see T4.1
  urgency             emergency | urgent | routine — as recorded by the clinician
  urgencyRecordedBy   free text: clinician name/function
  requiredBy          Timestamp | null
  createdBy, createdAt, submittedAt, updatedAt
  synthetic           true for USSD simulator and seed data
  itemsSummary        "2× O+ RBC, 1× A- FFP" (for lists, avoids reading items)
  totals              { requested, allocated, received }

bloodRequests/{id}/items/{autoId}    RequestItem (types.ts)
bloodRequests/{id}/events/{autoId}   RequestEvent: append-only timeline
counters/requests                    { year: 2026, next: 124 }   (function-only)
```

---

## T4.1 Status machine

**Goal:** one source of truth for which status change is allowed, and by whom.

**Read first:** `REQUEST_STATUSES` and `RequestEvent` in `src/domain/types.ts`.

**Start here:** `src/domain/requestStatus.ts`. Copy this file into `functions/src/shared/requestStatus.ts` too (the functions can't import from `src/`). Keep both identical; review checks it.

```ts
import type { RequestStatus, Role } from "./types";

type Actor = Role | "system";   // "system" = Cloud Functions (allocation, receipt)

export const TRANSITIONS: Record<RequestStatus, Partial<Record<RequestStatus, Actor[]>>> = {
  draft:               { submitted: ["facility_user", "administrator"], cancelled: ["facility_user", "administrator"] },
  submitted:           { under_review: ["coordinator"], cancelled: ["facility_user", "coordinator"] },
  under_review:        { approved: ["coordinator"], rejected: ["coordinator"], cancelled: ["coordinator"] },
  approved:            { partially_fulfilled: ["system"], fulfilled: ["system"], cancelled: ["coordinator"] },
  partially_fulfilled: { fulfilled: ["system"] },
  fulfilled: {}, rejected: {}, cancelled: {},
};

export function canTransition(from: RequestStatus, to: RequestStatus, actor: Actor): boolean { /* TODO */ }
export function nextActions(from: RequestStatus, actor: Actor): RequestStatus[] { /* TODO: for buttons */ }
export const STATUS_LABEL: Record<RequestStatus, string> = { /* "Under review" … */ };
export const STATUS_BADGE: Record<RequestStatus, string> = { /* info | warn | ok | stale | critical */ };
```
Decide with yourself and write in a comment: can a coordinator reject without a comment? (Recommended: no; T4.3 requires a reason.)

**Tests:** every allowed pair once; at least 10 forbidden ones (e.g. `draft → approved`, `fulfilled → cancelled`, facility user `submitted → approved`, coordinator `approved → fulfilled`).

**Done when:** `npm test` passes.

---

## T4.2 Create and submit a request

**Goal:** a facility user creates a structured request and submits it; it gets a reference.

**Read first:** `src/pages/admin.ts` → `editFacility` (drawer form pattern); T4.1.

**Split of work**
- **Browser** (`src/data/requests.ts`): create the draft (request doc + items) in one `writeBatch`; edit while draft; cancel.
- **Function** `submitRequest({ requestId })`: check the caller and status; read and increment `counters/requests` in a transaction; set `reference`, `status: "submitted"`, `submittedAt`; add a `status_change` event; audit entry. The counter must be in a function: two hospitals submitting at the same second must not get the same number.

**Form (drawer)**
- Facility: fixed to the user's facility (administrators choose).
- Items: repeatable row (component, blood group, quantity 1–50) with "Add item" / remove; at least one.
- Required by: date-time, optional.
- Clinical urgency: three radio cards. Label above them: "Set by the treating clinician". Under it: "Recorded by (clinician name and function)", required.
- Comment: optional, 500 characters, helper text "No patient names or identifiers."
- Buttons: Save draft · Submit.

**Pitfall:** don't add a patient name, age or diagnosis field, even optional. Spec rule 7.

**Done when:** a submitted request shows in the facility's list with `REQ-2026-000001` and status Submitted; two quick submits get two different numbers.

---

## T4.3 Requests page and coordinator queue

**Goal:** facility users follow their requests; coordinators work the queue.

**Read first:** `src/pages/admin.ts` (tabs and table); T4.1 `nextActions`.

**Start here:** `src/pages/requests.ts` → `mountRequests`, wired in `routes.ts`.

**Tabs:** To review (submitted + under review) · Approved / in fulfilment · Closed (fulfilled, rejected, cancelled) · Drafts (facility users only).

**Table:** Reference (mono) · Facility + region · Items summary with blood-group marks · Urgency (`badge critical` for emergency only, `warn` urgent, plain routine) · Required by · **Waiting** (time since submitted: "45 min", "6 h", "2 d"; amber after 2 h for emergency, after 24 h for others) · Channel badge (Web / Paper / USSD test) · Status.
Sort: emergency first, then required-by soonest, then oldest.

**Detail drawer:** items table (requested / allocated / received), facility, who recorded the urgency, the **timeline** of events (newest last: who, what, when, comment), a comment box, and one button per `nextActions(status, role)`. Reject and cancel need a reason. Each action calls a function `changeRequestStatus({ requestId, to, comment })` that re-checks `canTransition` and writes the event.

**Pitfall:** the waiting time must update on its own. Reuse the one-minute redraw from T2.4.

**Done when:** every status change adds an event with actor and time, and buttons only appear for allowed actions.

---

## T4.4 Rules for requests

**Read first:** `firestore.rules` → `inScope` from T2.6.

**Rules**
- `bloodRequests/{id}`
  - read: `inScope(resource.data.region, resource.data.requestingFacilityId)`;
  - create: facility user for their own facility, `status == 'draft'`, `channel == 'web'`, `createdBy == request.auth.uid`, no `reference`;
  - update: creator only, while `resource.data.status == 'draft'`, and status not changed (submit goes through the function);
  - delete: false.
- `items`: create/update/delete only while the parent is draft and by its creator (`get()` the parent).
- `events`: read like the parent; write false (functions only).
- `counters/{id}`: read and write false.

**Tests:** create a draft ✓; create with status `approved` ✗; edit another facility's draft ✗; edit after submit ✗; read in scope ✓ / out of scope ✗; write an event ✗.

**Done when:** `npm run test:rules` passes.
