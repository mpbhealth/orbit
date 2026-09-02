import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ARYX Orbit Project Management",
  description:
    "Project management for operators — Station, boards, automations, and realtime collaboration. Part of the ARYX ecosystem.",
};

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
