# MVP task list

Owner of every task: **you**. Reviewer: **Claude**.

**New to this kind of code? Take the [learning path](learn/README.md) first** (why the architecture is this way, how each part works, compared with React, plus exercises).

Then read [`docs/CODEBASE.md`](CODEBASE.md): how the app starts, how
a page works, and which existing file to copy for each kind of work. Then take
the tasks in order. Each one has a detailed guide (linked per phase) with:
*Read first* (exact files), *Start here* (the file to create or open),
numbered steps, starter code, pitfalls and a *Done when* check.

In the code, `TASK Tx.y` comments mark where each task plugs in
(`grep -rn "TASK T" src` lists them).

## How we work

1. Take the next unchecked task.
2. Branch from `rebuild/mvp-foundation`: `git checkout -b task/T2-1-freshness`.
3. Follow the guide until every **Done when** line is true. Run `npm run typecheck` (and `npm test` / `npm run test:rules` when the task touches them).
4. Push, open a pull request **into `rebuild/mvp-foundation`**, tick the box below in the same PR.
5. Tell Claude: `review T2.1 PR #<number>`. Claude reviews against the guide, fixes or explains, you merge.

Stuck for more than 30 minutes? Push what you have and ask, with the error text.

---

## Phase 0 — Get the current build running · [guide](tasks/phase-0-1-setup.md)
- [ ] T0.1 Firebase project ready (Email/Password, Firestore database, `.env.local`, rules deployed)
- [ ] T0.2 First administrator
- [ ] T0.3 Rules tests pass
- [ ] T0.4 Try step 2 end to end (3 facilities, a second user)

## Phase 1 — Tooling · [guide](tasks/phase-0-1-setup.md#t11-unit-tests-for-pure-logic)
- [ ] T1.1 Unit tests with Vitest (`access.test.ts`)
- [ ] T1.2 Cloud Functions project, `ping`, emulator, `src/data/functions.ts`

## Phase 2 — Inventory (spec A) · [guide](tasks/phase-2-inventory.md)
- [ ] T2.1 Freshness logic + tests
- [ ] T2.2 Inventory data layer (`stockLines`, movements)
- [ ] T2.3 `submitInventoryReport` function (one transaction, full history)
- [ ] T2.4 Inventory page (report form, freshness, reported vs verified)
- [ ] T2.5 Movement history drawer
- [ ] T2.6 Inventory rules + tests

## Phase 3 — Offline template (spec B) · [guide](tasks/phase-3-offline.md)
- [ ] T3.1 Printable A4 template
- [ ] T3.2 Regional entry form, late-entry flag

## Phase 4 — Requests (spec C) · [guide](tasks/phase-4-requests.md)
- [ ] T4.1 Status machine + tests
- [ ] T4.2 Create draft, `submitRequest` with reference counter
- [ ] T4.3 Requests page and coordinator queue, timeline, `changeRequestStatus`
- [ ] T4.4 Request rules + tests

## Phase 5 — Fulfilment (spec D) · [guide](tasks/phase-5-fulfilment.md)
- [ ] T5.1 `allocate` (no double allocation) + concurrency test, `cancelAllocation`
- [ ] T5.2 `dispatch` and `receive`, partial fulfilment, exceptions
- [ ] T5.3 Fulfilment page
- [ ] T5.4 Audit page and rules

## Phase 6 — USSD (spec E) · [guide](tasks/phase-6-ussd.md)
- [ ] T6.1 Menu state machine + tests
- [ ] T6.2 Simulator page, `submitUssdRequest`, four scenarios

## Phase 7 — Dashboard · [guide](tasks/phase-7-8-dashboard-release.md)
- [ ] T7.1 Overview page and filters
- [ ] T7.2 Stock by blood group chart

## Phase 8 — Demo and release · [guide](tasks/phase-7-8-dashboard-release.md#t81-seed-script)
- [ ] T8.1 Seed script (emulator only)
- [ ] T8.2 Demo walkthrough
- [ ] T8.3 Deploy + budget alert
- [ ] T8.4 NBTS validation pack
