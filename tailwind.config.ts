import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        aryx: {
          burnt: "#FF5A1F",
          orange: "#FF7A00",
          solar: "#FFC300",
          ink: "#0B0B0D",
          charcoal: "#0D0D0D",
          graphite: "#1A1A1A",
          mute: "#A1A1AA",
        },
        // Orbit brand colors remapped to ARYX orange / solar
        orbit: {
          cyan: {
            50: "#FFF4ED",
            100: "#FFE6D5",
            200: "#FECDAA",
            300: "#FDB07F",
            400: "#FC8D54",
            500: "#FF7A00",
            600: "#FF5A1F",
            700: "#C7440F",
            800: "#9E370B",
            900: "#6B2305",
            950: "#3E1304",
          },
          violet: {
            50: "#FFF8E1",
            100: "#FFECB3",
            200: "#FFE082",
            300: "#FFD54F",
            400: "#FFCA28",
            500: "#FFC300",
            600: "#FFB300",
            700: "#FFA000",
            800: "#FF8F00",
            900: "#FF6F00",
            950: "#E65100",
          },
          // Surface colors (slate-based)
          surface: {
            50: "#f8fafc",
            100: "#f1f5f9",
            200: "#e2e8f0",
            300: "#cbd5e1",
            400: "#94a3b8",
            500: "#64748b",
            600: "#475569",
            700: "#334155",
            800: "#1e293b",
            900: "#0f172a",
            950: "#020617",
          },
        },
        // Status colors for boards
        status: {
          todo: "#6b7280",
          "in-progress": "#f59e0b",
          review: "#8b5cf6",
          done: "#10b981",
          blocked: "#ef4444",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        "2xl": "1rem",
        "3xl": "1.5rem",
        "4xl": "2rem",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-inter-tight)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        // Orbit premium shadows
        "orbit-sm": "0 4px 12px rgba(0, 0, 0, 0.15)",
        "orbit-md": "0 8px 30px rgba(0, 0, 0, 0.25)",
        "orbit-lg": "0 12px 40px rgba(0, 0, 0, 0.35)",
        "orbit-xl": "0 20px 60px rgba(0, 0, 0, 0.45)",
        "orbit-dock": "0 20px 80px rgba(0, 0, 0, 0.65)",
        // Glow shadows
        "orbit-glow-cyan": "0 0 0 1px rgba(255, 255, 255, 0.06), 0 10px 40px rgba(255, 90, 31, 0.12)",
        "orbit-glow-violet": "0 0 0 1px rgba(255, 255, 255, 0.06), 0 10px 40px rgba(255, 195, 0, 0.12)",
        "orbit-glow-emerald": "0 0 0 1px rgba(255, 255, 255, 0.06), 0 10px 40px rgba(52, 211, 153, 0.12)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "slide-in-right": {
          from: { transform: "translateX(100%)" },
          to: { transform: "translateX(0)" },
        },
        "slide-out-right": {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(100%)" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "fade-out": {
          from: { opacity: "1" },
          to: { opacity: "0" },
        },
        "slide-up": {
          from: { transform: "translateY(10px)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
        "slide-down": {
          from: { transform: "translateY(-10px)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
        "scale-in": {
          from: { transform: "scale(0.95)", opacity: "0" },
          to: { transform: "scale(1)", opacity: "1" },
        },
        "glow-pulse": {
          "0%, 100%": { boxShadow: "0 0 8px rgba(255, 90, 31, 0.4)" },
          "50%": { boxShadow: "0 0 20px rgba(255, 90, 31, 0.6)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "slide-in-right": "slide-in-right 0.3s ease-out",
        "slide-out-right": "slide-out-right 0.3s ease-out",
        "fade-in": "fade-in 0.2s ease-out",
        "fade-out": "fade-out 0.2s ease-out",
        "slide-up": "slide-up 0.3s ease-out",
        "slide-down": "slide-down 0.3s ease-out",
        "scale-in": "scale-in 0.2s ease-out",
        "glow-pulse": "glow-pulse 2s ease-in-out infinite",
        shimmer: "shimmer 2s linear infinite",
      },
      backgroundImage: {
        // Orbit gradients as background utilities
        "orbit-aurora": "linear-gradient(135deg, rgba(255, 90, 31, 0.20) 0%, rgb(11, 11, 13) 50%, rgba(255, 195, 0, 0.15) 100%)",
        "orbit-dock": "linear-gradient(90deg, rgba(255, 90, 31, 0.15) 0%, rgba(26, 26, 26, 0.40) 50%, rgba(255, 195, 0, 0.15) 100%)",
        "orbit-active": "linear-gradient(180deg, rgba(255, 90, 31, 0.15) 0%, rgba(255, 195, 0, 0.10) 100%)",
        "orbit-divider": "linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.10) 50%, transparent 100%)",
        "orbit-shimmer": "linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.1) 50%, transparent 100%)",
      },
      backdropBlur: {
        xs: "2px",
        "2xl": "40px",
        "3xl": "64px",
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;
