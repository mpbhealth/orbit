import { Rocket } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface ComingSoonProps {
  title: string;
  description: string;
  className?: string;
}

/**
 * Coming Soon placeholder component for Phase 2 features
 */
export function ComingSoon({ title, description, className }: ComingSoonProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border bg-gradient-to-br from-muted/50 to-muted p-12 text-center",
        className
      )}
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
        <Rocket className="h-8 w-8 text-primary" />
      </div>
      <h2 className="mt-6 text-2xl font-bold tracking-tight">{title}</h2>
      <p className="mt-3 max-w-md text-muted-foreground">{description}</p>
      <div className="mt-6 inline-flex items-center rounded-full border bg-background px-4 py-2 text-sm font-medium">
        <span className="mr-2 h-2 w-2 animate-pulse rounded-full bg-amber-500" />
        Coming in Phase 2
      </div>
    </div>
  );
}

