# Slice 5 — Test and release

## What you get

Regional centre staff get a **Tests** tab. It lists every bag in quarantine at the site, oldest first.
Open a bag and enter:

1. **ABO/RhD grouping** (pre-filled with the donor's declared group, if any).
2. **Screening:** HIV 1 and 2, hepatitis B, hepatitis C, syphilis, each **Non-reactive** or **Reactive**.

The screen says what will happen before you save:

| Results | What happens |
| --- | --- |
| All four non-reactive | Bag moves to **available** with the confirmed group; it appears in stock everywhere. The donor's group is saved in the registry. |
| Any reactive | Bag is **discarded** (reason: reactive test). The donor is **deferred until confirmatory testing** in the national registry, so no site can collect from them. |

One batch saves the test record, the bag, the event and the donor, so nothing half-saves.
Test results can be added but never edited.

## Set it up

1. `git pull`, then `firebase deploy --only firestore:rules`.
2. **View as → Regional centre, Yaoundé**, open **Tests**. The demo data already has a few bags in quarantine.

## The full donor-to-stock flow (demo flows 1 and 2)

1. **Donate:** search `690000001`, record a donation. Note the bag barcode.
2. **Tests:** open that bag, pick the group, mark all four non-reactive, **Release to stock**.
3. **Stock:** the group's count goes up by one. On **View as → National**, the Centre row goes up too.
4. Repeat with `690000003`, but mark syphilis **Reactive**. Then search `690000003` on **Donate**:
   the donor now shows "Deferred until confirmatory testing".

## Why it is built this way

| Choice | Why |
| --- | --- |
| Release needs all four markers non-reactive | Matches the WHO minimum screening; a missing result blocks release. |
| "Reactive", not "positive" | Screening tests are reactive or not; only confirmatory testing gives a diagnosis. |
| Reactive donor deferred with no end date | Safety first; NBTS's confirmation procedure decides when, or if, they can return. |
| Results stored separately and never edited | A full record for quality control and haemovigilance. |
| The screen does not show why a donor was deferred | Reactive results are confidential health data; staff see only that the donor is deferred. |

## Your exercise

The **Stock** tab counts only available bags. Add a line under the site name showing how many bags
are in quarantine. Hint: `useUnits(siteId, "quarantine")` in `src/pages/LabStock.tsx`.
