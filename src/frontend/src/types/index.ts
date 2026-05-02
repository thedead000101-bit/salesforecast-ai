/**
 * Shared TypeScript types for the SalesForecast AI application.
 * These mirror the Motoko backend data structures so the frontend
 * can work with the same shape of data returned by the canister.
 */

/** A single sales transaction record */
export interface SaleRecord {
  id: bigint; // Unique ID for this record
  date: string; // ISO date string, e.g. "2024-01-15"
  productName: string; // Name of the product sold
  quantity: bigint; // Number of units sold
  revenue: number; // Total revenue in dollars (Float)
  inventory: bigint; // Remaining inventory after this sale
}

/** ML model's prediction for a product's future sales */
export interface Forecast {
  productName: string; // Which product this prediction is for
  predictedQuantity: number; // Predicted units to sell (Float)
  predictedRevenue: number; // Predicted revenue in dollars (Float)
  confidenceScore: number; // 0.0 to 1.0 — how confident the model is
}

/** Results from running the ML training process */
export interface TrainingResult {
  accuracy: number; // Model accuracy (0.0 to 1.0)
  dataPointsProcessed: bigint; // How many sales records were used
  trainedAt: bigint; // Unix timestamp (nanoseconds)
  modelExplanation: string; // Human-readable explanation of the model
}

/** An alert when predicted demand exceeds current inventory */
export interface StockAlert {
  productName: string; // Which product is at risk
  forecastedDemand: number; // How many units will be needed (Float)
  currentInventory: bigint; // How many units are in stock right now
  shortageQuantity: number; // Gap between demand and supply (Float)
}

/** Customer behavior trend for a specific time period */
export interface CustomerTrend {
  repeatCustomerRate: number; // % of customers who bought again (0.0–1.0)
  avgOrderValue: number; // Average dollars per order
  trendDate: string; // Date this trend was computed
}
