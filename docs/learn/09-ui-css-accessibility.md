# 09 — UI, CSS and accessibility

## 1. Three CSS files, three jobs

| File | Job | Change it when… |
|---|---|---|
| `src/styles/tokens.css` | **design tokens**: every colour, font, size, spacing, radius as a CSS variable, for light and dark | the brand changes |
| `src/styles/base.css` | defaults for raw HTML (`body`, headings, links, focus ring, `[hidden]`) | rarely |
| `src/styles/components.css` | reusable pieces: shell, buttons, cards, badges, tables, forms, drawer, tabs, sign-in | you add a new kind of piece |

**Design tokens** — instead of writing `#16404f` in 40 places:
```css
:root { --primary: #16404f; }
.btn-primary { background: var(--primary); }
```
Change the token once, the whole app follows. Dark mode is the same tokens with
other values inside `@media (prefers-color-scheme: dark) { :root { … } }`, so
no component needs dark-specific code.

**React comparison:** this replaces styled-components / CSS modules / Tailwind
config. Plain CSS variables do the same job with no library.

---

## 2. Colour has meaning here

| Token | Means | Never use it for |
|---|---|---|
| `--primary` (petrol) | structure, navigation, main actions | status |
| `--ok` (green) | current, active, success | decoration |
| `--warn` (amber) | needs attention: due, late entry, awaiting role | errors that block |
| `--stale` (slate) | stale, inactive, not confirmed | anything positive |
| `--blood` (burgundy) | blood-group marks, critical urgency, form errors | buttons, headings, decoration |

Your brief: "mature, not red everywhere". This table enforces it. If every
badge is red, nothing stands out when it matters.

And: **never colour alone.** A stale row is grey **and** says "Stale — not
confirmed". About 1 in 12 men have trouble telling some colours apart, and
printed templates are black and white.

---

## 3. Class naming

Short, descriptive, flat: `.card`, `.card-head`, `.badge.ok`, `.btn.btn-primary`.
A base class + a modifier class. No deep nesting (`.page .card .table td span`)
because deep selectors break when the HTML moves.

---

## 4. Layout and phones

- **Flexbox** for rows of things (`.page-head`, `.toolbar`).
- **Grid** for even columns that wrap:
  `grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr))`
  means "as many 220 px columns as fit, else one full-width column". No media
  query needed.
- **`min-width: 0`** on everything (`base.css`): stops long text from forcing
  a flex/grid item wider than the screen. One of the most common mobile bugs.
- **Tables on phones:** `table.data.stack` turns each row into a small card
  below 600 px. The labels come from the header row: a small script in
  `main.ts` copies each column's title into `data-l` on every cell, and CSS
  shows it with `content: attr(data-l)`.

Always check at **390 px** (an average phone) and **1366 px** (an average
laptop). In Chrome: Option+Cmd+I → the phone icon.

---

## 5. Accessibility: built in, not added later

Accessibility means the app works for keyboard users, screen-reader users and
people with low vision. It also makes the app better for everyone.

| What | Where | Why |
|---|---|---|
| Real `<button>` and `<a>`, never clickable `<div>`s | everywhere | keyboard and screen readers know them |
| Visible focus ring | `:focus-visible` in `base.css` | keyboard users see where they are |
| `<label for="…">` on every input | forms | clicking the label focuses the field; readers announce it |
| `aria-current="page"` on the active menu link | `shell.ts` | readers say "current page" |
| `role="dialog" aria-modal="true"`, Escape closes, focus returns | `overlay.ts` | drawers behave like real dialogs |
| `role="status"` on toasts | `overlay.ts` | messages are announced |
| `aria-invalid` + text next to the field | `showErrors` | errors aren't colour-only |
| Focus moves to `<main>` after navigation | `main.ts` hashchange | readers start at the new content |
| `prefers-reduced-motion` turns animations off | `base.css` | some people get dizzy from motion |
| 40–44 px tall buttons and inputs, 16 px input text | `components.css` | thumbs, and iPhones don't zoom in |

---

## 6. Icons

`src/ui/icons.ts` holds a few hand-drawn SVG paths. `icon("inventory")`
returns an `<svg>` using `currentColor`, so it takes the text colour.
`aria-hidden="true"` because the text next to it already says what it is.
To add one, draw on a 24×24 grid and add its path to the `paths` object. The
`IconName` type updates itself (`keyof typeof paths`).

---

## Check yourself

1. You need an orange "Expiring soon" badge. Which existing class do you use, and why not a new colour?
2. Why `min(100%, 220px)` and not just `220px` in the grid?
3. A stale row is only greyed out. What's missing?
4. Why must a clickable element be a `<button>`?

<details><summary>Answers</summary>

1. `.badge.warn` (amber = needs attention). New colours dilute the meaning system.
2. On screens narrower than 220 px a fixed minimum would overflow; `min(...)` caps it at the container width.
3. The text label ("Stale — not confirmed"); colour must never be the only signal.
4. Buttons are focusable, work with Enter/Space, and are announced as buttons; a `<div>` does none of that without extra code.
</details>
