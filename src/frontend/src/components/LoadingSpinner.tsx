/**
 * LoadingSpinner — Animated loading indicator.
 *
 * Use this while waiting for backend data to load.
 * For skeleton screens, use the Skeleton component from shadcn/ui.
 *
 * Usage:
 *   <LoadingSpinner />                        // default medium size
 *   <LoadingSpinner size="sm" label="Fetching" />
 *   <LoadingSpinner size="lg" />               // large spinner
 */

type SpinnerSize = "sm" | "md" | "lg";

interface LoadingSpinnerProps {
  size?: SpinnerSize;
  label?: string; // Screen-reader text (also shown visually if provided)
  className?: string;
}

// Maps size names to actual pixel values
const SIZE_CLASSES: Record<SpinnerSize, string> = {
  sm: "h-4 w-4 border-2",
  md: "h-8 w-8 border-2",
  lg: "h-12 w-12 border-[3px]",
};

export function LoadingSpinner({
  size = "md",
  label,
  className = "",
}: LoadingSpinnerProps) {
  return (
    // Wrapper centers the spinner and label vertically
    <div
      className={`flex flex-col items-center justify-center gap-3 ${className}`}
      aria-live="polite"
    >
      {/* The spinning ring — uses border trick for the animation */}
      <div
        className={`rounded-full border-primary/20 border-t-primary animate-spin ${
          SIZE_CLASSES[size]
        }`}
        aria-hidden="true" // The visual spinner is decorative; label carries meaning
      />

      {/* Optional text label shown below the spinner */}
      {label && <span className="text-sm text-muted-foreground">{label}</span>}

      {/* Hidden text for screen readers when no visible label */}
      {!label && <span className="sr-only">Loading…</span>}
    </div>
  );
}
