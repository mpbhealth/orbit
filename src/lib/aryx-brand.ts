/**
 * ARYX brand tokens for Orbit.
 * Source: aryx-web/ARYX-brand-kit/brand.json
 */
export const ARYX_BRAND = {
  name: "ARYX™",
  chromeName: "ARYX Orbit",
  productName: "ARYX Orbit Project Management",
  productLine: "Orbit",
  copyright: "ARYX LLC",
  siteUrl: "https://orbit.aryx.pro",
  marketingUrl: "https://aryx.pro",
  colors: {
    brandOrange: "#FF7A00",
    solarYellow: "#FFC300",
    burntOrange: "#FF5A1F",
    ink: "#0B0B0D",
    charcoal: "#0D0D0D",
    graphite: "#1A1A1A",
    mute: "#A1A1AA",
    softWhite: "#F5F5F5",
  },
  gradients: {
    brandHorizontal: "linear-gradient(90deg, #FF5A1F 0%, #FF7A00 50%, #FFC300 100%)",
    logoText: "linear-gradient(135deg, #FF5A1F 0%, #FF7A00 52%, #FFC300 100%)",
    cta: "linear-gradient(135deg, #FF5A1F 0%, #FF7A00 52%, #FFC300 100%)",
  },
  fonts: {
    display: "Satoshi, 'Inter Tight', system-ui, sans-serif",
    body: "Inter, system-ui, sans-serif",
    mono: "'JetBrains Mono', ui-monospace, monospace",
  },
  logo: {
    wordmark: "ARYX",
    trademark: "™",
    markSrc: "/brand/aryx-mark.png",
    lockupDarkSrc: "/brand/aryx-logo.png",
    lockupLightSrc: "/brand/aryx-logo-light.png",
  },
  legal: {
    privacy: "https://aryx.pro/legal/privacy",
    terms: "https://aryx.pro/legal/terms",
    contact: "https://aryx.pro/contact",
  },
  ecosystem: [
    { name: "ARYX Accounts", href: "https://aryx.pro/accounts", desc: "One login for every ARYX app" },
    { name: "ARYX CRM", href: "https://crm.aryx.pro", desc: "Pipeline, advisors, and commissions" },
    { name: "ARYX EnrollFlow", href: "https://aryx.pro/enrollflow", desc: "Enrollment, premium, and the member" },
    { name: "ARYX AdvisorIQ", href: "https://aryx.pro/products/advisor-iq", desc: "Trees, commissions, and scorecards" },
  ],
} as const;

export type AryxBrand = typeof ARYX_BRAND;
