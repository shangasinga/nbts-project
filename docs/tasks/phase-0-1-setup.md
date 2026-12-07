# Phase 0 and 1 — Setup and tooling

Before starting: read `docs/CODEBASE.md` sections 1, 2 and 9.

---

## T0.1 Firebase project ready

**Goal:** the app starts and talks to your real Firebase project.

**Read first**
- `.env.example`: the 7 variables the app needs.
- `src/lib/firebase.ts`: how they are used. Note the `if (usingEmulators)` block at the bottom.
- `firebase.json`: hosting, rules file and emulator ports.

**Steps**
1. Firebase console → your project → **Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save**.
2. **Build → Firestore Database → Create database**. Choose a location close to Cameroon (`europe-west1`, Belgium). Start in **production mode**. The location can't be changed later.
3. **Project settings (gear) → General → Your apps**. If there is no web app, click `</>` to add one. Copy the `firebaseConfig` values.
4. In the project folder:
   ```bash
   cp .env.example .env.local     # only if .env.local does not exist yet
   ```
   Open `.env.local` and fill in:
   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=<project-id>.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=<project-id>
   VITE_FIREBASE_STORAGE_BUCKET=<project-id>.appspot.com   (or .firebasestorage.app)
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   VITE_USE_EMULATORS=false
   ```
   No quotes, no spaces around `=`.
5. Link the CLI to the project and publish the rules:
   ```bash
   firebase login
   firebase use --add            # choose the project, alias "default"
   firebase deploy --only firestore:rules
   ```
6. Start the app: `npm run dev -- --force`. Open http://localhost:5173 and press Cmd+Shift+R.

**If it fails**
| You see | Cause | Fix |
|---|---|---|
| "Firebase is not configured" | `.env.local` missing or empty | Step 4, then restart `npm run dev` (Vite reads `.env.local` only at start) |
| "Stuck … checking who is signed in" | wrong API key or app ID | Copy step 3 again |
| "Stuck … reading your profile" | no Firestore database, or old app tabs open | Step 2; close other tabs of the app |
| "Connected to: emulators" | `VITE_USE_EMULATORS=true` | Set `false`, restart |
| "Firestore refused to read your profile" | old rules | Step 5 |

**Done when:** the sign-in page shows within 2 seconds and the browser console (Option+Cmd+J) has no red errors.

---

## T0.2 First administrator

**Read first:** `src/auth/session.ts` → `watchProfile()`. A missing profile is created with `role: null, active: false`. `firestore.rules` → `validNewProfile` is the rule that forces this.

**Steps**
1. In the app: **Request one** → name, email, password (8+ characters).
2. You land on "Waiting for approval". Copy the **Account ID**.
3. Firebase console → **Firestore Database → Data → users →** the document with that ID.
4. `role`: hover → pencil → change the type from `null` to `string` → `administrator` → Update.
5. `active`: `false` → `true` → Update.

**Done when:** the app tab switches by itself to Overview and the menu shows **Administration**.

---

## T0.3 Rules tests pass

**Read first:** `tests/rules.test.mjs` (how each test acts as a user) and the `test:rules` script in `package.json`.

**Steps:** `npm install`, then `npm run test:rules`. Java 11+ and `firebase-tools` are needed (`java -version`, `firebase --version`).

**Done when:** the output ends with `pass 15` and `fail 0`.

---

## T0.4 Try step 2 end to end

**Read first:** `src/pages/admin.ts` → `editFacility()` and `editUser()`, so you know what each field does.

**Steps**
1. **Administration → Add facility**, three times:
   - "Hôpital Régional Fictif Centre": Regional hospital, Centre, Mfoundi, District A, **Online**, interval 1.
   - "Hôpital de District Fictif B": District hospital, Centre, Lekié, District B, **Online**, interval 1.
   - "Centre de Santé Fictif C": Health centre, Centre, Lekié, District B, **Paper template** via the regional hospital, interval 7.
2. Open a private window → register a second account with another email.
3. In your admin window → **Users** → it is at the top, "Awaiting role" → **Assign role** → Facility user → Hôpital de District Fictif B → Save.

**Done when:** the private window switches to a menu without Administration, and the session menu (top right) shows the facility as scope. In the PR description, list anything confusing; that is product feedback.

---

## T1.1 Unit tests for pure logic

**Goal:** a fast test runner for `src/domain/` so logic can be checked without Firebase.

**Read first:** `src/domain/access.ts`, every exported function.

**Steps**
1. `npm install -D vitest`
2. In `package.json` scripts add: `"test": "vitest run"` and `"test:watch": "vitest"`.
3. Create `src/domain/access.test.ts`:
   ```ts
   import { describe, expect, it } from "vitest";
   import { canEnterForFacility, canOpen, canViewFacility, isNational } from "./access";
   import type { AppUser, Facility } from "./types";

   const user = (p: Partial<AppUser>): AppUser => ({
     uid: "u", displayName: "U", email: "u@test", role: null,
     facilityId: null, regions: [], active: true, ...p,
   });
   const facility = (p: Partial<Facility>): Facility => ({
     id: "f1", name: "F", type: "district_hospital", region: "Centre",
     department: "D", healthDistrict: "HD", connectivity: "online",
     reportingViaFacilityId: null, reportingIntervalDays: 1,
     lastReportedAt: null, active: true, ...p,
   });

   describe("canOpen", () => {
     it("refuses everything to an account without a role", () => {
       expect(canOpen("dashboard", user({ role: null }))).toBe(false);
     });
     it("lets only administrators open Administration", () => {
       expect(canOpen("admin", user({ role: "administrator" }))).toBe(true);
       expect(canOpen("admin", user({ role: "coordinator" }))).toBe(false);
     });
   });
   ```
4. Add cases until each function has at least 2: one "yes", one "no". Think about:
   - a coordinator with `regions: []` (national) vs `["Centre"]`;
   - an inactive user;
   - a regional reporter and an **online** facility in their region (`canEnterForFacility` must be false; only paper-template facilities).

**Pitfall:** `tsconfig.json` includes `src`, so test files are typechecked too. Keep them type-correct.

**Done when:** `npm test` passes with at least 10 cases and `npm run typecheck` is clean.

---

## T1.2 Cloud Functions project

**Goal:** a `functions/` folder with one working function, callable from the app, in the emulator and in production.

**Read first:** `firebase.json`, `src/lib/firebase.ts`.

**Steps**
1. `firebase init functions` → *Use an existing project* → TypeScript → ESLint **yes** → install dependencies **yes**. Don't overwrite `firebase.json` if asked about other features.
2. Replace `functions/src/index.ts` with:
   ```ts
   import { setGlobalOptions } from "firebase-functions/v2";
   import { HttpsError, onCall } from "firebase-functions/v2/https";
   import { initializeApp } from "firebase-admin/app";

   initializeApp();
   export const REGION = "europe-west1";
   setGlobalOptions({ region: REGION, maxInstances: 10 });

   export const ping = onCall((request) => {
     if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
     return { ok: true, uid: request.auth.uid };
   });
   ```
   `maxInstances` caps cost on the Blaze plan.
3. `firebase.json` → `emulators` → add `"functions": { "host": "127.0.0.1", "port": 5001 }`. Check that `firebase init` added a `"functions"` block with `"predeploy": ["npm --prefix \"$RESOURCE_DIR\" run build"]`.
4. Root `package.json` → `emulators` script: `"npm --prefix functions run build && firebase emulators:start"`.
5. `src/lib/firebase.ts`:
   ```ts
   import { connectFunctionsEmulator, getFunctions } from "firebase/functions";
   export const functions = getFunctions(app, "europe-west1");
   // inside if (usingEmulators) { ... }
   connectFunctionsEmulator(functions, "127.0.0.1", 5001);
   ```
   Add `"firebase/functions"` to `optimizeDeps.include` in `vite.config.ts`.
6. Create `src/data/functions.ts`, the one place the app calls functions:
   ```ts
   import { httpsCallable } from "firebase/functions";
   import { firebase } from "../auth/session";

   export async function call<In, Out>(name: string, input: In): Promise<Out> {
     const fb = await firebase();
     const fn = httpsCallable<In, Out>(fb.functions, name);
     return (await fn(input)).data;
   }
   ```
7. Test: set `VITE_USE_EMULATORS=true`, run `npm run emulators` in one terminal and `npm run dev` in another. Register in the app (the emulator has its own users; give yourself admin at http://localhost:4000 → Firestore). Then in the browser console:
   ```js
   const m = await import("/src/data/functions.ts"); await m.call("ping", {});
   ```

**Pitfalls**
- Functions on Blaze need billing enabled; the emulator doesn't.
- The functions folder has its own `package.json` and `tsconfig.json`. Don't import from `../src` inside `functions/`: deploy only uploads `functions/`. Copy shared constants (regions, blood groups) into `functions/src/shared.ts`.

**Done when:** `ping` returns your uid from the emulator, and `firebase deploy --only functions` succeeds.
