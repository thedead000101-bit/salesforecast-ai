import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface Forecast {
    predictedQuantity: number;
    productName: string;
    confidenceScore: number;
    predictedRevenue: number;
}
export interface TrainingResult {
    trainedAt: bigint;
    dataPointsProcessed: bigint;
    modelExplanation: string;
    accuracy: number;
}
export interface StockAlert {
    shortageQuantity: number;
    currentInventory: bigint;
    productName: string;
    forecastedDemand: number;
}
export interface CustomerTrend {
    trendDate: string;
    repeatCustomerRate: number;
    avgOrderValue: number;
}
export interface SaleRecord {
    id: bigint;
    revenue: number;
    date: string;
    inventory: bigint;
    productName: string;
    quantity: bigint;
}
export interface backendInterface {
    clearData(): Promise<void>;
    getCustomerTrends(): Promise<Array<CustomerTrend>>;
    getForecast(): Promise<Array<Forecast>>;
    getSampleData(): Promise<Array<SaleRecord>>;
    getStockAlerts(): Promise<Array<StockAlert>>;
    getTopProducts(limit: bigint): Promise<Array<Forecast>>;
    getTrainingLogs(): Promise<TrainingResult>;
    uploadSalesData(records: Array<SaleRecord>): Promise<TrainingResult>;
}
