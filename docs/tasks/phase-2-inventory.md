# Phase 2 — Inventory reporting (spec §2A)

Before starting: T1.1 and T1.2 are merged. Read spec §2A and rules 2, 3 and 4 of spec §6.

## The data design for this phase (read before any task)

Two collections work together:

```
stockLines/{facilityId}_{component}_{bloodGroup}      ONE doc per line: the current state
  facilityId, region, component, bloodGroup,
  quantity            last reported count
  reservedQuantity    units held by allocations (phase 5)
  status              available | quarantined | reserved | expired | discarded
  verification        reported | verified
  reportedAt          when it was counted at the facility
  enteredAt           when it was typed into the platform
  enteredBy, source, enteredViaFacilityId
  currentRecordId     → the inventoryRecords doc it came from

inventoryRecords/{autoId}    EVERY report line ever made (history, never edited)
  same fields as above + supersededBy (id of the record that replaced it, or null)

inventoryMovements/{autoId}  EVERY change of quantity (addition, correction, reservation …)
```

Why a `stockLines` doc: phase 5 must lock **one** document to stop two
coordinators allocating the same units. A fixed id (`f1_RBC_O+`) makes that
lock simple. History stays complete in `inventoryRecords` and `inventoryMovements`.

**First edit for this phase** — `src/domain/types.ts`:
1. Add `region: Region;` to `InventoryRecord`.
2. Add:
   ```ts
   export interface StockLine extends Omit<InventoryRecord, "id" | "supersededBy"> {
     id: string;               // `${facilityId}_${component}_${bloodGroup}`
     currentRecordId: string;
   }
   export const stockLineId = (facilityId: string, c: ComponentCode, g: BloodGroup) =>
     `${facilityId}_${c}_${g}`;
   ```
3. In `Allocation`, rename `sourceInventoryRecordId` to `stockLineId`.
4. Update the comment at the top of the file listing collections.

---

## T2.1 Freshness logic

**Goal:** one function decides whether a report can be trusted, used everywhere.

**Read first:** `src/domain/types.ts` → `Facility.reportingIntervalDays`, `lastReportedAt`.

**Start here:** create `src/domain/freshness.ts`.

```ts
import type { Facility, StockLine } from "./types";

export type Freshness = "current" | "due" | "stale" | "missing";
export const GRACE_DAYS = 1;
const DAY_MS = 24 * 60 * 60 * 1000;

/** current: within interval · due: within interval + grace · stale: older · missing: never. */
export function freshness(reportedAt: Date | null, intervalDays: number, now: Date): Freshness {
  // TODO
}

/** Only current, available stock counts as confirmed. Never count due/stale/missing. */
export function confirmedUnits(line: StockLine, facility: Facility, now: Date): number {
  // TODO: 0 unless status === "available" and freshness === "current";
  //       otherwise quantity - reservedQuantity (never below 0)
}

export const FRESHNESS_LABEL: Record<Freshness, string> = {
  current: "Current", due: "Due", stale: "Stale — not confirmed", missing: "No report",
};
export const FRESHNESS_BADGE: Record<Freshness, string> = {
  current: "ok", due: "warn", stale: "stale", missing: "stale",
};
```

Firestore gives `Timestamp`, not `Date`. Convert at the edge with `ts?.toDate() ?? null`; keep this file on `Date` so it stays testable.

**Tests:** `src/domain/freshness.test.ts`. Use a fixed `now = new Date("2026-12-07T10:00:00Z")`. Cases:
- reported 1 minute ago, interval 1 → current
- reported exactly 1 day ago → current (choose "≤ interval" and write it in the doc comment)
- 1 day + 1 minute → due · 2 days + 1 minute → stale · `null` → missing
- a future date (clock skew) → current, not an error
- `confirmedUnits`: stale line → 0; quarantined → 0; quantity 5 reserved 2 → 3; reserved more than quantity → 0

**Done when:** `npm test` passes; every branch has a test.

---

## T2.2 Inventory data layer

**Goal:** pages get live stock lines for the user's scope.

**Read first:** `src/data/facilities.ts` (copy its shape) and `CODEBASE.md` §5 (queries must match rules).

**Start here:** create `src/data/inventory.ts`:

```ts
import { collection, onSnapshot, orderBy, query, where, type QueryConstraint } from "firebase/firestore";
import { firebase } from "../auth/session";
import { isNational } from "../domain/access";
import type { AppUser, InventoryMovement, StockLine } from "../domain/types";
import type { Unsubscribe } from "./facilities";

/** Which stock lines this user may see — must mirror the rules in T2.6. */
function scope(user: AppUser): QueryConstraint[] {
  if (user.role === "facility_user") return [where("facilityId", "==", user.facilityId)];
  if (isNational(user)) return [];
  return [where("region", "in", user.regions)];   // max 30 values; we have 10 regions
}

export function watchStockLines(user: AppUser, onData: (l: StockLine[]) => void, onError?: (e: Error) => void): Unsubscribe {
  // TODO: same structure as watchFacilities, collection "stockLines", ...scope(user)
}

export function watchMovements(facilityId: string, onData: (m: InventoryMovement[]) => void): Unsubscribe {
  // TODO: inventoryMovements where fromFacilityId == facilityId OR toFacilityId == facilityId.
  // Firestore has no OR across fields here: run two listeners and merge by id, sort by `at` desc.
}
```

**Pitfall:** a query combining `where` and `orderBy` on different fields needs a composite index. When Firestore needs one, the console error contains a link that creates it. Click it, then copy the result into `firestore.indexes.json` (`firebase firestore:indexes > firestore.indexes.json`) and add `"indexes": "firestore.indexes.json"` under `firestore` in `firebase.json`.

**Done when:** typechecks; T2.4 uses it.

---

## T2.3 `submitInventoryReport` Cloud Function

**Goal:** the only way stock enters the system. One transaction, full history.

**Read first:** `functions/src/index.ts` from T1.2; the data design above; spec §2A and §2B (the function serves both).

**Start here:** create `functions/src/inventory.ts`, export it from `index.ts`.

**Input (validate every field, never trust the browser):**
```ts
interface SubmitInventoryInput {
  facilityId: string;
  reportedAt: string;          // ISO date the stock was counted
  verification: "reported" | "verified";
  source: "web" | "offline_template";
  staffName?: string;          // required when source = offline_template
  lines: { component: ComponentCode; bloodGroup: BloodGroup; quantity: number; status: StockStatus }[];
}
```

**Steps inside `onCall`:**
1. `request.auth` exists → load `users/{uid}`; must be `active` with a role.
2. Load `facilities/{facilityId}`; must exist and be active.
3. Permission:
   - `source === "web"`: facility user of this facility, or administrator.
   - `source === "offline_template"`: regional reporter whose `regions` includes the facility's region **and** facility `connectivity === "offline_template"`, or administrator. (Same rule as `canEnterForFacility` in `src/domain/access.ts`.)
   - Otherwise `throw new HttpsError("permission-denied", "...")`.
4. Validate: 1–40 lines; each quantity an integer 0–9999; known component/group/status; no duplicate component+group; `reportedAt` not more than 1 hour in the future and not older than 30 days.
5. `await db.runTransaction(async (tx) => { ... })`:
   - **Reads first** (Firestore requires all reads before writes): `tx.getAll(...)` the stock line docs for every line.
   - For each line:
     - new `inventoryRecords` doc (`db.collection("inventoryRecords").doc()`) with all fields, `supersededBy: null`, `enteredAt: FieldValue.serverTimestamp()`;
     - if a stock line existed: `tx.update(oldRecordRef, { supersededBy: newRecordRef.id })`;
     - `tx.set(stockLineRef, {...})`, **keeping the existing `reservedQuantity`**;
     - movement: `addition` if there was no line, else `correction` with `quantity = new − old` (skip when 0).
   - `facilities/{id}.lastReportedAt` = the newest of the current value and `reportedAt` (a late paper entry must not make an online report look older).
   - one `auditLog` doc: actor, action `inventory.report`, facility, line count, source.
6. Return `{ recordIds, reportedAt }`.

**Pitfall:** if the new quantity is below `reservedQuantity`, accept the report (it is what was counted), but add a warning to the return value and the audit entry. Phase 5 shows it as a conflict.

**Test:** `functions/src/inventory.test.ts` against the emulator (`firebase emulators:exec --only firestore,functions "npm --prefix functions test"`), or manually from the app:
1. report O+ RBC = 10, then O+ RBC = 7;
2. expect 1 stock line (7), 2 records (the first with `supersededBy`), movements `addition +10` and `correction −3`.

**Done when:** the test passes, and a facility user reporting for another facility gets `permission-denied`.

---

## T2.4 Inventory page

**Goal:** facility users report stock; everyone in scope sees stock with its freshness.

**Read first:** `src/pages/admin.ts` (all of it: you copy its structure), `src/app/routes.ts` (how `mount` is wired), `src/domain/freshness.ts`.

**Start here:** `src/pages/inventory.ts` exporting `mountInventory(el, ctx)`; wire `mount: mountInventory` in `routes.ts`.

**Layout**
```
Page head: "Facility inventory" + [Report stock] (facility users, admins)
Card 1 — KPIs for the scope:
  Confirmed available units · Units in stale reports (not counted) · Facilities stale or missing
Card 2 — toolbar (search, region, component, blood group) + table:
  Facility | Freshness badge | Reported at | Entered at (+ "via <hospital>") | O- O+ A- A+ B- B+ AB- AB+ | [History]
```
- One row per facility, one column per blood group. A cell shows the total of available units; hover title gives the per-component split.
- **Stale or missing rows:** numbers greyed (`color: var(--muted)`), badge "Stale — not confirmed", and **not** included in the confirmed KPI. This is rule 2 of the spec; review checks it first.
- Verified vs reported: a small `✓` after the number when `verification === "verified"`, plus a legend line under the table.

**Report form (drawer):**
- Date counted (`<input type="datetime-local">`, default now, max now).
- Grid: rows = components (from `COMPONENTS`), columns = blood groups. Number inputs (`inputmode="numeric" min="0"`), empty = not reported.
- Status per component row (select; default available).
- Checkbox "Physically counted and verified".
- Submit → `call("submitInventoryReport", input)` → toast → close. On error show `err.message` (HttpsError messages reach the browser).

**Pitfalls**
- Compute freshness with one `now = new Date()` per render, and redraw every minute (`setInterval`, cleared in the cleanup) so a row turns stale without a reload.
- Facility users see their own facility only. The query already enforces this; don't rely on hiding rows.

**Done when:** a stale facility's units appear in no confirmed total; the form round-trips; the page works at 390 px.

---

## T2.5 Movement history

**Read first:** `watchMovements` from T2.2; `openDrawer` in `src/ui/overlay.ts`.

**Steps:** the **History** button on a row opens a drawer listing movements newest first: date, type (Addition, Correction, Reservation …), quantity with sign (+10 / −3), product (component + blood group mark), who (look the name up only if the viewer may read `users`; otherwise show "Facility staff" or "Coordinator" from the audit), note. Stop the listener when the drawer closes (`openDrawer({ onClose })`).

**Done when:** every report from T2.3 appears with the right sign.

---

## T2.6 Rules for inventory

**Read first:** `firestore.rules` (helpers at the top), `tests/rules.test.mjs`.

**Add before the final catch-all block:**
```
function inScope(region, facilityId) {
  return isActive() && (
    me().role == 'administrator'
    || (me().role == 'facility_user' && me().facilityId == facilityId)
    || (me().role in ['coordinator', 'auditor'] && me().regions.size() == 0)
    || (me().role in ['coordinator', 'auditor', 'regional_reporter'] && region in me().regions)
  );
}
match /stockLines/{id}       { allow read: if inScope(resource.data.region, resource.data.facilityId); allow write: if false; }
match /inventoryRecords/{id} { allow read: if inScope(resource.data.region, resource.data.facilityId); allow write: if false; }
match /inventoryMovements/{id} { allow read: if /* TODO: in scope of from- or to-facility; store region on movements too */ false; allow write: if false; }
```
`write: if false` is right: only the function (Admin SDK) writes.

**Tests to add:** seed two stock lines (Centre and Littoral) with rules disabled, then:
- facility user reads their own line ✓, another facility's ✗;
- regional reporter (Centre) **queries** `where("region","in",["Centre"])` ✓ and `["Littoral"]` ✗;
- national coordinator queries all ✓;
- anyone writing a stock line ✗.

**Done when:** `npm run test:rules` passes with the new tests.
