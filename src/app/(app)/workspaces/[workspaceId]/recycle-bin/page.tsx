import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Header } from "@/components/layout/header";
import { EmptyState } from "@/components/shared/empty-state";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { getDeletedBoards } from "@/lib/db/boards";
import { RecycleBinList } from "@/components/boards/recycle-bin-list";
import { canEditBoardSettings, canManageWorkspace } from "@/lib/utils/permissions";
import { createClient } from "@/lib/supabase/server";

// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

interface RecycleBinPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function RecycleBinPage(props: RecycleBinPageProps) {
  const params = await props.params;
  const { workspaceId } = params;
  const workspace = await getWorkspaceWithRole(workspaceId);

  if (!workspace) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const deleted = await getDeletedBoards(workspaceId);
  const visible = deleted.filter((board) =>
    canEditBoardSettings(workspace.role, board.created_by, user?.id)
  );

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Recycle bin" },
        ]}
      />
      <div className="flex-1 overflow-auto p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Recycle bin</h1>
          <p className="text-muted-foreground">
            Restore boards or delete them permanently. Soft-deleted items stay here until you purge them.
          </p>
        </div>
        {visible.length === 0 ? (
          <EmptyState
            icon={<Trash2 />}
            title="Recycle bin is empty"
            description="Deleted boards will appear here so you can restore them."
          />
        ) : (
          <RecycleBinList
            boards={visible}
            canPurge={canManageWorkspace(workspace.role)}
          />
        )}
      </div>
    </div>
  );
}
