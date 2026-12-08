# Glossary

| Term | Meaning in this project | Lesson |
|---|---|---|
| **Admin SDK** | Firebase library used in Cloud Functions; ignores security rules, so the function must check everything itself | 06 |
| **Architecture** | The decisions that are expensive to change later | 01 |
| **Audit log** | `auditLog` collection: who did what, to which record, when; written only by functions | 07 |
| **Cleanup function** | What a page's `mount…` returns; stops its listeners (React: `useEffect` cleanup) | 04 |
| **Collection / document** | Firestore's folders and records; paths alternate them (`facilities/abc`) | 06 |
| **Delegation (event)** | One click handler on a parent that finds the clicked element with `closest()` | 04 |
| **Denormalisation** | Copying a field into several documents (e.g. `region`) because Firestore has no joins | 06 |
| **Deny by default** | The final rule closes everything not explicitly opened | 07 |
| **Discriminated union** | A type that is one of several shapes, told apart by a field like `kind` | 02 |
| **Domain** | The business rules (freshness, statuses, access), in `src/domain/`, free of Firebase and HTML | 01 |
| **Emulators** | Local fake Firebase for development and tests (`npm run emulators`) | 06 |
| **Encapsulation** | Keeping something private so others can't misuse it (`set()` in `session.ts`) | 05 |
| **Freshness** | current / due / stale / missing: whether a stock report can be trusted (T2.1) | 01 |
| **Generic** | A type with a placeholder filled at use: `Map<string, Facility>`, `call<In, Out>` | 02 |
| **Hash routing** | Using `#name` in the URL to choose the page | 03 |
| **Index (Firestore)** | Needed for some query combinations; created from the console error link | 06 |
| **Latency compensation** | Firestore shows your write locally at once, before the server confirms | 05 |
| **Least privilege** | Each role gets the minimum access it needs | 07 |
| **Listener** | `onSnapshot`: a live subscription to data; must be stopped | 05, 06 |
| **Mount** | Putting HTML into an element (`mount(el, html…)`), or a page's entry function | 04 |
| **Narrowing** | TypeScript knowing a more precise type after a check (`if (s.kind === "active")`) | 02 |
| **Observer pattern** | A value plus a list of functions called when it changes (`onSession`) | 03, 05 |
| **Race condition** | Bug where the outcome depends on which async step finishes first | 05 |
| **Reported vs verified** | Stock a facility declared vs stock physically counted and checked | 01 |
| **Separation of concerns** | Each folder/file has one reason to change | 01 |
| **Stale** | A report older than the facility's interval + grace; never counted as confirmed | 01 |
| **Stock line** | `stockLines/{facility}_{component}_{group}`: the one current-state document locked during allocation | phase 2 guide |
| **Tagged template** | `html\`…\``: a function receiving a template's parts, used to escape values | 04 |
| **Transaction** | Reads then writes that commit together, retried if data changed meanwhile | 06 |
| **Unidirectional data flow** | Data → screen; user actions → write → data → screen. The screen never edits itself | 05 |
| **XSS** | Cross-site scripting: data interpreted as HTML/script. Prevented by `html` escaping | 04 |
