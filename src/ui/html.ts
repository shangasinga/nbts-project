/**
 * Tiny safe templating for vanilla TypeScript views.
 *
 * Every interpolated value is HTML-escaped unless it is a SafeHtml produced by
 * `html` itself or by `raw`. Data that comes from Firestore, forms or USSD
 * input must never be inserted with `raw`.
 */

export class SafeHtml {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value;
  }
}

type Value = SafeHtml | string | number | boolean | null | undefined | Value[];

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function render(value: Value): string {
  if (value === null || value === undefined || value === false) return "";
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(render).join("");
  return escapeHtml(String(value));
}

export function html(strings: TemplateStringsArray, ...values: Value[]): SafeHtml {
  let out = "";
  strings.forEach((chunk, i) => {
    out += chunk;
    if (i < values.length) out += render(values[i] as Value);
  });
  return new SafeHtml(out);
}

/** Trusted markup written in this codebase only (icons, static fragments). */
export function raw(markup: string): SafeHtml {
  return new SafeHtml(markup);
}

export function mount(target: Element, content: SafeHtml): void {
  target.innerHTML = content.value;
}
