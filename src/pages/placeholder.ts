import type { RouteDef } from "../app/routes";
import { html, type SafeHtml } from "../ui/html";
import { icon } from "../ui/icons";

/** Module page shown until its build step lands. Lists exactly what will be built. */
export function placeholderPage(route: RouteDef): SafeHtml {
  return html`
    <section class="page-head">
      <div>
        <h1>${route.title}</h1>
        <p>${route.summary}</p>
      </div>
      <span class="step-tag">Step ${route.step}</span>
    </section>
    ${route.id === "dashboard" ? dashboardSkeleton() : ""}
    <section class="card">
      <div class="empty">
        <span class="empty-icon">${icon(route.icon)}</span>
        <h2>Coming in step ${route.step}</h2>
        <p>This module is part of the MVP scope. It will include:</p>
        <ul>
          ${route.plan.map((item) => html`<li>${item}</li>`)}
        </ul>
      </div>
    </section>
  `;
}

const KPI_LABELS: [string, string][] = [
  ["Facilities reporting", "Of participating facilities"],
  ["Reported available units", "Current reports only"],
  ["Stale or missing reports", "Past their reporting interval"],
  ["Outstanding requests", "Submitted, under review or approved"],
];

function dashboardSkeleton(): SafeHtml {
  return html`
    <section class="kpis" aria-label="Key figures">
      ${KPI_LABELS.map(
        ([label, foot]) => html`
          <article class="card kpi">
            <span class="kpi-label">${label}</span>
            <span class="kpi-value" aria-label="No data yet">—</span>
            <span class="kpi-foot">${foot}</span>
          </article>
        `,
      )}
    </section>
    <div class="notice" role="note">
      No data yet. Figures appear once facilities report stock (step 3) and the demo data is loaded (step 9).
    </div>
  `;
}
