"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TemplateGallery } from "@/components/templates/template-gallery";
import type { BoardTemplate } from "@/types/database.types";

interface TemplateGalleryClientProps {
  initialTemplates: BoardTemplate[];
  workspaceId: string;
  canManage: boolean;
}

export function TemplateGalleryClient({
  initialTemplates,
  workspaceId,
  canManage,
}: TemplateGalleryClientProps) {
  const router = useRouter();
  const [templates, setTemplates] = useState(initialTemplates);

  const handleRefresh = () => {
    router.refresh();
  };

  const handleTemplateUsed = (boardId: string) => {
    router.push(`/workspaces/${workspaceId}/boards/${boardId}`);
  };

  return (
    <TemplateGallery
      templates={templates}
      workspaceId={workspaceId}
      canManage={canManage}
      onTemplateUsed={handleTemplateUsed}
      onRefresh={handleRefresh}
    />
  );
}

