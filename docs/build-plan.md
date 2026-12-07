# Build plan

The MVP from the platform spec is built in small steps. Each step is a working
commit that can be run, reviewed and demonstrated on its own.

Stack: Vite + vanilla TypeScript (no UI framework), Firebase on the Blaze plan
(Auth, Firestore with offline cache, Cloud Functions, Hosting).

| Step | Scope | Status |
| ---- | ----- | ------ |
| 1 | Clean slate. Firebase settings kept. Scaffold, design tokens, app shell, routes, data model types | Done |
| 2 | Sign-in, user roles and scopes, facility registry, Firestore rules and rule tests | Done |
| 3 | Inventory reporting: reported vs verified, freshness and stale flags, movement history | Next |
| 4 | Offline template (printable) and regional entry on behalf of a facility | |
| 5 | Hospital requests: statuses, items, comments and decisions, ageing | |
| 6 | Cloud Functions: allocation in a transaction (no double allocation), dispatch, receipt, partial fulfilment, exceptions, audit log | |
| 7 | USSD simulator writing into the same request queue | |
| 8 | National and regional dashboard with filters | |
| 9 | Synthetic demo seed, guided demo scenario (spec §9), deploy | |

## Rules that every step keeps

- The application never decides clinical urgency, compatibility, eligibility or allocation approval.
- Stale or unreported stock is never shown as confirmed available stock.
- The original report date and the entry date are both stored.
- Stock changes are recorded as movements; history is never overwritten.
- Allocation, dispatch, receipt and audit records are written only by Cloud Functions.
- Web, offline-template and USSD requests share one workflow and keep their source channel.
- Synthetic data only. No patient-identifying information.

## Design direction

Calm and operational. Neutral surfaces, deep petrol for structure and actions,
burgundy only for blood-group marks and critical urgency, and green, amber or
slate for stock status and report freshness. Type: Public Sans with IBM Plex
Mono for references and figures.

## Step 2 notes

- Roles and scopes live in `users/{uid}`. Firestore rules read that profile on
  every request, so a change of role takes effect at once. (Step 6 can mirror
  them into custom claims if read costs matter.)
- A new account creates its own profile with no role and `active: false`. It
  sees only the "waiting for approval" screen until an administrator assigns a
  role and scope.
- Scopes: facility users act for one facility; regional reporters for one or
  more regions; coordinators and auditors for regions, or nationally when no
  region is ticked; administrators nationally.
- The facility registry (names and locations, no stock) is readable by every
  active user so requests can name origins and destinations. Stock records in
  step 3 are restricted by scope.
- Facilities and users are deactivated, never deleted, so history keeps its actors.
