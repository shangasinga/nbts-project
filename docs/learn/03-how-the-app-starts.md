# 03 — How the app starts

We follow one real visit, from typing the address to seeing the Administration
page. Open each file as it comes up.

---

## Stop 1 — `index.html`

```html
<div id="app" aria-live="polite"></div>
<script type="module" src="/src/main.ts"></script>
```
One empty `<div>`. Everything you ever see is drawn into it by TypeScript.
**React comparison:** identical to React's `<div id="root">` +
`createRoot(document.getElementById("root"))`.

Vite (the dev server) turns `main.ts` into JavaScript the browser can run, on
the fly in development (`npm run dev`) and into optimised files in `dist/` when
you run `npm run build`.

---

## Stop 2 — `src/main.ts`, top of the file

```ts
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
```
Vite lets you import CSS from TypeScript; it injects it into the page.

Then module-level variables, the app's memory while the tab is open:
```ts
const facilities = new Map<string, Facility>();  // registry, kept live
let stopFacilities: (() => void) | null = null;  // how to stop that listener
let stopPage: (() => void) | null = null;        // how to stop the current page's listeners
let user: AppUser | null = null;                 // signed-in profile
let drawnAccessKey = "";                         // what the shell was drawn for
```
`let stopX: (() => void) | null` is a pattern you'll see a lot: **keep the
"off switch" of anything you turned on.** Lesson 04 explains why.

---

## Stop 3 — the last two lines of `main.ts`

```ts
onSession(onState);
void startSession();
```
1. "Whenever the session changes, call `onState`."
2. "Start finding out who is signed in."

Order matters: subscribe first, then start, so no change is missed.

---

## Stop 4 — `src/auth/session.ts` → `startSession()`

What happens, in order:

1. **A safety timer** (15 s). If we're still "loading" when it fires, we show
   an error that says which stage stalled. (Added after your "Loading…" hang:
   silent failures are the worst kind.)
2. **`fb = await firebase()`**. This imports `src/lib/firebase.ts`, which reads
   `.env.local` and creates `auth` and `db`. If the config is missing that file
   **throws**, and we show the "Firebase is not configured" screen.
   Why import it lazily with `import("../lib/firebase")` instead of at the top?
   A failing top-level import would crash the whole app before we could draw
   any helpful message.
3. **`onAuthStateChanged(fb.auth, (user) => { … })`**. Firebase calls us now with
   the current user (or `null`), and again on every sign-in or sign-out. It
   remembers sessions between visits, so a returning user is signed in
   without typing anything.
4. **No user** → `set({ kind: "signed_out" })`.
5. **A user** → `watchProfile(fb, user, …)`. It listens to `users/{uid}` in Firestore:
   - document missing and the server confirms it (`!snap.metadata.fromCache`) →
     create it with `role: null, active: false`;
   - profile has a role and is active → `set({ kind: "active", profile })`;
   - otherwise → `set({ kind: "pending", … })`.

Why a **listener** (`onSnapshot`) and not a one-time read (`getDoc`)? When the
administrator gives you a role, the listener fires again and your screen
switches by itself: no refresh, no polling.

Why check `fromCache` before creating the profile? With the offline cache,
Firestore may first answer "no document" from the device before asking the
server. Creating a profile on that answer could overwrite a real profile.
This is the kind of edge case that only shows up in offline-capable apps.

---

## Stop 5 — `set()` and the listeners

```ts
function set(next: SessionState): void {
  state = next;
  listeners.forEach((l) => l(state));
}
```
That's the whole "store": a value plus a list of functions to call when it
changes. This is the **observer pattern**. React's Context + `useState` does
the same thing for you; Redux and Zustand are bigger versions of it.

---

## Stop 6 — `main.ts` → `onState(s)`

```ts
switch (s.kind) {
  case "loading":      mount(root, splash()); return;
  case "unconfigured": mountUnconfigured(root, s.message); return;
  case "error":        mountStartupError(root, s.message); return;
  case "signed_out":   mountSignIn(root); return;
  case "pending":      mountPending(root, s); return;
  case "active": { … drawApp() … }
}
```
One switch decides the whole screen. Every possible state has exactly one
screen, and TypeScript guarantees we handle each `kind` (lesson 02 §4).

Look at the `active` branch:
- **First time active** → start the facility listener (the registry is needed
  by every page and the session menu).
- `if (firstTime || accessKey(user) !== drawnAccessKey) drawApp();`
  The profile listener fires on **every** change to your profile document, even
  a changed `updatedAt`. Redrawing each time would close a drawer you were
  typing in. So we only redraw when something that affects the screen
  changed (role, scope, name). `accessKey` turns those fields into one string
  that's easy to compare.

---

## Stop 7 — `drawApp()`

```ts
teardownPage();                                   // 1. stop the previous page
const route = ROUTES.find((r) => r.id === currentRouteId()) ?? ROUTES[0]!;
mount(root, renderShell(route.id, user, facilities)); // 2. top bar + empty <main>
bindSessionMenu(() => void signOut(), shellAbort.signal);  // 3. wire the menu
const main = document.getElementById("main")!;
if (!allowed)          mount(main, /* "no access" */);
else if (route.mount)  stopPage = route.mount(main, ctx) ?? null;  // 4. real page
else                   mount(main, placeholderPage(route));        //    or placeholder
```
- **`currentRouteId()`** (`src/app/routes.ts`) reads `location.hash`:
  `#admin` → `"admin"`.
- **`route.mount(main, ctx)`** hands the page an element to draw into and a
  context (who you are, the facilities). The page returns its cleanup function,
  which we keep in `stopPage`.

**React comparison:** this is what React Router does: read the URL, pick a
component, render it into the layout's outlet. `ctx` is like props or context.

---

## Stop 8 — clicking a menu link

The links are `<a href="#inventory">`. Clicking changes the hash, the browser
fires `hashchange`, and `main.ts` handles it:
```ts
window.addEventListener("hashchange", () => {
  if (!user) return;
  drawApp();                              // stops the old page, draws the new one
  document.getElementById("main")?.focus({ preventScroll: true }); // keyboard and screen readers start at the content
  window.scrollTo({ top: 0 });
});
```
Why hash routing (`#inventory`) instead of real paths (`/inventory`)? It needs
no server configuration and works on any static hosting. The cost: less
pretty URLs.

---

## The whole journey in one picture

```
index.html ─► main.ts: onSession(onState); startSession()
                 │
session.ts ──────┤ firebase() ─ fails ─► "unconfigured" / "error"
                 │ onAuthStateChanged
                 │   ├─ null ────────────────────────► "signed_out" ─► sign-in page
                 │   └─ user ─► watchProfile(users/uid)
                 │                ├─ no role / inactive ► "pending"  ─► waiting page
                 │                └─ active ───────────► "active"
main.ts onState ─┘                                          │
                                                drawApp(): shell + route.mount(main, ctx)
                                                            │
                                     #hash changes ─► drawApp() again (old page cleaned up)
```

---

## Check yourself

1. Why is `src/lib/firebase.ts` imported with `import()` and not at the top of `session.ts`?
2. Why does the waiting page switch by itself when the admin assigns a role?
3. What would go wrong if `onState` called `drawApp()` on every profile snapshot?
4. Where does the page get the current user from?
5. What runs when you go from `#admin` to `#inventory`, in order?

<details><summary>Answers</summary>

1. If the config is missing, that file throws. Importing it lazily lets us catch the error and show a helpful screen instead of a blank page.
2. `watchProfile` uses a live listener (`onSnapshot`); the role change fires it, `set()` notifies `onState`, which switches to `active`.
3. Any unrelated change to the profile (e.g. `updatedAt`) would redraw the page and close open drawers or wipe typed input.
4. From `ctx.user`, passed in by `drawApp()`.
5. `hashchange` → `drawApp()` → `teardownPage()` (admin's cleanup stops its listeners) → shell redrawn → inventory's mount (or placeholder) → focus moves to `<main>` and the page scrolls to the top.
</details>
