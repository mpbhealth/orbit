"use client";

import { useEffect } from "react";
import { useHelpOptional } from "@/providers/help-provider";

export function ChecklistOnVisit({ itemId }: { itemId: string }) {
  const help = useHelpOptional();
  const updateChecklist = help?.updateChecklist;
  const alreadyDone = Boolean(help?.state.checklist[itemId]);

  useEffect(() => {
    if (!updateChecklist || alreadyDone) return;
    void updateChecklist(itemId, true);
  }, [alreadyDone, itemId, updateChecklist]);

  return null;
}
