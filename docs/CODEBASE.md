# Codebase tour

Read this once before your first task. It explains how the app starts, how a
page is built, and which existing file to copy for each kind of work.

## 1. What runs where

```
Browser (Vite + TypeScript)                Firebase (Blaze)
───────────────────────────               ─────────────────────────────
src/main.ts      boots the app             Auth        who is signed in
src/auth/        who is signed in          Firestore   all data
src/pages/       one file per screen       Rules       firestore.rules — what the
src/data/        reads/writes Firestore                 browser may read/write
src/domain/      pure logic, no Firebase   Functions   functions/ (from T1.2) — every
src/ui/          HTML helper, drawer, ...               write that must be trusted
```

Rule of thumb: **if a write must never be faked or done twice** (stock,
allocation, dispatch, receipt, audit), it goes in a Cloud Function. The browser
only calls the function. Everything else (facilities, users, drafts) is written
from the browser and checked by `firestore.rules`.

## 2. Start-up, step by step

Open these files side by side and follow the numbers.

1. **`index.html`** loads `src/main.ts`.
2. **`src/main.ts`** (bottom of the file):
   `onSession(onState)` then `startSession()`.
3. **`src/auth/session.ts` → `startSession()`**
   - imports `src/lib/firebase.ts` (reads `.env.local`, creates `auth` and `db`),
   - listens to `onAuthStateChanged`,
   - when someone is signed in, `watchProfile()` listens to `users/{uid}`,
   - calls `set(...)` with one of: `loading`, `unconfigured`, `error`,
     `signed_out`, `pending`, `active`.
4. **`src/main.ts` → `onState()`** draws the screen for that state.
   For `active` it starts the facility listener and calls `drawApp()`.
5. **`drawApp()`** reads the `#hash` (`currentRouteId()` in
   `src/app/routes.ts`), draws the shell (`src/app/shell.ts`), then either calls
   the route's `mount` function or shows the placeholder.
6. Changing the hash (`#inventory`) calls `drawApp()` again. Before drawing, it
   calls the previous page's cleanup so its Firestore listeners stop.

## 3. How a page works

The contract is in **`src/app/page.ts`**:

```ts
export type PageMount = (el: HTMLElement, ctx: PageContext) => (() => void) | void;
// ctx.user        the signed-in AppUser (role, facilityId, regions)
// ctx.facilities  Map of all facilities, kept live
```

A page:
1. draws its frame once with `mount(el, html\`...\`)`,
2. starts listeners (`watchSomething(...)`) that redraw **only the part that changes**,
3. handles clicks with one `el.onclick = (e) => { ... closest("[data-...]") ... }`,
4. returns a function that stops the listeners.

**Copy `src/pages/admin.ts`.** It shows all of it: tabs, filters, a table,
a drawer form with validation, toasts, live data, cleanup.

To add a page:
1. Create `src/pages/<name>.ts` exporting `mount<Name>(el, ctx)`.
2. In `src/app/routes.ts`, import it and add `mount: mount<Name>` to the route.
3. Who may open it is in `ROUTE_ROLES` in `src/domain/access.ts`.

## 4. Writing HTML safely

`src/ui/html.ts`:

```ts
html`<td>${facility.name}</td>`        // escaped: safe for any data
html`<ul>${items.map((i) => html`<li>${i}</li>`)}</ul>`  // nested html is kept
raw("<svg>…</svg>")                     // ONLY for markup written in this repo
```

Never pass Firestore data, form input or USSD input to `raw`.
`false`, `null` and `undefined` render as nothing, so
`${cond ? html`...` : ""}` is the normal way to show something conditionally.
For an attribute that must read `"true"`/`"false"`, write `${String(bool)}`.

## 5. Reading and writing Firestore

Pattern in **`src/data/facilities.ts`**:

```ts
export function watchX(onData, onError): Unsubscribe   // live list, works offline
export async function createX(input): Promise<string>  // browser write
```

- Always `await firebase()` to get `db`; never import `src/lib/firebase.ts`
  directly from a page (the config error screen depends on that).
- Use `serverTimestamp()` for `createdAt`/`updatedAt`; the rules check them.
- A list query must match the rules. If the rules only allow a region, the query
  must filter by that region too, or Firestore refuses the whole query.

## 6. Types and pure logic

- **`src/domain/types.ts`**: every collection and field. Read the comment at the
  top: it lists all collections. Add fields here first, then use them.
- **`src/domain/access.ts`**: who may do what. The UI uses it to hide things;
  `firestore.rules` and the functions enforce the same thing on the server.
- **`src/domain/validate.ts`**: form checks returning `{ field: message }`.
  `showErrors(form, errors)` in `src/ui/overlay.ts` puts each message next to
  its field (`<span class="err" data-err="field">`).

Pure files have no Firebase imports, so they can be unit tested (T1.1).

## 7. UI building blocks

| Need | Use | Example in |
|---|---|---|
| Side panel with a form | `openDrawer({ title, body, footer })` | `admin.ts` → `editFacility` |
| Short confirmation | `toast("Saved.")` / `toast("…", "warn")` | `admin.ts` |
| Disable a button while saving | `setBusy(btn, true)` | `admin.ts` |
| Read a form field | `str(new FormData(form), "name")` | `admin.ts` |
| Icons | `icon("inventory")` (add new paths in `src/ui/icons.ts`) | `shell.ts` |
| Status pill | `<span class="badge ok|warn|stale|info|critical">` | `components.css` |
| Blood group mark | `<span class="blood-group">O+</span>` | `components.css` |
| Table that stacks on phones | `<table class="data stack">` | `admin.ts` |

Colour meaning (keep it): petrol = structure and actions; green = ok/current;
amber = needs attention/due; slate = stale/inactive; burgundy = blood groups and
critical urgency only. Don't add new colours; use `src/styles/tokens.css`.

## 8. Security rules

- **`firestore.rules`**: helper functions at the top (`me()`, `isActive()`,
  `isAdmin()`), then one `match` per collection, then a final block that closes
  everything not listed.
- **`tests/rules.test.mjs`**: `beforeEach` seeds users and a facility with rules
  disabled; each `it(...)` uses `as("uid")` to act as that user and
  `assertSucceeds` / `assertFails`.
- When you open a new collection, add its `match` block **and** tests in the
  same PR. Run `npm run test:rules`.

## 9. Commands

| Command | What it does |
|---|---|
| `npm run dev` | app at http://localhost:5173 |
| `npm run typecheck` | TypeScript errors only, fast |
| `npm run build` | typecheck + production build into `dist/` |
| `npm run emulators` | local Auth/Firestore(/Functions) + UI at http://localhost:4000 |
| `npm run test:rules` | rule tests on a temporary emulator |
| `npm test` | unit tests (from T1.1) |

Run `npm run typecheck` before every push. A PR that doesn't typecheck is sent back.
