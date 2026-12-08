# 05 — State and data flow

"State" is any value that can change while the app runs and that the screen
depends on. The questions that keep an app understandable are: **where does
each piece of state live, who may change it, and how do screens find out?**

---

## 1. The four kinds of state in this app

| State | Lives in | Changed by | Screens learn about it through |
|---|---|---|---|
| **Who is signed in** (`SessionState`) | `src/auth/session.ts` → `state` | Firebase Auth + the profile listener, via `set()` | `onSession(listener)` |
| **Shared data** (the facility registry) | `src/main.ts` → `facilities` Map | the `watchFacilities` listener | `ctx.facilities` handed to each page |
| **Server data a page needs** (users, later stock, requests) | variables inside that page's `mount…` function | Firestore listeners started by the page | the listener callback calls `draw…()` |
| **UI state** (current tab, search text, filter) | variables inside the page | event handlers | handler calls `draw…()` |

And one that isn't ours: **the URL hash** (`#admin`) is state the browser keeps;
`hashchange` tells us.

**React comparison:**
- session → a Context provider at the top of the app;
- facilities → a Context or a global store (Zustand/Redux);
- page data → `useEffect` + `useState`, or a library like React Query;
- UI state → `useState` in the component.

---

## 2. Data flows in one direction

```
Firestore ──(listener)──► data/ function ──(callback)──► page variable ──► draw…() ──► screen
    ▲                                                                                │
    └──────────────── data/ write function ◄──── event handler ◄──── user click ─────┘
```
The screen **never** changes itself directly after a save. In `admin.ts`, after
`createFacility(input)` succeeds, the code does **not** add a row to the table.
It closes the drawer and shows a toast. The new row appears because Firestore's
listener fires with the new list, and `drawBody()` draws it.

Why go the long way round?
- **One source of truth.** The table always shows what Firestore has, never a
  guess that might differ.
- **Other people's changes appear too.** If another administrator adds a
  facility, your table updates by the same path.
- **It works offline.** Firestore applies your write to the local cache at
  once and fires the listener immediately, so you see the row even before
  the server confirms. (Called **latency compensation**.)

React people call this **unidirectional data flow**. It's the core idea of React too.

---

## 3. The store in `session.ts`, explained

```ts
let state: SessionState = { kind: "loading" };
const listeners = new Set<Listener>();

function set(next: SessionState): void {       // private: only this file can change state
  state = next;
  listeners.forEach((l) => l(state));
}

export function onSession(l: Listener): () => void {
  listeners.add(l);
  l(state);                                    // tell the newcomer the current state right away
  return () => listeners.delete(l);            // the off switch
}
```
Three design choices worth copying:
1. **`set` isn't exported.** No other file can put the session in a wrong
   state. They can only ask (`signIn`, `signOut`), and the listeners decide.
   This is **encapsulation**.
2. **New subscribers get the current value immediately.** Otherwise a
   subscriber added late would show nothing until the next change.
3. **Subscribing returns its own unsubscribe.** The same shape as Firestore's
   `onSnapshot` and React's `useEffect`. Learn it once, use it everywhere.

---

## 4. The data layer pattern (`src/data/`)

`src/data/facilities.ts` → `watchFacilities`:
```ts
export function watchFacilities(onData, onError?): Unsubscribe {
  let stop: Unsubscribe | null = null;
  let cancelled = false;
  void (async () => {
    const fb = await firebase();          // wait until Firebase is ready
    if (cancelled) return;                // the page was left while we waited
    stop = onSnapshot(query(collection(fb.db, "facilities"), orderBy("name")),
      (snap) => onData(snap.docs.map((d) => ({ ...d.data(), id: d.id }))),
      (err) => onError?.(err));
  })();
  return () => { cancelled = true; stop?.(); };
}
```
Why the `cancelled` flag? `firebase()` is async. If the user leaves the page
before it resolves, the cleanup runs **before** `stop` exists. Without the flag,
the listener would start afterwards and never be stopped. This is a **race
condition**: two things finishing in an unexpected order. React developers hit
exactly this in `useEffect` with async code and solve it the same way.

Why `{ ...d.data(), id: d.id }`? Firestore keeps the document id outside its
data. We copy it in, so the rest of the app works with plain objects that have
an `id`, like `Facility`.

Pages **never** call `onSnapshot` or `updateDoc` themselves. They call `data/`
functions. When the database changes (a field rename, a new collection), only
`data/` changes.

---

## 5. The facility registry: shared, live, passed down

`main.ts` keeps one `Map<string, Facility>` for the whole session, and
**mutates it in place**:
```ts
facilities.clear();
list.forEach((f) => facilities.set(f.id, f));
```
Every page receives the same Map in `ctx.facilities`, so they all see updates
without being redrawn. Why a `Map` and not an array? Pages look facilities up by
id constantly (`facilities.get(u.facilityId)`); a Map does it directly instead
of searching the whole list.

**Trade-off to know:** because the Map changes in place, a page that already
drew a facility's name won't redraw by itself when that name changes. The
admin page avoids this by running its own listener. For read-only use (names,
regions), the shared Map is enough.

---

## 6. Where state must NOT live

- **Not only in the DOM.** Don't read "what tab am I on" from a button's class;
  keep `tab` in a variable and draw the class from it. The DOM is the output,
  not the memory.
- **Not duplicated.** If two variables hold the same fact, one day they'll
  disagree. `admin.ts` computes the "awaiting role" count from `users` each
  time it draws, rather than storing a separate counter.
- **Not in `localStorage` for anything important.** Firestore's cache already
  handles offline. Local storage is for small conveniences only (a remembered
  filter).

---

## Check yourself

1. After saving a new facility, why doesn't `admin.ts` add the row itself?
2. Why is `set()` in `session.ts` not exported?
3. What bug does the `cancelled` flag in `watchFacilities` prevent?
4. Where should "selected blood group filter on the Inventory page" live?
5. Why does `onSession` call the listener immediately when you subscribe?

<details><summary>Answers</summary>

1. The Firestore listener will deliver the updated list and `drawBody()` draws it: one source of truth, works for other users' changes and offline.
2. So no other file can force the session into an invalid state; changes only come from Auth and the profile listener.
3. Leaving the page before Firebase is ready would otherwise start a listener after cleanup ran, and it would never stop (a leak).
4. A variable inside `mountInventory` (UI state), redrawn with the table.
5. So a late subscriber shows the current state at once instead of waiting for the next change.
</details>
