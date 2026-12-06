# nbts-project

**Prototype — demo data, not affiliated with NBTS.**

A national view of blood stock in Cameroon: every bag, every site, from donor to patient.
Built as a demo for a pilot in the Centre region (Yaoundé).

Stack: React + TypeScript + Vite, Tailwind, Firebase (Auth, Firestore with offline cache, Hosting).

## Run it locally

You need Node 20+ and the Firebase CLI (`npm i -g firebase-tools`).

```bash
npm install
cp .env.example .env.local   # then paste your Firebase web config into it
npm run dev                  # open the URL it prints
```

## Deploy

```bash
firebase login
firebase use --add            # pick your Firebase project
npm run deploy                # builds, then deploys hosting + Firestore rules
```

## Slices

Each slice is a small, working step. Notes on what was built and why are in [`docs/slices`](docs/slices). Plans beyond the prototype (district drill-down, USSD) are in [`docs/roadmap.md`](docs/roadmap.md).

| # | Slice | Status |
| --- | --- | --- |
| 1 | Project setup and sign-in | Done |
| 2 | Schemas and seed data | Done |
| 3 | Stock screen | Done |
| 4 | Donate | Done |
| 5 | Test and release | Done |
| 6 | Request and transfer | Next |
| 7 | Offline mode (PWA) | |
| 8 | National map, drill-down by health district | |
| 9 | Public view and USSD simulator | |
| 10 | Deploy and demo polish | |

## Rules for this repo

- Never commit secrets: `.env.local`, service account keys. They are in `.gitignore`.
- Demo data only. No real donor or patient data.
