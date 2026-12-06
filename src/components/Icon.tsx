import type { ReactNode } from "react";

// Material Symbols icon (loaded in index.html). Decorative unless a label is given.
export function Icon({ name, fill = false, className = "", label }: { name: string; fill?: boolean; className?: string; label?: string }) {
  return (
    <span
      className={`material-symbols-outlined ${className}`}
      style={fill ? { fontVariationSettings: "'FILL' 1" } : undefined}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    >
      {name}
    </span>
  );
}

const badgeTone = {
  critical: "bg-plasma-tint text-[#93000a]",
  warning: "bg-low-tint text-[#6e3200]",
  success: "bg-ok-tint text-[#00382b]",
  neutral: "bg-surface-low text-muted border border-line",
} as const;

export function Badge({ tone, children }: { tone: keyof typeof badgeTone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide tabular-nums ${badgeTone[tone]}`}>
      {children}
    </span>
  );
}
