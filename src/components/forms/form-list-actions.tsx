"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Edit2, Trash2, ToggleLeft, ToggleRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/hooks/use-toast";
import { deleteFormAction, setFormEnabledAction } from "@/lib/actions/forms";
import { boardFormEditPath, publicFormPath } from "@/lib/nav";

interface FormListActionsProps {
  workspaceId: string;
  boardId: string;
  formId: string;
  slug: string;
  isEnabled: boolean;
}

export function FormListActions({
  workspaceId,
  boardId,
  formId,
  slug,
  isEnabled,
}: FormListActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const handleToggle = async () => {
    setBusy(true);
    const result = await setFormEnabledAction(formId, boardId, !isEnabled);
    setBusy(false);
    if (!result.success) {
      toast({ title: "Could not update form", description: result.error, variant: "destructive" });
      return;
    }
    router.refresh();
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this form? The public link will stop working.")) {
      return;
    }
    setBusy(true);
    const result = await deleteFormAction(formId, boardId);
    setBusy(false);
    if (!result.success) {
      toast({ title: "Could not delete form", description: result.error, variant: "destructive" });
      return;
    }
    router.refresh();
  };

  return (
    <div className="flex items-center gap-1">
      <Link href={publicFormPath(slug)} target="_blank">
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Open public form">
          <Eye className="h-4 w-4" />
        </Button>
      </Link>
      <Link href={boardFormEditPath(workspaceId, boardId, formId)}>
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Edit form">
          <Edit2 className="h-4 w-4" />
        </Button>
      </Link>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        disabled={busy}
        onClick={() => void handleToggle()}
        aria-label={isEnabled ? "Disable form" : "Enable form"}
      >
        {isEnabled ? <ToggleRight className="h-4 w-4" /> : <ToggleLeft className="h-4 w-4" />}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 text-destructive"
        disabled={busy}
        onClick={() => void handleDelete()}
        aria-label="Delete form"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}
