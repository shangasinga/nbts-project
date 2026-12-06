# Roadmap

## Prototype slices

| # | Slice | Status |
| --- | --- | --- |
| 1 | Setup and sign-in | Done |
| 2–3 | Demo data and live stock | Done |
| 4 | Record a donation | Done |
| 5 | Test and release | Done |
| 6 | Request and transfer | Next |
| 7 | Offline mode (installable app) | |
| 8 | National map with drill-down by health district | |
| 9 | Public view and USSD simulator | |
| 10 | Deploy and demo polish | |

## Drill-down below the region (slice 8)

The national dashboard will go **region → health district → site**, with the administrative
department shown as a filter.

- Health districts are how the Ministry of Public Health plans and reports, and how DHIS2 is
  organised, so stock figures line up with the ministry's other data.
- Departments and arrondissements stay available as filters for administrative authorities.
- The official list of health districts will be used; no district names are invented in the demo.

## USSD access (planned)

For areas where mobile data is unreliable, the same data will be reachable by USSD
on any phone, including basic phones.

| Menu | Who | Protection |
| --- | --- | --- |
| 1. Blood availability by city and group | Anyone | Shows only available / low / none |
| 2. Request blood | Registered health facilities | Facility PIN |
| 3. Update stock | Site staff | Staff PIN |
| 4. Where to donate | Anyone | Public |

What going live requires (outside the prototype):

- A USSD short code from the mobile operators (MTN, Orange), typically subject to the telecom regulator's approval.
- A USSD gateway provider connected to those operators.
- A small server endpoint that answers each menu step from the same database.

In the prototype, slice 9 adds a **USSD simulator**: a phone mock-up running the real menu against live demo data.
