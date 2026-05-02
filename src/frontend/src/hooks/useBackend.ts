/**
 * useBackend.ts — React Query hooks that talk to the Motoko backend.
 *
 * Each hook wraps a single canister method call with:
 *  - caching (so we don't re-fetch unnecessarily)
 *  - loading/error states
 *  - automatic retry on failure
 *
 * The `useActor` hook (from @caffeineai/core-infrastructure) gives us
 * a live `actor` object once the canister connection is established.
 */

import { createActor } from "@/backend";
import type {
  CustomerTrend,
  Forecast,
  SaleRecord,
  StockAlert,
  TrainingResult,
} from "@/types";
import { useActor } from "@caffeineai/core-infrastructure";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// ─── Query key constants ──────────────────────────────────────────────────────
// Using constants prevents typos — "forecasts" won't accidentally become "forecast"
export const QUERY_KEYS = {
  forecast: ["forecast"],
  topProducts: (limit: number) => ["topProducts", limit],
  stockAlerts: ["stockAlerts"],
  customerTrends: ["customerTrends"],
  trainingLogs: ["trainingLogs"],
  sampleData: ["sampleData"],
} as const;

// ─── Helper: cast bigint fields from the canister response ───────────────────
// The canister returns bigint for Nat fields; our types use bigint too,
// but sometimes JSON serialization converts them — this keeps it safe.

/**
 * Fetches all forecasts from the backend.
 * Returns an array of Forecast objects with confidence scores.
 */
export function useForecast() {
  const { actor, isFetching } = useActor(createActor);

  return useQuery<Forecast[]>({
    queryKey: QUERY_KEYS.forecast,
    // Only run when the actor is ready
    enabled: !!actor && !isFetching,
    queryFn: async () => {
      if (!actor) return [];
      // Call the canister's getForecast method
      const raw = await (
        actor as unknown as {
          getForecast: () => Promise<Forecast[]>;
        }
      ).getForecast();
      return raw;
    },
    // Keep data fresh for 30 seconds before re-fetching
    staleTime: 30_000,
  });
}

/**
 * Fetches the top N products by predicted revenue.
 * @param limit  How many top products to return (default: 5)
 */
export function useTopProducts(limit = 5) {
  const { actor, isFetching } = useActor(createActor);

  return useQuery<Forecast[]>({
    queryKey: QUERY_KEYS.topProducts(limit),
    enabled: !!actor && !isFetching,
    queryFn: async () => {
      if (!actor) return [];
      const raw = await (
        actor as unknown as {
          getTopProducts: (limit: bigint) => Promise<Forecast[]>;
        }
      ).getTopProducts(BigInt(limit));
      return raw;
    },
    staleTime: 30_000,
  });
}

/**
 * Fetches stock alerts — products where demand exceeds inventory.
 * These are the most urgent items for the business to act on.
 */
export function useStockAlerts() {
  const { actor, isFetching } = useActor(createActor);

  return useQuery<StockAlert[]>({
    queryKey: QUERY_KEYS.stockAlerts,
    enabled: !!actor && !isFetching,
    queryFn: async () => {
      if (!actor) return [];
      const raw = await (
        actor as unknown as {
          getStockAlerts: () => Promise<StockAlert[]>;
        }
      ).getStockAlerts();
      return raw;
    },
    staleTime: 30_000,
  });
}

/**
 * Fetches customer behavior trends over time.
 * Shows repeat purchase rate and average order value.
 */
export function useCustomerTrends() {
  const { actor, isFetching } = useActor(createActor);

  return useQuery<CustomerTrend[]>({
    queryKey: QUERY_KEYS.customerTrends,
    enabled: !!actor && !isFetching,
    queryFn: async () => {
      if (!actor) return [];
      const raw = await (
        actor as unknown as {
          getCustomerTrends: () => Promise<CustomerTrend[]>;
        }
      ).getCustomerTrends();
      return raw;
    },
    staleTime: 60_000, // Trends change less frequently — cache for 1 minute
  });
}

/**
 * Fetches the most recent ML training session results.
 * Includes accuracy score and number of data points used.
 */
export function useTrainingLogs() {
  const { actor, isFetching } = useActor(createActor);

  return useQuery<TrainingResult | null>({
    queryKey: QUERY_KEYS.trainingLogs,
    enabled: !!actor && !isFetching,
    queryFn: async () => {
      if (!actor) return null;
      const raw = await (
        actor as unknown as {
          getTrainingLogs: () => Promise<TrainingResult>;
        }
      ).getTrainingLogs();
      return raw;
    },
    staleTime: 60_000,
  });
}

/**
 * Fetches sample/demo sales data from the backend.
 * Useful for showing what the data format looks like.
 */
export function useSampleData() {
  const { actor, isFetching } = useActor(createActor);

  return useQuery<SaleRecord[]>({
    queryKey: QUERY_KEYS.sampleData,
    enabled: !!actor && !isFetching,
    queryFn: async () => {
      if (!actor) return [];
      const raw = await (
        actor as unknown as {
          getSampleData: () => Promise<SaleRecord[]>;
        }
      ).getSampleData();
      return raw;
    },
    staleTime: 120_000, // Sample data rarely changes — cache for 2 minutes
  });
}

/**
 * Mutation hook for uploading new sales data.
 * After a successful upload, React Query invalidates cached queries
 * so all components automatically refresh with the new data.
 */
export function useUploadSalesData() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();

  return useMutation<TrainingResult, Error, SaleRecord[]>({
    mutationFn: async (records: SaleRecord[]) => {
      if (!actor) throw new Error("Backend not connected");
      const result = await (
        actor as unknown as {
          uploadSalesData: (records: SaleRecord[]) => Promise<TrainingResult>;
        }
      ).uploadSalesData(records);
      return result;
    },
    onSuccess: () => {
      // After uploading, refresh all related queries so the UI updates
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.forecast });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.stockAlerts });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.customerTrends });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.trainingLogs });
    },
  });
}

/**
 * Mutation hook for clearing all stored sales data.
 * Used in the Data Management page for a fresh start.
 */
export function useClearData() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();

  return useMutation<void, Error, void>({
    mutationFn: async () => {
      if (!actor) throw new Error("Backend not connected");
      await (
        actor as unknown as {
          clearData: () => Promise<void>;
        }
      ).clearData();
    },
    onSuccess: () => {
      // Clear all caches after wiping data
      queryClient.clear();
    },
  });
}
