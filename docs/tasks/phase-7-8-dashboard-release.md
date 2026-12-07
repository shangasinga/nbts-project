# Phase 7 — Dashboard (spec §3) and Phase 8 — Demo and release

---

## T7.1 Overview page

**Goal:** the first screen answers three questions in five seconds: how much
**confirmed** stock is there, which reports can't be trusted, and which requests
are waiting.

**Read first:** spec §3 (the list of indicators is the checklist);
`src/domain/freshness.ts` (`confirmedUnits`); `src/data/inventory.ts` and
`src/data/requests.ts` (reuse the scoped listeners; don't write new queries).

**Start here:** `src/pages/dashboard.ts` → `mountDashboard`, wired to the `dashboard` route. Put the counting in `src/domain/dashboard.ts` as pure functions with tests:
```ts
export function summarise(lines: StockLine[], facilities: Facility[], requests: BloodRequest[], f: Filters, now: Date): Summary
```

**Layout**
1. **Title as a finding:** e.g. "412 confirmed units · 3 facilities not reporting". Computed, not fixed text.
2. **Filters** (one row): region · facility · component · blood group · reporting period (today / 7 days / 30 days). Facility users see their own facility and no region filter.
3. **KPI row**, each with a one-line foot:
   - Facilities reporting: `12 / 15` (current ÷ active participating)
   - Confirmed available units: number; foot "+86 units in stale reports, not counted"
   - Stale or missing reports: number, amber when > 0
   - Facilities with low or no stock: low = below a threshold per blood group (start with 5 units; make it a constant to discuss with NBTS)
   - Requests: awaiting review · awaiting allocation · partially fulfilled · awaiting receipt (four small figures in one card)
4. **Two lists side by side:** "Reports needing attention" (stale/missing, oldest first, with the hospital that enters them for paper facilities) and "Oldest open requests" (top 5 by waiting time).
5. T7.2 chart.

**Pitfalls:** every number must be reproducible on the Inventory or Requests page with the same filters (review compares them). Never add stale units into a total, even "for information": show them separately.

**Done when:** numbers match the other pages; the page reads well at 390 px.

---

## T7.2 Stock by blood group chart

**Read first:** `CODEBASE.md` §7 (colours).

**Build:** HTML rows, not a chart library: 8 rows (O- … AB+), each a bar made of two `div`s with `%` widths: **confirmed** in `var(--primary)` and **stale/unconfirmed** in a hatched `var(--stale-soft)`, labelled at the right ("38 confirmed · 12 not confirmed"). A legend above. The blood-group mark (`.blood-group`) on the left. Scale to the largest row.

**Done when:** readable on a phone; a screen reader reads each row as one sentence (`aria-label` on the row).

---

## T8.1 Seed script

**Goal:** one command gives a full demo, the spec §9 scenario, in the emulator.

**Read first:** spec §9 (facilities A, B, C and the 7 steps); `tests/rules.test.mjs` (`withSecurityRulesDisabled` shows the data shapes).

**Start here:** `scripts/seed.mjs`, run with `node scripts/seed.mjs`:
```js
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

if (!process.env.FIRESTORE_EMULATOR_HOST && !process.argv.includes("--i-know-this-is-production")) {
  console.error("Refusing to seed: start the emulators (npm run emulators) first.");
  process.exit(1);
}
initializeApp({ projectId: process.env.GCLOUD_PROJECT ?? "demo-nbts" });
```
Root `package.json`: `npm i -D firebase-admin`, script `"seed": "FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 node scripts/seed.mjs"`.

**Create**
- Facilities: a regional hospital per demo region (Centre, Littoral, Extrême-Nord); **A** district hospital, online, reported 2 h ago; **B** health centre, paper template via the Centre regional hospital, counted 3 days ago and entered yesterday (late entry); **C** district hospital, online, last report 9 days ago (stale). Names clearly fictional ("Hôpital de District Fictif A").
- Users, all with password `demo-pass-2026` (emulator only): `admin@demo.test`, `coord@demo.test` (national), `centre.reporter@demo.test`, `facility.a@demo.test`, `facility.c@demo.test`, `auditor@demo.test`. Create each in Auth with a fixed uid, then its `users/{uid}` profile.
- Stock: write `stockLines` + `inventoryRecords` + movements the way T2.3 does (copy the shape), varied quantities, a few zeros, a quarantined line.
- Requests: one submitted (web), one under review, one approved with a partial allocation, one simulated USSD.
- Print a table of logins at the end.

**Done when:** `npm run emulators` then `npm run seed` gives a working demo in under a minute; running it twice gives the same result (use fixed ids; `set`, not `add`).

---

## T8.2 Demo walkthrough

**Start here:** `docs/demo-script.md`. For each step of spec §9: the account to sign in with, the page, what to click, what the audience should notice (one sentence), and what to say about the limits ("urgency is recorded, not decided by the app").

**Done when:** someone who has never seen the app runs the demo from the document alone. Ask a friend to try.

---

## T8.3 Deploy

**Steps**
1. Google Cloud console → Billing → **Budgets & alerts** → a monthly budget (for example 10 USD) with emails at 50 / 90 / 100 %. Blaze has no hard cap; this is your warning.
2. `firebase.json`: check `hosting.public` is `dist` and `predeploy` builds functions.
3. `npm run deploy` (builds the app, deploys hosting, rules, indexes and functions).
4. Firebase console → Authentication → Settings → **Authorized domains**: your `*.web.app` domain is there.
5. On a phone with mobile data: open the URL, sign in, report stock, and check the offline badge by turning on airplane mode.

**Done when:** the hosted app works end to end on a phone.

---

## T8.4 NBTS validation pack

**Start here:** `docs/nbts-validation.md`, a one-page table:

| Question (spec §10) | What the prototype assumes | Where in the app | To confirm with NBTS |
|---|---|---|---|

Fill it with the assumptions you made: the components list, the reporting interval and grace days, the low-stock threshold, the request statuses, who approves, the paper template fields, the USSD short code and owner, the late-entry threshold (2 days).

**Done when:** every assumption you made in phases 2–7 is in the table.
