# Slice 6 — Emergency blood request (MVP centrepiece)

Built against the MVP definition: capability 2, "Emergency request and routing", and the
challenges named in the National Strategic Plan 2025–2030 (interconnection between facilities,
an effective distribution network, recurring shortages).

## What you get

**Sites now follow the national structure.** 30 demo sites: national centre, regional centres,
hospital blood banks and blood depots, each tagged with region, department, arrondissement and
health district. (Health-district assignments are for the demo; verify against the MINSANTE list.)

**A Requests tab** for hospital blood banks and regional centres:

1. **New request**: six fields, about five taps — blood group (or Unknown → O−), product,
   number of bags, urgency, patient file number (never the name), optional reason.
2. **Who has it**: sites with compatible stock, nearest first, with distance, arrondissement and
   bag counts. Sites that can cover the whole request come first.
3. **Send** to the chosen site. It appears highlighted in that site's *Incoming* list.
4. **Accept**: the supplier reserves the compatible bags that expire first; nobody else can take them.
5. **Dispatch**: bags move to *in transit*.
6. **Receive**: the requesting site confirms; the bags join its stock, ready to issue.

Every step is time-stamped. Requests past their target time to accept
(15 min life-threatening, 60 min within 6 h — demo values) are marked **late** in red.
The requester can cancel until dispatch; reserved bags go back to stock.

## Set it up

1. `git pull`, then `firebase deploy --only firestore:rules`.
2. As **National administration**, click **Load demo data** (sites changed; this resets everything).

## The demo (5 minutes, one laptop, two browser windows or a laptop and a phone)

| Window A: View as **Blood bank short of stock, Yaoundé VI (CE-H02)** | Window B: View as **Regional centre, Yaoundé (CE-RC)** |
| --- | --- |
| Stock: almost empty. Requests → New request: O−, red cells, 2, life-threatening, file `MAT-2291`, obstetric bleeding → **Find blood** | |
| The list shows the regional and national centres nearest first → **Send request** | Requests → *Incoming* shows it highlighted |
| | Open it → **Accept and reserve** → **Dispatch** |
| **Confirm receipt**. Stock → O− has gone up by 2 | |

The clock at the top shows the minutes from request to receipt — the figure NBTS will see for every district.

## Why it is built this way

| Choice | Why |
| --- | --- |
| The hospital chooses from a ranked list instead of broadcasting | One accountable supplier per request; no duplicate dispatch |
| Reserve on accept | A bag promised to an emergency cannot be issued elsewhere |
| First expiry, first out | The bags closest to expiry are used before they are wasted |
| Patient file number only | Requests carry no patient names |
| Compatibility table in one place (`RBC_COMPATIBLE` in `src/lib/requests.ts`) | Illustrative; NBTS sets the clinical rules |
| Staff at any site can see available bags nationally | Routing needs it; donor and test data stay restricted |

## Next

National command view: coverage, days of stock, shortages and request times, with drill-down
region → department → arrondissement → site and by health district.
