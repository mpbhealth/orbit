"use client";

import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { listItemMailLinks } from "@/lib/actions/mail";

export function ItemMailLinks({
  workspaceId,
  itemId,
}: {
  workspaceId: string;
  itemId: string;
}) {
  const [links, setLinks] = useState<
    { id: string; mail_messages?: { subject?: string | null; snippet?: string | null } | null }[]
  >([]);

  useEffect(() => {
    void listItemMailLinks(workspaceId, itemId).then((rows) => {
      setLinks(rows as typeof links);
    });
  }, [workspaceId, itemId]);

  if (!links.length) return null;

  return (
    <div className="mt-4 rounded-lg border p-3">
      <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase text-muted-foreground">
        <Mail className="h-3.5 w-3.5" />
        Linked mail
      </div>
      <ul className="space-y-1 text-sm">
        {links.map((link) => (
          <li key={link.id} className="truncate">
            {link.mail_messages?.subject || link.mail_messages?.snippet || "Email"}
          </li>
        ))}
      </ul>
    </div>
  );
}
