import { raw, type SafeHtml } from "./html";

/** Stroke icons drawn for this project (24px grid, 1.75 stroke). */
const paths = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  inventory: '<path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  offline: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/>',
  requests: '<path d="M4 13h4l2 3h4l2-3h4"/><path d="M5.5 5h13L20 13v6H4v-6z"/>',
  allocation: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
  ussd: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M10 6h4M9.5 11h1M13.5 11h1M9.5 14h1M13.5 14h1M9.5 17h1M13.5 17h1"/>',
  audit: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  admin: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M4.2 6.5l2.6 1.5M17.2 16l2.6 1.5M4.2 17.5 6.8 16M17.2 8l2.6-1.5"/>',
  drop: '<path d="M12 3c-3.3 4.2-6 7.7-6 11a6 6 0 0 0 12 0c0-3.3-2.7-6.8-6-11z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
} as const;

export type IconName = keyof typeof paths;

export function icon(name: IconName): SafeHtml {
  return raw(
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`,
  );
}

export const brandMark = raw(
  `<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="var(--primary)"/><path d="M16 6c-3.6 4.6-7 8.6-7 12.4A7 7 0 0 0 23 18.4C23 14.6 19.6 10.6 16 6z" fill="var(--surface)"/><path d="M16 13.2c-1.6 2.1-3 3.9-3 5.6a3 3 0 0 0 6 0c0-1.7-1.4-3.5-3-5.6z" fill="var(--blood)"/></svg>`,
);
