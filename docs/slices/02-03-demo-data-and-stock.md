# Slices 2 and 3 — Demo data and live stock

## What you get

- **Data model in code** (`src/types/domain.ts`): regions, sites, blood bags (units), status events.
- **Demo data loader** for national admins: 10 real regions, 28 made-up sites, about 600 bags.
  Same data every time, so demos are repeatable.
- **Lab technician screen:** the site's stock as 8 blood-group tiles with counts and levels
  (available, low, none). Tap a group to see its bags, oldest expiry first.
  - Issue a bag: tap the group, tap **Issue**.
  - Discard a bag: tap the group, **Discard**, pick a reason.
- **National admin screen:** live table of available stock by region and blood group, and how
  many sites in each region are short (fewer than 10 bags).
- **Audit trail:** every issue or discard also writes an event (`events` collection) that cannot be edited.
- **Offline:** changes show at once and queue on the phone; the header shows "N waiting to sync".
- **Security rules:** staff see and change only their own site's bags.

## Set it up (about 10 minutes)

1. `git pull`, then deploy the new rules: `firebase deploy --only firestore:rules`.
2. **Make yourself a national admin.** Sign in with Google, copy the ID from the pending screen,
   then in Firestore create `users/<that ID>` with:
   - `name`: your name
   - `role`: `national_admin`
   - `siteId`: null
3. In the app, click **Load demo data**. The table fills in.
4. **Make a lab technician.** Sign out, sign in with your test phone number, and set its profile to
   `role`: `lab_tech`, `siteId`: `CE-H01` (Demo Hospital CE-01, Yaoundé).

## The demo moment

Open the admin screen on your laptop and the lab technician on your phone (or a second browser
window). Issue a bag on the phone: the Centre row on the laptop drops by one within seconds.

Then turn on airplane mode on the phone, issue two bags, and watch the header say
"2 waiting to sync". Turn airplane mode off: they sync and the laptop updates.

## Why it is built this way

| Choice | Why |
| --- | --- |
| Stock = count of bags with status "available" | No separate counter to get out of step, and offline edits never overwrite each other. |
| Bag + event written in one batch | The history always matches the stock. |
| Rules check the user's role and site on every read and write | A lab technician cannot see or change another site's bags, even by editing the app. |
| Level thresholds (0 = none, 1–3 = low) | A demo assumption, kept in one place (`LOW_THRESHOLD`) to agree with NBTS later. |
| Group weights in the demo data | Invented, clearly marked; replace with a published Cameroon distribution. |

## Your exercise

Add a fourth discard reason, "Positive test", to `BagRow` in `src/pages/LabStock.tsx`.
You will need a new key in `src/lib/i18n.tsx` (French and English).
