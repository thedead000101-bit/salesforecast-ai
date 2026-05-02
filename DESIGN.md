# Design Brief

## Direction

Sales Prediction Analytics — Professional data-dense dashboard for AI-powered revenue forecasting and business intelligence.

## Tone

Refined, focused, tech-forward. Every visual element serves data clarity; no decoration for its own sake. Minimal but present elevation.

## Differentiation

Alert badges with animated status indicators; data cards with subtle grid patterns; consistent chart-color accent zones; sidebar + header structure optimized for scan-ability.

## Color Palette

| Token      | OKLCH            | Role                              |
| ---------- | ---------------- | --------------------------------- |
| background | 0.145 0.01 240   | Deep blue-black, primary surface  |
| foreground | 0.95 0.01 240    | Cool white, text                  |
| card       | 0.18 0.012 240   | Slightly elevated card background |
| primary    | 0.55 0.18 240    | Bright blue, CTAs & active states |
| accent     | 0.68 0.16 70     | Warm gold, alerts & highlights    |
| muted      | 0.22 0.012 240   | Secondary background surfaces     |
| destructive| 0.55 0.22 25     | Coral red, error/critical alerts  |

## Typography

- Display: Space Grotesk — Headlines, section titles, data labels
- Body: DM Sans — Paragraphs, UI labels, card content
- Mono: Geist Mono — Code, timestamps, numeric data
- Scale: h1 `text-3xl md:text-4xl font-bold tracking-tight`, h2 `text-2xl font-semibold`, label `text-xs font-semibold tracking-widest`, body `text-sm`

## Elevation & Depth

Minimal shadow hierarchy: cards use subtle `shadow-card` (1px offset), expanded elements use `shadow-elevated` (4px offset). Depth through layering, not decoration.

## Structural Zones

| Zone            | Background        | Border      | Notes                                       |
| --------------- | ----------------- | ----------- | ------------------------------------------- |
| Sidebar         | `bg-sidebar`      | `border-sidebar-border` | Fixed left nav, primary color on active item |
| Header          | `bg-card`         | `border-b border-border` | Brand + upload button, neutral surface       |
| Content Main    | `bg-background`   | —           | Alerts at top, cards below                  |
| Alert Banners   | `bg-accent/10`    | `border-l border-accent` | Warm gold accent left edge, compact spacing |
| Data Cards      | `bg-card`         | `border border-border` | Subtle elevation, `shadow-card`            |
| Section Divider | `bg-muted/30`     | —           | Faint background for rhythm                 |

## Spacing & Rhythm

Compact within cards (8px margins), spacious between sections (24px gaps). Sidebar width 280px fixed desktop, collapsible tablet. Grid-based 8px units. Alert banners stack at top with 12px gap.

## Component Patterns

- Buttons: Primary (blue background, white text), Secondary (muted background, white text). Hover darkens background 5–10% lightness.
- Cards: `border border-border rounded-lg bg-card shadow-card`, compact padding (16px). Chart cards larger (12px text).
- Badges: Rounded-full, compact padding (4px 12px). Status badges use chart-1 to chart-5 for severity/category.
- Alerts: Left border (4px) using accent or destructive, padding (12px 16px), rounded-md background fill.

## Motion

- Entrance: Alert banners fade-in + slide-down (200ms). Chart animations on data load (400ms).
- Hover: Button background transition (200ms). Cards lift slightly on hover, shadow deepens.
- Decorative: None. All motion serves functional feedback.

## Constraints

- Dark mode only (no light mode).
- Chart colors must use `--chart-1` through `--chart-5` exclusively; no other palette colors for data.
- Sidebar always visible on desktop (md+), collapsible on mobile.
- Alert max-height 120px with scroll if multiple; icons + text only (no illustrations).
- No animations > 500ms; no bouncing or elastic easing.

## Signature Detail

Alert status indicators pulse gently on critical alerts (using `--destructive`); muted gold accents throughout create hierarchy without distraction. Charts inherit theme colors; no hard-coded color values. Data density prioritized through compact card layouts and left-aligned typography.
