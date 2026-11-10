import type { Metadata } from "next";
import localFont from "next/font/local";

const satoshi = localFont({
  src: [
    { path: "./fonts/satoshi-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/satoshi-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-satoshi",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ARYX Orbit — The project workspace for operators",
  description:
    "Station, boards, inbox, calendar, and automations in one workspace. ARYX Orbit is the command surface for the work that ships, on the same sign-in as the rest of ARYX.",
};

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={satoshi.variable}>{children}</div>;
}
