# Phase 6 — USSD simulator (spec §2E)

Before starting: phase 4 is merged (the simulator creates real requests in the same queue).
Read spec §2E: the four scenarios and the "clearly test data" requirement are review checks.

---

## T6.1 Menu state machine

**Goal:** the whole menu as a pure function, tested without any UI. A real
USSD gateway (future) sends the same thing: session id + text typed so far.

**Read first:** `COMPONENTS`, `BLOOD_GROUPS`, `ClinicalUrgency` in `src/domain/types.ts`.

**Start here:** `src/domain/ussd.ts`:

```ts
export type Step = "facility" | "component" | "group" | "quantity" | "urgency" | "clinician" | "confirm" | "done";

export interface UssdSession {
  id: string; startedAt: number; step: Step;
  facilityCode?: string; component?: ComponentCode; bloodGroup?: BloodGroup;
  quantity?: number; urgency?: ClinicalUrgency; clinician?: string;
  error?: string;
}

export interface UssdReply {
  session: UssdSession;
  screen: string;     // ≤ 160 characters, lines separated by \n
  end: boolean;       // true = "END" screen (session closes), false = "CON" (expects input)
}

export function start(id: string, now: number): UssdReply { /* TODO: welcome + ask facility code */ }
export function answer(s: UssdSession, input: string, ctx: { knownFacilityCodes: Set<string> }): UssdReply { /* TODO */ }
```

**The menu (write screens exactly, then test them):**
```
CON Blood request (TEST)
Enter facility code:

CON Product:
1 Whole blood
2 Red cells
3 Platelets
4 Plasma
5 Cryo
0 Back

CON Blood group:
1 O-  2 O+  3 A-  4 A+
5 B-  6 B+  7 AB- 8 AB+
0 Back

CON Quantity (1-20):

CON Urgency (set by clinician):
1 Emergency
2 Urgent
3 Routine

CON Clinician name:

CON Confirm: 2 O+ Red cells
Urgent, Fac CS-014
1 Send  2 Cancel

END Request received.
Ref REQ-2026-000125
Status: awaiting review
```
Rules: invalid input repeats the same screen with a first line `Invalid choice.`; `0` goes back one step; `00` at any step ends with `END Request cancelled.`; every screen ≤ 160 characters (test it); a session older than 180 s ends with `END Session timed out.`.

**Tests** (`src/domain/ussd.test.ts`): the happy path, step by step; unknown facility code; quantity `0`, `21`, `abc`; back from group to product; cancel with `00`; timeout; every screen's length ≤ 160.

**Done when:** `npm test` passes, with each spec scenario covered by a test.

---

## T6.2 Simulator page

**Read first:** T6.1; T4.2 `submitRequest`; `src/pages/admin.ts` for layout.

**Start here:** `src/pages/ussd.ts` → `mountUssd`, wired to the `ussd` route.

**Layout (two columns, stacking on phones)**
- **Left: phone.** A drawn phone frame (CSS: rounded rectangle, dark bezel, monospace screen on a light grey "LCD" background), the current screen text, an input and **Send** button, a 3×4 keypad that types into the input, a **Dial \*000\*1#** button that starts a session. Placeholder code: the real short code is unknown (spec §2E future integration).
- **Right: session log.** Each step with time, what was shown, what was typed; at the end, the request reference with a link to it in Requests.
- **Above both:** a fixed `notice warn` banner: "Simulator — test data only. Nothing is sent over a mobile network. Requests created here are marked USSD (test)."
- **Scenario buttons:** New request · Incomplete request (stops at quantity, so the session times out) · Duplicate submission (sends the same request twice within 10 minutes) · Awaiting review (sends one, then shows it in the queue).

**On confirm:** call a function `submitUssdRequest({ facilityCode, component, bloodGroup, quantity, urgency, clinician, sessionId, sessionStartedAt })` that:
1. maps the facility code to a facility (store a short `ussdCode` on facilities, set in Administration; add the field and the form input);
2. **duplicate check:** a submitted request from the same facility with the same item in the last 10 minutes → return its reference with `duplicate: true` instead of creating one (show `END Already received.\nRef …`);
3. creates the request directly as `submitted`, with `channel: "ussd_simulated"`, `synthetic: true`, and the next reference (reuse T4.2's counter code);
4. writes `ussdSessions/{sessionId}` (`startedAt`, `endedAt`, steps count, resulting reference and status);
5. audit.

The phone screen shows only what the function returns.

**Pitfalls:** USSD must not approve or allocate (spec §2E last line); requests land in **Submitted**, like web requests. The simulator must work for a coordinator demonstrating it, so the caller isn't the facility. Record `createdBy` as the caller and `requestingFacilityId` from the code.

**Done when:** the four scenario buttons each produce the expected end screen, and the created request appears in the coordinator queue with a "USSD (test)" badge.
