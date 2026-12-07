import { APP_NAME } from "../app/config";
import { authMessage, register, resetPassword, signIn, signOut } from "../auth/session";
import type { AppUser } from "../domain/types";
import { html, mount, type SafeHtml } from "../ui/html";
import { brandMark } from "../ui/icons";
import { setBusy, str } from "../ui/overlay";

type Mode = "signin" | "register" | "reset";

function frame(main: SafeHtml): SafeHtml {
  return html`
    <div class="auth">
      <section class="auth-side">
        <span class="brand">${brandMark}<span class="brand-name">${APP_NAME}<span class="brand-sub">Prototype · synthetic data only</span></span></span>
        <div>
          <h1>Know what blood is reported, where it is needed, and how it gets there.</h1>
          <p>
            One shared view of reported stock and hospital requests for participating facilities,
            including those that report on paper through their regional hospital.
          </p>
        </div>
        <ol class="auth-flow">
          ${["Inventory reported", "Request captured", "Reviewed and approved", "Dispatched and received"].map(
            (s, i) => html`<li><span>${i + 1}</span>${s}</li>`,
          )}
        </ol>
      </section>
      <section class="auth-main">${main}</section>
    </div>
  `;
}

const COPY: Record<Mode, { title: string; lead: string; submit: string }> = {
  signin: { title: "Sign in", lead: "Use the account your administrator approved.", submit: "Sign in" },
  register: {
    title: "Request an account",
    lead: "An administrator reviews every account and assigns its role before it can be used.",
    submit: "Create account",
  },
  reset: { title: "Reset your password", lead: "We'll email you a link to choose a new one.", submit: "Send reset link" },
};

function authForm(mode: Mode): SafeHtml {
  const c = COPY[mode];
  return html`
    <div class="auth-card">
      <div>
        <h2>${c.title}</h2>
        <p class="lead">${c.lead}</p>
      </div>
      <form class="form-grid" novalidate>
        ${mode === "register"
          ? html`<div class="field"><label for="f-name">Full name</label>
              <input class="input" id="f-name" name="name" autocomplete="name" required /></div>`
          : ""}
        <div class="field">
          <label for="f-email">Work email</label>
          <input class="input" id="f-email" name="email" type="email" autocomplete="email" required />
        </div>
        ${mode !== "reset"
          ? html`<div class="field">
              <label for="f-pass">Password</label>
              <input class="input" id="f-pass" name="password" type="password" minlength="8" required
                autocomplete="${mode === "register" ? "new-password" : "current-password"}" />
              ${mode === "register" ? html`<span class="hint">At least 8 characters.</span>` : ""}
            </div>`
          : ""}
        <p class="form-msg notice warn" role="alert" hidden></p>
        <button class="btn btn-primary btn-block" type="submit">${c.submit}</button>
      </form>
      <p class="auth-switch">
        ${mode === "signin"
          ? html`No account yet? <button class="link-btn" data-mode="register">Request one</button> ·
              <button class="link-btn" data-mode="reset">Forgot password</button>`
          : html`<button class="link-btn" data-mode="signin">Back to sign in</button>`}
      </p>
    </div>
  `;
}

export function mountSignIn(el: HTMLElement): void {
  let mode: Mode = "signin";
  const draw = () => {
    mount(el, frame(authForm(mode)));
    el.querySelector<HTMLInputElement>("input")?.focus();
  };
  el.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-mode]");
    if (!b) return;
    mode = b.dataset.mode as Mode;
    draw();
  };
  el.onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const msg = form.querySelector<HTMLElement>(".form-msg")!;
    const btn = form.querySelector<HTMLButtonElement>("button[type=submit]");
    const email = str(fd, "email");
    const password = str(fd, "password");
    msg.hidden = true;
    if (mode === "register" && str(fd, "name").trim().length < 2) {
      msg.textContent = "Enter your full name.";
      msg.hidden = false;
      return;
    }
    setBusy(btn, true, "Please wait…");
    try {
      if (mode === "signin") await signIn(email, password);
      else if (mode === "register") await register(str(fd, "name"), email, password);
      else {
        await resetPassword(email);
        msg.className = "form-msg notice";
        msg.textContent = "If an account exists for this email, a reset link is on its way.";
        msg.hidden = false;
      }
    } catch (err) {
      msg.className = "form-msg notice warn";
      msg.textContent = authMessage(err);
      msg.hidden = false;
    } finally {
      setBusy(btn, false);
    }
  };
  draw();
}

export function mountPending(el: HTMLElement, info: { email: string; uid: string; profile: AppUser | null }): void {
  const deactivated = info.profile?.role && !info.profile.active;
  mount(
    el,
    frame(html`
      <div class="auth-card">
        <div>
          <h2>${deactivated ? "Account deactivated" : "Waiting for approval"}</h2>
          <p class="lead">
            ${deactivated
              ? "An administrator has deactivated this account. Contact them if you think this is a mistake."
              : "Your account exists but has no role yet. An administrator will assign your role and the facility or regions you work for. This page updates by itself."}
          </p>
        </div>
        <dl class="kv card card-pad">
          <dt>Name</dt><dd>${info.profile?.displayName || "—"}</dd>
          <dt>Email</dt><dd>${info.email}</dd>
          <dt>Account ID</dt><dd class="mono">${info.uid}</dd>
        </dl>
        <p class="hint">Share the account ID with your administrator if they ask for it.</p>
        <button class="btn" data-signout>Sign out</button>
      </div>
    `),
  );
  el.onsubmit = null;
  el.onclick = (e) => {
    if ((e.target as HTMLElement).closest("[data-signout]")) void signOut();
  };
}

export function mountUnconfigured(el: HTMLElement, message: string): void {
  el.onclick = null;
  el.onsubmit = null;
  mount(
    el,
    frame(html`
      <div class="auth-card">
        <div>
          <h2>Firebase is not configured</h2>
          <p class="lead">The app needs your Firebase web app settings before anyone can sign in.</p>
        </div>
        <ol class="form-grid" style="padding-left:1.2em;margin:0">
          <li>Copy <code>.env.example</code> to <code>.env.local</code>.</li>
          <li>Paste the values from Firebase console → Project settings → Your apps.</li>
          <li>Restart <code>npm run dev</code>.</li>
        </ol>
        <p class="hint mono">${message}</p>
      </div>
    `),
  );
}

export function mountStartupError(el: HTMLElement, message: string): void {
  el.onsubmit = null;
  mount(
    el,
    frame(html`
      <div class="auth-card">
        <div>
          <h2>The app could not start</h2>
          <p class="lead">Nothing is lost. Fix the cause below, then reload.</p>
        </div>
        <p class="notice warn">${message}</p>
        <ul class="hint" style="margin:0;padding-left:1.2em">
          <li>Open the browser console (Option+Cmd+J) for details.</li>
          <li>After changing <code>.env.local</code>, stop and restart <code>npm run dev</code>.</li>
        </ul>
        <button class="btn btn-primary" data-reload>Reload</button>
      </div>
    `),
  );
  el.onclick = (e) => {
    if ((e.target as HTMLElement).closest("[data-reload]")) location.reload();
  };
}

export function splash(): SafeHtml {
  return html`<div class="splash">Loading…</div>`;
}
