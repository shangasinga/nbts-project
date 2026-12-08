# 07 — The security model

## 1. Why rules are the real security

Anyone can open the browser console and run Firestore commands with their own
account. Hiding a button proves nothing: **the browser is not under our
control.** So there are two layers:

| Layer | Where | Purpose |
|---|---|---|
| UI checks | `src/domain/access.ts` (`canOpen`, `canViewFacility` …) | Don't show people things they can't use: comfort, not security |
| Server checks | `firestore.rules` (and, from T1.2, each Cloud Function) | Refuse anything not allowed, whatever the browser sends |

Both must say the same thing. When they disagree, the server wins. If
the UI shows a button the server refuses, the user gets a "permission denied"
toast; annoying, but safe.

---

## 2. Reading `firestore.rules`, top to bottom

**Helpers: who is calling.**
```
function signedIn() { return request.auth != null; }
function me() { return get(profilePath()).data; }          // reads users/{caller}
function isActive() { return signedIn() && exists(profilePath()) && me().active == true && me().role != null; }
function isAdmin() { return hasRole('administrator'); }
```
`request.auth` is the verified token. `get()` reads another document, here the
caller's own profile, so the role comes from Firestore, not from anything the
browser claims. (Each `get()` costs one read; acceptable at this size.)

**`match /users/{uid}`: profiles.**
```
allow get:    if signedIn() && (request.auth.uid == uid || isAdmin() || isAuditor());
allow list:   if isAdmin() || isAuditor();
allow create: if signedIn() && request.auth.uid == uid && validNewProfile(uid);
allow update: if adminUpdatesAccess(uid) || selfUpdatesName(uid);
allow delete: if false;
```
- `get` = read one document; `list` = run a query. Splitting them lets
  anyone read **their own** profile without being able to list everyone's.
- `validNewProfile` is why nobody can sign up as an administrator: it requires
  `role == null`, `active == false`, `regions == []`, the token's own email, and
  server timestamps. It also uses `keys().hasOnly([...])`, so no extra fields can
  be sneaked in.
- `adminUpdatesAccess` checks **which fields changed**:
  `request.resource.data.diff(resource.data).affectedKeys().hasOnly([...])`.
  `resource` = the document before; `request.resource` = after the write. The
  last line stops an administrator from removing their own access, which could
  otherwise leave nobody able to manage the system.
- `delete: if false`: people are deactivated, never deleted, so history keeps
  saying who did what.

**`match /facilities/{facilityId}`**
- read: any **active** user (names and places, no stock), so requests can name hospitals;
- create/update: administrators only, through `validFacility(...)`, which checks every
  field's type and range, and that a paper-template facility points to a hospital that exists;
- `lastReportedAt` can't be set by hand: it's not in the allowed keys of `update`.
  Only the inventory function (T2.3) will set it.

**The final block**
```
match /{document=**} { allow read, write: if false; }
```
Anything not explicitly opened is closed. Each new collection must be opened
deliberately, with tests. This is called **deny by default**.

---

## 3. How the tests prove it: `tests/rules.test.mjs`

```js
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {    // set up data, ignoring rules
    await setDoc(doc(ctx.firestore(), "users/admin"), profile("admin", { role: "administrator", active: true }));
    …
  });
});

it("a new account cannot give itself a role", async () => {
  await assertFails(setDoc(doc(as("sneaky"), "users/sneaky"), { …role: "administrator"… }));
});
```
- `as("sneaky")` gives a Firestore client signed in as that uid.
- `assertSucceeds` / `assertFails` check the rules' answer.
- **Test the "no" cases more than the "yes" cases.** A missing rule usually
  shows up as something being allowed that shouldn't be.

A useful habit: for each new rule, first write a test that should fail, run it,
see it pass for the right reason, then try to break the rule.

---

## 4. Least privilege in this project (spec §5)

| Role | Sees | Can change |
|---|---|---|
| Facility user | own facility's stock and requests | own facility's reports and draft requests |
| Regional reporter | facilities in their regions | paper-template reports for those facilities |
| Coordinator | requests and stock in their regions (or all, if national) | request review, allocations (through functions) |
| Administrator | everything | facilities, users, roles |
| Auditor | records and audit log in scope | nothing |

"Least privilege" means each role gets the minimum it needs. When unsure, give
less: adding a permission later is easy, discovering a leak is not.

---

## 5. Personal data

Spec rule 7: no patient-identifying information. In practice:
- no field for patient name, age, ID or diagnosis, anywhere, even optional;
- helper text on free-text fields: "No patient names or identifiers";
- demo and seed data clearly fictional.

The safest personal data is the data you never collect.

---

## Check yourself

1. Someone runs `updateDoc(doc(db,"users",myUid), { role: "administrator" })` from the console. Which rule stops it, exactly?
2. What's the difference between `allow get` and `allow list`?
3. What does `affectedKeys().hasOnly([...])` protect against?
4. A new collection `notes` was added in code but no rule written. What happens when the app reads it?
5. Why aren't users ever deleted?

<details><summary>Answers</summary>

1. `allow update` on `users/{uid}`: `adminUpdatesAccess` fails (not an admin) and `selfUpdatesName` fails (changed keys include `role`, not only `displayName`/`updatedAt`).
2. `get` covers reading a single document by path; `list` covers queries over the collection.
3. Changing fields other than the listed ones in the same write (e.g. sneaking `role` into a name change).
4. The catch-all `match /{document=**}` denies it: permission denied.
5. So history (requests, allocations, audit) keeps a valid actor; accounts are deactivated instead.
</details>
