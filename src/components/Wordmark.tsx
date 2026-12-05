import { useI18n } from "../lib/i18n";

export function Drop({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path d="M12 2.5c3.6 4.8 6.4 8.2 6.4 11.3a6.4 6.4 0 0 1-12.8 0c0-3.1 2.8-6.5 6.4-11.3z" fill="currentColor" />
    </svg>
  );
}

export function Wordmark({ onDark = false }: { onDark?: boolean }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-2">
      <Drop className={`h-6 w-6 ${onDark ? "text-[#e2474b]" : "text-plasma"}`} />
      <span className={`text-lg font-semibold tracking-tight ${onDark ? "text-white" : "text-ink"}`}>
        {t("appName")}
      </span>
    </span>
  );
}
