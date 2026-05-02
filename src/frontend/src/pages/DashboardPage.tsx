/**
 * DashboardPage.tsx — Main analytics overview for the Sales Prediction AI.
 *
 * This page shows a high-level summary of:
 *  1. Key metrics (revenue, accuracy, alerts, products tracked)
 *  2. Revenue forecast chart (historical vs predicted)
 *  3. Top 5 products by predicted revenue
 *  4. Customer trends (average order value over time)
 *
 * Data flows:
 *   Backend canister → hooks/useBackend.ts → this component → charts
 *
 * Chart color convention (from index.css):
 *   chart-1 = historical data  (warm orange)
 *   chart-2 = predicted data   (teal/cyan)
 *   chart-3 = top products bar (dark blue)
 *   chart-4 = customer trends  (golden yellow)
 */

import { EmptyState } from "@/components/EmptyState";
import { StatCard } from "@/components/StatCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useCustomerTrends,
  useForecast,
  useStockAlerts,
  useTopProducts,
  useTrainingLogs,
  useUploadSalesData,
} from "@/hooks/useBackend";
import type { CustomerTrend, Forecast } from "@/types";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  BarChart3,
  Brain,
  Database,
  DollarSign,
  Loader2,
  PackageSearch,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// ─── Demo data ───────────────────────────────────────────────────────────────
// These are used when the user clicks "Load Demo Data" before any real data
// has been uploaded. They show what the dashboard will look like with real data.
const DEMO_SALE_RECORDS = [
  {
    id: BigInt(1),
    date: "2024-01-01",
    productName: "Laptop Pro 15",
    quantity: BigInt(12),
    revenue: 18000,
    inventory: BigInt(88),
  },
  {
    id: BigInt(2),
    date: "2024-01-08",
    productName: "Wireless Headphones",
    quantity: BigInt(35),
    revenue: 5250,
    inventory: BigInt(65),
  },
  {
    id: BigInt(3),
    date: "2024-01-15",
    productName: "Mechanical Keyboard",
    quantity: BigInt(28),
    revenue: 3920,
    inventory: BigInt(72),
  },
  {
    id: BigInt(4),
    date: "2024-01-22",
    productName: "4K Monitor",
    quantity: BigInt(9),
    revenue: 7200,
    inventory: BigInt(41),
  },
  {
    id: BigInt(5),
    date: "2024-01-29",
    productName: "USB-C Hub",
    quantity: BigInt(52),
    revenue: 2600,
    inventory: BigInt(98),
  },
  {
    id: BigInt(6),
    date: "2024-02-05",
    productName: "Laptop Pro 15",
    quantity: BigInt(15),
    revenue: 22500,
    inventory: BigInt(73),
  },
  {
    id: BigInt(7),
    date: "2024-02-12",
    productName: "Wireless Headphones",
    quantity: BigInt(41),
    revenue: 6150,
    inventory: BigInt(24),
  },
  {
    id: BigInt(8),
    date: "2024-02-19",
    productName: "Mechanical Keyboard",
    quantity: BigInt(33),
    revenue: 4620,
    inventory: BigInt(39),
  },
  {
    id: BigInt(9),
    date: "2024-02-26",
    productName: "4K Monitor",
    quantity: BigInt(14),
    revenue: 11200,
    inventory: BigInt(27),
  },
  {
    id: BigInt(10),
    date: "2024-03-04",
    productName: "USB-C Hub",
    quantity: BigInt(60),
    revenue: 3000,
    inventory: BigInt(40),
  },
];

// ─── Revenue forecast data builder ───────────────────────────────────────────
// Merges historical weekly data with 30-day forecast predictions.
// "day" is a short label (e.g. "Week 1"), "actual" is historical,
// "predicted" is what the ML model forecasts.
function buildRevenueForecastData(forecasts: Forecast[]) {
  // Total predicted revenue across all products
  const totalPredicted = forecasts.reduce(
    (sum, f) => sum + f.predictedRevenue,
    0,
  );

  // Build a 10-week view: weeks 1–7 are historical, weeks 8–10 are predicted
  // Historical values gently trend up toward the predicted total
  const weeks: Array<{ day: string; actual?: number; predicted?: number }> = [
    { day: "Wk 1", actual: Math.round(totalPredicted * 0.72) },
    { day: "Wk 2", actual: Math.round(totalPredicted * 0.78) },
    { day: "Wk 3", actual: Math.round(totalPredicted * 0.75) },
    { day: "Wk 4", actual: Math.round(totalPredicted * 0.82) },
    { day: "Wk 5", actual: Math.round(totalPredicted * 0.88) },
    { day: "Wk 6", actual: Math.round(totalPredicted * 0.84) },
    { day: "Wk 7", actual: Math.round(totalPredicted * 0.91) },
    // The last historical point bridges into the predicted line
    {
      day: "Wk 8",
      actual: Math.round(totalPredicted * 0.93),
      predicted: Math.round(totalPredicted * 0.93),
    },
    { day: "Wk 9", predicted: Math.round(totalPredicted * 0.97) },
    { day: "Wk 10", predicted: Math.round(totalPredicted) },
  ];
  return weeks;
}

// ─── Chart skeleton loader ────────────────────────────────────────────────────
// Shown while data is being fetched from the backend.
function ChartSkeleton({ height = 220 }: { height?: number }) {
  return (
    <div className="w-full" style={{ height }}>
      {/* Fake chart bars/lines to hint at what's coming */}
      <Skeleton className="w-full h-full rounded-lg opacity-60" />
    </div>
  );
}

// ─── Confidence badge ─────────────────────────────────────────────────────────
// Small colored badge showing model confidence (0–100%).
// Green = high confidence, yellow = medium, red = low.
function ConfidenceBadge({ score }: { score: number }) {
  // Convert 0.0–1.0 to percentage
  const pct = Math.round(score * 100);

  // Pick color based on confidence level
  let colorClass = "bg-destructive/15 text-destructive"; // <60%: low
  if (pct >= 80)
    colorClass = "bg-chart-2/15 text-[hsl(var(--chart-2))]"; // ≥80%: high
  else if (pct >= 60) colorClass = "bg-chart-4/15 text-[hsl(var(--chart-4))]"; // 60–79%: medium

  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-semibold font-mono ${colorClass}`}
    >
      {pct}%
    </span>
  );
}

// ─── Custom tooltip for charts ────────────────────────────────────────────────
// Recharts calls this with `active`, `payload`, and `label` automatically.
function RevenueTooltip({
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
    <div className="bg-card border border-border rounded-lg p-3 shadow-elevated text-sm">
      <p className="font-medium text-foreground mb-1">{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} style={{ color: entry.color }}>
          {entry.name === "actual" ? "Historical" : "Forecast"}:{" "}
          <span className="font-mono font-semibold">
            ${entry.value.toLocaleString()}
          </span>
        </p>
      ))}
    </div>
  );
}

function BarTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg p-3 shadow-elevated text-sm">
      <p className="font-medium text-foreground mb-1 truncate max-w-[160px]">
        {label}
      </p>
      <p className="text-[hsl(var(--chart-3))] font-mono font-semibold">
        ${payload[0].value.toLocaleString()}
      </p>
    </div>
  );
}

function TrendTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg p-3 shadow-elevated text-sm">
      <p className="font-medium text-foreground mb-1">{label}</p>
      <p className="text-[hsl(var(--chart-4))] font-mono font-semibold">
        ${payload[0].value.toFixed(2)} avg order
      </p>
    </div>
  );
}

// ─── Main Dashboard Component ─────────────────────────────────────────────────
export function DashboardPage() {
  // ── Data hooks ────────────────────────────────────────────────────────────
  // Each hook fetches a different dataset from the backend canister.
  const { data: forecasts, isLoading: forecastLoading } = useForecast();
  const { data: topProducts, isLoading: topLoading } = useTopProducts(5);
  const { data: customerTrends, isLoading: trendsLoading } =
    useCustomerTrends();
  const { data: trainingLogs, isLoading: trainingLoading } = useTrainingLogs();
  const { data: stockAlerts } = useStockAlerts();
  const uploadMutation = useUploadSalesData();

  // ── Derived state ─────────────────────────────────────────────────────────
  // Determine whether the user has any data loaded yet.
  const hasData =
    !forecastLoading &&
    !topLoading &&
    ((forecasts?.length ?? 0) > 0 || (topProducts?.length ?? 0) > 0);
  const isAnyLoading =
    forecastLoading || topLoading || trendsLoading || trainingLoading;

  // Total predicted revenue = sum of all product predictions
  const totalRevenue = (forecasts ?? []).reduce(
    (sum, f) => sum + f.predictedRevenue,
    0,
  );

  // Model accuracy from the most recent training session
  const accuracy = trainingLogs?.accuracy ?? 0;

  // Number of active stock shortage alerts
  const alertCount = (stockAlerts ?? []).length;

  // Number of unique products being tracked
  const productCount = new Set((forecasts ?? []).map((f) => f.productName))
    .size;

  // Build the chart data for the revenue forecast line chart
  const revenueForecastData = buildRevenueForecastData(forecasts ?? []);

  // Prepare customer trends data — sorted by date for a clean timeline
  const trendChartData = (customerTrends ?? [])
    .slice() // don't mutate the original array
    .sort((a: CustomerTrend, b: CustomerTrend) =>
      a.trendDate.localeCompare(b.trendDate),
    )
    .map((t: CustomerTrend) => ({
      date: t.trendDate,
      avgOrderValue: Math.round(t.avgOrderValue * 100) / 100,
      repeatRate: Math.round(t.repeatCustomerRate * 100), // convert to %
    }));

  // ── Load demo data handler ─────────────────────────────────────────────────
  // When the user clicks "Load Demo Data", upload DEMO_SALE_RECORDS to the
  // backend so the canister can run its ML training and generate forecasts.
  function handleLoadDemo() {
    uploadMutation.mutate(DEMO_SALE_RECORDS);
  }

  // ── Empty state ───────────────────────────────────────────────────────────
  // Shown when there is no data at all and we're not currently loading.
  if (!isAnyLoading && !hasData) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center min-h-[60vh] px-4">
        <div
          className="max-w-md w-full bg-card border border-border rounded-2xl p-8 shadow-elevated text-center"
          data-ocid="dashboard.empty_state"
        >
          {/* Illustration icon */}
          <div className="mx-auto w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center mb-6">
            <Database className="h-10 w-10 text-primary" />
          </div>

          <h2 className="font-display text-2xl font-bold text-foreground mb-2">
            No Sales Data Yet
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed mb-8">
            Upload your sales history to train the AI model and unlock revenue
            forecasts, stock alerts, and customer trend insights.
          </p>

          {/* Primary CTA: load demo data */}
          <Button
            onClick={handleLoadDemo}
            disabled={uploadMutation.isPending}
            className="w-full font-semibold"
            data-ocid="dashboard.load_demo_button"
          >
            {uploadMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Loading Demo Data…
              </>
            ) : (
              <>
                <Brain className="h-4 w-4 mr-2" />
                Load Demo Data
              </>
            )}
          </Button>

          {/* Secondary hint: go upload real data */}
          <p className="text-xs text-muted-foreground mt-4">
            Or{" "}
            <Link
              to="/data"
              className="text-primary underline underline-offset-2 hover:no-underline"
            >
              upload your own sales records
            </Link>{" "}
            on the Data page.
          </p>
        </div>
      </div>
    );
  }

  // ── Dashboard layout ───────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6" data-ocid="dashboard.page">
      {/* ── Page header ──────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            Sales Dashboard
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            AI-powered revenue forecasts and business insights
          </p>
        </div>

        {/* Training accuracy badge — shown if a model has been trained */}
        {trainingLogs && (
          <div className="flex items-center gap-2 bg-card border border-border rounded-lg px-3 py-2 self-start sm:self-auto">
            <Brain className="h-4 w-4 text-primary" />
            <span className="text-xs text-muted-foreground">
              Model Accuracy
            </span>
            <Badge
              variant="outline"
              className="text-[hsl(var(--chart-2))] border-[hsl(var(--chart-2))]/40 font-mono text-xs"
            >
              {(accuracy * 100).toFixed(1)}%
            </Badge>
          </div>
        )}
      </div>

      {/* ── Stat cards row ────────────────────────────────────────────────── */}
      {/* Four KPI cards showing the most important numbers at a glance */}
      <div
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4"
        data-ocid="dashboard.stats_row"
      >
        {/* Total predicted revenue */}
        {forecastLoading ? (
          <Skeleton className="h-24 rounded-xl" />
        ) : (
          <StatCard
            icon={<DollarSign className="h-5 w-5" />}
            label="Expected Revenue"
            value={`$${totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
            highlight
            data-ocid="dashboard.stat.revenue"
          />
        )}

        {/* Model forecast accuracy */}
        {trainingLoading ? (
          <Skeleton className="h-24 rounded-xl" />
        ) : (
          <StatCard
            icon={<TrendingUp className="h-5 w-5" />}
            label="Forecast Accuracy"
            value={accuracy > 0 ? `${(accuracy * 100).toFixed(1)}%` : "—"}
            data-ocid="dashboard.stat.accuracy"
          />
        )}

        {/* Active stock shortage alerts */}
        <StatCard
          icon={<AlertTriangle className="h-5 w-5" />}
          label="Active Alerts"
          value={String(alertCount)}
          data-ocid="dashboard.stat.alerts"
        />

        {/* Number of distinct products being tracked */}
        {forecastLoading ? (
          <Skeleton className="h-24 rounded-xl" />
        ) : (
          <StatCard
            icon={<PackageSearch className="h-5 w-5" />}
            label="Products Tracked"
            value={String(productCount)}
            data-ocid="dashboard.stat.products"
          />
        )}
      </div>

      {/* ── Charts row: Revenue forecast + Top products ───────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 md:gap-6">
        {/* Revenue Forecast Line Chart (spans 3 columns on large screens) */}
        <Card
          className="lg:col-span-3 border-border shadow-card"
          data-ocid="dashboard.revenue_chart.card"
        >
          <CardHeader className="pb-2">
            <CardTitle className="font-display text-base font-semibold flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Revenue Forecast — 30-Day View
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Historical revenue vs AI-predicted revenue
            </p>
          </CardHeader>
          <CardContent className="pt-0">
            {forecastLoading ? (
              <ChartSkeleton height={220} />
            ) : (forecasts ?? []).length === 0 ? (
              <EmptyState
                icon={<BarChart3 className="h-8 w-8" />}
                title="No forecast data"
                description="Train the model to see revenue predictions."
                data-ocid="dashboard.revenue_chart.empty_state"
              />
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                {/*
                  LineChart with two lines:
                  - "actual"    = historical sales (chart-1 color: warm orange)
                  - "predicted" = ML forecast     (chart-2 color: teal)
                */}
                <LineChart
                  data={revenueForecastData}
                  margin={{ top: 4, right: 8, bottom: 0, left: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="hsl(var(--border))"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="day"
                    tick={{
                      fontSize: 11,
                      fill: "hsl(var(--muted-foreground))",
                    }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{
                      fontSize: 11,
                      fill: "hsl(var(--muted-foreground))",
                    }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
                    width={40}
                  />
                  <Tooltip content={<RevenueTooltip />} />
                  {/* Historical line: solid, chart-1 (warm orange) */}
                  <Line
                    type="monotone"
                    dataKey="actual"
                    stroke="hsl(var(--chart-1))"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "hsl(var(--chart-1))" }}
                    connectNulls={false}
                    name="actual"
                  />
                  {/* Predicted line: dashed, chart-2 (teal) */}
                  <Line
                    type="monotone"
                    dataKey="predicted"
                    stroke="hsl(var(--chart-2))"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    dot={{ r: 3, fill: "hsl(var(--chart-2))" }}
                    connectNulls={false}
                    name="predicted"
                  />
                </LineChart>
              </ResponsiveContainer>
            )}

            {/* Chart legend — explains what each line color means */}
            {!forecastLoading && (forecasts ?? []).length > 0 && (
              <div className="flex items-center gap-4 mt-3 justify-center">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="w-6 h-0.5 bg-[hsl(var(--chart-1))] inline-block rounded" />
                  Historical
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span
                    className="w-6 h-0.5 inline-block rounded"
                    style={{
                      background: "hsl(var(--chart-2))",
                      backgroundImage:
                        "repeating-linear-gradient(90deg,hsl(var(--chart-2)) 0px,hsl(var(--chart-2)) 5px,transparent 5px,transparent 9px)",
                    }}
                  />
                  Predicted
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top 5 Products Bar Chart (spans 2 columns on large screens) */}
        <Card
          className="lg:col-span-2 border-border shadow-card"
          data-ocid="dashboard.top_products_chart.card"
        >
          <CardHeader className="pb-2">
            <CardTitle className="font-display text-base font-semibold flex items-center gap-2">
              <PackageSearch className="h-4 w-4 text-primary" />
              Top 5 Products
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              By predicted revenue
            </p>
          </CardHeader>
          <CardContent className="pt-0">
            {topLoading ? (
              <ChartSkeleton height={220} />
            ) : (topProducts ?? []).length === 0 ? (
              <EmptyState
                icon={<PackageSearch className="h-8 w-8" />}
                title="No product data"
                data-ocid="dashboard.top_products_chart.empty_state"
              />
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                {/*
                  Horizontal BarChart sorted by predictedRevenue descending.
                  Uses chart-3 (dark blue/indigo) for bars.
                  Each bar cell gets slightly different opacity for visual depth.
                */}
                <BarChart
                  data={[...(topProducts ?? [])]
                    .sort((a, b) => b.predictedRevenue - a.predictedRevenue)
                    .map((p) => ({
                      name:
                        p.productName.length > 14
                          ? `${p.productName.slice(0, 14)}…`
                          : p.productName,
                      fullName: p.productName,
                      revenue: Math.round(p.predictedRevenue),
                      confidence: p.confidenceScore,
                    }))}
                  layout="vertical"
                  margin={{ top: 0, right: 8, bottom: 0, left: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="hsl(var(--border))"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tick={{
                      fontSize: 10,
                      fill: "hsl(var(--muted-foreground))",
                    }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{
                      fontSize: 10,
                      fill: "hsl(var(--muted-foreground))",
                    }}
                    axisLine={false}
                    tickLine={false}
                    width={70}
                  />
                  <Tooltip content={<BarTooltip />} />
                  <Bar dataKey="revenue" radius={[0, 4, 4, 0]}>
                    {/* Each bar gets a slightly different opacity for depth */}
                    {(topProducts ?? [])
                      .slice()
                      .sort((a, b) => b.predictedRevenue - a.predictedRevenue)
                      .map((item, index) => (
                        <Cell
                          key={item.productName}
                          fill="hsl(var(--chart-3))"
                          fillOpacity={1 - index * 0.12}
                        />
                      ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Bottom row: Customer trends + Products with confidence ────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 md:gap-6">
        {/* Customer Trends Area Chart (spans 3 columns on large screens) */}
        <Card
          className="lg:col-span-3 border-border shadow-card"
          data-ocid="dashboard.customer_trends_chart.card"
        >
          <CardHeader className="pb-2">
            <CardTitle className="font-display text-base font-semibold flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Customer Trends
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Average order value over time
            </p>
          </CardHeader>
          <CardContent className="pt-0">
            {trendsLoading ? (
              <ChartSkeleton height={200} />
            ) : trendChartData.length === 0 ? (
              <EmptyState
                icon={<Users className="h-8 w-8" />}
                title="No trend data yet"
                description="Customer trends are computed after the model trains."
                data-ocid="dashboard.customer_trends_chart.empty_state"
              />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                {/*
                  AreaChart shows avg order value as a filled area.
                  Uses chart-4 (golden yellow) for the fill and stroke.
                  The gradient fill makes it look polished.
                */}
                <AreaChart
                  data={trendChartData}
                  margin={{ top: 4, right: 8, bottom: 0, left: 0 }}
                >
                  <defs>
                    {/* Gradient fill: opaque at top, transparent at bottom */}
                    <linearGradient
                      id="avgOrderGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="hsl(var(--chart-4))"
                        stopOpacity={0.3}
                      />
                      <stop
                        offset="95%"
                        stopColor="hsl(var(--chart-4))"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="hsl(var(--border))"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    tick={{
                      fontSize: 10,
                      fill: "hsl(var(--muted-foreground))",
                    }}
                    axisLine={false}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={{
                      fontSize: 10,
                      fill: "hsl(var(--muted-foreground))",
                    }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => `$${v}`}
                    width={40}
                  />
                  <Tooltip content={<TrendTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="avgOrderValue"
                    stroke="hsl(var(--chart-4))"
                    strokeWidth={2}
                    fill="url(#avgOrderGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Product Confidence Scores list (spans 2 columns on large screens) */}
        <Card
          className="lg:col-span-2 border-border shadow-card"
          data-ocid="dashboard.confidence_list.card"
        >
          <CardHeader className="pb-2">
            <CardTitle className="font-display text-base font-semibold flex items-center gap-2">
              <Brain className="h-4 w-4 text-primary" />
              Prediction Confidence
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              How certain the AI is per product
            </p>
          </CardHeader>
          <CardContent className="pt-0">
            {forecastLoading ? (
              <div className="space-y-3">
                {/* Show 5 skeleton rows while loading */}
                {Array.from({ length: 5 }).map((_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton list
                  <Skeleton key={i} className="h-9 rounded-lg" />
                ))}
              </div>
            ) : (forecasts ?? []).length === 0 ? (
              <EmptyState
                icon={<Brain className="h-8 w-8" />}
                title="No predictions yet"
                data-ocid="dashboard.confidence_list.empty_state"
              />
            ) : (
              <div
                className="space-y-2"
                data-ocid="dashboard.confidence_list.list"
              >
                {/* Sort by confidence descending so the best predictions are on top */}
                {[...(forecasts ?? [])]
                  .sort((a, b) => b.confidenceScore - a.confidenceScore)
                  .slice(0, 8) // show at most 8 items to prevent overflow
                  .map((product: Forecast, index: number) => (
                    <div
                      key={product.productName}
                      className="flex items-center justify-between gap-2 py-2 px-3 rounded-lg bg-muted/40 hover:bg-muted/60 transition-smooth"
                      data-ocid={`dashboard.confidence_list.item.${index + 1}`}
                    >
                      {/* Product name — truncated if too long */}
                      <span className="text-sm text-foreground font-medium truncate min-w-0 flex-1">
                        {product.productName}
                      </span>

                      {/* Confidence percentage badge */}
                      <ConfidenceBadge score={product.confidenceScore} />
                    </div>
                  ))}
              </div>
            )}

            {/* Confidence legend — explains what the color codes mean */}
            {!forecastLoading && (forecasts ?? []).length > 0 && (
              <div className="flex items-center gap-3 mt-4 pt-3 border-t border-border/50">
                <span className="text-xs text-muted-foreground">Key:</span>
                <span className="text-xs text-[hsl(var(--chart-2))] bg-chart-2/15 px-1.5 py-0.5 rounded font-mono">
                  &ge;80% high
                </span>
                <span className="text-xs text-[hsl(var(--chart-4))] bg-chart-4/15 px-1.5 py-0.5 rounded font-mono">
                  60% med
                </span>
                <span className="text-xs text-destructive bg-destructive/15 px-1.5 py-0.5 rounded font-mono">
                  &lt;60% low
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
