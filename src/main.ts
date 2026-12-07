import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";

import { APP_NAME } from "./app/config";
import type { PageContext } from "./app/page";
import { currentRouteId, ROUTES, type RouteDef } from "./app/routes";
import { bindSessionMenu, refreshScope, renderShell, watchConnectivity } from "./app/shell";
import { onSession, signOut, startSession, type SessionState } from "./auth/session";
import { watchFacilities } from "./data/facilities";
import { canOpen } from "./domain/access";
import type { AppUser, Facility } from "./domain/types";
import { mountPending, mountSignIn, mountStartupError, mountUnconfigured, splash } from "./pages/auth";
import { placeholderPage } from "./pages/placeholder";
import { html, mount } from "./ui/html";

const found = document.getElementById("app");
if (!found) throw new Error("#app element missing from index.html");
const root: HTMLElement = found;

const facilities = new Map<string, Facility>();
let stopFacilities: (() => void) | null = null;
let stopPage: (() => void) | null = null;
let shellAbort: AbortController | null = null;
let user: AppUser | null = null;
/** Role and scope of the drawn shell; the page is only redrawn when these change. */
let drawnAccessKey = "";

function teardownPage(): void {
  stopPage?.();
  stopPage = null;
  shellAbort?.abort();
  shellAbort = null;
}

function resetRoot(): void {
  teardownPage();
  root.onclick = null;
  root.onsubmit = null;
  drawnAccessKey = "";
}

function accessKey(u: AppUser): string {
  return JSON.stringify([u.uid, u.role, u.facilityId, u.regions, u.active, u.displayName]);
}

function firstAllowed(u: AppUser): RouteDef | undefined {
  return ROUTES.find((r) => canOpen(r.id, u));
}

function drawApp(): void {
  if (!user) return;
  teardownPage();
  const id = currentRouteId();
  const route = ROUTES.find((r) => r.id === id) ?? ROUTES[0]!;
  const allowed = canOpen(route.id, user);

  mount(root, renderShell(route.id, user, facilities));
  shellAbort = new AbortController();
  bindSessionMenu(() => void signOut(), shellAbort.signal);
  watchConnectivity();
  document.title = `${route.label} · ${APP_NAME} (prototype)`;

  const main = document.getElementById("main")!;
  const ctx: PageContext = { user, facilities };
  if (!allowed) {
    const home = firstAllowed(user);
    mount(
      main,
      html`<section class="card"><div class="empty">
        <h1>You don't have access to this page</h1>
        <p>Your role does not include this module. Ask an administrator if you need it.</p>
        ${home ? html`<a class="btn" href="#${home.id}">Go to ${home.label}</a>` : ""}
      </div></section>`,
    );
  } else if (route.mount) {
    stopPage = route.mount(main, ctx) ?? null;
  } else {
    mount(main, placeholderPage(route));
  }
  drawnAccessKey = accessKey(user);
}

function onState(s: SessionState): void {
  if (s.kind !== "active") {
    user = null;
    stopFacilities?.();
    stopFacilities = null;
    facilities.clear();
    resetRoot();
  }
  switch (s.kind) {
    case "loading":
      mount(root, splash());
      return;
    case "unconfigured":
      mountUnconfigured(root, s.message);
      return;
    case "error":
      mountStartupError(root, s.message);
      return;
    case "signed_out":
      mountSignIn(root);
      return;
    case "pending":
      mountPending(root, s);
      return;
    case "active": {
      const firstTime = !user;
      user = s.profile;
      if (firstTime) {
        root.onclick = null;
        root.onsubmit = null;
        stopFacilities = watchFacilities(
          (list) => {
            facilities.clear();
            list.forEach((f) => facilities.set(f.id, f));
            if (user) refreshScope(user, facilities);
          },
          (err) => console.error("[facilities]", err),
        );
      }
      // A profile snapshot that changes nothing relevant must not close open forms.
      if (firstTime || accessKey(user) !== drawnAccessKey) drawApp();
    }
  }
}

window.addEventListener("hashchange", () => {
  if (!user) return;
  drawApp();
  document.getElementById("main")?.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
});

// Give each cell of a stacking table the label of its column (used on phones).
new MutationObserver(() => {
  for (const cell of document.querySelectorAll<HTMLTableCellElement>("table.stack td:not([data-l])")) {
    let i = 0;
    let prev = cell.previousElementSibling as HTMLTableCellElement | null;
    while (prev) {
      i += prev.colSpan;
      prev = prev.previousElementSibling as HTMLTableCellElement | null;
    }
    cell.dataset.l = cell.closest("table")?.rows[0]?.cells[i]?.textContent?.trim() ?? "";
  }
}).observe(document.body, { childList: true, subtree: true });

onSession(onState);
void startSession();
