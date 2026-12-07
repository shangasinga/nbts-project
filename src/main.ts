import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";

import { APP_NAME } from "./app/config";
import { currentRouteId, ROUTES } from "./app/routes";
import { renderShell, watchConnectivity } from "./app/shell";
import { mount } from "./ui/html";
import { placeholderPage } from "./pages/placeholder";

const root = document.getElementById("app");
if (!root) throw new Error("#app element missing from index.html");
const appRoot: HTMLElement = root;

function render(): void {
  const id = currentRouteId();
  const route = ROUTES.find((r) => r.id === id) ?? ROUTES[0]!;
  mount(appRoot, renderShell(route.id, placeholderPage(route)));
  document.title = `${route.label} · ${APP_NAME} (prototype)`;
  watchConnectivity();
}

window.addEventListener("hashchange", () => {
  render();
  document.getElementById("main")?.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
});
render();

// Firebase is initialised on demand from step 2 (sign-in). Connecting here
// checks the config early so a missing .env.local shows up in the console.
import("./lib/firebase").catch((err: unknown) => {
  console.warn("[firebase] not initialised:", err instanceof Error ? err.message : err);
});
