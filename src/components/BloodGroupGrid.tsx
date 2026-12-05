import { useI18n } from "../lib/i18n";
import { BLOOD_GROUPS, levelFor, type BloodGroup, type Level } from "../types/domain";

export const displayGroup = (g: BloodGroup) => g.replace("-", "−"); // real minus sign

const dot: Record<Level, string> = {
  available: "bg-ok",
  low: "bg-low",
  none: "bg-transparent ring-1 ring-muted",
  unknown: "bg-line",
};
const dotOnDark: Record<Level, string> = {
  available: "bg-emerald-400",
  low: "bg-amber-400",
  none: "bg-transparent ring-1 ring-white/50",
  unknown: "bg-white/20",
};

// The eight blood groups as a 4 x 2 grid: the core picture of the product.
// Pass `levels` for an illustration, or `counts` for real stock (levels are derived).
export function BloodGroupGrid({
  levels,
  counts,
  onDark = false,
  selected,
  onSelect,
}: {
  levels?: Partial<Record<BloodGroup, Level>>;
  counts?: Partial<Record<BloodGroup, number>>;
  onDark?: boolean;
  selected?: BloodGroup | null;
  onSelect?: (g: BloodGroup) => void;
}) {
  const { t } = useI18n();
  const label: Record<Level, string> = {
    available: t("levelAvailable"),
    low: t("levelLow"),
    none: t("levelNone"),
    unknown: "—",
  };

  return (
    <ul className="grid grid-cols-4 gap-2">
      {BLOOD_GROUPS.map((g) => {
        const count = counts ? (counts[g] ?? 0) : undefined;
        const level = counts ? levelFor(count) : (levels?.[g] ?? "unknown");
        const isSelected = selected === g;
        const box = onDark
          ? "border-white/10 bg-white/[0.04]"
          : isSelected
            ? "border-plasma bg-plasma-tint ring-1 ring-plasma"
            : level === "none" && counts
              ? "border-line bg-paper"
              : "border-line bg-white";

        const inner = (
          <>
            <span className="flex items-baseline justify-between gap-1">
              <span className={`text-2xl font-semibold tabular-nums ${onDark ? "text-white" : "text-ink"}`}>
                {displayGroup(g)}
              </span>
              {count !== undefined && (
                <span className="text-lg font-semibold tabular-nums text-ink" aria-label={`${count}`}>
                  {count}
                </span>
              )}
            </span>
            <span className={`mt-1 flex items-center gap-1.5 text-xs ${onDark ? "text-white/70" : "text-muted"}`}>
              <span className={`h-2 w-2 shrink-0 rounded-full ${(onDark ? dotOnDark : dot)[level]}`} />
              {label[level]}
            </span>
          </>
        );

        return (
          <li key={g}>
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(g)}
                aria-pressed={isSelected}
                className={`block w-full rounded-md border px-3 py-3 text-left transition-colors hover:border-plasma/50 ${box}`}
              >
                {inner}
              </button>
            ) : (
              <div className={`rounded-md border px-3 py-3 ${box}`}>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
