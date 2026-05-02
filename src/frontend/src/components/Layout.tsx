/**
 * Layout.tsx — The main app shell.
 *
 * Structure:
 *  ┌──────────────────────────────────────┐
 *  │  Sidebar  │  Header                  │
 *  │           │──────────────────────────│
 *  │  (nav     │  <main content area>     │
 *  │   links)  │                          │
 *  │           │──────────────────────────│
 *  │           │  Footer                  │
 *  └──────────────────────────────────────┘
 *
 * The sidebar is fixed on desktop and collapses on mobile.
 * All pages are rendered in the <main> content area via React Router's <Outlet />.
 */

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Link, Outlet, useLocation } from "@tanstack/react-router";
import {
  BarChart3,
  Bell,
  BookOpen,
  Database,
  LayoutDashboard,
  Menu,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";
import { useState } from "react";

// Navigation items — each maps to a route path
const NAV_ITEMS = [
  {
    path: "/",
    label: "Dashboard",
    icon: LayoutDashboard,
    ocid: "nav.dashboard_link",
  },
  {
    path: "/data",
    label: "Data Management",
    icon: Database,
    ocid: "nav.data_link",
  },
  {
    path: "/training",
    label: "Training Logs",
    icon: BookOpen,
    ocid: "nav.training_link",
  },
  {
    path: "/alerts",
    label: "Stock Alerts",
    icon: Bell,
    ocid: "nav.alerts_link",
  },
];

export function Layout() {
  // Track mobile sidebar open/closed state
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Get current URL path to highlight the active nav item
  const location = useLocation();
  const currentPath = location.pathname;

  /**
   * Checks if a nav item should be highlighted as active.
   * The "/" route only matches exactly; others use startsWith.
   */
  function isActive(path: string) {
    if (path === "/") return currentPath === "/";
    return currentPath.startsWith(path);
  }

  return (
    // Outer shell — full screen height, flex row
    <div className="flex h-screen bg-background overflow-hidden">
      {/* ── Mobile overlay backdrop ── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-background/80 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
          onKeyDown={(e) => e.key === "Escape" && setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ── Sidebar ── */}
      <aside
        className={`
          fixed lg:static inset-y-0 left-0 z-30
          flex flex-col w-64 bg-card border-r border-border
          transition-transform duration-300 ease-in-out
          ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          }
        `}
      >
        {/* Branding / Logo area */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-border">
          <div className="p-2 rounded-xl bg-primary/10">
            <TrendingUp className="h-5 w-5 text-primary" />
          </div>
          <div>
            <div className="font-display text-sm font-bold text-foreground leading-none">
              SalesForecast
            </div>
            <div className="text-xs text-accent font-medium mt-0.5">AI</div>
          </div>
          {/* Close button — mobile only */}
          <button
            type="button"
            className="ml-auto p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-smooth lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation links */}
        <nav
          className="flex-1 px-3 py-4 space-y-1"
          aria-label="Main navigation"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                data-ocid={item.ocid}
                onClick={() => setSidebarOpen(false)} // Close mobile sidebar on nav
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                  transition-smooth group
                  ${
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  }
                `}
                aria-current={active ? "page" : undefined}
              >
                {/* Nav icon */}
                <Icon
                  className={`h-4 w-4 flex-shrink-0 transition-smooth ${
                    active
                      ? "text-primary"
                      : "text-muted-foreground group-hover:text-foreground"
                  }`}
                />
                {item.label}

                {/* Active indicator dot */}
                {active && (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />
                )}
              </Link>
            );
          })}
        </nav>

        <Separator className="mx-3" />

        {/* Sidebar footer — version info */}
        <div className="px-5 py-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              Powered by ML predictions
            </span>
          </div>
        </div>
      </aside>

      {/* ── Main content column ── */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* ── Header ── */}
        <header className="flex items-center justify-between px-6 py-4 bg-card border-b border-border shadow-card flex-shrink-0">
          <div className="flex items-center gap-3">
            {/* Hamburger menu — mobile only */}
            <button
              type="button"
              className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-smooth lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              data-ocid="header.menu_button"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Page title area */}
            <div>
              <h1 className="font-display text-lg font-bold text-foreground leading-none">
                SalesForecast AI
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Predict revenue · Manage inventory · Spot trends
              </p>
            </div>
          </div>

          {/* Header actions */}
          <div className="flex items-center gap-2">
            <Link to="/data">
              <Button
                size="sm"
                className="gap-2 font-medium"
                data-ocid="header.upload_button"
              >
                <Upload className="h-4 w-4" />
                Upload Data
              </Button>
            </Link>
          </div>
        </header>

        {/* ── Page content ── */}
        {/* Each route renders here via <Outlet /> */}
        <main
          className="flex-1 overflow-y-auto bg-background"
          id="main-content"
        >
          <Outlet />
        </main>

        {/* ── Footer ── */}
        <footer className="flex items-center justify-between px-6 py-3 bg-card border-t border-border text-xs text-muted-foreground flex-shrink-0">
          <span>
            © {new Date().getFullYear()}.{" "}
            <a
              href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors duration-200"
            >
              Built with love using caffeine.ai
            </a>
          </span>
          <span className="text-muted-foreground/60">
            Last updated: {new Date().toLocaleDateString()}
          </span>
        </footer>
      </div>
    </div>
  );
}
