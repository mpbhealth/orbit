import { BoardsLoadingSkeleton } from "@/components/shared/loading-skeletons";

/**
 * Loading state for Boards page
 * Displayed while boards list is being fetched
 */
export default function BoardsLoading() {
  return <BoardsLoadingSkeleton />;
}

