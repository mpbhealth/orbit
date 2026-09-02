import { notFound } from "next/navigation";
import Link from "next/link";
import { Plus, ExternalLink, Eye, Edit2, Trash2, ToggleLeft, ToggleRight } from "lucide-react";
import { getBoardWithDetails } from "@/lib/db/boards";
import { getBoardForms } from "@/lib/db/forms";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canEditItems } from "@/lib/utils/permissions";

interface FormsPageProps {
  params: Promise<{ workspaceId: string; boardId: string }>;
}

export default async function FormsPage(props: FormsPageProps) {
  const params = await props.params;
  const { workspaceId, boardId } = params;

  const [workspace, board, forms] = await Promise.all([
    getWorkspaceWithRole(workspaceId),
    getBoardWithDetails(boardId),
    getBoardForms(boardId),
  ]);

  if (!workspace || !board) {
    notFound();
  }

  const canEdit = canEditItems(workspace.role);

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: board.name, href: `/workspaces/${workspaceId}/boards/${boardId}` },
          { label: "Forms" },
        ]}
      />

      <div className="flex-1 p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Public Forms</h2>
              <p className="text-sm text-muted-foreground">
                Create intake forms that allow external users to submit items to this board.
              </p>
            </div>
            {canEdit && (
              <Link href={`/workspaces/${workspaceId}/boards/${boardId}/forms/new`}>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Form
                </Button>
              </Link>
            )}
          </div>

          {/* Forms list */}
          <div className="grid gap-4">
            {forms.map((form) => (
              <Card key={form.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CardTitle className="text-base">{form.name}</CardTitle>
                      <Badge variant={form.is_enabled ? "default" : "secondary"}>
                        {form.is_enabled ? "Active" : "Disabled"}
                      </Badge>
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1">
                        <Link href={`/forms/${form.slug}`} target="_blank">
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </Link>
                        <Link href={`/workspaces/${workspaceId}/boards/${boardId}/forms/${form.id}/edit`}>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <Edit2 className="h-4 w-4" />
                          </Button>
                        </Link>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span>{form.submission_count} submissions</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <ExternalLink className="h-3 w-3" />
                      /forms/{form.slug}
                    </span>
                  </div>
                  {form.description && (
                    <p className="text-sm text-muted-foreground mt-2">
                      {form.description}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}

            {forms.length === 0 && (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-muted-foreground mb-4">
                    No forms created yet.
                  </p>
                  {canEdit && (
                    <Link href={`/workspaces/${workspaceId}/boards/${boardId}/forms/new`}>
                      <Button>
                        <Plus className="h-4 w-4 mr-2" />
                        Create Your First Form
                      </Button>
                    </Link>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

