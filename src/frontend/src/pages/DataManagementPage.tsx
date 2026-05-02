/**
 * DataManagementPage.tsx — Upload and manage historical sales data.
 *
 * This page lets the user:
 *  1. Drag-and-drop or click to upload a CSV file
 *  2. Load pre-built sample data from the backend (great for first-time setup)
 *  3. Preview the first 20 rows of uploaded data
 *  4. See row count + last upload timestamp
 *  5. Clear all data with a confirmation dialog
 *
 * After uploading, the Motoko backend trains the ML model and returns
 * a TrainingResult showing accuracy and how many records were processed.
 */

import { EmptyState } from "@/components/EmptyState";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useClearData,
  useSampleData,
  useUploadSalesData,
} from "@/hooks/useBackend";
import type { SaleRecord, TrainingResult } from "@/types";
import {
  CalendarDays,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  TableProperties,
  Trash2,
  Upload,
} from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Format a dollar amount with no decimal cents (e.g. $1,234) */
function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

/** Format a JS Date as a readable local string (e.g. "Jan 15, 2025 at 3:42 PM") */
function formatTimestamp(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/**
 * Parses CSV text into an array of SaleRecord objects.
 * Expected header row: id, date, productName, quantity, revenue, inventory
 * Throws if the file is empty or headers are missing.
 */
function parseCSV(text: string): SaleRecord[] {
  const lines = text.trim().split("\n");
  if (lines.length < 2) throw new Error("CSV file has no data rows.");

  // Skip the header row (index 0) and parse each remaining line
  return lines.slice(1).map((line, i) => {
    const cols = line.split(",").map((s) => s.trim());
    const [id, date, productName, quantity, revenue, inventory] = cols;
    return {
      // Use BigInt for Nat fields (matches Motoko's Nat type)
      id: BigInt(id ?? i + 1),
      date: date ?? "",
      productName: productName ?? "",
      quantity: BigInt(quantity ?? 0),
      revenue: Number.parseFloat(revenue ?? "0"),
      inventory: BigInt(inventory ?? 0),
    };
  });
}

// ── Sub-components ────────────────────────────────────────────────────────────

/**
 * Displays ML training results after a successful upload.
 * Shows accuracy, records processed, and the model explanation.
 */
function TrainingResultBanner({ result }: { result: TrainingResult }) {
  return (
    <div
      className="flex items-start gap-3 p-4 rounded-xl border border-[hsl(var(--chart-2))]/30 bg-[hsl(var(--chart-2))]/8"
      data-ocid="data.training_result_card"
    >
      {/* Success icon */}
      <CheckCircle2 className="h-5 w-5 text-[hsl(var(--chart-2))] flex-shrink-0 mt-0.5" />

      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground">
          Model training complete!
        </p>
        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
          {result.modelExplanation}
        </p>

        {/* Accuracy + records processed badges */}
        <div className="flex flex-wrap gap-3 mt-2">
          <span className="text-xs">
            <span className="text-muted-foreground">Accuracy: </span>
            <span className="font-semibold text-foreground">
              {(result.accuracy * 100).toFixed(1)}%
            </span>
          </span>
          <span className="text-xs">
            <span className="text-muted-foreground">Records processed: </span>
            <span className="font-semibold text-foreground">
              {Number(result.dataPointsProcessed).toLocaleString()}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export function DataManagementPage() {
  // ── State ────────────────────────────────────────────────────────────────

  /** Whether the user is hovering a file over the drop zone */
  const [isDragging, setIsDragging] = useState(false);

  /** Records shown in the preview table (uploaded or loaded from sample) */
  const [displayRecords, setDisplayRecords] = useState<SaleRecord[]>([]);

  /** Timestamp of the last successful upload */
  const [lastUploadedAt, setLastUploadedAt] = useState<Date | null>(null);

  /** The most recent ML training result */
  const [lastResult, setLastResult] = useState<TrainingResult | null>(null);

  /** Hidden file input ref — triggered by the drop zone click */
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Hooks ─────────────────────────────────────────────────────────────────

  /** Mutation: upload an array of SaleRecord objects to the canister */
  const uploadMutation = useUploadSalesData();

  /** Mutation: wipe all stored sales data */
  const clearMutation = useClearData();

  /** Query: fetch pre-built demo records from the backend */
  const { data: sampleData, isLoading: sampleLoading } = useSampleData();

  const isUploading = uploadMutation.isPending;
  const isClearing = clearMutation.isPending;

  // ── Handlers ──────────────────────────────────────────────────────────────

  /**
   * Core upload function — parses CSV records and sends them to the canister.
   * Called by both drag-drop and the file input's onChange.
   */
  const processAndUpload = useCallback(
    async (file: File) => {
      if (!file.name.endsWith(".csv")) {
        toast.error("Please upload a .csv file.");
        return;
      }

      let records: SaleRecord[];
      try {
        // Read file contents as a plain string
        const text = await file.text();
        records = parseCSV(text);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to parse CSV file.",
        );
        return;
      }

      if (records.length === 0) {
        toast.error("No valid records found in the file.");
        return;
      }

      try {
        // Send records to the backend — this also trains the ML model
        const result = await uploadMutation.mutateAsync(records);
        setDisplayRecords(records);
        setLastUploadedAt(new Date());
        setLastResult(result);
        toast.success(
          `Uploaded ${records.length.toLocaleString()} records. Model trained!`,
        );
      } catch (err) {
        toast.error("Upload failed. Check the console for details.");
        console.error(err);
      }
    },
    [uploadMutation],
  );

  /** Handles the hidden file input's change event */
  function handleFileInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) processAndUpload(file);
    // Reset input so the same file can be re-uploaded
    e.target.value = "";
  }

  /** Drag events — update visual state of the drop zone */
  function handleDragOver(e: React.DragEvent) {
    // Prevent browser from opening the file
    e.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processAndUpload(file);
  }

  /**
   * Loads the backend's pre-built sample data and uploads it.
   * Ideal for first-time users who want to explore the system.
   */
  async function handleLoadSample() {
    if (!sampleData || sampleData.length === 0) {
      toast.error("Sample data is not available. Try again shortly.");
      return;
    }
    try {
      const result = await uploadMutation.mutateAsync(sampleData);
      setDisplayRecords(sampleData);
      setLastUploadedAt(new Date());
      setLastResult(result);
      toast.success(
        `Loaded ${sampleData.length.toLocaleString()} sample records and trained the model!`,
      );
    } catch (err) {
      toast.error("Failed to load sample data. Please try again.");
      console.error(err);
    }
  }

  /** Clears all data from the backend and resets local state */
  async function handleClearData() {
    try {
      await clearMutation.mutateAsync();
      setDisplayRecords([]);
      setLastUploadedAt(null);
      setLastResult(null);
      toast.success("All data cleared successfully.");
    } catch (err) {
      toast.error("Failed to clear data. Please try again.");
      console.error(err);
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="p-6 space-y-6" data-ocid="data.page">
      {/* ── Page header ── */}
      <div>
        <h2 className="font-display text-2xl font-bold text-foreground">
          Data Management
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Upload your historical sales data to train the AI prediction model
        </p>
      </div>

      {/* ── Training result banner (shown after any successful upload) ── */}
      {lastResult && <TrainingResultBanner result={lastResult} />}

      {/* ── Drag-and-drop upload zone ── */}
      <Card
        className="border-border shadow-card"
        data-ocid="data.upload_zone_card"
      >
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10">
              <Upload className="h-4 w-4 text-primary" />
            </div>
            <CardTitle className="font-display text-base font-semibold">
              Upload Sales Data
            </CardTitle>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/*
           * Drop zone — a large interactive area.
           * Visual border changes when a file is dragged over it.
           */}
          <button
            type="button"
            aria-label="Drop CSV file here or click to browse"
            className={[
              "relative flex flex-col items-center justify-center gap-3",
              "w-full min-h-[180px] rounded-xl border-2 border-dashed",
              "cursor-pointer transition-smooth select-none",
              isDragging
                ? "border-primary bg-primary/8 scale-[1.01]"
                : "border-border hover:border-primary/50 hover:bg-muted/30",
            ].join(" ")}
            onClick={() => !isUploading && fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            data-ocid="data.dropzone"
          >
            {isUploading ? (
              // ── Uploading / parsing state ──────────────────────────────
              <div className="flex flex-col items-center gap-3">
                <LoadingSpinner size="lg" />
                <div className="text-center">
                  <p className="text-sm font-semibold text-foreground">
                    Processing your file…
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Parsing CSV and training the AI model
                  </p>
                </div>
              </div>
            ) : (
              // ── Idle / drag state ──────────────────────────────────────
              <>
                <div
                  className={[
                    "p-4 rounded-full transition-smooth",
                    isDragging ? "bg-primary/15" : "bg-muted/50",
                  ].join(" ")}
                >
                  <FileSpreadsheet
                    className={[
                      "h-8 w-8 transition-smooth",
                      isDragging ? "text-primary" : "text-muted-foreground",
                    ].join(" ")}
                  />
                </div>

                <div className="text-center">
                  <p className="text-sm font-semibold text-foreground">
                    {isDragging
                      ? "Drop your CSV file here"
                      : "Drag & drop your CSV file here"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    or{" "}
                    <span className="text-primary font-medium underline underline-offset-2">
                      click to browse
                    </span>{" "}
                    — .csv files only
                  </p>
                </div>
              </>
            )}

            {/* Hidden file input — triggered programmatically */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              className="sr-only"
              onChange={handleFileInputChange}
              disabled={isUploading}
              data-ocid="data.csv_input"
            />
          </button>

          {/* ── CSV format hint ── */}
          <div className="rounded-lg bg-muted/40 border border-border p-3 space-y-1.5">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Expected CSV columns
            </p>
            {/* Code block showing the header row the user should include */}
            <code className="block text-xs font-mono text-foreground/80 bg-background/60 rounded-md px-3 py-2 border border-border/50 overflow-x-auto whitespace-nowrap">
              id, date, productName, quantity, revenue, inventory
            </code>
            <p className="text-xs text-muted-foreground">
              Example:{" "}
              <code className="text-foreground/70">
                1, 2024-03-15, Widget Pro, 42, 1260.00, 158
              </code>
            </p>
          </div>

          {/* ── Load sample data shortcut ── */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Database className="h-3.5 w-3.5" />
              <span>No real data yet?</span>
            </div>
            <Button
              onClick={handleLoadSample}
              disabled={isUploading || sampleLoading || !sampleData?.length}
              variant="outline"
              size="sm"
              className="gap-2"
              data-ocid="data.load_sample_button"
            >
              {isUploading ? (
                <LoadingSpinner size="sm" />
              ) : (
                <Database className="h-3.5 w-3.5" />
              )}
              {isUploading ? "Training Model…" : "Load Demo Data"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── Data preview table ── */}
      <Card className="border-border shadow-card" data-ocid="data.records_card">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            {/* Row count + last-uploaded timestamp */}
            <div>
              <div className="flex items-center gap-2">
                <TableProperties className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="font-display text-base font-semibold">
                  Data Preview
                </CardTitle>
                {displayRecords.length > 0 && (
                  <Badge
                    variant="secondary"
                    className="text-xs font-mono"
                    data-ocid="data.record_count_badge"
                  >
                    {displayRecords.length.toLocaleString()} rows
                  </Badge>
                )}
              </div>

              {/* Last-uploaded timestamp — shown only when data exists */}
              {lastUploadedAt ? (
                <p
                  className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5"
                  data-ocid="data.last_uploaded_label"
                >
                  <CalendarDays className="h-3 w-3" />
                  Last uploaded: {formatTimestamp(lastUploadedAt)}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground mt-0.5">
                  Showing first 20 rows
                </p>
              )}
            </div>

            {/* Danger zone: clear all data */}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 text-destructive border-destructive/30 hover:bg-destructive/10"
                  disabled={isClearing || displayRecords.length === 0}
                  data-ocid="data.clear_data_button"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear All
                </Button>
              </AlertDialogTrigger>

              <AlertDialogContent data-ocid="data.clear_confirm_dialog">
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear all sales data?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete all{" "}
                    {displayRecords.length.toLocaleString()} uploaded records
                    and reset the AI model. This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel data-ocid="data.clear_cancel_button">
                    Cancel
                  </AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleClearData}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    data-ocid="data.clear_confirm_button"
                  >
                    {isClearing ? (
                      <span className="flex items-center gap-2">
                        <LoadingSpinner size="sm" />
                        Clearing…
                      </span>
                    ) : (
                      "Yes, clear all data"
                    )}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardHeader>

        <CardContent>
          {sampleLoading ? (
            /* Loading skeleton while we wait for the backend */
            <LoadingSpinner label="Loading records…" className="py-12" />
          ) : displayRecords.length === 0 ? (
            /* Empty state — shown before any data is uploaded */
            <EmptyState
              icon={<Database className="h-10 w-10" />}
              title="No sales records yet"
              description="Load sample data or upload a CSV file to preview your data here."
              data-ocid="data.records.empty_state"
            />
          ) : (
            /* ── Records table ── */
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    {[
                      "ID",
                      "Date",
                      "Product",
                      "Qty",
                      "Revenue",
                      "Inventory",
                    ].map((header) => (
                      <th
                        key={header}
                        className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide pb-2 pr-4"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {/* Only show the first 20 rows to keep the UI responsive */}
                  {displayRecords.slice(0, 20).map((record, i) => (
                    <tr
                      key={String(record.id)}
                      className="border-b border-border/50 hover:bg-muted/20 transition-smooth"
                      data-ocid={`data.records.item.${i + 1}`}
                    >
                      {/* ID column — monospace for alignment */}
                      <td className="py-2.5 pr-4 text-muted-foreground font-mono text-xs">
                        #{String(record.id)}
                      </td>

                      {/* Date */}
                      <td className="py-2.5 pr-4 text-foreground">
                        {record.date}
                      </td>

                      {/* Product name — medium weight for emphasis */}
                      <td className="py-2.5 pr-4 text-foreground font-medium">
                        {record.productName}
                      </td>

                      {/* Quantity — right-aligned numbers */}
                      <td className="py-2.5 pr-4 text-right tabular-nums text-foreground">
                        {Number(record.quantity).toLocaleString()}
                      </td>

                      {/* Revenue — formatted as currency */}
                      <td className="py-2.5 pr-4 text-right tabular-nums text-foreground">
                        {formatCurrency(record.revenue)}
                      </td>

                      {/* Inventory — badge turns red when stock is critically low */}
                      <td className="py-2.5 text-right">
                        <Badge
                          variant="outline"
                          className={
                            Number(record.inventory) < 10
                              ? "border-destructive/40 text-destructive"
                              : "border-border text-muted-foreground"
                          }
                        >
                          {Number(record.inventory).toLocaleString()}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Overflow note — shown when there are more than 20 records */}
              {displayRecords.length > 20 && (
                <p className="text-xs text-muted-foreground text-center pt-3 pb-1">
                  Showing first 20 of {displayRecords.length.toLocaleString()}{" "}
                  records
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
