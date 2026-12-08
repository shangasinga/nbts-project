# 02 — The TypeScript you need here

TypeScript is JavaScript plus **types**: labels that say what shape a value
has. The compiler (`npm run typecheck`) reads them and refuses code that
would break at runtime. Types vanish when the code runs; they only protect you
while you write.

Every feature below appears in this repo. Each has a real example and the file
it comes from.

---

## 1. Interfaces: the shape of an object

`src/domain/types.ts`
```ts
export interface Facility {
  id: string;
  name: string;
  region: Region;
  reportingViaFacilityId: string | null;   // a string OR null
  lastReportedAt: Timestamp | null;
  createdAt?: Timestamp;                   // ? = may be missing
}
```
Any object used as a `Facility` must have these fields with these types.
Write `facility.nmae` and the editor underlines it before you run anything.

`string | null` vs `?`: `| null` means the field is always there but may be
empty; `?` means the field may not exist at all. Firestore documents
created before a field existed won't have it, so timestamps added later
use `?`.

---

## 2. Union of literals: a closed list of allowed values

```ts
export type Role = "facility_user" | "regional_reporter" | "coordinator" | "administrator" | "auditor";
```
`role = "admin"` is now a compile error: typos in status names, roles and
blood groups can't happen. This is the most useful TypeScript feature in this
project.

---

## 3. `as const` + `typeof X[number]`: one list, used as values AND as a type

```ts
export const REGIONS = ["Adamaoua", "Centre", /* … */ "Sud-Ouest"] as const;
export type Region = (typeof REGIONS)[number];
```
- `as const` says "this array will never change, remember each exact string".
- `(typeof REGIONS)[number]` means "the type of any element of that array",
  i.e. `"Adamaoua" | "Centre" | …`.

Why: the same list is needed **at runtime** (to draw the region `<select>` in
`admin.ts`) and **at compile time** (to type `Facility.region`). Writing it once
means they can never disagree.

---

## 4. Discriminated unions: "one of these shapes", told apart by a field

`src/auth/session.ts`
```ts
export type SessionState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "signed_out" }
  | { kind: "pending"; email: string; uid: string; profile: AppUser | null }
  | { kind: "active"; profile: AppUser };
```
Each shape has a `kind`. When code checks `kind`, TypeScript **narrows**: it
knows which other fields exist. In `src/main.ts`:
```ts
switch (s.kind) {
  case "error":
    mountStartupError(root, s.message);   // s.message exists here…
    return;
  case "active":
    user = s.profile;                      // …and s.profile exists here
```
Writing `s.profile` inside `case "error"` is a compile error. This makes
impossible states impossible: you can't be "active" without a profile.

**React comparison:** the same pattern is common with `useReducer` actions:
`{ type: "add", item } | { type: "remove", id }`.

---

## 5. Utility types: build new types from existing ones

| Utility | Meaning | Where |
|---|---|---|
| `Record<K, V>` | an object with every key K mapping to V | `ROLE_LABELS: Record<Role, string>` in `access.ts`: forget a role and it won't compile |
| `Omit<T, "a" \| "b">` | T without some fields | `FacilityInput = Omit<Facility, "id" \| "lastReportedAt" \| …>`: what the form edits |
| `Pick<T, "a" \| "b">` | only some fields | `UserScopeInput = Pick<AppUser, "role" \| "facilityId" \| "regions" \| "active">` in `validate.ts` |
| `Partial<T>` | every field optional | used in test helpers (lesson 10) |

Why: when `Facility` gains a field, `FacilityInput` updates by itself. Copying
the fields by hand would drift.

---

## 6. Generics: a function that works for any type you name

`docs/tasks/phase-0-1-setup.md` → T1.2:
```ts
export async function call<In, Out>(name: string, input: In): Promise<Out> { … }

const result = await call<{ requestId: string }, { reference: string }>("submitRequest", { requestId });
result.reference   // typed!
```
`<In, Out>` are type parameters: placeholders filled in at each use.
You already use generics: `Set<Listener>`, `Map<string, Facility>`,
`Promise<void>`, `querySelector<HTMLInputElement>(…)`.

---

## 7. `async` / `await` and Promises

A **Promise** is "a value that will arrive later" (from the network, a timer…).
`await` pauses the function until it arrives, without freezing the page.

`src/data/facilities.ts`
```ts
export async function updateFacility(id: string, input: FacilityInput): Promise<void> {
  const fb = await firebase();                        // wait for Firebase to be ready
  await updateDoc(doc(fb.db, "facilities", id), { … }); // wait for the write
}
```
Errors: a failed `await` **throws**. Catch it with `try { … } catch (err) { … }`,
as `admin.ts` does around saves, so the user gets a toast instead of nothing.

`void startSession();` (end of `main.ts`): `void` says "I'm deliberately not
waiting for this Promise". The linter would otherwise warn that it's floating.

---

## 8. The small operators you'll see everywhere

| Code | Meaning | Example |
|---|---|---|
| `a?.b` | `a.b`, or `undefined` if `a` is null/undefined (no crash) | `document.getElementById("main")?.focus()` |
| `a ?? b` | `a`, unless it's null/undefined, then `b` | `user.displayName ?? email` |
| `a!` | "trust me, this isn't null" | `ROUTES[0]!` in `main.ts` |
| `x as T` | "treat x as type T" | `snap.data() as Omit<AppUser, "uid">` |
| `import type { … }` | import only for types; disappears at runtime | top of most files |

Use `!` and `as` rarely: they switch the safety check off. In this code they
appear where we know more than the compiler (e.g. `ROUTES[0]` is a non-empty
array we wrote ourselves; `snap.data()` comes from a collection whose rules
guarantee the shape).

Why `ROUTES[0]!` is needed at all: `tsconfig.json` turns on
`noUncheckedIndexedAccess`, which makes `array[i]` possibly `undefined`. Stricter,
but it catches real "index out of range" bugs.

---

## 9. DOM types

```ts
const form = e.target as HTMLFormElement;
form.querySelector<HTMLButtonElement>("button[type=submit]");
```
Every HTML element has a type (`HTMLInputElement` has `.value`, `HTMLSelectElement`
has `.options` …). The `<…>` on `querySelector` tells TypeScript which one you
expect, so `.value` autocompletes.

---

## 10. The strict settings and why

`tsconfig.json` → `"strict": true`, `noUnusedLocals`, `noUnusedParameters`,
`noUncheckedIndexedAccess`. They make the compiler pickier. That's annoying in
the first week and saves you hours of debugging later. A codebase that compiles
under strict mode has far fewer "undefined is not a function" crashes.

---

## Check yourself

1. Why does `REGIONS` use `as const`?
2. In `switch (s.kind)`, why can you read `s.message` only in some cases?
3. What's the difference between `facilityId: string | null` and `facilityId?: string`?
4. What does `await` do if the Promise fails, and how does `admin.ts` handle it?
5. Add a sixth role `"pharmacist"` to `Role`. Which line of `access.ts` stops compiling, and why is that good?

<details><summary>Answers</summary>

1. So TypeScript remembers each exact string and `Region` becomes their union; the same list serves the dropdown and the type.
2. Discriminated union: checking `kind` narrows `s` to one shape, and only the `error` and `unconfigured` shapes have `message`.
3. The first always has the field (maybe null); the second may not have the field at all.
4. It throws; `admin.ts` wraps the save in `try/catch` and shows a warning toast, re-enabling the button.
5. `ROLE_LABELS` and `ROLE_HELP` (typed `Record<Role, string>`) are missing the new key. The compiler forces you to label every role, so no screen shows `undefined`.
</details>
