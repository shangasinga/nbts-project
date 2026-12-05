import { useI18n } from "../lib/i18n";

export const BLOOD_GROUPS = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];
export type Level = "available" | "low" | "none" | "unknown";

const display = (g: BloodGroup) => g.replace("-", "−"); // real minus sign

const dot: Record<Level, string> = {
  available: "bg-ok",
  low: "bg-low",
  none: "bg-transparent ring-1 ring-current",
  unknown: "bg-line",
};
const dotOnDark: Record<Level, string> = {
  available: "bg-emerald-400",
  low: "bg-amber-400",
  none: "bg-transparent ring-1 ring-white/50",
  unknown: "bg-white/20",
};

// The eight blood groups as a 4 x 2 grid: the core picture of the product.
export function BloodGroupGrid({
  levels,
  onDark = false,
}: {
  levels: Partial<Record<BloodGroup, Level>>;
  onDark?: boolean;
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
        const level = levels[g] ?? "unknown";
        return (
          <li
            key={g}
            className={
              onDark
                ? "rounded-md border border-white/10 bg-white/[0.04] px-3 py-3"
                : "rounded-md border border-line bg-white px-3 py-3"
            }
          >
            <span className={`block text-2xl font-semibold tabular-nums ${onDark ? "text-white" : "text-ink"}`}>
              {display(g)}
            </span>
            <span
              className={`mt-1 flex items-center gap-1.5 text-xs ${onDark ? "text-white/70" : "text-muted"}`}
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${(onDark ? dotOnDark : dot)[level]}`} />
              {label[level]}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
