import { html, mount, type SafeHtml } from "./html";
import type { Errors } from "../domain/validate";

/* ---------- Side drawer ---------- */

export interface Drawer {
  el: HTMLElement;
  close(): void;
}

export function openDrawer(opts: {
  title: string;
  subtitle?: string;
  body: SafeHtml;
  footer: SafeHtml;
  onClose?: () => void;
}): Drawer {
  const previousFocus = document.activeElement as HTMLElement | null;
  const host = document.createElement("div");
  host.className = "drawer-host";
  mount(
    host,
    html`
      <div class="drawer-backdrop" data-close></div>
      <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <header class="drawer-head">
          <div>
            <h2 id="drawer-title">${opts.title}</h2>
            ${opts.subtitle ? html`<p class="drawer-sub">${opts.subtitle}</p>` : ""}
          </div>
          <button type="button" class="btn btn-quiet icon-btn" data-close aria-label="Close">✕</button>
        </header>
        <div class="drawer-body">${opts.body}</div>
        <footer class="drawer-foot">${opts.footer}</footer>
      </aside>
    `,
  );
  document.body.appendChild(host);
  document.body.classList.add("no-scroll");

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") close();
  };
  function close(): void {
    document.removeEventListener("keydown", onKey);
    host.remove();
    document.body.classList.remove("no-scroll");
    opts.onClose?.();
    previousFocus?.focus?.();
  }
  host.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("[data-close]")) close();
  });
  document.addEventListener("keydown", onKey);
  host.querySelector<HTMLElement>("input, select, textarea, button:not([data-close])")?.focus();
  return { el: host, close };
}

/* ---------- Toasts ---------- */

export function toast(message: string, kind: "ok" | "warn" | "info" = "ok"): void {
  let region = document.getElementById("toasts");
  if (!region) {
    region = document.createElement("div");
    region.id = "toasts";
    region.className = "toasts";
    region.setAttribute("role", "status");
    document.body.appendChild(region);
  }
  const t = document.createElement("div");
  t.className = `toast ${kind}`;
  t.textContent = message;
  region.appendChild(t);
  setTimeout(() => t.remove(), 4500);
}

/* ---------- Form helpers ---------- */

export function showErrors(form: HTMLFormElement, errors: Errors): void {
  form.querySelectorAll<HTMLElement>("[data-err]").forEach((el) => {
    const key = el.dataset.err ?? "";
    el.textContent = errors[key] ?? "";
  });
  form.querySelectorAll<HTMLElement>("[name]").forEach((el) => {
    const key = el.getAttribute("name") ?? "";
    if (errors[key]) el.setAttribute("aria-invalid", "true");
    else el.removeAttribute("aria-invalid");
  });
  const first = Object.keys(errors)[0];
  if (first) form.querySelector<HTMLElement>(`[name="${CSS.escape(first)}"]`)?.focus();
}

export function setBusy(button: HTMLButtonElement | null, busy: boolean, label?: string): void {
  if (!button) return;
  if (busy) {
    button.dataset.label = button.textContent ?? "";
    button.textContent = label ?? "Saving…";
    button.disabled = true;
  } else {
    button.textContent = button.dataset.label ?? button.textContent;
    button.disabled = false;
  }
}

export function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
}
