"use client";

import { useState } from "react";
import { Plus, LayoutTemplate } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TemplateCard } from "./template-card";
import { CreateTemplateDialog } from "./create-template-dialog";
import { UseTemplateDialog } from "./use-template-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import type { BoardTemplate } from "@/types/database.types";

interface TemplateGalleryProps {
  templates: BoardTemplate[];
  workspaceId: string;
  canManage: boolean;
  onTemplateUsed: (boardId: string) => void;
  onRefresh: () => void;
}

export function TemplateGallery({
  templates,
  workspaceId,
  canManage,
  onTemplateUsed,
  onRefresh,
}: TemplateGalleryProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [useTemplateOpen, setUseTemplateOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<BoardTemplate | null>(null);

  const handleUseTemplate = (template: BoardTemplate) => {
    setSelectedTemplate(template);
    setUseTemplateOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Templates</h2>
          <p className="text-muted-foreground text-sm">
            Create boards quickly using pre-built templates
          </p>
        </div>
        {canManage && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Create Template
          </Button>
        )}
      </div>

      {templates.length === 0 ? (
        <EmptyState
          icon={<LayoutTemplate />}
          title="No templates yet"
          description={
            canManage
              ? "Create your first template to help your team spin up boards quickly."
              : "No templates have been created for this workspace yet."
          }
          learnHref="/learn/templates.gallery"
          action={
            canManage
              ? {
                  label: "Create Template",
                  onClick: () => setCreateOpen(true),
                }
              : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((template) => (
            <TemplateCard
              key={template.id}
              template={template}
              canManage={canManage}
              onUse={() => handleUseTemplate(template)}
              onDeleted={onRefresh}
            />
          ))}
        </div>
      )}

      <CreateTemplateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        workspaceId={workspaceId}
        onCreated={onRefresh}
      />

      {selectedTemplate && (
        <UseTemplateDialog
          open={useTemplateOpen}
          onOpenChange={setUseTemplateOpen}
          template={selectedTemplate}
          workspaceId={workspaceId}
          onCreated={onTemplateUsed}
        />
      )}
    </div>
  );
}

