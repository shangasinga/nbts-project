# 04 — Rendering without React

React solves four problems. This codebase solves the same four by hand. Once
you see both, you understand both.

| Problem | React's answer | This codebase's answer |
|---|---|---|
| Describe the screen | JSX | `html\`\`` tagged templates |
| Put it on the page | `root.render(...)` / return from a component | `mount(el, html\`...\`)` |
| Update when data changes | `useState` → automatic re-render | change a variable, call a `draw…()` function |
| React to clicks | `onClick={…}` on each element | one `el.onclick` + `closest("[data-…]")` (event delegation) |
| Clean up when leaving | `useEffect(() => { …; return cleanup })` | the page's `mount` returns a cleanup function |

---

## 1. Describing the screen: `html\`\`` instead of JSX

React:
```jsx
<td>{facility.name}<span className="cell-sub">{FACILITY_TYPES[facility.type]}</span></td>
```
Here (`src/pages/admin.ts`, facilities table):
```ts
html`<td><span class="cell-main">${f.name}</span><span class="cell-sub">${FACILITY_TYPES[f.type]}</span></td>`
```
Backticks make a **template string**; `${…}` inserts a value. Putting a function
name in front (`html`) makes it a **tagged template**: JavaScript calls `html`
with the fixed parts and the inserted values separately, before joining them.

That's how `src/ui/html.ts` makes it **safe**: it escapes every inserted
value (`<` becomes `&lt;` …). If someone names a facility
`<img src=x onerror=alert(1)>`, it is shown as text, not run as code. That
attack is called **XSS** (cross-site scripting), and it's the main reason not to
build HTML with plain `+` string joining. React's JSX escapes values the same way
for you; `raw()` here is the equivalent of React's
`dangerouslySetInnerHTML`, and the scary name is deliberate.

**Lists** — React:
```jsx
{rows.map((f) => <tr key={f.id}>…</tr>)}
```
Here:
```ts
${rows.map((f) => html`<tr>…</tr>`)}
```
`html` knows how to insert an array of `html` pieces. There's no `key`,
because we redraw the whole list (see §3).

**Conditionals** — React: `{f.active ? <Badge/> : null}` · here:
```ts
${f.active ? html`<span class="badge ok">Active</span>` : html`<span class="badge stale">Inactive</span>`}
```
`false`, `null`, `undefined` and `""` render as nothing.

**Attributes:** `class` not `className`, `for` not `htmlFor`: this is real HTML.

---

## 2. Putting it on the page: `mount`

```ts
export function mount(target: Element, content: SafeHtml): void {
  target.innerHTML = content.value;
}
```
That's all of it. `innerHTML` replaces everything inside the element with the
new HTML. Simple and fast for our screen sizes.

**What `innerHTML` costs:** it throws away the old elements. Anything they held
is lost: text typed in an input, focus, scroll position inside a table. React
avoids that by comparing old and new (the "virtual DOM diff") and only touching
what changed. We avoid it differently: **redraw only the part that changes**.

---

## 3. Updating: small `draw…()` functions

Look at the structure of `mountAdmin` in `src/pages/admin.ts`:

```ts
let tab: Tab = "facilities";          // ← state, like useState
let facilities: Facility[] = [];
let q = "";

mount(el, html`… <div id="adm-tabs"></div> … <input id="adm-q"> … <div id="adm-body"></div>`); // drawn ONCE

const tabsEl = el.querySelector("#adm-tabs")!;
const bodyEl = el.querySelector("#adm-body")!;

function drawTabs(): void { mount(tabsEl, html`…tabs with counts…`); }
function drawBody(): void { mount(bodyEl, tab === "facilities" ? facilitiesTable() : usersTable()); }
```
- The frame (title, search box, filters) is drawn **once**. That's why the
  search input keeps your typing and focus.
- Only `#adm-tabs` and `#adm-body` are redrawn, and only when their data
  changes.

When state changes, we call the matching draw function:
```ts
el.querySelector("#adm-q")!.oninput = (e) => {
  q = (e.target as HTMLInputElement).value.trim().toLowerCase();   // setState…
  drawBody();                                                        // …and re-render
};
```
**React comparison:**
```jsx
const [q, setQ] = useState("");
<input onChange={(e) => setQ(e.target.value)} />   // React re-renders for you
```
The rule here: **after changing a state variable, call the draw function of
every part that shows it.** Forget, and the screen shows old data. That's the
price of not having React, and the main bug to watch for in review.

---

## 4. Clicks: event delegation

React puts `onClick` on each button. Here, `admin.ts` has **one** handler for
the whole page:
```ts
el.onclick = (e) => {
  const t = e.target as HTMLElement;
  const tabBtn = t.closest<HTMLElement>("[data-tab]");
  if (tabBtn) { tab = tabBtn.dataset.tab as Tab; drawTabs(); drawBody(); return; }
  if (t.closest("[data-act=new-facility]")) return editFacility(null);
  const fid = t.closest<HTMLElement>("[data-edit-facility]")?.dataset.editFacility;
  if (fid) return editFacility(facilities.find((f) => f.id === fid) ?? null);
  …
};
```
And the buttons carry data attributes:
```html
<button class="btn" data-edit-facility="${f.id}">Edit</button>
```
How it works:
1. A click on any element **bubbles up** through its parents to `el`.
2. `e.target` is the element actually clicked (maybe an icon inside the button).
3. `closest("[data-edit-facility]")` walks up from it to the first ancestor with
   that attribute: the button.
4. `dataset.editFacility` reads `data-edit-facility` (dashes become camelCase).

Why this pattern? `drawBody()` replaces the table rows constantly. Handlers
attached to individual buttons would be lost on each redraw and need
re-attaching. One handler on the parent that never gets replaced works for
buttons that don't even exist yet. (React does this internally too: it
attaches one listener at the root.)

---

## 5. Cleanup: the function `mount…` returns

A Firestore listener keeps running, and keeps costing reads, until you stop
it. So `mountAdmin` ends with:
```ts
const stopF = watchFacilities((list) => { facilities = list; drawTabs(); drawBody(); }, …);
const stopU = watchUsers((list) => { users = list; drawTabs(); drawBody(); }, …);
…
return () => { stopF(); stopU(); el.onclick = null; };
```
`drawApp()` in `main.ts` keeps that returned function in `stopPage` and calls
it before drawing the next page.

**React comparison** — exactly `useEffect`'s cleanup:
```jsx
useEffect(() => {
  const stop = watchFacilities(setFacilities);
  return () => stop();          // runs when the component goes away
}, []);
```
**Forgetting cleanup is a leak:** visit Admin five times and five listeners run
at once, each redrawing a page that's no longer visible and each billed by
Firebase.

---

## 6. Drawers: UI outside the page

`openDrawer()` in `src/ui/overlay.ts` builds its HTML, appends it to `<body>`
(not inside the page), and returns `{ el, close }`. It handles Escape, the
backdrop click, putting focus in the first field and giving focus back when it
closes. Those are things screen-reader and keyboard users need.

**React comparison:** a modal rendered with a portal (`createPortal`) and an
`isOpen` state. Here, "open" just means "exists in the DOM"; `close()` removes it.

---

## 7. The same small page, both ways

A counter with a live list, to fix the ideas.

**React**
```jsx
function Counter() {
  const [n, setN] = useState(0);
  useEffect(() => { const t = setInterval(() => setN((x) => x + 1), 1000); return () => clearInterval(t); }, []);
  return <p>Seconds: {n} <button onClick={() => setN(0)}>Reset</button></p>;
}
```
**This codebase**
```ts
export function mountCounter(el: HTMLElement): () => void {
  let n = 0;
  mount(el, html`<p>Seconds: <span id="n"></span> <button data-reset>Reset</button></p>`);
  const nEl = el.querySelector("#n")!;
  const draw = () => { nEl.textContent = String(n); };
  el.onclick = (e) => { if ((e.target as HTMLElement).closest("[data-reset]")) { n = 0; draw(); } };
  const t = setInterval(() => { n++; draw(); }, 1000);
  draw();
  return () => { clearInterval(t); el.onclick = null; };
}
```
Same four ideas: state (`n`), describe (`html`), update (`draw`), clean up
(the returned function). React hides two of them. Now you know what it hides.

Tip: for a single changing value, `textContent = …` is simpler and safer than
redrawing HTML (it can't inject markup, and nothing else is lost).

---

## Check yourself

1. Why is the search input in `admin.ts` drawn once, outside `#adm-body`?
2. A new "Delete" button in the table doesn't respond. You attached `addEventListener` to it right after `drawBody()`. Why does it stop working after the next data update?
3. What is the React equivalent of the function `mountAdmin` returns?
4. When would you use `raw()`? When must you never?
5. You change `region = "Centre"` in a handler but the table doesn't change. What did you forget?

<details><summary>Answers</summary>

1. `mount` replaces everything inside its target; redrawing the input would lose typed text and focus.
2. The next `drawBody()` replaces the rows, so the button you attached to is gone. Use the page's `el.onclick` with `data-…` attributes (delegation).
3. The cleanup function returned from `useEffect`.
4. Only for markup written in this repo (icons). Never for anything from Firestore, forms or USSD input: that would allow XSS.
5. Calling `drawBody()` after changing the state.
</details>
