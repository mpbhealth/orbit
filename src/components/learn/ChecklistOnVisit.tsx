"use client";

import { useEffect } from "react";
import { useHelpOptional } from "@/providers/help-provider";

export function ChecklistOnVisit({ itemId }: { itemId: string }) {
  const help = useHelpOptional();

  useEffect(() => {
    if (help && !help.state.checklist[itemId]) {
      void help.updateChecklist(itemId, true);
    }
  }, [help, itemId]);

  return null;
}
