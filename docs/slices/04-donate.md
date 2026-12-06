# Slice 4 — Record a donation

## What you get

Regional centre staff get a **Donate** tab next to **Stock**. One donor visit in three steps:

1. **Donor:** search the national registry by phone number or donor code (`D-…`).
   A donor registered at any site is found. Deferred donors show "Deferred until <date>".
   If nobody is found, register a new donor (name, sex, date of birth, phone, known group).
2. **Eligibility:** enter weight and haemoglobin and answer the pre-donation questions.
   The result updates as you type: eligible, or not eligible with the reasons and the date they can return.
   - Not eligible → **Record deferral**: the donor is deferred nationwide until that date.
3. **Collection:** scan the bag label or generate a demo code, then **Record donation**.
   The bag is created **in quarantine** (it does not count as stock until slice 5 releases it).

Everything is saved in one batch (donor, donation, bag, event), so it works offline and never half-saves.

## Set it up

1. `git pull`, then `firebase deploy --only firestore:rules`.
2. As admin, click **Load demo data** again (it now adds 12 demo donors).
3. Switch screens with **View as** (top right, under the header, admins only):
   **Regional centre, Yaoundé** shows Stock and Donate; **Lab, hospital CE-01** shows the lab stock.
   You can also give a real user `role`: `regional_staff`, `siteId`: `CE-RC`.

## Try it

| Search | What you'll see |
| --- | --- |
| `690000001` | Amina Demo, can donate |
| `690000002` | Jean Exemple, last donation 30 days ago: not eligible, can return in about 2 months |
| `690000004` | Paul Demo, already deferred (low haemoglobin) |
| `690000099` | Nobody: register a new donor |

Enter Hb 11 for a woman to see a deferral for low haemoglobin.

## Why it is built this way

| Choice | Why |
| --- | --- |
| One national registry, searchable from any site | A donor deferred in Douala cannot donate in Yaoundé the next day. |
| Eligibility rules in one object (`RULES` in `src/lib/donors.ts`) | They are demo values from common WHO guidance; NBTS will replace them in one place. |
| A refused donor is still recorded | Deferrals are part of the safety record, and the national count of deferrals is useful data. |
| New bags start in quarantine | Only a bag with negative test results can become stock (slice 5). |
| Phone stored as `+237XXXXXXXXX` | One format makes search reliable whatever the staff member types. |

## Your exercise

Add a question "Tattoo or piercing in the last 4 months" to the eligibility step.
Touch `Answers` and `checkEligibility` in `src/lib/donors.ts`, the `YesNo` list in `src/pages/Donate.tsx`,
and add the strings in `src/lib/i18n.tsx`.
