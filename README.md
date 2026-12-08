# nbts-project

**Prototype with synthetic data. Not affiliated with or operated by NBTS. Not for clinical use.**

A proposed National Blood Supply Visibility, Inventory and Request Coordination
Platform for Cameroon: reported stock and its freshness, hospital requests from
web, offline template and USSD channels, and approved allocation, dispatch and
receipt.

Stack: Vite + vanilla TypeScript, Firebase Blaze (Auth, Firestore with offline
cache, Cloud Functions, Hosting).

## Run it locally

You need Node 20+ and the Firebase CLI (`npm i -g firebase-tools`).

```bash
npm install
cp .env.example .env.local   # paste your Firebase web app config into it
npm run dev                  # open the URL it prints
```

To work against local emulators instead of your live project:

```bash
npm run emulators
```

## First administrator

Every new account starts with no role. For the very first administrator:

1. Run the app and create an account on the sign-in page ("Request one").
2. In the Firebase console, open Firestore → `users` → your document.
3. Set `role` to `administrator` and `active` to `true`.

From then on, assign roles from **Administration → Users** in the app.

## Test the security rules

Needs the Firebase CLI and Java 11+.

```bash
npm run test:rules   # starts the Firestore emulator, runs tests/rules.test.mjs
```

## Deploy

```bash
firebase login
firebase use --add   # pick your Firebase project
npm run deploy       # builds, then deploys Hosting and Firestore rules
```

Enable **Email/Password** in Firebase console → Authentication → Sign-in method first.

## Project layout

```
src/
  app/        shell, routes, page contract, product name
  auth/       session: sign-in state and the user's profile
  data/       Firestore reads and writes, one file per collection
  domain/     data model types (spec §4), access rules, validation
  lib/        Firebase initialisation
  pages/      one module per page
  styles/     design tokens, base and component styles
  ui/         safe HTML templating and icons
tests/
  rules.test.mjs  Firestore security rule tests
docs/
  build-plan.md   the step-by-step plan and the rules every step keeps
```

New here? Start with the [learning path](docs/learn/README.md). Work is tracked task by task in [`docs/TASKS.md`](docs/TASKS.md); background in [`docs/build-plan.md`](docs/build-plan.md).
