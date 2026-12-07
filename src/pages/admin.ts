import type { PageContext } from "../app/page";
import { createFacility, updateFacility, watchFacilities } from "../data/facilities";
import { updateUserAccess, watchUsers } from "../data/users";
import { ROLE_HELP, ROLE_LABELS, scopeLabel } from "../domain/access";
import {
  FACILITY_TYPES,
  REGIONS,
  type AppUser,
  type Facility,
  type FacilityInput,
  type FacilityType,
  type Region,
  type Role,
} from "../domain/types";
import { hasErrors, validateFacility, validateUserScope } from "../domain/validate";
import { html, mount, type SafeHtml } from "../ui/html";
import { icon } from "../ui/icons";
import { openDrawer, setBusy, showErrors, str, toast } from "../ui/overlay";

type Tab = "facilities" | "users";

/** Hospitals that may receive and enter offline templates for other facilities. */
const RELAY_TYPES: FacilityType[] = ["regional_hospital", "regional_centre", "district_hospital"];

export function mountAdmin(el: HTMLElement, ctx: PageContext): () => void {
  let tab: Tab = "facilities";
  let facilities: Facility[] = [];
  let users: AppUser[] = [];
  const loaded = { facilities: false, users: false };
  let q = "";
  let region: Region | "" = "";

  mount(
    el,
    html`
      <section class="page-head">
        <div>
          <h1>Facilities, users and roles</h1>
          <p>Register participating facilities and decide who may do what, and where.</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary" data-act="new-facility">${icon("plus")}Add facility</button>
        </div>
      </section>
      <section class="card">
        <div class="tabs" role="tablist" id="adm-tabs"></div>
        <div class="toolbar">
          <div class="field grow">
            <label for="adm-q">Search</label>
            <input class="input" id="adm-q" type="search" placeholder="Name, district, email…" />
          </div>
          <div class="field">
            <label for="adm-region">Region</label>
            <select class="select" id="adm-region">
              <option value="">All regions</option>
              ${REGIONS.map((r) => html`<option>${r}</option>`)}
            </select>
          </div>
        </div>
        <div id="adm-body"></div>
      </section>
    `,
  );

  const tabsEl = el.querySelector<HTMLElement>("#adm-tabs")!;
  const bodyEl = el.querySelector<HTMLElement>("#adm-body")!;

  function facilityMap(): Map<string, Facility> {
    return new Map(facilities.map((f) => [f.id, f]));
  }

  function drawTabs(): void {
    const pending = users.filter((u) => !u.role).length;
    mount(
      tabsEl,
      html`
        <button class="tab" role="tab" aria-selected="${String(tab === "facilities")}" data-tab="facilities">
          Facilities <span class="count">${facilities.length}</span>
        </button>
        <button class="tab" role="tab" aria-selected="${String(tab === "users")}" data-tab="users">
          Users <span class="count ${pending ? "attn" : ""}">${pending ? `${pending} awaiting role` : users.length}</span>
        </button>
      `,
    );
  }

  function matches(text: string): boolean {
    return !q || text.toLowerCase().includes(q);
  }

  function drawBody(): void {
    if (tab === "facilities") mount(bodyEl, facilitiesTable());
    else mount(bodyEl, usersTable());
  }

  function facilitiesTable(): SafeHtml {
    if (!loaded.facilities) return html`<p class="empty">Loading facilities…</p>`;
    const byId = facilityMap();
    const rows = facilities.filter(
      (f) =>
        (!region || f.region === region) &&
        matches(`${f.name} ${f.department} ${f.healthDistrict} ${f.region}`),
    );
    if (!facilities.length) {
      return html`<div class="empty">
        <span class="empty-icon">${icon("admin")}</span>
        <h2>No facilities yet</h2>
        <p>Add the participating facilities first. Users are then linked to a facility or to regions.</p>
        <button class="btn btn-primary" data-act="new-facility">${icon("plus")}Add facility</button>
      </div>`;
    }
    if (!rows.length) return html`<p class="empty">No facility matches these filters.</p>`;
    return html`
      <div class="table-wrap">
        <table class="data stack">
          <thead><tr><th>Facility</th><th>Location</th><th>Reporting</th><th class="r">Interval</th><th>Status</th><th></th></tr></thead>
          <tbody>
            ${rows.map(
              (f) => html`<tr>
                <td><span class="cell-main">${f.name}</span><span class="cell-sub">${FACILITY_TYPES[f.type]}</span></td>
                <td>${f.region}<span class="cell-sub">${f.department} · ${f.healthDistrict}</span></td>
                <td>
                  ${f.connectivity === "online"
                    ? html`<span class="badge info">Online</span>`
                    : html`<span class="badge stale">Paper template</span>
                        <span class="cell-sub">via ${byId.get(f.reportingViaFacilityId ?? "")?.name ?? "—"}</span>`}
                </td>
                <td class="r num">${f.reportingIntervalDays} d</td>
                <td>${f.active ? html`<span class="badge ok">Active</span>` : html`<span class="badge stale">Inactive</span>`}</td>
                <td class="r"><button class="btn" data-edit-facility="${f.id}">Edit</button></td>
              </tr>`,
            )}
          </tbody>
        </table>
      </div>
    `;
  }

  function usersTable(): SafeHtml {
    if (!loaded.users) return html`<p class="empty">Loading users…</p>`;
    const byId = facilityMap();
    const rows = users
      .filter((u) => matches(`${u.displayName} ${u.email}`))
      .filter((u) => !region || u.regions.includes(region) || byId.get(u.facilityId ?? "")?.region === region)
      .sort((a, b) => Number(!!a.role) - Number(!!b.role));
    if (!rows.length) return html`<p class="empty">No user matches these filters.</p>`;
    return html`
      <div class="table-wrap">
        <table class="data stack">
          <thead><tr><th>Person</th><th>Role</th><th>Scope</th><th>Status</th><th></th></tr></thead>
          <tbody>
            ${rows.map(
              (u) => html`<tr class="${u.role ? "" : "row-pending"}">
                <td><span class="cell-main">${u.displayName || "—"}</span><span class="cell-sub">${u.email}</span></td>
                <td>${u.role ? ROLE_LABELS[u.role] : html`<span class="badge warn">Awaiting role</span>`}</td>
                <td>${scopeLabel(u, byId)}</td>
                <td>${u.active ? html`<span class="badge ok">Active</span>` : html`<span class="badge stale">Inactive</span>`}</td>
                <td class="r"><button class="btn" data-edit-user="${u.uid}">${u.role ? "Edit" : "Assign role"}</button></td>
              </tr>`,
            )}
          </tbody>
        </table>
      </div>
    `;
  }

  /* ---------- Facility drawer ---------- */

  function editFacility(existing: Facility | null): void {
    const f: FacilityInput = existing ?? {
      name: "",
      type: "district_hospital",
      region: (region || "Centre") as Region,
      department: "",
      healthDistrict: "",
      connectivity: "online",
      reportingViaFacilityId: null,
      reportingIntervalDays: 1,
      active: true,
    };
    const relays = facilities.filter((x) => RELAY_TYPES.includes(x.type) && x.id !== existing?.id && x.active);
    const drawer = openDrawer({
      title: existing ? "Edit facility" : "Add facility",
      subtitle: existing ? existing.name : "Use the facility's official name.",
      body: html`
        <form class="form-grid" id="fac-form" novalidate>
          <div class="field"><label for="ff-name">Facility name</label>
            <input class="input" id="ff-name" name="name" value="${f.name}" required />
            <span class="err" data-err="name"></span></div>
          <div class="field"><label for="ff-type">Type</label>
            <select class="select" id="ff-type" name="type">
              ${Object.entries(FACILITY_TYPES).map(([k, v]) => html`<option value="${k}" ${k === f.type ? "selected" : ""}>${v}</option>`)}
            </select></div>
          <div class="form-row">
            <div class="field"><label for="ff-region">Region</label>
              <select class="select" id="ff-region" name="region">
                ${REGIONS.map((r) => html`<option ${r === f.region ? "selected" : ""}>${r}</option>`)}
              </select><span class="err" data-err="region"></span></div>
            <div class="field"><label for="ff-dept">Department</label>
              <input class="input" id="ff-dept" name="department" value="${f.department}" />
              <span class="err" data-err="department"></span></div>
          </div>
          <div class="field"><label for="ff-district">Health district</label>
            <input class="input" id="ff-district" name="healthDistrict" value="${f.healthDistrict}" />
            <span class="err" data-err="healthDistrict"></span></div>
          <fieldset>
            <legend>How does this facility report?</legend>
            <div class="radio-cards">
              <label class="radio-card"><input type="radio" name="connectivity" value="online" ${f.connectivity === "online" ? "checked" : ""} />
                <div><strong>Online</strong><span>Staff report directly in the platform.</span></div></label>
              <label class="radio-card"><input type="radio" name="connectivity" value="offline_template" ${f.connectivity === "offline_template" ? "checked" : ""} />
                <div><strong>Paper template</strong><span>No reliable internet. A regional hospital enters the template on its behalf.</span></div></label>
            </div>
          </fieldset>
          <div class="field" id="ff-relay-wrap">
            <label for="ff-relay">Hospital that enters its reports</label>
            <select class="select" id="ff-relay" name="reportingViaFacilityId">
              <option value="">Choose a hospital…</option>
              ${relays.map(
                (r) => html`<option value="${r.id}" data-region="${r.region}" ${r.id === f.reportingViaFacilityId ? "selected" : ""}>${r.name} (${r.region})</option>`,
              )}
            </select>
            <span class="hint">Regional reporting users of this hospital's region can enter the template.</span>
            <span class="err" data-err="reportingViaFacilityId"></span>
          </div>
          <div class="form-row">
            <div class="field"><label for="ff-interval">Expected reporting interval (days)</label>
              <input class="input" id="ff-interval" name="reportingIntervalDays" type="number" min="1" max="90" step="1" value="${f.reportingIntervalDays}" />
              <span class="hint">Reports older than this are flagged as stale.</span>
              <span class="err" data-err="reportingIntervalDays"></span></div>
            <div class="field"><span class="label">Participation</span>
              <label class="toggle-line check"><input type="checkbox" name="active" ${f.active ? "checked" : ""} /> Active participant</label></div>
          </div>
        </form>
      `,
      footer: html`<button class="btn" data-close>Cancel</button>
        <button class="btn btn-primary" type="submit" form="fac-form">${existing ? "Save changes" : "Add facility"}</button>`,
    });

    const form = drawer.el.querySelector<HTMLFormElement>("#fac-form")!;
    const relayWrap = form.querySelector<HTMLElement>("#ff-relay-wrap")!;
    const syncRelay = () => {
      relayWrap.hidden = (form.querySelector<HTMLInputElement>("input[name=connectivity]:checked")?.value ?? "online") === "online";
    };
    form.addEventListener("change", syncRelay);
    syncRelay();

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const input: FacilityInput = {
        name: str(fd, "name"),
        type: str(fd, "type") as FacilityType,
        region: str(fd, "region") as Region,
        department: str(fd, "department"),
        healthDistrict: str(fd, "healthDistrict"),
        connectivity: str(fd, "connectivity") === "offline_template" ? "offline_template" : "online",
        reportingViaFacilityId: str(fd, "reportingViaFacilityId") || null,
        reportingIntervalDays: Number(str(fd, "reportingIntervalDays")),
        active: fd.get("active") === "on",
      };
      const errors = validateFacility(input);
      showErrors(form, errors);
      if (hasErrors(errors)) return;
      const btn = drawer.el.querySelector<HTMLButtonElement>("button[type=submit]");
      setBusy(btn, true);
      try {
        if (existing) await updateFacility(existing.id, input);
        else await createFacility(input);
        drawer.close();
        toast(existing ? "Facility updated." : `${input.name.trim()} added.`);
      } catch (err) {
        console.error(err);
        toast("Could not save. You may not have permission, or you are offline.", "warn");
        setBusy(btn, false);
      }
    });
  }

  /* ---------- User drawer ---------- */

  function editUser(u: AppUser): void {
    const isSelf = u.uid === ctx.user.uid;
    const roles = Object.keys(ROLE_LABELS) as Role[];
    const drawer = openDrawer({
      title: u.role ? "Edit access" : "Assign a role",
      subtitle: `${u.displayName || u.email} · ${u.email}`,
      body: html`
        <form class="form-grid" id="user-form" novalidate>
          ${isSelf ? html`<p class="notice">You are editing your own account. You cannot remove your administrator role or deactivate yourself.</p>` : ""}
          <fieldset>
            <legend>Role</legend>
            <div class="radio-cards">
              ${roles.map(
                (r) => html`<label class="radio-card"><input type="radio" name="role" value="${r}" ${u.role === r ? "checked" : ""} ${isSelf && r !== "administrator" ? "disabled" : ""} />
                  <div><strong>${ROLE_LABELS[r]}</strong><span>${ROLE_HELP[r]}</span></div></label>`,
              )}
            </div>
            <span class="err" data-err="role"></span>
          </fieldset>
          <div class="field" data-scope="facility">
            <label for="uf-fac">Facility</label>
            <select class="select" id="uf-fac" name="facilityId">
              <option value="">Choose a facility…</option>
              ${facilities.filter((f) => f.active).map(
                (f) => html`<option value="${f.id}" ${f.id === u.facilityId ? "selected" : ""}>${f.name} (${f.region})</option>`,
              )}
            </select>
            <span class="err" data-err="facilityId"></span>
          </div>
          <fieldset data-scope="regions">
            <legend>Regions</legend>
            <p class="hint" data-hint-national>Leave all unticked for national scope.</p>
            <div class="checks">
              ${REGIONS.map(
                (r) => html`<label class="check"><input type="checkbox" name="regions" value="${r}" ${u.regions.includes(r) ? "checked" : ""} />${r}</label>`,
              )}
            </div>
            <span class="err" data-err="regions"></span>
          </fieldset>
          <label class="check toggle-line"><input type="checkbox" name="active" ${u.active || !u.role ? "checked" : ""} ${isSelf ? "disabled" : ""} /> Account active</label>
        </form>
      `,
      footer: html`<button class="btn" data-close>Cancel</button>
        <button class="btn btn-primary" type="submit" form="user-form">Save access</button>`,
    });

    const form = drawer.el.querySelector<HTMLFormElement>("#user-form")!;
    const sync = () => {
      const role = form.querySelector<HTMLInputElement>("input[name=role]:checked")?.value as Role | undefined;
      form.querySelector<HTMLElement>("[data-scope=facility]")!.hidden = role !== "facility_user";
      form.querySelector<HTMLElement>("[data-scope=regions]")!.hidden =
        !role || role === "facility_user" || role === "administrator";
      form.querySelector<HTMLElement>("[data-hint-national]")!.hidden = role === "regional_reporter";
    };
    form.addEventListener("change", sync);
    sync();

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const role = (str(fd, "role") || (isSelf ? u.role : null)) as Role | null;
      const input = {
        role,
        facilityId: str(fd, "facilityId") || null,
        regions: fd.getAll("regions").map(String) as Region[],
        active: isSelf ? true : fd.get("active") === "on",
      };
      const errors = validateUserScope(input);
      showErrors(form, errors);
      if (hasErrors(errors)) return;
      const btn = drawer.el.querySelector<HTMLButtonElement>("button[type=submit]");
      setBusy(btn, true);
      try {
        await updateUserAccess(u.uid, input);
        drawer.close();
        toast(`Access saved for ${u.displayName || u.email}.`);
      } catch (err) {
        console.error(err);
        toast("Could not save. You may not have permission, or you are offline.", "warn");
        setBusy(btn, false);
      }
    });
  }

  /* ---------- Events and data ---------- */

  el.onclick = (e) => {
    const t = e.target as HTMLElement;
    const tabBtn = t.closest<HTMLElement>("[data-tab]");
    if (tabBtn) {
      tab = tabBtn.dataset.tab as Tab;
      drawTabs();
      drawBody();
      return;
    }
    if (t.closest("[data-act=new-facility]")) return editFacility(null);
    const fid = t.closest<HTMLElement>("[data-edit-facility]")?.dataset.editFacility;
    if (fid) return editFacility(facilities.find((f) => f.id === fid) ?? null);
    const uid = t.closest<HTMLElement>("[data-edit-user]")?.dataset.editUser;
    if (uid) {
      const u = users.find((x) => x.uid === uid);
      if (u) editUser(u);
    }
  };
  el.querySelector<HTMLInputElement>("#adm-q")!.oninput = (e) => {
    q = (e.target as HTMLInputElement).value.trim().toLowerCase();
    drawBody();
  };
  el.querySelector<HTMLSelectElement>("#adm-region")!.onchange = (e) => {
    region = (e.target as HTMLSelectElement).value as Region | "";
    drawBody();
  };

  const loadError = (what: string) => (err: Error) => {
    console.error(err);
    toast(`Could not load ${what}. Check your connection and permissions.`, "warn");
  };
  const stopF = watchFacilities((list) => {
    facilities = list;
    loaded.facilities = true;
    drawTabs();
    drawBody();
  }, loadError("facilities"));
  const stopU = watchUsers((list) => {
    users = list;
    loaded.users = true;
    drawTabs();
    drawBody();
  }, loadError("users"));

  drawTabs();
  drawBody();
  return () => {
    stopF();
    stopU();
    el.onclick = null;
  };
}
