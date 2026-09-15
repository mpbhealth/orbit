"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { createWorkDocAction } from "@/lib/actions/docs";
import { toast } from "@/lib/hooks/use-toast";
import { workDocPath } from "@/lib/nav";
import { formatRelativeTime } from "@/lib/utils/dates";
import type { WorkDoc } from "@/types/database.types";

export function DocsListClient({
  workspaceId,
  docs,
}: {
  workspaceId: string;
  docs: WorkDoc[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const createDoc = async () => {
    setPending(true);
    const result = await createWorkDocAction(workspaceId);
    setPending(false);
    if (!result.success || !result.data) {
      toast({ title: result.error || "Could not create doc", variant: "destructive" });
      return;
    }
    router.push(workDocPath(workspaceId, result.data.id));
  };

  return (
    <LearnSpot id="docs.list" className="block space-y-4">
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" onClick={() => void createDoc()} disabled={pending}>
          {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
          New doc
        </Button>
      </div>

      {docs.length === 0 ? (
        <EmptyState
          icon={<FileText />}
          title="No Workdocs yet"
          description="Write shared notes for this workspace. Last save wins if two people edit at once. In monday.com this was Workdocs."
          action={{ label: "Create a doc", onClick: () => void createDoc() }}
          learnHref="/learn/docs.workspace"
        />
      ) : (
        <ul className="divide-y rounded-lg border">
          {docs.map((doc) => (
            <li key={doc.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-muted/50"
                onClick={() => router.push(workDocPath(workspaceId, doc.id))}
              >
                <span className="font-medium truncate">{doc.title || "Untitled"}</span>
                <span className="text-xs text-muted-foreground shrink-0">
                  Updated {formatRelativeTime(doc.updated_at)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
    </LearnSpot>
  );
}
