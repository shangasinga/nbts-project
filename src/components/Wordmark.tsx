import { useI18n } from "../lib/i18n";
import { Icon } from "./Icon";

export function Drop({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path d="M12 2.5c3.6 4.8 6.4 8.2 6.4 11.3a6.4 6.4 0 0 1-12.8 0c0-3.1 2.8-6.5 6.4-11.3z" fill="currentColor" />
    </svg>
  );
}

// Brand mark: a filled drop in a red tile, the product name and an optional context line.
export function Wordmark({ onDark = false, subtitle }: { onDark?: boolean; subtitle?: string }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-3">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${onDark ? "bg-white/15" : "bg-plasma"} text-white`}>
        <Icon name="water_drop" fill />
      </span>
      <span className="flex flex-col">
        <span className={`font-display text-base leading-none font-semibold ${onDark ? "text-white" : "text-ink"}`}>{t("appName")}</span>
        {subtitle && <span className={`mt-1 text-xs ${onDark ? "text-white/70" : "text-muted"}`}>{subtitle}</span>}
      </span>
    </span>
  );
}
