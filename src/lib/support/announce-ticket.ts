"use client";

import { toast } from "@/lib/hooks/use-toast";
import type { SupportSyncResult } from "./constants";

export function announceSupportTicket(result?: SupportSyncResult | null) {
  if (!result) return;

  if (result.status === "opened") {
    const number =
      result.ticket.ticket_number != null ? `#${result.ticket.ticket_number}` : "";
    toast({
      title: number ? `Opened Support ticket ${number}` : "Opened an ARYX Support ticket",
      description: "The Support ticket column has the link.",
    });
    return;
  }

  if (result.status === "failed") {
    toast({
      title: "Could not open a Support ticket",
      description: result.reason,
      variant: "destructive",
    });
    return;
  }

  if (result.status === "skipped" && result.reason === "no_email") {
    toast({
      title: "Could not open a Support ticket",
      description: "The requester needs an email on their Orbit account.",
      variant: "destructive",
    });
  }

  if (result.status === "skipped" && result.reason === "not_configured") {
    toast({
      title: "Support intake is not configured",
      description: "The row was assigned, but no ticket was sent.",
      variant: "destructive",
    });
  }
}
