import { APP_NAME, APP_TAGLINE } from "./config";
import { ROUTES } from "./routes";
import { html, type SafeHtml } from "../ui/html";
import { brandMark, icon } from "../ui/icons";

export function renderShell(activeId: string, page: SafeHtml): SafeHtml {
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
          ${ROUTES.map(
            (r) => html`<a href="#${r.id}" aria-current="${r.id === activeId ? "page" : "false"}"
              >${icon(r.icon)}<span>${r.label}</span></a
            >`,
          )}
        </nav>
        <span class="conn" id="conn" data-state="online">Online</span>
        <span class="session-chip" title="Sign-in arrives in step 2">
          <span class="avatar" aria-hidden="true">—</span>
          <span class="who">Not signed in</span>
        </span>
      </div>
    </header>
    <main class="main" id="main" tabindex="-1">${page}</main>
  `;
}

/** Keeps the connectivity chip honest; Firestore queues writes while offline. */
let listening = false;

function updateConnectivity(): void {
  const el = document.getElementById("conn");
  if (!el) return;
  const online = navigator.onLine;
  el.dataset.state = online ? "online" : "offline";
  el.textContent = online ? "Online" : "Offline: changes will sync later";
  el.title = el.textContent;
}

export function watchConnectivity(): void {
  if (!listening) {
    window.addEventListener("online", updateConnectivity);
    window.addEventListener("offline", updateConnectivity);
    listening = true;
  }
  updateConnectivity();
}
