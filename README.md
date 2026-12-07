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

## Deploy

```bash
firebase login
firebase use --add   # pick your Firebase project
npm run deploy       # builds, then deploys Hosting and Firestore rules
```

## Project layout

```
src/
  app/        shell, routes, product name
  domain/     data model types (spec §4)
  lib/        Firebase initialisation
  pages/      one module per page
  styles/     design tokens, base and component styles
  ui/         safe HTML templating and icons
docs/
  build-plan.md   the step-by-step plan and the rules every step keeps
```

The build is done in steps; see [`docs/build-plan.md`](docs/build-plan.md).
