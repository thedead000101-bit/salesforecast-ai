/**
 * EmptyState — Placeholder shown when a list or dataset is empty.
 *
 * Good empty states:
 *  1. Explain WHY the list is empty
 *  2. Give the user a clear next action (the CTA button)
 *
 * Usage:
 *   <EmptyState
 *     icon={<BarChart3 className="h-10 w-10" />}
 *     title="No forecasts yet"
 *     description="Upload some sales data to generate predictions."
 *     action={{ label: "Upload Data", onClick: () => navigate("/data") }}
 *   />
 */

import { Button } from "@/components/ui/button";

interface ActionProps {
  label: string;
  onClick: () => void;
}

interface EmptyStateProps {
  icon?: React.ReactNode; // Optional illustration icon
  title: string; // Short headline
  description?: string; // Longer explanation
  action?: ActionProps; // Primary call-to-action button
  "data-ocid"?: string; // For deterministic UI testing
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  "data-ocid": dataOcid,
}: EmptyStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center py-16 px-6 text-center"
      data-ocid={dataOcid}
    >
      {/* Icon area — muted to not compete with content */}
      {icon && (
        <div className="mb-4 p-4 rounded-2xl bg-muted/50 text-muted-foreground">
          {icon}
        </div>
      )}

      {/* Headline */}
      <h3 className="font-display text-lg font-semibold text-foreground mb-2">
        {title}
      </h3>

      {/* Supporting description */}
      {description && (
        <p className="text-sm text-muted-foreground max-w-sm leading-relaxed mb-6">
          {description}
        </p>
      )}

      {/* Call-to-action button */}
      {action && (
        <Button
          onClick={action.onClick}
          variant="outline"
          className="font-medium"
          data-ocid={dataOcid ? `${dataOcid}.cta_button` : undefined}
        >
          {action.label}
        </Button>
      )}
    </div>
  );
}
