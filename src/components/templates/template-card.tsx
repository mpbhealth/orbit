"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LayoutTemplate, MoreVertical, Pencil, Trash2, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { createTemplateAction, deleteTemplateAction } from "@/lib/actions/templates";
import { toast } from "@/lib/hooks/use-toast";
import { parseTemplateJson } from "@/lib/utils/templates";
import { formatDate } from "@/lib/utils/dates";
import { workspacePath } from "@/lib/nav";
import type { BoardTemplate } from "@/types/database.types";

interface TemplateCardProps {
  template: BoardTemplate;
  canManage: boolean;
  onUse: () => void;
  onDeleted: () => void;
}

export function TemplateCard({
  template,
  canManage,
  onUse,
  onDeleted,
}: TemplateCardProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  
  const templateJson = parseTemplateJson(template.template_json);

  const handleDuplicate = async () => {
    setIsDuplicating(true);
    const result = await createTemplateAction(
      template.workspace_id,
      `${template.name} copy`,
      template.description ?? undefined,
      templateJson
    );
    setIsDuplicating(false);
    if (!result.success) {
      toast({
        title: "Could not duplicate template",
        description: result.error,
        variant: "destructive",
      });
      return;
    }
    onDeleted();
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(
      `Are you sure you want to delete the "${template.name}" template? This action cannot be undone.`
    );
    if (!confirmed) return;

    setIsDeleting(true);
    const result = await deleteTemplateAction(template.id);
    if (result.success) {
      onDeleted();
    }
    setIsDeleting(false);
  };

  return (
    <Card className="group hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <LayoutTemplate className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-base">{template.name}</CardTitle>
              <CardDescription className="text-xs">
                Created {formatDate(template.created_at)}
              </CardDescription>
            </div>
          </div>
          {canManage && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 opacity-0 group-hover:opacity-100"
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() =>
                    router.push(
                      workspacePath(template.workspace_id, `templates/${template.id}/edit`)
                    )
                  }
                >
                  <Pencil className="h-4 w-4 mr-2" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => void handleDuplicate()}
                  disabled={isDuplicating}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Duplicate
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </CardHeader>
      <CardContent className="pb-3">
        {template.description && (
          <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
            {template.description}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary" className="text-xs">
            {templateJson.groups.length} groups
          </Badge>
          <Badge variant="secondary" className="text-xs">
            {templateJson.columns.length} columns
          </Badge>
          {templateJson.sampleItems && templateJson.sampleItems.length > 0 && (
            <Badge variant="secondary" className="text-xs">
              {templateJson.sampleItems.length} sample items
            </Badge>
          )}
        </div>
      </CardContent>
      <CardFooter>
        <Button onClick={onUse} className="w-full">
          Use Template
        </Button>
      </CardFooter>
    </Card>
  );
}

