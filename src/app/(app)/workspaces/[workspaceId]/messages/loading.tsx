import { MessagesLoadingSkeleton } from "@/components/shared/loading-skeletons";

/**
 * Loading state for Messages page
 * Displayed while channels and messages are being fetched
 */
export default function MessagesLoading() {
  return <MessagesLoadingSkeleton />;
}

