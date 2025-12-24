import { TableLoadingSkeleton } from "@/components/shared/loading-skeletons";

/**
 * Loading state for Board detail page
 * Displayed while board items are being fetched
 */
export default function BoardLoading() {
  return (
    <div className="flex flex-col h-full">
      {/* Header Skeleton */}
      <div className="border-b bg-card/50 px-6 py-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="h-4 w-24 bg-muted animate-pulse rounded" />
          <div className="h-4 w-4 bg-muted animate-pulse rounded" />
          <div className="h-4 w-32 bg-muted animate-pulse rounded" />
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-muted animate-pulse rounded-lg" />
            <div>
              <div className="h-6 w-40 bg-muted animate-pulse rounded mb-1" />
              <div className="h-4 w-24 bg-muted animate-pulse rounded" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-9 w-24 bg-muted animate-pulse rounded-lg" />
            <div className="h-9 w-9 bg-muted animate-pulse rounded-lg" />
          </div>
        </div>
      </div>
      
      {/* Table Skeleton */}
      <div className="flex-1 overflow-auto">
        <TableLoadingSkeleton rows={15} />
      </div>
    </div>
  );
}

