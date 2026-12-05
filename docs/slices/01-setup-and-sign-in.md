# Slice 1 — Project setup and sign-in

## What you get

- A React + TypeScript app that opens on any phone browser.
- The "Prototype — demo data" banner on every screen, and a FR / EN switch.
- Sign-in by phone number + SMS code (lab technicians, regional staff) or Google (national admins).
- Roles: after sign-in, the app reads `users/{uid}` and shows a home screen for that role.
  No profile yet → a "pending" screen that shows the user's ID for the admin.
- An online / offline badge in the header.
- Firestore set up with its offline cache, and security rules that deny everything
  except reading your own profile.

## Why it is built this way

| Choice | Why |
| --- | --- |
| Phone + SMS code | Lab technicians may not have Google accounts; everyone has a phone number. |
| Role in a Firestore document, set by an admin | Nobody can give themselves a role. Later the admin screen will do this. |
| Deny-all rules first | Each later slice opens only what it needs. Safer than opening everything and closing later. |
| Firestore persistent cache | Reads work offline and writes queue until the network returns (doc section "How the app works offline"). |
| Zod for the profile | The same shape checks data at runtime now and maps to Pydantic models in the FastAPI version later. |

## Files to read, in this order

1. `src/main.tsx` — wires the providers together.
2. `src/lib/firebase.ts` — Firebase setup and offline cache.
3. `src/lib/auth.tsx` — sign-in state and the role lookup.
4. `src/App.tsx` — which screen shows for which state.
5. `src/pages/Login.tsx` — phone and Google sign-in.
6. `firestore.rules` — who can read what.

## Your setup steps (Firebase console)

1. **Create the web app:** Project settings → Your apps → Add app → Web. Copy the config into `.env.local`.
2. **Enable sign-in methods:** Authentication → Sign-in method → turn on **Phone** and **Google**.
3. **Add test phone numbers** (no SMS cost while testing): Authentication → Sign-in method → Phone →
   "Phone numbers for testing". Example: `+237 600000001`, code `123456`.
4. **Authorised domains:** Authentication → Settings → Authorized domains. `localhost` is there by default;
   add your Firebase Hosting domain after the first deploy.
5. **Create Firestore:** Firestore Database → Create database → production mode. Choose a region
   (for the prototype, the closest available, for example `europe-west1`; see doc section "Legal and hosting").
6. **Deploy the rules:** `firebase deploy --only firestore:rules`.

## Test it

1. `npm run dev`, open the URL, sign in with a test phone number. You see the pending screen with your ID.
2. In the Firestore console, create collection `users`, document ID = that ID, fields:
   - `name` (string): `Demo Lab Tech`
   - `role` (string): `lab_tech`
   - `siteId` (string): `CE-H01`
3. The app switches to the lab technician home screen without reloading.
4. Change `role` to `national_admin` and `siteId` to null: the screen changes again.
5. Turn on airplane mode: the badge switches to "Offline".

## Your exercise

Add a fourth line to the role home screen showing the user's phone number when the profile has one.
Touch only `src/pages/RoleHome.tsx`. Hint: `profile.phone` already exists in `src/types/user.ts`.

## Assumptions to check later

- Cameroon numbers are `+237` followed by 9 digits.
- French is the default language.
