# 01 — Why this architecture

Architecture is just the set of decisions that are expensive to change later.
This lesson explains each big decision in this project: the problem it solves
and what it costs.

---

## 1. Why plain TypeScript instead of React

**The problem:** the app must work on cheap Android phones over slow mobile
data in Cameroon, and you are learning.

**What React gives you:** components, state that redraws the screen
automatically, and a large ecosystem. It also adds ~45 KB of library code
before your first line, a build step full of concepts (hooks, effects,
re-render rules), and many ways to do the same thing.

**What we did instead:** plain TypeScript with three tiny helpers we wrote
ourselves (`html`, `mount`, `openDrawer`; ~200 lines in `src/ui/`). The browser
already knows how to show HTML and handle clicks; we use that directly.

**What it costs:** we redraw by hand (we call a `draw()` function when data
changes) and we must remember to stop listeners when leaving a page. Lesson 04
shows both. React does these for you, and when the team grows or the screens
get very interactive, moving to React (or Svelte, or Vue) is a reasonable step.
The `domain/` and `data/` folders would move over unchanged, because they don't
know how the screen is drawn. That is the point of the next decision.

---

## 2. Why the code is split into these folders

```
src/
  domain/   WHAT the business is      pure TypeScript, no Firebase, no HTML
  data/     WHERE data is stored      Firestore reads and writes
  auth/     WHO is signed in          the session
  pages/    WHAT the user sees        one file per screen
  ui/       HOW things are drawn      html helper, drawer, icons
  app/      HOW it is wired           routes, shell, product name
  lib/      external setup            Firebase initialisation
  styles/   how it looks              CSS
```

This is called **separation of concerns**: each folder has one reason to change.

| If this changes… | …you only touch |
|---|---|
| NBTS renames a request status | `domain/types.ts`, `domain/requestStatus.ts` |
| We move from Firestore to Postgres | `data/` (and rules), not the pages |
| A screen gets a new layout | that file in `pages/` |
| The brand colour changes | `styles/tokens.css` |

**The dependency rule** (who may import whom):

```
pages ──► data ──► lib
  │        │
  └──► domain ◄──┘        domain imports nothing from the others
  └──► ui
```

`domain/` imports **nothing** from the rest. That is why it can be unit
tested in milliseconds without starting Firebase. If you ever feel the need to
import Firebase into `domain/`, the code belongs in `data/` instead.

**React comparison:** in a typical React app the same split appears as
`components/`, `hooks/`, `services/` (or `api/`), `types/`. The names differ;
the idea is the same.

---

## 3. Why Firebase

**The problem:** a small team (you) must ship sign-in, a database, offline use,
hosting and server code without running servers.

| Need | Firebase product | What you avoid |
|---|---|---|
| Accounts, passwords, reset emails | Authentication | storing passwords yourself |
| Data that updates live on every screen | Firestore | writing a websocket server |
| Works with no network, syncs later | Firestore offline cache | writing sync code (very hard) |
| Who may read/write what | Security rules | an API server just to check permissions |
| Trusted server code | Cloud Functions (needs Blaze) | running and patching a server |
| Website | Hosting | configuring a web server and certificates |

**What it costs:** you are tied to Google's model (documents, not SQL tables;
no joins; queries must match the rules) and pay per read and write on Blaze.
The `data/` layer keeps that tie in one place.

The spec suggested Django + PostgreSQL. That is a good choice when a team runs
its own servers. For a prototype that must show value quickly and work offline,
Firebase removes most of the infrastructure work.

---

## 4. Why some writes go through Cloud Functions

There are two ways data gets written:

```
Browser ── write ──► Firestore         checked by firestore.rules
Browser ── call ──► Cloud Function ── write ──► Firestore    (rules bypassed; the function checks)
```

**Browser writes** are fine when the worst a cheater can do is limited and the
rules can check it: a draft request, a facility name.

**Function writes** are required when:
1. **Several documents must change together or not at all.** An allocation
   changes the stock line, creates the allocation, adds a movement, updates the
   request and writes the audit log. Half of that would be a lie in the data.
2. **Two people may act at the same moment.** Two coordinators allocating the
   last 2 units. A transaction in a function lets only one win (lesson 06).
3. **The value must be computed by someone trustworthy**: the next reference
   number, server time, totals.
4. **The audit log must be complete.** If the browser wrote it, a modified
   browser could skip it.

So the rule in this project: **stock, references, allocations, dispatch,
receipt and audit = functions only.** The rules file literally says
`allow write: if false` for those collections.

---

## 5. Why the offline cache matters here

`src/lib/firebase.ts`:
```ts
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
```
This one setting makes Firestore keep a copy of what you've read on the
device. With no network, reads come from the copy and writes wait in a queue.
When the network returns, it syncs. That's why the top bar has an
"Offline: changes will sync later" indicator (`watchConnectivity` in
`src/app/shell.ts`).

**Cost:** Cloud Functions need the network. So "report stock" (a function)
won't work offline, while browsing what was already loaded will. The paper
template (spec §2B) covers facilities that are offline for days. That's a
product decision as much as a technical one.

---

## 6. Why so much attention to "stale" data

Spec rule 2: *never treat stale stock as confirmed*. In code that becomes:
- every stock figure carries `reportedAt` (when counted) and `enteredAt` (when typed);
- one function, `freshness()` (T2.1), decides current / due / stale / missing;
- totals only count current stock.

Putting the decision in **one** pure function means every screen agrees,
and one test file proves it. If each page computed it its own way, they would
eventually disagree, and a coordinator could send someone to a hospital for
blood that isn't there.

---

## Check yourself

1. Name two things React would do for you that this code does by hand.
2. You need a function that formats "6 h waiting" from two dates. Which folder? Why?
3. Why can't the browser write directly to `allocations`?
4. A facility has no network for a week. Which spec feature covers it, and why isn't the offline cache enough?

<details><summary>Answers</summary>

1. Redrawing the screen when state changes; cleaning up effects (listeners) when a component goes away.
2. `src/domain/`: it's pure logic (dates in, text out), no Firebase or HTML, so it can be unit tested.
3. An allocation must change several documents atomically and must block double allocation between two people at once; only a transaction in a trusted function can guarantee both, and the audit entry must not be skippable.
4. The paper template with regional entry (spec §2B). The cache only helps a device that was online before; reporting stock needs a Cloud Function (network), and a week is too long to wait.
</details>
