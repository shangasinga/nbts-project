# 06 — Firebase concepts

What you need to know about each Firebase product this project uses, and the
mistakes beginners usually make with it.

---

## 1. Authentication: who you are

- **An account** = email + password (Firebase stores the password securely; we never see it).
- **`uid`**: a unique id per account. Everything about a person is keyed by it (`users/{uid}`).
- **Session**: Firebase keeps you signed in between visits. `onAuthStateChanged`
  tells us the current user at start and on every change.
- **ID token**: on every request to Firestore or Functions, the SDK sends a
  signed token proving the `uid` and `email`. The rules read it as `request.auth`.

**Key idea of this project:** being signed in proves *who you are*, not
*what you may do*. Permissions come from the `users/{uid}` profile, which only
an administrator can change. That's why a new account sees "Waiting for approval".

---

## 2. Firestore: documents and collections

Firestore isn't a table database. It stores **documents** (JSON-like objects)
grouped in **collections**:

```
facilities (collection)
  └─ 8kQ2…  (document id)  { name: "Hôpital…", region: "Centre", … }
users
  └─ <uid>  { role: "administrator", regions: [], active: true, … }
bloodRequests
  └─ abc1   { reference: "REQ-2026-000001", status: "submitted", … }
        └─ items (subcollection)
              └─ x9  { component: "RBC", bloodGroup: "O+", quantityRequested: 2 }
```
A path alternates collection / document / collection / document…

**Differences from SQL you must keep in mind:**
| SQL habit | Firestore reality | What we do |
|---|---|---|
| JOIN tables in a query | No joins | Copy small fields where they're needed (`region` on stock lines and requests; `itemsSummary` on requests) |
| Any WHERE you like | Some combinations need an **index** | Create it from the console link in the error; keep `firestore.indexes.json` |
| Count rows cheaply | Every document read is billed | Keep totals on the parent (`totals` on requests) |
| Transactions everywhere | Transactions exist but are limited | Use them in Cloud Functions for stock (§5) |

Copying a field into several documents is called **denormalisation**. It's
normal in Firestore: you trade some duplication for fast, cheap reads.

---

## 3. Reading: once vs live

| Function | Behaviour | Used for |
|---|---|---|
| `getDoc` / `getDocs` | read once | rarely here |
| `onSnapshot` | read now **and** every time it changes, until you unsubscribe | nearly everything here |

`onSnapshot` returns its unsubscribe function: always keep it and call it
(lesson 04 §5). With `includeMetadataChanges` you also learn whether data came
from the local cache or the server (`snap.metadata.fromCache`), which
`session.ts` uses to avoid creating a duplicate profile.

---

## 4. Writing

| Function | Use |
|---|---|
| `addDoc(collection, data)` | new document, Firestore picks the id (`createFacility`) |
| `setDoc(doc, data)` | create or replace a document at a known id (the profile at `users/{uid}`) |
| `updateDoc(doc, partial)` | change some fields (`updateFacility`, `updateUserAccess`) |
| `writeBatch` | several writes, all or nothing, no reads (T4.2 draft + items) |
| `serverTimestamp()` | "the server's clock at write time": the rules require it for `createdAt`/`updatedAt` so nobody can backdate |

**Offline:** writes go to the local cache immediately (the screen updates) and
to the server when the connection returns. `await updateDoc(...)` only
resolves once the server has confirmed. So offline, the drawer's "Saving…"
waits. That's honest: the server hasn't accepted it yet.

---

## 5. Transactions: the cure for "two people at once"

The problem:
```
Coordinator A reads stock line: 2 free units      Coordinator B reads: 2 free units
A writes: reserve 2 → 0 free                      B writes: reserve 2 → 0 free   ← 4 units promised, 2 exist
```
A **transaction** says: "read these documents, compute, write. If any document I
read changed before I finished, start again." In the Admin SDK (Cloud Functions):
```ts
await db.runTransaction(async (tx) => {
  const line = (await tx.get(lineRef)).data();          // 1. all reads first
  if (line.quantity - line.reservedQuantity < qty) throw new HttpsError("failed-precondition", "Not enough free units.");
  tx.update(lineRef, { reservedQuantity: line.reservedQuantity + qty });  // 2. then writes
  tx.set(allocationRef, { … });
});
```
B's transaction is retried, re-reads the line (0 free), and fails the check.
That's spec rule 5, in four lines. The T5.1 guide has a test that proves it.

Rule to remember: **in a transaction, all reads come before all writes.**

---

## 6. Cloud Functions: trusted code (from T1.2)

A **callable function** is server code the app calls like a normal function:
```ts
// functions/src/index.ts (server)
export const ping = onCall((request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  return { ok: true, uid: request.auth.uid };
});
// src/data/functions.ts (browser)
const result = await call<{}, { ok: boolean; uid: string }>("ping", {});
```
- `request.auth` is filled in by Firebase from the ID token. It can't be faked.
- Functions use the **Admin SDK**, which **ignores security rules**. So the
  function itself must check everything: who the caller is, what they may do,
  every input value. Treat input as hostile.
- `HttpsError` messages reach the browser, so write them for the user ("Not
  enough free units"), never with internal details.
- Billing: Blaze charges per call and per compute time. `maxInstances` caps runaway costs.

---

## 7. The emulators: Firebase on your laptop

`npm run emulators` runs fake Auth, Firestore (and Functions after T1.2) on your
machine, with a UI at http://localhost:4000. Use them to:
- try things without touching real data or paying;
- run the rule tests (`npm run test:rules` starts a temporary one);
- seed demo data (T8.1).

`VITE_USE_EMULATORS=true` in `.env.local` makes the app talk to them (see the
end of `src/lib/firebase.ts`). Emulator data disappears when you stop them.

---

## 8. Costs on the Blaze plan, in practice

You pay for document **reads**, **writes**, **deletes**, storage and function
time, beyond a daily free allowance. What keeps this app cheap:
- listeners are stopped when pages close (lesson 04 §5);
- lists read summaries (`itemsSummary`, `totals`), not every subdocument;
- queries are limited to the user's scope (fewer documents);
- a budget alert (T8.3) emails you before surprises.

---

## Check yourself

1. Signed in, but the app shows "Waiting for approval". Which document decides that, and who can change it?
2. Why does `region` appear on stock lines when the facility already has it?
3. Why must a function re-check permissions that the rules already check?
4. What happens if two transactions write the same document at the same moment?
5. Why do the rules insist on `serverTimestamp()` for `createdAt`?

<details><summary>Answers</summary>

1. `users/{uid}`: its `role` and `active`. Only an administrator (the rules allow nothing else).
2. Firestore has no joins; to query or secure stock by region, the region must be on the stock document itself (denormalisation).
3. Functions use the Admin SDK, which bypasses rules entirely.
4. One commits; the other is retried with fresh data and must pass its checks again.
5. So nobody can backdate or future-date a record from their browser's clock.
</details>
