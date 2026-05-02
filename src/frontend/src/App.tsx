/**
 * App.tsx — Application router and route definitions.
 *
 * We use TanStack Router (file-based routing via createRoute).
 * The Layout component wraps all routes, so every page gets
 * the sidebar, header, and footer automatically.
 *
 * Routes:
 *   /          → Dashboard page (revenue overview + forecasts)
 *   /data      → Data Management page (upload + view records)
 *   /training  → Training Logs page (ML model results)
 *   /alerts    → Stock Alerts page (inventory shortage warnings)
 */

import { Layout } from "@/components/Layout";
import { AlertsPage } from "@/pages/AlertsPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { DataManagementPage } from "@/pages/DataManagementPage";
import { TrainingLogsPage } from "@/pages/TrainingLogsPage";
import {
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";

// Root route = the Layout wrapper; all pages are children of this.
const rootRoute = createRootRoute({
  component: Layout,
});

// Each page route gets its path and the component to render
const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: DashboardPage,
});

const dataRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/data",
  component: DataManagementPage,
});

const trainingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/training",
  component: TrainingLogsPage,
});

const alertsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/alerts",
  component: AlertsPage,
});

// Build the router by assembling the route tree
const routeTree = rootRoute.addChildren([
  dashboardRoute,
  dataRoute,
  trainingRoute,
  alertsRoute,
]);

// Create the router instance
const router = createRouter({ routeTree });

// Type-safe router registration
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

export default function App() {
  return <RouterProvider router={router} />;
}
