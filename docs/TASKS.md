# MVP task list

Owner of every task: **you**. Reviewer: **Claude**.

## How we work

1. Take the next unchecked task, in order (later tasks build on earlier ones).
2. Create a branch from `rebuild/mvp-foundation`: `git checkout -b task/T3-2-report-form`.
3. Do the task until every **Done when** line is true. Commit as you go.
4. Push and open a pull request **into `rebuild/mvp-foundation`** (not `main`).
5. Tell Claude: `review T3.2 PR #<number>`. Claude reviews, fixes or explains, and you merge.
6. Tick the box here in the same PR.

Rules every task keeps (from the spec): the app never decides clinical urgency,
compatibility or allocation approval; stale stock is never shown as confirmed;
both report date and entry date are stored; stock changes are movements, never
overwrites; allocation, dispatch, receipt and audit records are written only by
Cloud Functions; synthetic data only, no patient details.

Conventions: data access in `src/data/`, pure logic in `src/domain/` (with unit
tests), pages in `src/pages/`, all interpolated text through `html\`\`` (never
`raw` for data), styles use the tokens in `src/styles/tokens.css`.

---

## Phase 0 — Get the current build running

- [ ] **T0.1 Firebase project ready**
  - Firebase console: Authentication → Sign-in method → enable Email/Password.
  - Firestore Database → create the database (production mode, region `europe-west1` or nearest).
  - `.env.local` has the 6 `VITE_FIREBASE_*` values from Project settings → Your apps, and `VITE_USE_EMULATORS=false`.
  - `firebase use --add` → pick the project. `firebase deploy --only firestore:rules`.
  - Done when: `npm run dev` shows the sign-in page within 2 seconds, with no red errors in the browser console.

- [ ] **T0.2 First administrator**
  - Register in the app, then in Firestore → `users` → your doc set `role` = `administrator` (string), `active` = `true`.
  - Done when: the app opens on Overview by itself and the menu shows Administration.

- [ ] **T0.3 Rules tests pass**
  - `npm run test:rules`.
  - Done when: `pass 15`, `fail 0`.

- [ ] **T0.4 Try step 2 end to end**
  - Add 3 facilities: one regional hospital (online), one district hospital (online), one health centre on paper template via the regional hospital.
  - Register a second account in a private window; give it Facility user of the district hospital.
  - Done when: the second window switches by itself to a menu without Administration. Write down anything confusing in the PR.

## Phase 1 — Test tooling and Cloud Functions base

- [ ] **T1.1 Unit tests for pure logic**
  - Add `vitest` as a dev dependency and a `"test": "vitest run"` script.
  - Write `src/domain/access.test.ts` covering `canOpen`, `isNational`, `canViewFacility`, `canEnterForFacility`.
  - Done when: `npm test` passes with at least 10 cases.

- [ ] **T1.2 Cloud Functions project**
  - `firebase init functions` → TypeScript, ESLint yes, install deps. Folder `functions/`.
  - Region `europe-west1` in one shared constant. Delete the sample function; add `ping` (callable) returning `{ ok: true, uid }` for signed-in users only.
  - Add Functions emulator port 5001 to `firebase.json`; connect to it in `src/lib/firebase.ts` when `VITE_USE_EMULATORS=true`; export `functions` from there.
  - Done when: `npm run emulators` starts Auth, Firestore and Functions; calling `ping` from the browser console returns your uid.

## Phase 2 — Inventory reporting (spec A)

- [ ] **T2.1 Freshness logic** — `src/domain/freshness.ts`
  - `freshness(reportedAt: Date, intervalDays: number, now: Date): "current" | "due" | "stale" | "missing"`.
    Current: within interval. Due: within interval + 1 day grace. Stale: older. Missing: no report.
  - `isConfirmedAvailable(record, facility, now)`: true only if status `available`, freshness `current`.
  - Done when: unit tests cover every branch, including the exact boundary minutes.

- [ ] **T2.2 Inventory data layer** — `src/data/inventory.ts`
  - `watchInventory(scope, onData)` reading `inventoryRecords` where `supersededBy == null`, filtered by facility (facility user) or region list (others). Store `region` on each record so it can be queried.
  - Done when: typechecks; used by T2.4.

- [ ] **T2.3 Submit an inventory report** (Cloud Function `submitInventoryReport`)
  - Input: facilityId, reportedAt, lines `[{component, bloodGroup, quantity, status}]`, verification (`reported` | `verified`), source.
  - In one transaction: for each line, mark the previous current record `supersededBy`, create the new record, write an `inventoryMovements` doc (`addition` or `correction` with the difference), update `facilities.lastReportedAt` (only if newer), write `auditLog`.
  - Checks: caller active; facility user only for own facility; quantity integer 0–9999; reportedAt not in the future, not older than 30 days.
  - Done when: emulator test calls it twice for the same facility and sees one current record per line, two movements, history kept.

- [ ] **T2.4 Inventory page** — `src/pages/inventory.ts`
  - Facility user: "Report stock" form (grid of components × blood groups, quantity inputs, status, date counted, "physically verified" checkbox), calling T2.3.
  - Everyone: table by facility with freshness badge (current/due/stale/missing), reported vs verified columns, reported-at and entered-at dates. Stale rows greyed with "Not confirmed".
  - Done when: a stale facility's units never appear in any "available" total on the page.

- [ ] **T2.5 Movement history**
  - Drawer from a facility row listing `inventoryMovements` newest first: type, quantity, actor, time, note.
  - Done when: every report and correction from T2.3 shows up.

- [ ] **T2.6 Rules for inventory**
  - `inventoryRecords`, `inventoryMovements`: read by users in scope; **no client writes**.
  - Done when: new tests in `tests/rules.test.mjs` prove a facility user can't read another region's stock and nobody can write directly.

## Phase 3 — Offline template and regional entry (spec B)

- [ ] **T3.1 Printable template** — `src/pages/offline.ts`
  - Page that prints cleanly on A4 (`@media print`): facility, date counted, responsible staff, components × blood groups grid, stock status, request section (component, group, quantity, required by, urgency set by clinician), signatures.
  - Version number and "Template v0.1 — to be validated with NBTS" in the footer.
  - Done when: Print preview fits on one page and is readable in black and white.

- [ ] **T3.2 Regional entry form**
  - Regional reporter picks only facilities from `canEnterForFacility`; enters template values with the **original date counted** and staff name; calls T2.3 with `source: "offline_template"`.
  - Records `enteredViaFacilityId` and enteredBy; shows a "Late entry" badge when entered more than 2 days after the date counted.
  - Done when: a reporter for Centre cannot select a facility in Littoral (UI and function both refuse).

## Phase 4 — Hospital requests (spec C)

- [ ] **T4.1 Status machine** — `src/domain/requestStatus.ts`
  - Allowed transitions and who may make them (Draft→Submitted by facility; Submitted→Under review, Under review→Approved/Rejected by coordinator; Cancelled by requester before approval; Partially fulfilled/Fulfilled only by functions).
  - Done when: unit tests cover every allowed and forbidden transition.

- [ ] **T4.2 Create and submit a request**
  - Form: items (component, group, quantity), required-by, urgency (chosen by the requester, labelled "as recorded by the clinician"), comment. Saves Draft; Submit gives a reference like `REQ-2026-000123` (generated in a Cloud Function counter).
  - Done when: the request shows in the facility's list with its reference and status.

- [ ] **T4.3 Coordinator queue**
  - List filtered to scope, sorted by urgency then age; ageing badge (e.g. "6 h waiting"); channel badge (web, paper template, USSD simulated).
  - Detail drawer with items, timeline of events, comment box, actions allowed by T4.1.
  - Done when: every status change writes an event with actor and time.

- [ ] **T4.4 Rules for requests**
  - Facility users create/read their facility's requests; coordinators read in scope and change status per T4.1; events append-only.
  - Done when: rule tests cover create, forbidden status jumps and editing someone else's request.

## Phase 5 — Allocation, dispatch, receipt (spec D)

- [ ] **T5.1 `allocate` function**
  - Coordinator only, request Approved. Transaction: read the source inventory record, check `quantity - reservedQuantity >= qty` and freshness current, increase `reservedQuantity`, create `allocations` doc, movement `reservation`, audit entry, update item `quantityAllocated`.
  - Done when: an emulator test fires two allocations at once for the last units and exactly one succeeds.

- [ ] **T5.2 `dispatch` and `receive` functions**
  - Dispatch: origin facility user or coordinator confirms quantity dispatched → `deliveries` doc, movement `dispatch`, stock reduced.
  - Receive: destination facility user confirms quantity received (may be less) and exception type → movement `receipt`, request becomes Partially fulfilled or Fulfilled.
  - Done when: a short delivery leaves the request Partially fulfilled with the exception visible.

- [ ] **T5.3 Fulfilment page** — `src/pages/fulfilment.ts`
  - Tabs: To allocate, To dispatch, In transit, Received, Exceptions. Buttons call T5.1/T5.2.
  - Done when: the full path Approved → Fulfilled can be clicked through by the right roles.

- [ ] **T5.4 Audit page** — `src/pages/audit.ts`
  - Auditor/admin table of `auditLog`: who, action, record, time, before/after diff.
  - Done when: every function from T2.3, T5.1, T5.2 leaves an entry.

## Phase 6 — USSD simulator (spec E)

- [ ] **T6.1 Menu state machine** — `src/domain/ussd.ts`
  - Pure function `(session, input) → { session, screen, done }` for: facility code → component → group → quantity → urgency → confirm → reference.
  - Validation messages, 160-character screens, "0 Back", "00 Cancel".
  - Done when: unit tests cover new, incomplete, invalid input and duplicate (same facility+items within 10 min).

- [ ] **T6.2 Simulator page** — `src/pages/ussd.ts`
  - Phone frame, dial `*XXX#` (placeholder code), keypad and text input, session log beside it, banner "Simulated — nothing sent over a mobile network".
  - On confirm, calls the T4.2 function with `channel: "ussd_simulated"`, `synthetic: true`; request appears in the T4.3 queue.
  - Done when: the four spec scenarios can be run from preset buttons.

## Phase 7 — Dashboard (spec §3)

- [ ] **T7.1 Overview page** — `src/pages/dashboard.ts`
  - KPIs: facilities reporting / participating; confirmed available units (current only) with "+N units in stale reports, not counted"; stale or missing reports; low/no stock facilities; requests awaiting review, awaiting allocation, partially fulfilled, awaiting receipt.
  - Filters: region, facility, component, blood group, reporting period.
  - Done when: numbers match the Inventory and Requests pages for the same filters.

- [ ] **T7.2 Stock by blood group chart**
  - Bars per blood group: confirmed vs stale (different shade, labelled).
  - Done when: readable on a phone at 390 px.

## Phase 8 — Demo and release

- [ ] **T8.1 Seed script** — `scripts/seed.ts`
  - Fictional facilities A (online, current), B (paper template via regional hospital), C (stale), users for every role, synthetic stock. Runs against the emulator only unless `--project` is passed explicitly.
  - Done when: `npm run seed` gives a ready demo in under a minute.

- [ ] **T8.2 Demo walkthrough**
  - `docs/demo-script.md` following spec §9, step by step, with which account to use at each step.
  - Done when: someone new can run the demo from the doc alone.

- [ ] **T8.3 Deploy**
  - `npm run deploy` (Hosting, rules, functions). Set a budget alert in Google Cloud billing (Blaze).
  - Done when: the hosted URL works on a phone over mobile data.

- [ ] **T8.4 NBTS validation pack**
  - One page listing the questions from spec §10 and what the prototype assumes for each.
  - Done when: reviewed together before the first meeting.
