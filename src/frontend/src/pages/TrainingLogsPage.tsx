/**
 * TrainingLogsPage.tsx — Shows ML model training status and explanation.
 *
 * This page tells you:
 *  - How accurate the prediction model currently is (the gauge)
 *  - How many sale records were used to train it
 *  - When it was last trained
 *  - A plain-English explanation of what the model learned
 *  - A "Retrain" button to re-run training with fresh data
 *  - A beginner guide explaining what Moving Average and Linear Regression are
 *
 * Think of it like a report card for your AI model.
 */

import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { StatCard } from "@/components/StatCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useSampleData,
  useTrainingLogs,
  useUploadSalesData,
} from "@/hooks/useBackend";
import { useNavigate } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  BookOpen,
  BrainCircuit,
  CalendarDays,
  Database,
  Lightbulb,
  Percent,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
} from "recharts";

// ─── Helper: format nanosecond IC timestamp ───────────────────────────────────
// The Internet Computer uses nanoseconds; JavaScript Date uses milliseconds.
// We divide by 1,000,000 to convert, then use date-fns to make it human-readable.
function formatTimestamp(nanos: bigint): string {
  const ms = Number(nanos) / 1_000_000;
  if (ms === 0) return "Never";
  // date-fns `format` returns e.g. "Jan 15, 2025 at 3:42 PM"
  return format(new Date(ms), "MMM d, yyyy 'at' h:mm a");
}

// ─── Beginner tips data ───────────────────────────────────────────────────────
// Static content explaining the two ML algorithms used in this app.
// Written in plain language for non-technical users.
const BEGINNER_TIPS = [
  {
    id: "moving-average",
    iconColor: "text-[hsl(var(--chart-1))]",
    bg: "bg-[hsl(var(--chart-1))]/10",
    title: "Moving Average",
    explanation:
      "Imagine you check your sales every week. Moving Average looks at the last few weeks and takes their average — smoothing out random spikes. It is great for spotting stable trends. Think of it like looking at a blurry version of your data to see the big picture.",
    example:
      "Week 1: $500, Week 2: $600, Week 3: $550 \u2192 Moving Average = $550",
  },
  {
    id: "linear-regression",
    iconColor: "text-[hsl(var(--chart-2))]",
    bg: "bg-[hsl(var(--chart-2))]/10",
    title: "Linear Regression",
    explanation:
      "Linear Regression draws the best-fit straight line through your past sales data. Once you have that line, you can extend it forward to predict future sales. It works best when your business is steadily growing or declining over time.",
    example:
      "Sales grow $100/month \u2192 model predicts next month = this month + $100",
  },
];

// Icon map for BEGINNER_TIPS — kept outside JSX to avoid recreating on each render
const TIP_ICONS: Record<string, React.ReactNode> = {
  "moving-average": <TrendingUp className="h-5 w-5" />,
  "linear-regression": <BrainCircuit className="h-5 w-5" />,
};

// ─── Main component ───────────────────────────────────────────────────────────
export function TrainingLogsPage() {
  const navigate = useNavigate();

  // Fetch current training results from the backend
  const { data: training, isLoading } = useTrainingLogs();

  // Fetch sample data — we pass it to the retrain call
  const { data: sampleData } = useSampleData();

  // Mutation hook to upload data and retrigger model training
  const uploadMutation = useUploadSalesData();

  // ── Retrain progress simulation ──────────────────────────────────────────
  // We animate a progress bar 0 → 90% while the mutation is running,
  // then snap to 100% on success. This gives reassuring visual feedback.
  const [retrainProgress, setRetrainProgress] = useState(0);
  const [isRetraining, setIsRetraining] = useState(false);

  useEffect(() => {
    if (!uploadMutation.isPending) {
      // Mutation stopped — reset the bar
      setIsRetraining(false);
      setRetrainProgress(0);
      return;
    }

    // Mutation just started: show the bar and kick it to 5% immediately
    setIsRetraining(true);
    setRetrainProgress(5);

    // Tick the bar up every 150 ms. We cap at 90% to leave room for the
    // final jump to 100% that happens when the mutation resolves.
    const interval = setInterval(() => {
      setRetrainProgress((prev) => {
        if (prev >= 90) {
          clearInterval(interval);
          return 90;
        }
        // Random increment makes progress feel organic (not robotic)
        return Math.min(90, prev + Math.random() * 5 + 3);
      });
    }, 150);

    return () => clearInterval(interval);
  }, [uploadMutation.isPending]);

  // When the mutation finishes successfully, jump to 100% then reset
  useEffect(() => {
    if (uploadMutation.isSuccess) {
      setRetrainProgress(100);
      const timeout = setTimeout(() => {
        setRetrainProgress(0);
        setIsRetraining(false);
      }, 800);
      return () => clearTimeout(timeout);
    }
  }, [uploadMutation.isSuccess]);

  // ── Retrain handler ─────────────────────────────────────────────────────────
  // If sample data is available we upload it, which also triggers retraining.
  // If not, we pass an empty array — the backend trains on what it already has.
  function handleRetrain() {
    uploadMutation.mutate(sampleData ?? []);
  }

  // ── Recharts gauge data ─────────────────────────────────────────────────────────
  // RadialBarChart expects an array with a numeric `value` (0–100)
  const accuracyData = [
    {
      name: "Accuracy",
      value: training ? Math.round(training.accuracy * 100) : 0,
      fill: "hsl(var(--chart-2))",
    },
  ];

  return (
    <div className="p-6 space-y-6" data-ocid="training.page">
      {/* ── Page header + retrain button ── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="font-display text-2xl font-bold text-foreground">
            Training Logs
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            View how your AI model was trained, its accuracy, and retrain it
            with new data.
          </p>
        </div>

        {/*
         * Retrain button — calls the uploadSalesData canister method.
         * When isPending is true the button is disabled and shows a spinner.
         */}
        <Button
          variant="default"
          onClick={handleRetrain}
          disabled={uploadMutation.isPending}
          data-ocid="training.retrain_button"
          className="gap-2 min-w-[130px]"
        >
          {uploadMutation.isPending ? (
            <>
              <LoadingSpinner />
              Training…
            </>
          ) : (
            <>
              <RefreshCw className="h-4 w-4" />
              Retrain Model
            </>
          )}
        </Button>
      </div>

      {/* ── Animated progress bar (only visible while retraining) ── */}
      {isRetraining && (
        <div className="space-y-1.5" data-ocid="training.loading_state">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">
              Running training pipeline…
            </span>
            <span className="text-foreground font-medium">
              {Math.round(retrainProgress)}%
            </span>
          </div>
          {/*
           * shadcn Progress — value prop drives how far the bar fills.
           * The `transition-all` class makes the fill animate smoothly.
           */}
          <Progress
            value={retrainProgress}
            className="h-2 transition-all duration-300"
          />
        </div>
      )}

      {/* ── Error banner when retraining fails ── */}
      {uploadMutation.isError && (
        <div
          className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-sm text-destructive"
          data-ocid="training.error_state"
        >
          <strong>Training failed:</strong>{" "}
          {uploadMutation.error?.message ?? "Unknown error — please try again."}
        </div>
      )}

      {/* ── Main content area ── */}
      {isLoading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
          </div>
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : !training || training.accuracy === 0 ? (
        <EmptyState
          icon={<BrainCircuit className="h-12 w-12" />}
          title="Model not trained yet"
          description="Upload sales data on the Data Management page, or click Retrain Model above to run training with sample data."
          action={{
            label: "Go to Data Management",
            onClick: () => navigate({ to: "/data" }),
          }}
          data-ocid="training.empty_state"
        />
      ) : (
        <>
          {/* Key metric stat cards */}
          <div
            className="grid grid-cols-2 lg:grid-cols-3 gap-4"
            data-ocid="training.metrics_section"
          >
            <StatCard
              icon={<Percent className="h-5 w-5" />}
              label="Model Accuracy"
              value={`${(training.accuracy * 100).toFixed(1)}%`}
              highlight={training.accuracy >= 0.8}
              data-ocid="training.accuracy_card"
            />
            <StatCard
              icon={<Database className="h-5 w-5" />}
              label="Data Points Processed"
              value={Number(training.dataPointsProcessed).toLocaleString()}
              data-ocid="training.datapoints_card"
            />
            <StatCard
              icon={<CalendarDays className="h-5 w-5" />}
              label="Last Trained"
              value={formatTimestamp(training.trainedAt)}
              data-ocid="training.timestamp_card"
            />
          </div>

          {/* Accuracy gauge + model explanation side by side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Semi-circle radial gauge */}
            <Card
              className="border-border shadow-card"
              data-ocid="training.accuracy_chart_card"
            >
              <CardHeader className="pb-2">
                <CardTitle className="font-display text-base font-semibold">
                  Accuracy Gauge
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  How close model predictions are to actual outcomes. 80%+ is
                  considered good.
                </p>
              </CardHeader>
              <CardContent className="flex flex-col items-center">
                {/*
                 * RadialBarChart renders a half-donut style gauge.
                 * startAngle=180 (left) endAngle=0 (right) creates a semicircle opening down.
                 * The PolarAngleAxis domain [0,100] maps accuracy % to the arc angle.
                 */}
                <ResponsiveContainer width="100%" height={220}>
                  <RadialBarChart
                    cx="50%"
                    cy="60%"
                    innerRadius="60%"
                    outerRadius="90%"
                    barSize={20}
                    data={accuracyData}
                    startAngle={180}
                    endAngle={0}
                  >
                    <PolarAngleAxis
                      type="number"
                      domain={[0, 100]}
                      angleAxisId={0}
                      tick={false}
                    />
                    <RadialBar
                      background={{ fill: "hsl(var(--muted))" }}
                      dataKey="value"
                      cornerRadius={10}
                      angleAxisId={0}
                    />
                  </RadialBarChart>
                </ResponsiveContainer>

                {/* Large percentage number centered inside the arc */}
                <div className="-mt-14 text-center">
                  <div className="font-display text-4xl font-bold text-[hsl(var(--chart-2))]">
                    {Math.round(training.accuracy * 100)}%
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    accuracy score
                  </div>
                </div>

                {/* Colour-coded quality badge */}
                <div className="mt-4">
                  {training.accuracy >= 0.8 ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[hsl(var(--chart-2))]/15 text-[hsl(var(--chart-2))]">
                      &#10003; Good accuracy
                    </span>
                  ) : training.accuracy >= 0.6 ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[hsl(var(--chart-5))]/15 text-[hsl(var(--chart-5))]">
                      &#9888; Fair — upload more data to improve
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-destructive/15 text-destructive">
                      &#10005; Low — needs more training data
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* What the model learned — lightbulb icon + plain language text */}
            <Card
              className="border-border shadow-card"
              data-ocid="training.explanation_card"
            >
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  {/* Lightbulb signals insight / explanation */}
                  <div className="p-2 rounded-lg bg-[hsl(var(--chart-4))]/15">
                    <Lightbulb className="h-4 w-4 text-[hsl(var(--chart-4))]" />
                  </div>
                  <CardTitle className="font-display text-base font-semibold">
                    What the Model Learned
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/*
                 * modelExplanation is a Text field from the Motoko backend.
                 * It contains plain English describing what pattern was found.
                 * Example: "Linear trend: sales growing ~8% per month"
                 */}
                <div className="p-4 rounded-lg bg-muted/30 border border-border">
                  <p className="text-sm text-foreground leading-relaxed">
                    {training.modelExplanation
                      ? training.modelExplanation
                      : "The model analyzed your sales history and identified demand patterns, seasonal trends, and customer behavior to predict future performance."}
                  </p>
                </div>

                {/* Quick-reference training facts */}
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    Training Summary
                  </h4>
                  {[
                    {
                      label: "Algorithm",
                      value: "Moving Average + Linear Regression",
                      icon: <BrainCircuit className="h-4 w-4" />,
                    },
                    {
                      label: "Records used",
                      value: `${Number(training.dataPointsProcessed).toLocaleString()} sale records`,
                      icon: <Database className="h-4 w-4" />,
                    },
                    {
                      label: "Trained on",
                      value: formatTimestamp(training.trainedAt),
                      icon: <CalendarDays className="h-4 w-4" />,
                    },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center gap-3">
                      <span className="text-muted-foreground flex-shrink-0">
                        {item.icon}
                      </span>
                      <span className="text-xs">
                        <span className="text-muted-foreground">
                          {item.label}:{" "}
                        </span>
                        <span className="text-foreground font-medium">
                          {item.value}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
       *  BEGINNER TIPS SECTION — Always shown, regardless of training state.
       *  Helps non-technical users understand Moving Average and Linear Regression.
       * ══════════════════════════════════════════════════════════════════════ */}
      <div data-ocid="training.tips_section">
        <div className="flex items-center gap-2 mb-4">
          <BookOpen className="h-5 w-5 text-primary" />
          <h3 className="font-display text-lg font-semibold text-foreground">
            How Does the AI Work? (Beginner Guide)
          </h3>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          This app uses two simple statistical models to predict your sales.
          Here is what each one does in plain English:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {BEGINNER_TIPS.map((tip) => (
            <Card
              key={tip.id}
              className="border-border shadow-card"
              data-ocid={`training.tip.${tip.id}`}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  {/* Icon colour matches the chart colour for visual consistency */}
                  <div className={`p-2 rounded-lg ${tip.bg}`}>
                    <span className={tip.iconColor}>{TIP_ICONS[tip.id]}</span>
                  </div>
                  <CardTitle className="font-display text-sm font-semibold">
                    {tip.title}
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Plain-language explanation paragraph */}
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {tip.explanation}
                </p>

                {/* Concrete numeric example in a monospace code-style box */}
                <div className="p-3 rounded-md bg-muted/30 border border-border">
                  <p className="text-xs text-muted-foreground font-mono">
                    {tip.example}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
