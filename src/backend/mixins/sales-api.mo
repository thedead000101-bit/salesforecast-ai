// mixins/sales-api.mo
// Public API mixin for the Sales Prediction AI system.
//
// This mixin exposes all canister-level public methods to the frontend.
// It receives state slices (salesData, trainingLog) injected from main.mo
// and delegates all business logic to lib/sales.mo.
//
// Pattern: mixin receives state -> calls lib functions -> returns results.

import List    "mo:core/List";
import Types   "../types/sales";
import SalesLib "../lib/sales";

// The mixin receives two state slices:
//   salesData   - the persistent list of uploaded SaleRecords
//   trainingLog - the persistent list of TrainingResult snapshots
mixin (
  salesData   : List.List<Types.SaleRecord>,
  trainingLog : List.List<Types.TrainingResult>,
) {

  // ─── Data Management ──────────────────────────────────────────────────────

  // Upload a batch of sales records and immediately retrain the model.
  // Returns a TrainingResult describing model quality after training.
  //
  // Typical flow: frontend calls this after the user imports a CSV.
  public func uploadSalesData(records : [Types.SaleRecord]) : async Types.TrainingResult {
    // Step 1: Store all uploaded records into the persistent salesData list.
    // Returns how many were stored (we don't use it here but the lib does).
    ignore SalesLib.storeSalesRecords(salesData, records);

    // Step 2: Retrain the model on the updated dataset so forecasts are fresh.
    SalesLib.trainModel(salesData, trainingLog);
  };

  // Wipe all stored sales records and training logs.
  // Useful for resetting the demo or starting fresh.
  public func clearData() : async () {
    // Wipe everything: sales records AND training history.
    SalesLib.clearAllData(salesData, trainingLog);
  };

  // Return a set of built-in sample sales records so the user can explore
  // the dashboard without uploading real data first.
  public func getSampleData() : async [Types.SaleRecord] {
    // Return the built-in demo dataset. Does NOT store anything —
    // the frontend can display it immediately without writing to state.
    SalesLib.buildSampleData();
  };

  // ─── Forecasting & Insights ───────────────────────────────────────────────

  // Compute and return per-product forecasts for the next sales period.
  // Uses the stored sales data and the trained statistical model.
  public func getForecast() : async [Types.Forecast] {
    // Auto-bootstrap: if no sales data exists yet, load sample data and train
    // so the dashboard isn't blank on first visit.
    if (salesData.isEmpty()) {
      let sample = SalesLib.buildSampleData();
      ignore SalesLib.storeSalesRecords(salesData, sample);
      ignore SalesLib.trainModel(salesData, trainingLog);
    };
    SalesLib.computeForecasts(salesData);
  };

  // Return only the top N products ranked by predicted revenue.
  // Useful for the "Top Products" widget on the dashboard.
  public func getTopProducts(limit : Nat) : async [Types.Forecast] {
    // Auto-bootstrap: same as getForecast — load demo data if needed.
    if (salesData.isEmpty()) {
      let sample = SalesLib.buildSampleData();
      ignore SalesLib.storeSalesRecords(salesData, sample);
      ignore SalesLib.trainModel(salesData, trainingLog);
    };
    SalesLib.topProducts(salesData, limit);
  };

  // ─── Alerts & Trends ──────────────────────────────────────────────────────

  // Return stock shortage alerts for products where demand exceeds inventory.
  // Helps operations teams know which items to reorder.
  public func getStockAlerts() : async [Types.StockAlert] {
    // Compute stock shortage alerts from the current forecasts vs. inventory.
    SalesLib.computeStockAlerts(salesData);
  };

  // Return time-series customer trend data (repeat rate, avg order value).
  // Helps the business track customer loyalty over time.
  public func getCustomerTrends() : async [Types.CustomerTrend] {
    // Derive customer trend metrics bucketed by week from the sales history.
    SalesLib.computeCustomerTrends(salesData);
  };

  // ─── Training Metadata ────────────────────────────────────────────────────

  // Return the most recent training result (accuracy, data points, explanation).
  // If the model has never been trained, returns a sensible default.
  public func getTrainingLogs() : async Types.TrainingResult {
    // Return the most recent training result, or a default if never trained.
    SalesLib.getLatestTrainingLog(trainingLog);
  };

};
