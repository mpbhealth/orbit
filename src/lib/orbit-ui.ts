/**
 * Orbit Command Center UI Kit
 * Premium glassmorphic design tokens and utility classes
 * 
 * Color Identity: Cyan Primary + Violet Secondary
 */

export const orbitUI = {
  // === PANEL VARIANTS ===
  panel: {
    default: "orbit-panel",
    elevated: "orbit-panel-elevated",
    dock: "orbit-dock",
  },

  // === BUTTON VARIANTS ===
  button: {
    primary: "orbit-btn-primary px-4 py-2 font-medium",
    secondary: "orbit-btn-secondary px-4 py-2 font-medium",
    ghost: "orbit-btn-ghost px-4 py-2 font-medium",
    icon: "orbit-btn-ghost p-2",
    danger: "rounded-xl border text-rose-400 bg-rose-400/10 border-rose-400/20 hover:bg-rose-400/20 px-4 py-2 font-medium transition-all duration-200",
  },

  // === INPUT VARIANTS ===
  input: {
    default: "orbit-input px-4 py-2.5 w-full text-sm",
    search: "orbit-input pl-10 pr-4 py-2.5 w-full text-sm",
    large: "orbit-input px-4 py-3 w-full text-base",
  },

  // === BADGE VARIANTS ===
  badge: {
    default: "orbit-badge",
    cyan: "orbit-badge-cyan",
    violet: "orbit-badge-violet",
    emerald: "orbit-badge-emerald",
    amber: "orbit-badge-amber",
    rose: "orbit-badge-rose",
  },

  // === GRADIENTS ===
  gradient: {
    aurora: "orbit-aurora",
    dock: "orbit-dock-gradient",
    active: "orbit-active-glow",
    divider: "orbit-divider",
    animated: "orbit-gradient-animated",
  },

  // === GLOW EFFECTS ===
  glow: {
    cyan: "orbit-glow-cyan",
    violet: "orbit-glow-violet",
    emerald: "orbit-glow-emerald",
    amber: "orbit-glow-amber",
    rose: "orbit-glow-rose",
  },

  // === STATUS INDICATORS ===
  status: {
    online: "orbit-status-online",
    away: "orbit-status-away",
    busy: "orbit-status-busy",
  },

  // === ANIMATIONS ===
  animation: {
    pulse: "orbit-pulse",
    glowPulse: "orbit-glow-pulse",
    stagger: "orbit-stagger",
    lift: "orbit-lift",
  },

  // === TAB VARIANTS ===
  tab: {
    default: "orbit-tab",
    active: "orbit-tab orbit-tab-active",
  },

  // === FOCUS STATES ===
  focus: "orbit-focus-ring",

  // === SCROLLBAR ===
  scrollbar: "orbit-scrollbar",

  // === NOISE TEXTURE ===
  noise: "orbit-noise",
} as const;

// === COLOR TOKENS ===
export const orbitColors = {
  // Primary: Cyan
  primary: {
    50: "#ecfeff",
    100: "#cffafe",
    200: "#a5f3fc",
    300: "#67e8f9",
    400: "#22d3ee",
    500: "#06b6d4",
    600: "#0891b2",
    700: "#0e7490",
    800: "#155e75",
    900: "#164e63",
    950: "#083344",
  },
  // Secondary: Violet
  secondary: {
    50: "#f5f3ff",
    100: "#ede9fe",
    200: "#ddd6fe",
    300: "#c4b5fd",
    400: "#a78bfa",
    500: "#8b5cf6",
    600: "#7c3aed",
    700: "#6d28d9",
    800: "#5b21b6",
    900: "#4c1d95",
    950: "#2e1065",
  },
  // Status colors
  success: "#34d399",
  warning: "#fbbf24",
  danger: "#fb7185",
  info: "#22d3ee",
} as const;

// === SHADOW TOKENS ===
export const orbitShadows = {
  sm: "0 4px 12px rgba(0, 0, 0, 0.15)",
  md: "0 8px 30px rgba(0, 0, 0, 0.25)",
  lg: "0 12px 40px rgba(0, 0, 0, 0.35)",
  xl: "0 20px 60px rgba(0, 0, 0, 0.45)",
  dock: "0 20px 80px rgba(0, 0, 0, 0.65)",
  glowCyan: "0 0 0 1px rgba(255, 255, 255, 0.06), 0 10px 40px rgba(34, 211, 238, 0.12)",
  glowViolet: "0 0 0 1px rgba(255, 255, 255, 0.06), 0 10px 40px rgba(167, 139, 250, 0.12)",
  glowEmerald: "0 0 0 1px rgba(255, 255, 255, 0.06), 0 10px 40px rgba(52, 211, 153, 0.12)",
} as const;

// === RADIUS TOKENS ===
export const orbitRadius = {
  sm: "0.5rem",    // 8px
  md: "0.75rem",   // 12px
  lg: "1rem",      // 16px - panels, cards
  xl: "1.25rem",   // 20px - buttons, inputs
  "2xl": "1.5rem", // 24px - large panels
  "3xl": "2rem",   // 32px - dock, modals
  full: "9999px",  // pills, badges
} as const;

// === CHART COLORS (for dashboards) ===
export const orbitChartColors = {
  // Primary data series
  primary: ["#22d3ee", "#67e8f9", "#a5f3fc", "#cffafe"],
  // Secondary data series
  secondary: ["#a78bfa", "#c4b5fd", "#ddd6fe", "#ede9fe"],
  // Status-based
  status: {
    done: "#34d399",
    inProgress: "#22d3ee",
    review: "#a78bfa",
    todo: "#64748b",
    blocked: "#fb7185",
    overdue: "#f87171",
  },
  // Gradient pairs for area charts
  gradients: {
    cyan: { from: "rgba(34, 211, 238, 0.3)", to: "rgba(34, 211, 238, 0)" },
    violet: { from: "rgba(167, 139, 250, 0.3)", to: "rgba(167, 139, 250, 0)" },
    emerald: { from: "rgba(52, 211, 153, 0.3)", to: "rgba(52, 211, 153, 0)" },
  },
} as const;

// === NOTIFICATION SEVERITY ===
export const orbitSeverity = {
  info: {
    bg: "bg-cyan-400/10",
    border: "border-cyan-400/20",
    text: "text-cyan-400",
    icon: "text-cyan-400",
  },
  success: {
    bg: "bg-emerald-400/10",
    border: "border-emerald-400/20",
    text: "text-emerald-400",
    icon: "text-emerald-400",
  },
  warning: {
    bg: "bg-amber-400/10",
    border: "border-amber-400/20",
    text: "text-amber-400",
    icon: "text-amber-400",
  },
  error: {
    bg: "bg-rose-400/10",
    border: "border-rose-400/20",
    text: "text-rose-400",
    icon: "text-rose-400",
  },
} as const;

export type OrbitSeverity = keyof typeof orbitSeverity;

