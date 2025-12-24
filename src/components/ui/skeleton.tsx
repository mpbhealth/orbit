import { cn } from "@/lib/utils/cn";

/**
 * Skeleton component for loading states
 * Used to show placeholder content while data is loading
 */
function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-muted", className)}
      {...props}
    />
  );
}

export { Skeleton };

