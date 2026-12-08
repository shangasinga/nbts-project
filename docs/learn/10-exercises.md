# 10 — Exercises

Do these on a throwaway branch. Nothing here goes into the app.
```bash
git checkout rebuild/mvp-foundation && git pull
git checkout -b practice
```
When finished: `git checkout rebuild/mvp-foundation && git branch -D practice`.

Run `npm run dev` with the app open while you work: Vite reloads on every save.
Each exercise says which lessons it practises. Hints are folded; try first.

---

## E1. Follow the start-up in the debugger (lesson 03)

1. Chrome → Option+Cmd+I → **Sources** → Cmd+P → `session.ts`.
2. Click the line number of `set({ kind: "signed_out" });` and of `set({ kind: "active", profile });` to add breakpoints.
3. Reload. When it stops, hover `state` and `next`. Press F8 to continue.
4. Write down, in order, every `kind` the session goes through when you're already signed in as admin.

<details><summary>Expected</summary>`loading` → `active` (via `watchProfile`). Signed out: `loading` → `signed_out`.</details>

---

## E2. Change a label safely (lessons 01, 02)

Rename "Auditor (read only)" to "Auditor — read only" everywhere it appears.
1. Find it: `grep -rn "Auditor (read only)" src`.
2. How many places did you change? Why only that many?

<details><summary>Answer</summary>One: `ROLE_LABELS` in `src/domain/access.ts`. Every screen reads the label from there. That's why it exists.</details>

---

## E3. Break the type system on purpose (lesson 02)

1. In `src/domain/types.ts`, add `"pharmacist"` to `Role`.
2. Run `npm run typecheck`. Read every error. For each, say in one sentence why TypeScript complains.
3. Undo with `git checkout -- src/domain/types.ts`.

<details><summary>Expected</summary>`ROLE_LABELS` and `ROLE_HELP` are `Record<Role, string>` and miss the new key. Nowhere else is affected because other code only compares known roles.</details>

---

## E4. Prove `html` escapes (lesson 04)

1. In Administration, add a facility named `<b>Bold?</b> Test`.
2. Look at the table. Is it bold? Inspect the cell (right-click → Inspect). What's in the HTML?
3. Explain in two sentences what would happen if `facilitiesTable()` used `raw(f.name)`.

<details><summary>Answer</summary>It shows the tags as text; the HTML contains `&lt;b&gt;`. With `raw`, the tags would be interpreted; a malicious name could run script in every administrator's browser (XSS).</details>

---

## E5. Add a counter to the Facilities tab (lessons 04, 08)

Goal: under the toolbar, a line "Showing 3 of 5 facilities" that updates with the search and region filter.

1. Where do you compute it? (Hint: you already have `rows` and `facilities` in `facilitiesTable()`.)
2. Put it at the top of the HTML returned by `facilitiesTable()`.
3. Type in the search box: does it update? Does the search box keep focus? Why?

<details><summary>Hint</summary>`html\`<p class="hint" style="padding: 8px 24px">Showing ${rows.length} of ${facilities.length} facilities</p>\`` before the table. It updates because `oninput` calls `drawBody()`; focus is kept because the input is outside `#adm-body`.</details>

---

## E6. Find the leak (lessons 04, 05)

1. In `src/pages/admin.ts`, temporarily change the last line to `return () => { el.onclick = null; };` (no `stopF(); stopU();`).
2. Add `console.log("facilities update", list.length)` at the top of the `watchFacilities` callback.
3. Go Overview → Administration → Overview → Administration three times. Then edit a facility.
4. How many log lines appear for one edit? Why? What would it cost on Blaze?
5. Undo your changes.

<details><summary>Answer</summary>One per visit (4 if you visited 4 times): each visit started a listener that was never stopped. Each keeps reading documents on every change, and each read is billed.</details>

---

## E7. Write your first rule test (lesson 07)

In `tests/rules.test.mjs`, inside `describe("users", …)`, add:
"a facility user cannot deactivate another user". Use `as("fac")` and
`updateDoc(doc(..., "users/admin"), { active: false, updatedAt: serverTimestamp() })`.
Run `npm run test:rules`. Then **break the rule on purpose** (in `firestore.rules`,
temporarily make `adminUpdatesAccess` return `true`) and run again: your test
must fail. Undo.

<details><summary>Why break it?</summary>A test that never fails proves nothing. Seeing it go red when the rule is wrong proves the test checks what you think.</details>

---

## E8. Read and explain (lessons 03, 05)

Without running anything, answer in writing:
1. In `main.ts`, why does `onState` call `resetRoot()` for every state except `active`?
2. In `session.ts`, why is `nameForNewProfile` set before `createUserWithEmailAndPassword` and not after?
3. In `shell.ts`, what does the `AbortSignal` passed to `bindSessionMenu` clean up, and why is it needed?

<details><summary>Answers</summary>

1. Leaving the app (sign-out, error…) must stop the current page's listeners and the facility listener, and remove click handlers. `active` keeps them if the user stays.
2. Creating the account fires `onAuthStateChanged` → `watchProfile` may create the profile before `createUser…` returns; the name must already be waiting.
3. The `document`-level click and keydown listeners added for the menu. The shell is redrawn on each navigation; without aborting, each redraw would add more listeners to `document`.
</details>

---

## E9. Mini-project: a "Help" page (everything)

Build `src/pages/help.ts` showing the five roles with their `ROLE_HELP` text,
and the current user's role highlighted.
1. New route in `src/app/routes.ts` (`id: "help"`, `icon: "info"`, `step: 0`, `plan: []`, `mount: mountHelp`).
2. Allow every role in `ROUTE_ROLES` (`src/domain/access.ts`).
3. Page: `mountHelp(el, ctx)` → `mount(el, html\`…\`)` with a `.card` per role; the user's own one with `.badge.info` "Your role".
4. No listeners needed: what should it return?

<details><summary>Hint for 4</summary>Nothing (or an empty function): `PageMount` allows `void`. No listeners means nothing to clean up.</details>

When this works, you're ready for T0.1 → T1.1. Delete the `practice` branch.
