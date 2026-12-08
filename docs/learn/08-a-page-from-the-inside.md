# 08 — A page from the inside: `src/pages/admin.ts`

This is the most complete page in the app, and the template for every page
you'll build. Read it top to bottom with this lesson beside it. Sections
below follow the file's order.

---

## 1. Imports: what the page depends on

```ts
import type { PageContext } from "../app/page";                    // the contract with main.ts
import { createFacility, updateFacility, watchFacilities } from "../data/facilities";
import { updateUserAccess, watchUsers } from "../data/users";      // data layer only, no Firebase
import { ROLE_HELP, ROLE_LABELS, scopeLabel } from "../domain/access";
import { FACILITY_TYPES, REGIONS, type AppUser, … } from "../domain/types";
import { hasErrors, validateFacility, validateUserScope } from "../domain/validate";
import { html, mount, type SafeHtml } from "../ui/html";
import { icon } from "../ui/icons";
import { openDrawer, setBusy, showErrors, str, toast } from "../ui/overlay";
```
Notice what's **not** imported: nothing from `firebase/...`. The page doesn't
know Firestore exists. That's the dependency rule from lesson 01 working.

---

## 2. Constants outside the function

```ts
type Tab = "facilities" | "users";
const RELAY_TYPES: FacilityType[] = ["regional_hospital", "regional_centre", "district_hospital"];
```
Things that never change go outside `mountAdmin`. They're created once, not
on each visit, and anyone reading the file sees the page's rules at the top.

---

## 3. Page state

```ts
let tab: Tab = "facilities";
let facilities: Facility[] = [];
let users: AppUser[] = [];
const loaded = { facilities: false, users: false };
let q = "";
let region: Region | "" = "";
```
Everything the page shows is computed from these six values. `loaded`
distinguishes "no data yet" (show "Loading…") from "loaded, and empty" (show
"No facilities yet" with a button). Mixing those two up is a classic beginner
bug: users see "no data" for a second, then data appears.

---

## 4. The frame, drawn once

`mount(el, html\`…\`)` draws the title, the **Add facility** button, the
tabs placeholder, the search and region filters, and an empty `#adm-body`.
Then the page keeps references to the two areas it will redraw:
```ts
const tabsEl = el.querySelector<HTMLElement>("#adm-tabs")!;
const bodyEl = el.querySelector<HTMLElement>("#adm-body")!;
```
(Lesson 04 §3 explains why the inputs live outside the redrawn areas.)

---

## 5. Small pure helpers inside the page

```ts
function facilityMap(): Map<string, Facility> { return new Map(facilities.map((f) => [f.id, f])); }
function matches(text: string): boolean { return !q || text.toLowerCase().includes(q); }
```
Short functions with a clear name make the table code read like a sentence:
`facilities.filter((f) => (!region || f.region === region) && matches(...))`.

---

## 6. Draw functions: state in, HTML out

`drawTabs()`, `drawBody()`, `facilitiesTable()`, `usersTable()`.

Look at `facilitiesTable()`. It handles **every state** in order:
1. not loaded → "Loading facilities…";
2. loaded, no facilities at all → an empty state that explains what to do,
   with the button to do it;
3. facilities exist but none match the filters → "No facility matches these filters.";
4. otherwise → the table.

**Lesson:** a professional screen designs its empty, loading and error states
as carefully as the full one. Beginners often only design the full one.

In `usersTable()`:
```ts
.sort((a, b) => Number(!!a.role) - Number(!!b.role))
```
`!!a.role` turns the role into `true`/`false`; `Number(...)` makes it 1/0.
Sorting by that puts people **without** a role (0) first: the ones the
administrator needs to act on. A small product decision expressed in one line.

---

## 7. `editFacility(existing)`: one drawer for both "add" and "edit"

```ts
const f: FacilityInput = existing ?? { name: "", type: "district_hospital", region: region || "Centre", … };
```
`existing ?? defaults`: one form serves both cases. Title, button text and
the save call change with `existing ? … : …`.

Inside:
- **`relays`**: only active hospitals of suitable types (and not itself) can be
  the one that enters paper reports.
- **`syncRelay()`** shows the relay field only when "Paper template" is
  selected. It runs on every `change` in the form and once at the start.
  Showing only the fields that apply makes forms shorter and errors rarer.
- **On submit**, the sequence every form in this app follows:
  ```ts
  e.preventDefault();                       // 1. stop the browser's own form submission
  const input = { …read with str(fd, …)… }; // 2. read the form into a typed object
  const errors = validateFacility(input);   // 3. validate with a pure function (domain/)
  showErrors(form, errors);                 // 4. show messages next to fields
  if (hasErrors(errors)) return;
  setBusy(btn, true);                       // 5. disable the button: no double submit
  try {
    await (existing ? updateFacility(existing.id, input) : createFacility(input)); // 6. save
    drawer.close(); toast("…");             // 7. success: close and confirm
  } catch (err) {
    toast("Could not save…", "warn");       // 8. failure: say so, re-enable
    setBusy(btn, false);
  }
  ```
  Memorise this sequence. Every form you build (report stock, new request,
  allocate…) follows it.

Why validate in the browser **and** in the rules? Browser validation gives
fast, friendly messages; the rules make it impossible to bypass. Different
jobs.

---

## 8. `editUser(u)`: guarding against mistakes

```ts
const isSelf = u.uid === ctx.user.uid;
```
When an administrator edits their own account, other roles are disabled and
"Account active" is locked, with a notice explaining why. The rules enforce
the same thing (lesson 07). Good UI prevents the mistake; the rules make it
impossible.

`sync()` shows **Facility** only for facility users, and **Regions** for the
roles that use them. Its "leave all unticked for national" hint appears for
coordinators and auditors, not for regional reporters, who must pick at least one.

---

## 9. Wiring events

- `el.onclick`: one delegated handler for tabs, Add, Edit and Assign role (lesson 04 §4).
- `#adm-q` `oninput` and `#adm-region` `onchange` update state and call `drawBody()`.

Note `oninput` (every keystroke) for search and `onchange` (after choosing) for
a select. Each fits how that control is used.

---

## 10. Starting data and returning cleanup

```ts
const stopF = watchFacilities((list) => { facilities = list; loaded.facilities = true; drawTabs(); drawBody(); }, loadError("facilities"));
const stopU = watchUsers((list) => { users = list; loaded.users = true; drawTabs(); drawBody(); }, loadError("users"));
drawTabs(); drawBody();     // first paint, showing "Loading…"
return () => { stopF(); stopU(); el.onclick = null; };
```
`loadError("facilities")` is a function that **returns** a function: it
builds an error handler with the right word in its message. This is called a
**higher-order function** or a **factory**.

---

## What to copy into every new page

1. Imports from `data/`, `domain/`, `ui/` only.
2. State variables at the top of `mount…`.
3. Frame drawn once; small areas redrawn by `draw…()`.
4. Loading / empty / no-match / full states.
5. One delegated click handler with `data-…` attributes.
6. Forms: read → validate → show errors → busy → save → close + toast / warn.
7. Listeners started at the end; their stops returned as cleanup.

## Check yourself

1. Why does `facilitiesTable()` check `loaded.facilities` before `facilities.length`?
2. What prevents an administrator from clicking Save twice and creating two facilities?
3. Why is `RELAY_TYPES` outside `mountAdmin`?
4. Name the 8 steps of the submit sequence.
5. What does `loadError("users")` return?

<details><summary>Answers</summary>

1. To show "Loading…" rather than "No facilities yet" before the first data arrives.
2. `setBusy(btn, true)` disables the button until the save finishes or fails.
3. It never changes; defined once, visible at the top as a page rule.
4. preventDefault · read the form · validate · show errors (stop if any) · set busy · save · success: close + toast · failure: warn + un-busy.
5. A function `(err) => { … toast("Could not load users…") }`, an error handler made for that word.
</details>
