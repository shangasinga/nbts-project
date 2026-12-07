# Phase 3 — Offline template and regional entry (spec §2B)

Before starting: phase 2 is merged (this phase reuses `submitInventoryReport`).
Read spec §2B carefully: every bullet becomes a check in review.

---

## T3.1 Printable template

**Goal:** a one-page A4 form a health centre without internet fills in by hand.
It is the paper twin of the online form, so data typed later matches field by field.

**Read first:** `src/domain/types.ts` → `COMPONENTS`, `BLOOD_GROUPS`, `StockStatus`, `ClinicalUrgency`; the report drawer you built in T2.4 (same fields, same order).

**Start here:** `src/pages/offline.ts` exporting `mountOffline(el, ctx)`, wired in `routes.ts`. Two tabs: **Template** (this task) and **Enter a template** (T3.2).

**Template tab**
- Select a facility, or "Blank": pre-fills name, region, district and facility code (its id) on the sheet.
- A **Print** button calling `window.print()`.
- The sheet itself, in an `<article class="sheet">`:
  1. Header: "Blood stock and request report — paper template", template version `v0.1`, facility code box.
  2. Facility, region, health district · Date and time counted · Responsible staff (name, function, phone) · Signature.
  3. Stock table: rows = components, columns = 8 blood groups, empty boxes; then one column "Status" with tick boxes (Available / Quarantined / Expired).
  4. "Physically counted ☐ yes ☐ no".
  5. Requests (3 empty rows): component · blood group · quantity · required by (date/time) · urgency ☐ Emergency ☐ Urgent ☐ Routine · "Urgency set by (clinician name)".
  6. Reception at the regional hospital (filled there): received on, received by, entered on, entered by.
  7. Footer: "Template v0.1 — to be validated with NBTS. Synthetic pilot only. No patient names."

**Print CSS** — add to `src/styles/components.css`:
```css
@media print {
  @page { size: A4; margin: 12mm; }
  body { background: #fff; color: #000; }
  .demo-banner, .topbar, .page-head, .tabs, .no-print { display: none !important; }
  .main { padding: 0; max-width: none; }
  .sheet { box-shadow: none; border: 0; font-size: 10.5pt; }
  .sheet table { border-collapse: collapse; width: 100%; }
  .sheet td, .sheet th { border: 1px solid #000; height: 7mm; }
}
```
On screen, `.sheet` should look like paper: white, 210 mm max width, centred, a subtle shadow.

**Pitfalls:** no colour may carry meaning (it is printed in black and white); boxes at least 7 mm tall to write in; test with Cmd+P → "Save as PDF".

**Done when:** print preview fits exactly one A4 page and every field of the online report form has a box.

---

## T3.2 Regional entry form

**Goal:** a regional reporter types a received paper template into the platform on behalf of the facility, keeping its original date.

**Read first:**
- `src/domain/access.ts` → `canEnterForFacility` (who may pick which facility).
- `functions/src/inventory.ts` from T2.3 → the `offline_template` permission branch.
- spec §2B bullets 4–7.

**Steps — "Enter a template" tab**
1. Facility select: only `[...ctx.facilities.values()].filter((f) => canEnterForFacility(ctx.user, f))`. If empty, explain: "No paper-template facility in your regions. An administrator sets this in Administration."
2. Fields in the **same order as the paper sheet** (people type while reading it):
   date and time counted (required, max now, min 30 days ago) · responsible staff name (required) · the same stock grid as T2.4 · physically counted · received at the regional hospital on (date).
3. While typing, show a live line under the date: "Counted 3 days ago. This will be marked as a **late entry**." when entry − counted > 2 days.
4. Submit → `call("submitInventoryReport", { ...input, source: "offline_template", staffName })`.
5. In the function (extend T2.3): store `staffName`, `enteredViaFacilityId` (the reporter's hospital, if they have one; else null), `receivedAt`, and `lateEntry: enteredAt − reportedAt > 2 days`.
6. Request rows on the paper sheet: create the requests after phase 4 (leave a TODO and a disabled "Add requests from this sheet" button now).

**Where it shows (update T2.4):** rows entered through the paper route show "Paper · entered by <name> on <date>" under the facility name, and a `badge warn` "Late entry" when flagged. Freshness still uses **reportedAt** (date counted), never the entry date, so a late paper report correctly looks old.

**Pitfalls**
- Don't default "date counted" to now: that hides the delay the spec asks to show. Leave it empty and required.
- The UI filter is a convenience. The function must refuse a Littoral facility for a Centre reporter even if someone calls it from the console.

**Done when:** a Centre reporter can't select or submit for a Littoral facility (UI and function both refuse); a template counted 5 days ago shows "Late entry" and its stock is stale.
