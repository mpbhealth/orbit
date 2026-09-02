import Link from "next/link";
import { notFound } from "next/navigation";
import { Eye, Lock, Users } from "lucide-react";
import { Header } from "@/components/layout/header";
import { listWorkspaceViewsAction } from "@/lib/actions/views";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { boardDisplayPath, parseViewConfig } from "@/lib/db/views";
import { EmptyState } from "@/components/shared/empty-state";

// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

interface SavedViewsPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function SavedViewsPage(props: SavedViewsPageProps) {
  const params = await props.params;
  const { workspaceId } = params;
  const workspace = await getWorkspaceWithRole(workspaceId);

  if (!workspace) {
    notFound();
  }

  const views = await listWorkspaceViewsAction(workspaceId);

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Saved Views" },
        ]}
      />
      <div className="flex-1 overflow-auto p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Saved Views</h1>
          <p className="text-muted-foreground">
            Filters and layouts you and your team saved on boards.
          </p>
        </div>

        {views.length === 0 ? (
          <EmptyState
            icon={<Eye />}
            title="No saved views yet"
            description="Open a board, set filters or sorts, then choose Save Current View."
          />
        ) : (
          <div className="space-y-2 max-w-3xl">
            {views.map((view) => {
              const config = parseViewConfig(view.config);
              const display = config.display || "table";
              const href = `${boardDisplayPath(workspaceId, view.board_id, display)}?view=${view.id}`;
              return (
                <Link
                  key={view.id}
                  href={href}
                  className="flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Eye className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span className="font-medium truncate">{view.name}</span>
                      {view.visibility === "private" ? (
                        <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                      ) : (
                        <Users className="h-3.5 w-3.5 text-muted-foreground" />
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground truncate">
                      {view.board_name} · {display}
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0">Open</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
