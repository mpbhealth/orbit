import { CalendarLoadingSkeleton } from "@/components/shared/loading-skeletons";

/**
 * Loading state for Calendar page
 * Displayed while calendar data is being fetched
 */
export default function CalendarLoading() {
  return <CalendarLoadingSkeleton />;
}

