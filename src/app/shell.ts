import { APP_NAME, APP_TAGLINE } from "./config";
import { ROUTES } from "./routes";
import { canOpen, initials, ROLE_LABELS, scopeLabel } from "../domain/access";
import type { AppUser, Facility } from "../domain/types";
import { html, type SafeHtml } from "../ui/html";
import { brandMark, icon } from "../ui/icons";

export function renderShell(activeId: string, user: AppUser, facilities: Map<string, Facility>): SafeHtml {
  const role = user.role ? ROLE_LABELS[user.role] : "No role";
  return html`
    <div class="demo-banner" role="note">
      Prototype with synthetic data only. Not an NBTS system and not for clinical use.
    </div>
    <header class="topbar">
      <div class="topbar-inner">
        <a class="brand" href="#dashboard" aria-label="${APP_NAME} home">
          ${brandMark}
          <span class="brand-name">${APP_NAME}<span class="brand-sub">${APP_TAGLINE}</span></span>
        </a>
        <nav class="nav" aria-label="Main">
          ${ROUTES.filter((r) => canOpen(r.id, user)).map(
            (r) => html`<a href="#${r.id}" aria-current="${r.id === activeId ? "page" : "false"}"
              >${icon(r.icon)}<span>${r.label}</span></a
            >`,
          )}
        </nav>
        <span class="conn" id="conn" data-state="online">Online</span>
        <div class="menu-wrap">
          <button class="session-chip" id="session-btn" aria-haspopup="true" aria-expanded="false" aria-controls="session-menu">
            <span class="avatar" aria-hidden="true">${initials(user.displayName || user.email)}</span>
            <span class="who"><strong>${user.displayName || user.email}</strong><span id="scope-label">${role}</span></span>
          </button>
          <div class="menu" id="session-menu" hidden>
            <div>
              <strong>${user.displayName || "—"}</strong>
              <div class="meta">${user.email}</div>
            </div>
            <dl class="kv">
              <dt>Role</dt><dd>${role}</dd>
              <dt>Scope</dt><dd id="scope-full">${scopeLabel(user, facilities)}</dd>
            </dl>
            <button class="btn" data-signout>Sign out</button>
          </div>
        </div>
      </div>
    </header>
    <main class="main" id="main" tabindex="-1"></main>
  `;
}

/** Updates the scope line when the facility registry changes, without redrawing the page. */
export function refreshScope(user: AppUser, facilities: Map<string, Facility>): void {
  const el = document.getElementById("scope-full");
  if (el) el.textContent = scopeLabel(user, facilities);
}

export function bindSessionMenu(onSignOut: () => void, signal: AbortSignal): void {
  const btn = document.getElementById("session-btn");
  const menu = document.getElementById("session-menu");
  if (!btn || !menu) return;
  const setOpen = (open: boolean) => {
    menu.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
  };
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    setOpen(Boolean(menu.hidden));
  });
  menu.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("[data-signout]")) onSignOut();
  });
  document.addEventListener(
    "click",
    (e) => {
      if (!menu.hidden && !menu.contains(e.target as Node)) setOpen(false);
    },
    { signal },
  );
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && !menu.hidden) {
        setOpen(false);
        btn.focus();
      }
    },
    { signal },
  );
}

let listening = false;

function updateConnectivity(): void {
  const el = document.getElementById("conn");
  if (!el) return;
  const online = navigator.onLine;
  el.dataset.state = online ? "online" : "offline";
  el.textContent = online ? "Online" : "Offline: changes will sync later";
  el.title = el.textContent;
}

/** Keeps the connectivity chip honest; Firestore queues writes while offline. */
export function watchConnectivity(): void {
  if (!listening) {
    window.addEventListener("online", updateConnectivity);
    window.addEventListener("offline", updateConnectivity);
    listening = true;
  }
  updateConnectivity();
}
