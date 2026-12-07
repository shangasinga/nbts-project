# Phase 5 — Allocation, dispatch, receipt, audit (spec §2D)

Before starting: phases 2 and 4 are merged. Read spec §2D and rules 4, 5, 6 of §6.
Everything written in this phase is written **only by Cloud Functions**.

## Data design

```
allocations/{autoId}  requestId, requestItemId, stockLineId, originFacilityId,
                      destinationFacilityId, region (destination), quantity,
                      productIdentifiers [], approvedBy, approvedAt,
                      status: allocated | dispatched | received | cancelled
deliveries/{autoId}   allocationId, requestId, quantityDispatched, dispatchedBy,
                      dispatchedAt, transportNote, quantityReceived, receivedBy,
                      receivedAt, exception, exceptionNote
auditLog/{autoId}     actorUid, action, collection, docId, at, before, after
```

**Shared helper first** — `functions/src/shared/audit.ts`:
```ts
export function audit(tx: Transaction, entry: Omit<AuditEntry, "id" | "at">) {
  tx.set(db.collection("auditLog").doc(), { ...entry, at: FieldValue.serverTimestamp() });
}
```
Every function in this phase calls it inside its transaction, so the audit can't be missing when the change happened.

---

## T5.1 `allocate`

**Goal:** a coordinator holds units from one stock line for one request item, and the same units can never be held twice.

**Read first:** `functions/src/inventory.ts` (transaction pattern from T2.3); `src/domain/freshness.ts` (copy `freshness` into `functions/src/shared/`).

**Input:** `{ requestId, requestItemId, stockLineId, quantity, productIdentifiers?: string[] }`

**Steps — all inside one `db.runTransaction`:**
1. **Reads:** caller profile; request; item; stock line; origin facility (for freshness).
2. **Checks** (throw `HttpsError("failed-precondition", "<plain message>")`):
   - caller is a coordinator in scope of the request's region (national coordinators: any);
   - request status is `approved` or `partially_fulfilled`;
   - stock line component and group equal the item's (no substitution: that is a clinical decision);
   - stock line `status === "available"` and its facility's freshness is `current`;
   - `quantity` integer ≥ 1, ≤ `item.quantityRequested − item.quantityAllocated`;
   - `quantity ≤ line.quantity − line.reservedQuantity`.
3. **Writes:** `reservedQuantity += quantity` on the line; allocation doc; movement `reservation`; `item.quantityAllocated += quantity`; request `totals.allocated`; request event "Allocated 2× O+ RBC from <facility>"; audit.

**Why this blocks double allocation:** both coordinators' transactions read the same stock line. Firestore lets only one commit; the other is retried automatically, re-reads the line with the new `reservedQuantity`, and fails the check in step 2. That is spec rule 5. Don't move the check outside the transaction.

**Test** (`functions/src/allocate.test.ts`, emulator): line with 3 available; fire `Promise.allSettled([allocate(2), allocate(2)])`. Expect exactly one fulfilled, one rejected, `reservedQuantity === 2`.

**Also:** `cancelAllocation({ allocationId, reason })`, only while `allocated` → releases the reservation (movement `reservation_release`).

**Done when:** the concurrency test passes every time (run it 5 times).

---

## T5.2 `dispatch` and `receive`

**Read first:** T5.1; spec §2D bullets 4–5.

**`dispatch({ allocationId, quantityDispatched, transportNote? })`**
- Caller: a user of the origin facility, or a coordinator in scope.
- Allocation status `allocated`; `1 ≤ quantityDispatched ≤ allocation.quantity`.
- Writes: delivery doc; allocation → `dispatched`; stock line `quantity −= quantityDispatched` and `reservedQuantity −= allocation.quantity` (any undispatched units are released); movement `dispatch`; event; audit.

**`receive({ deliveryId, quantityReceived, exception?, exceptionNote? })`**
- Caller: a user of the destination facility (or administrator).
- Delivery not yet received; `0 ≤ quantityReceived ≤ quantityDispatched`; if lower, `exception` is required.
- Writes: delivery fields; allocation → `received`; item `quantityReceived +=`; request `totals.received`; movement `receipt` (to the destination, **not** added to its stock lines: receiving units for a patient isn't stock to report); then status:
  - every item `quantityReceived ≥ quantityRequested` → `fulfilled`;
  - otherwise → `partially_fulfilled` (use `canTransition(..., "system")`);
- event and audit.

**Done when:** sending 4, receiving 3 with exception "short_delivery" leaves the request partially fulfilled, and the exception shows in its timeline.

---

## T5.3 Fulfilment page

**Read first:** `src/pages/admin.ts` (tabs); `src/pages/requests.ts` (drawer and timeline).

**Start here:** `src/pages/fulfilment.ts` → `mountFulfilment`, wired to the `allocations` route.

**Tabs and who sees what**
| Tab | Shows | Action |
|---|---|---|
| To allocate (coordinators) | approved / partially fulfilled requests with unallocated quantity | **Allocate** → drawer listing **eligible** stock lines only (same component + group, available, current, free units > 0), sorted by region match then free units. Picking a line asks for quantity and optional product identifiers. |
| To dispatch (origin facility, coordinators) | allocations `allocated` | **Confirm dispatch** → quantity, transport note |
| In transit (both ends) | deliveries without receipt | **Confirm receipt** (destination only) → quantity, exception |
| Exceptions | deliveries with an exception | read only |
| Done | received | read only |

Each list item: reference, facility A → facility B, product, quantity, age.

**Pitfall:** the eligible-lines list is a convenience; the function re-checks. Show "No current stock of O+ RBC in your scope. Stale reports are not offered." when empty.

**Done when:** the full path Submitted → Approved → Allocated → Dispatched → Received/Fulfilled can be clicked through with the right accounts.

---

## T5.4 Audit page

**Start here:** `src/pages/audit.ts` → `mountAudit`, wired to the `audit` route.

**Rules:** `auditLog`: read for administrators and auditors (national); auditors with regions see entries whose `region` is in their regions (store `region` on each entry); write false.

**Page:** filters (date range, action, actor email, record id) · table: time · who · action (plain words: "Reported stock", "Allocated") · record (link to the request or facility) · a **Changes** button opening a drawer with before/after side by side, changed fields highlighted. Newest first, 50 per page (`limit(50)` + `startAfter` for "Load more").

**Done when:** every function from T2.3, T4.2, T4.3, T5.1 and T5.2 leaves an entry that appears here.
