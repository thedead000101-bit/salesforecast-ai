import type { backendInterface } from "../backend";

export const mockBackend: backendInterface = {
  clearData: async () => undefined,

  getCustomerTrends: async () => [
    { trendDate: "2026-01-01", repeatCustomerRate: 0.62, avgOrderValue: 145.5 },
    { trendDate: "2026-02-01", repeatCustomerRate: 0.65, avgOrderValue: 152.3 },
    { trendDate: "2026-03-01", repeatCustomerRate: 0.58, avgOrderValue: 138.7 },
    { trendDate: "2026-04-01", repeatCustomerRate: 0.71, avgOrderValue: 167.2 },
    { trendDate: "2026-05-01", repeatCustomerRate: 0.68, avgOrderValue: 159.8 },
  ],

  getForecast: async () => [
    { productName: "Widget Pro", predictedQuantity: 420, predictedRevenue: 52500, confidenceScore: 0.91 },
    { productName: "Gadget Plus", predictedQuantity: 310, predictedRevenue: 38750, confidenceScore: 0.85 },
    { productName: "Smart Sensor", predictedQuantity: 275, predictedRevenue: 30250, confidenceScore: 0.78 },
    { productName: "DataLink Hub", predictedQuantity: 190, predictedRevenue: 28500, confidenceScore: 0.82 },
  ],

  getSampleData: async () => [
    { id: BigInt(1), productName: "Widget Pro", date: "2026-01-15", revenue: 12500, quantity: BigInt(100), inventory: BigInt(350) },
    { id: BigInt(2), productName: "Gadget Plus", date: "2026-02-10", revenue: 9750, quantity: BigInt(78), inventory: BigInt(210) },
    { id: BigInt(3), productName: "Smart Sensor", date: "2026-03-05", revenue: 7600, quantity: BigInt(60), inventory: BigInt(45) },
    { id: BigInt(4), productName: "DataLink Hub", date: "2026-04-20", revenue: 11200, quantity: BigInt(89), inventory: BigInt(120) },
  ],

  getStockAlerts: async () => [
    { productName: "Smart Sensor", currentInventory: BigInt(45), forecastedDemand: 275, shortageQuantity: 230 },
    { productName: "Widget Pro", currentInventory: BigInt(350), forecastedDemand: 420, shortageQuantity: 70 },
    { productName: "MicroBoard X", currentInventory: BigInt(12), forecastedDemand: 180, shortageQuantity: 168 },
  ],

  getTopProducts: async (_limit: bigint) => [
    { productName: "Widget Pro", predictedQuantity: 420, predictedRevenue: 52500, confidenceScore: 0.91 },
    { productName: "Gadget Plus", predictedQuantity: 310, predictedRevenue: 38750, confidenceScore: 0.85 },
    { productName: "Smart Sensor", predictedQuantity: 275, predictedRevenue: 30250, confidenceScore: 0.78 },
    { productName: "DataLink Hub", predictedQuantity: 190, predictedRevenue: 28500, confidenceScore: 0.82 },
    { productName: "CloudNode", predictedQuantity: 155, predictedRevenue: 23250, confidenceScore: 0.74 },
  ],

  getTrainingLogs: async () => ({
    trainedAt: BigInt(1746144000000000000),
    dataPointsProcessed: BigInt(1250),
    modelExplanation: "Linear regression model trained on 12 months of sales data. Uses moving average smoothing with seasonal decomposition.",
    accuracy: 0.87,
  }),

  uploadSalesData: async (_records) => ({
    trainedAt: BigInt(1746144000000000000),
    dataPointsProcessed: BigInt(1250),
    modelExplanation: "Model retrained with uploaded data.",
    accuracy: 0.89,
  }),
};
