import { DashboardLoadingSkeleton } from "@/components/shared/loading-skeletons";

/**
 * Loading state for Dashboard page
 * Displayed while dashboard metrics are being fetched
 */
export default function DashboardLoading() {
  return <DashboardLoadingSkeleton />;
}

