/**
 * AlertBadge — A status indicator badge.
 *
 * Displays a colored pill with a label, useful for:
 *  - Stock shortage severity (critical / warning / ok)
 *  - Training status (running / complete / error)
 *  - Any other status indicator
 *
 * Usage:
 *   <AlertBadge severity="critical" label="Critical Shortage" />
 *   <AlertBadge severity="warning" label="Low Stock" />
 *   <AlertBadge severity="ok" label="In Stock" />
 */

import type React from "react";

type AlertSeverity = "critical" | "warning" | "ok" | "info";

interface AlertBadgeProps {
  severity: AlertSeverity;
  label: string;
  className?: string;
  /** Allow data-ocid and other data-* attributes to be forwarded to the DOM */
  [key: string]: unknown;
}

// Maps each severity level to Tailwind classes
// We use CSS variables to stay consistent with the design system
const SEVERITY_STYLES: Record<AlertSeverity, string> = {
  critical: "bg-destructive/15 text-destructive border border-destructive/30",
  warning: "bg-accent/15 text-accent border border-accent/30",
  ok: "bg-[hsl(var(--chart-2))]/15 text-[hsl(var(--chart-2))] border border-[hsl(var(--chart-2))]/30",
  info: "bg-primary/15 text-primary border border-primary/30",
};

// Dot color for the status indicator
const DOT_STYLES: Record<AlertSeverity, string> = {
  critical: "bg-destructive",
  warning: "bg-accent",
  ok: "bg-[hsl(var(--chart-2))]",
  info: "bg-primary",
};

export function AlertBadge({
  severity,
  label,
  className = "",
  ...rest
}: AlertBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
        SEVERITY_STYLES[severity]
      } ${className}`}
      {...(rest as React.HTMLAttributes<HTMLSpanElement>)}
    >
      {/* Animated dot to draw attention */}
      <span
        className={`h-1.5 w-1.5 rounded-full ${DOT_STYLES[severity]} ${
          severity === "critical" ? "animate-pulse" : ""
        }`}
      />
      {label}
    </span>
  );
}
