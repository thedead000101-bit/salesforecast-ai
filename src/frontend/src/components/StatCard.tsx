/**
 * StatCard — A reusable metric display card.
 *
 * Shows a single KPI with:
 *  - An icon on the left
 *  - A label (e.g. "Expected Revenue")
 *  - A large value (e.g. "$124,500")
 *  - An optional trend badge (up/down percentage)
 *
 * Usage:
 *   <StatCard
 *     icon={<DollarSign className="h-5 w-5" />}
 *     label="Expected Revenue"
 *     value="$124,500"
 *     trend={{ value: 12.3, direction: "up" }}
 *   />
 */

import { Card, CardContent } from "@/components/ui/card";
import { TrendingDown, TrendingUp } from "lucide-react";

interface TrendInfo {
  value: number; // Percentage change (always positive)
  direction: "up" | "down"; // Whether the change is good or bad
}

interface StatCardProps {
  icon: React.ReactNode; // Lucide icon component
  label: string; // Short description of the metric
  value: string; // Formatted value string
  trend?: TrendInfo; // Optional trend badge (omit to hide)
  highlight?: boolean; // If true, uses accent color for border
  "data-ocid"?: string; // For deterministic UI testing
}

export function StatCard({
  icon,
  label,
  value,
  trend,
  highlight = false,
  "data-ocid": dataOcid,
}: StatCardProps) {
  return (
    <Card
      className={`shadow-card transition-smooth hover:shadow-elevated ${
        highlight ? "border-accent/50 bg-accent/5" : "border-border"
      }`}
      data-ocid={dataOcid}
    >
      <CardContent className="p-4">
        {/* Top row: icon + trend badge */}
        <div className="flex items-start justify-between mb-3">
          {/* Icon container with subtle background */}
          <div
            className={`p-2 rounded-lg ${
              highlight
                ? "bg-accent/20 text-accent"
                : "bg-primary/10 text-primary"
            }`}
          >
            {icon}
          </div>

          {/* Trend badge — only shown when trend data is provided */}
          {trend && (
            <div
              className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full ${
                trend.direction === "up"
                  ? "bg-chart-2/15 text-[hsl(var(--chart-2))]"
                  : "bg-destructive/15 text-destructive"
              }`}
            >
              {trend.direction === "up" ? (
                <TrendingUp className="h-3 w-3" />
              ) : (
                <TrendingDown className="h-3 w-3" />
              )}
              {trend.value.toFixed(1)}%
            </div>
          )}
        </div>

        {/* Metric value — large and prominent */}
        <div className="font-display text-2xl font-bold text-foreground leading-none mb-1">
          {value}
        </div>

        {/* Label — small and muted */}
        <div className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
          {label}
        </div>
      </CardContent>
    </Card>
  );
}
