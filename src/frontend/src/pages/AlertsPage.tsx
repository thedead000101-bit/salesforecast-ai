/**
 * AlertsPage.tsx — Stock shortage alerts dashboard.
 *
 * Shows products where the AI predicts demand will exceed inventory.
 * Alerts are sorted by shortage severity so the most urgent issues
 * appear first.
 *
 * Features:
 *  - Summary banner: total active alerts with gold warning accent
 *  - Dismiss button: locally removes an alert card (resets on reload)
 *  - Refresh button: re-fetches alert data from the backend
 *  - Horizontal bar chart: demand vs inventory per product
 *  - Color-coded severity: red (critical >50% gap), gold (warning), green (ok)
 *  - Healthy empty state: green checkmark when no alerts
 */

import { AlertBadge } from "@/components/AlertBadge";
import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { QUERY_KEYS, useStockAlerts } from "@/hooks/useBackend";
import type { StockAlert } from "@/types";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Package,
  RefreshCw,
  ShieldAlert,
  X,
} from "lucide-react";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

/**
 * Determine how severe a shortage is.
 * Returns "critical" if more than 50% of demand can't be filled,
 * "warning" if between 10%–50%, and "ok" if it's minor.
 */
function getSeverity(alert: StockAlert): "critical" | "warning" | "ok" {
  // Guard: zero demand means no shortage possible
  if (alert.forecastedDemand === 0) return "ok";
  // Ratio of how much demand we *can't* meet vs total demand
  const shortageRatio = alert.shortageQuantity / alert.forecastedDemand;
  if (shortageRatio > 0.5) return "critical"; // More than half of demand is unmet
  if (shortageRatio > 0.1) return "warning"; // 10–50% unmet
  return "ok"; // Less than 10% unmet
}

/** Props for a single alert card */
interface AlertCardProps {
  alert: StockAlert;
  index: number;
  onDismiss: (productName: string) => void;
}

/** A single alert row card with dismiss button */
function AlertCard({ alert, index, onDismiss }: AlertCardProps) {
  const severity = getSeverity(alert);

  // What percentage of demand can we actually fill?
  const fillPercent = Math.min(
    100,
    alert.forecastedDemand > 0
      ? Math.round(
          (Number(alert.currentInventory) / alert.forecastedDemand) * 100,
        )
      : 100,
  );

  return (
    <Card
      className={`shadow-card transition-smooth hover:shadow-elevated ${
        severity === "critical"
          ? "border-destructive/40 bg-destructive/5"
          : severity === "warning"
            ? "border-accent/40 bg-accent/5"
            : "border-border"
      }`}
      data-ocid={`alerts.item.${index}`}
    >
      <CardContent className="p-4">
        {/* Card header: icon + product name + badge + dismiss */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {/* Severity icon — visual quick-scan indicator */}
            {severity === "critical" ? (
              <AlertTriangle className="h-4 w-4 text-destructive flex-shrink-0" />
            ) : severity === "warning" ? (
              <AlertTriangle className="h-4 w-4 text-accent flex-shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-[hsl(var(--chart-2))] flex-shrink-0" />
            )}
            <h3 className="font-display text-sm font-semibold text-foreground truncate">
              {alert.productName}
            </h3>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <AlertBadge
              severity={severity}
              label={
                severity === "critical"
                  ? "Critical"
                  : severity === "warning"
                    ? "Warning"
                    : "OK"
              }
            />
            {/* Dismiss button: removes this card from the local view */}
            <button
              type="button"
              onClick={() => onDismiss(alert.productName)}
              className="h-6 w-6 flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-smooth"
              aria-label={`Dismiss alert for ${alert.productName}`}
              data-ocid={`alerts.dismiss_button.${index}`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Inventory fill bar — shows what % of demand can be covered */}
        <div className="mb-3">
          <div className="flex justify-between text-xs text-muted-foreground mb-1">
            <span>Inventory coverage</span>
            <span>{fillPercent}% of demand covered</span>
          </div>
          <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                severity === "critical"
                  ? "bg-destructive"
                  : severity === "warning"
                    ? "bg-accent"
                    : "bg-[hsl(var(--chart-2))]"
              }`}
              style={{ width: `${fillPercent}%` }}
            />
          </div>
        </div>

        {/* Three stat cells: forecasted demand, current stock, shortage */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-muted/40 py-2">
            <div className="text-sm font-bold text-foreground font-display">
              {Math.round(alert.forecastedDemand).toLocaleString()}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              Forecasted
            </div>
          </div>
          <div className="rounded-lg bg-muted/40 py-2">
            <div className="text-sm font-bold text-foreground font-display">
              {Number(alert.currentInventory).toLocaleString()}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">In Stock</div>
          </div>
          <div className="rounded-lg bg-muted/40 py-2">
            <div
              className={`text-sm font-bold font-display ${
                alert.shortageQuantity > 0
                  ? severity === "critical"
                    ? "text-destructive"
                    : "text-accent"
                  : "text-[hsl(var(--chart-2))]"
              }`}
            >
              {Math.round(alert.shortageQuantity).toLocaleString()}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">Shortage</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Custom tooltip for the demand vs inventory chart.
 * Uses semantic Tailwind classes so it respects the design system
 * instead of relying on inline hsl() style strings.
 */
function AlertChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg p-3 shadow-elevated text-xs text-foreground">
      <p className="font-medium mb-1 truncate max-w-[160px]">{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} style={{ color: entry.color }}>
          {entry.name}:{" "}
          <span className="font-mono font-semibold">
            {entry.value.toLocaleString()}
          </span>
        </p>
      ))}
    </div>
  );
}

export function AlertsPage() {
  // React Query client — lets us trigger a manual re-fetch
  const queryClient = useQueryClient();

  // Fetch stock alerts from the backend
  const { data: alerts, isLoading, isFetching } = useStockAlerts();

  // Dismissed product names — stored locally, resets when page reloads
  // This is intentional: dismissal is a temporary "I saw this" action,
  // not a permanent backend operation.
  const [dismissed, setDismissed] = useState<string[]>([]);

  // Handler: add a product name to the dismissed list
  function handleDismiss(productName: string) {
    setDismissed((prev) => [...prev, productName]);
  }

  // Handler: clear dismissed list and re-fetch from backend
  function handleRefresh() {
    setDismissed([]); // Restore dismissed cards when refreshing
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.stockAlerts });
  }

  // Sort all alerts: most critical (highest shortage) first
  const sortedAlerts = [...(alerts ?? [])].sort(
    (a, b) => b.shortageQuantity - a.shortageQuantity,
  );

  // Filter out dismissed cards
  const visibleAlerts = sortedAlerts.filter(
    (a) => !dismissed.includes(a.productName),
  );

  // Count active (non-dismissed) alerts by severity for the banner
  const criticalCount = visibleAlerts.filter(
    (a) => getSeverity(a) === "critical",
  ).length;
  const warningCount = visibleAlerts.filter(
    (a) => getSeverity(a) === "warning",
  ).length;
  const totalActive = criticalCount + warningCount;

  // Prepare horizontal chart data: top 8 products for readability
  // We use a horizontal bar chart so long product names don't overlap
  const chartData = sortedAlerts.slice(0, 8).map((alert) => ({
    // Truncate names to keep chart tidy
    name:
      alert.productName.length > 14
        ? `${alert.productName.slice(0, 14)}…`
        : alert.productName,
    demand: Math.round(alert.forecastedDemand),
    inventory: Number(alert.currentInventory),
  }));

  return (
    <div className="p-6 space-y-6" data-ocid="alerts.page">
      {/* ── Page header ── */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-foreground">
            Stock Alerts
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Products where predicted demand exceeds current inventory
          </p>
        </div>

        {/* Refresh button — re-fetches from the backend and clears dismissals */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isFetching}
          className="flex-shrink-0"
          data-ocid="alerts.refresh_button"
        >
          <RefreshCw
            className={`h-4 w-4 mr-2 ${isFetching ? "animate-spin" : ""}`}
          />
          {isFetching ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      {/* ── Alert summary banner ── */}
      {/* Only shows when there are active alerts — draws attention with gold accent */}
      {!isLoading && totalActive > 0 && (
        <div
          className="flex items-center gap-3 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3"
          data-ocid="alerts.summary_banner"
        >
          {/* Pulsing gold icon signals urgency */}
          <ShieldAlert className="h-5 w-5 text-accent animate-pulse flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-accent">
              {totalActive} active stock alert{totalActive !== 1 ? "s" : ""}{" "}
              require attention
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {criticalCount > 0 && `${criticalCount} critical`}
              {criticalCount > 0 && warningCount > 0 && " · "}
              {warningCount > 0 && `${warningCount} warnings`}
              {" · Dismiss individual cards or refresh to reload all"}
            </p>
          </div>
          {/* Quick severity badges */}
          <div className="flex gap-2 flex-shrink-0">
            {criticalCount > 0 && (
              <AlertBadge
                severity="critical"
                label={`${criticalCount} critical`}
                data-ocid="alerts.critical_badge"
              />
            )}
            {warningCount > 0 && (
              <AlertBadge
                severity="warning"
                label={`${warningCount} warnings`}
                data-ocid="alerts.warning_badge"
              />
            )}
          </div>
        </div>
      )}

      {/* ── Loading state: skeleton placeholders ── */}
      {isLoading ? (
        <div className="space-y-4">
          {/* Skeleton for the chart */}
          <Skeleton className="h-64 rounded-xl" />
          {/* Skeleton for alert cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-44 rounded-xl" />
            ))}
          </div>
          {/* Accessible loading indicator for screen readers */}
          <LoadingSpinner label="Loading stock alerts…" />
        </div>
      ) : visibleAlerts.length === 0 ? (
        // ── Healthy empty state ──
        // Two sub-cases:
        //  1. All alerts were dismissed (backend has alerts, user cleared them)
        //  2. Backend genuinely has no alerts
        <div
          className="flex flex-col items-center justify-center py-16 px-6 rounded-2xl border border-[hsl(var(--chart-2))]/20 bg-[hsl(var(--chart-2))]/5"
          data-ocid="alerts.empty_state"
        >
          {/* Big green checkmark — unmistakably positive */}
          <div className="h-20 w-20 rounded-full bg-[hsl(var(--chart-2))]/15 flex items-center justify-center mb-5">
            <CheckCircle2 className="h-10 w-10 text-[hsl(var(--chart-2))]" />
          </div>
          <h3 className="font-display text-xl font-bold text-foreground mb-2">
            All stock levels are healthy!
          </h3>
          <p className="text-sm text-muted-foreground text-center max-w-sm">
            {dismissed.length > 0
              ? "You've dismissed all current alerts. Click Refresh to reload them."
              : "Your inventory levels are sufficient to meet all predicted demand. Upload more sales data to keep predictions up to date."}
          </p>
          {/* If user dismissed everything, offer a quick restore */}
          {dismissed.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={handleRefresh}
              data-ocid="alerts.restore_button"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Reload Alerts
            </Button>
          )}
        </div>
      ) : (
        <>
          {/* ── Horizontal bar chart: demand vs inventory ── */}
          {/* We use layout="vertical" so product names appear on the Y-axis,
              which is easier to read than angled labels on X-axis */}
          <Card
            className="border-border shadow-card"
            data-ocid="alerts.chart_card"
          >
            <CardHeader className="pb-2">
              <CardTitle className="font-display text-base font-semibold">
                Demand vs Inventory Comparison
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Purple = forecasted demand · Gold = current inventory. Bars
                shorter than demand signal a shortage.
              </p>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer
                width="100%"
                height={Math.max(200, chartData.length * 48)}
              >
                {/* layout="vertical" flips axes — products on Y, quantities on X */}
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                  barGap={3}
                  barCategoryGap="30%"
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false} // Only vertical gridlines for horizontal bars
                    stroke="hsl(var(--border))"
                  />
                  {/* X-axis shows quantity values */}
                  <XAxis
                    type="number"
                    tick={{
                      fontSize: 11,
                      fill: "hsl(var(--muted-foreground))",
                    }}
                    axisLine={false}
                    tickLine={false}
                  />
                  {/* Y-axis shows product names */}
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={90}
                    tick={{
                      fontSize: 11,
                      fill: "hsl(var(--muted-foreground))",
                    }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={<AlertChartTooltip />}
                    cursor={{ fill: "hsl(var(--muted)/0.3)" }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                  />
                  {/* chart-5 for forecasted demand (gold-orange) */}
                  <Bar
                    dataKey="demand"
                    name="Forecasted Demand"
                    fill="hsl(var(--chart-5))"
                    radius={[0, 4, 4, 0]}
                  >
                    {/* Color each bar by its severity level */}
                    {chartData.map((entry) => {
                      // Find the matching full alert to get severity
                      const matchingAlert = sortedAlerts.find(
                        (a) =>
                          (a.productName.length > 14
                            ? `${a.productName.slice(0, 14)}…`
                            : a.productName) === entry.name,
                      );
                      const sev = matchingAlert
                        ? getSeverity(matchingAlert)
                        : "ok";
                      return (
                        <Cell
                          key={`demand-${entry.name}`}
                          fill={
                            sev === "critical"
                              ? "hsl(var(--destructive))"
                              : "hsl(var(--chart-5))"
                          }
                        />
                      );
                    })}
                  </Bar>
                  {/* chart-1 for current inventory (amber) */}
                  <Bar
                    dataKey="inventory"
                    name="Current Inventory"
                    fill="hsl(var(--chart-1))"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* ── Alert cards grid ── */}
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            data-ocid="alerts.cards_section"
          >
            {visibleAlerts.map((alert, i) => (
              <AlertCard
                key={alert.productName}
                alert={alert}
                index={i + 1}
                onDismiss={handleDismiss}
              />
            ))}
          </div>

          {/* ── Explanation footer ── */}
          <Card className="border-border bg-muted/20">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Package className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-foreground">
                    How are alerts generated?
                  </p>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    The AI model compares its revenue and quantity forecasts
                    against your current inventory levels. When predicted demand
                    exceeds stock, an alert is raised. Critical alerts (&gt;50%
                    shortage) need immediate reordering. Upload more historical
                    data for better predictions.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
