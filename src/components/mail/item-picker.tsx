"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { searchWorkspaceItems } from "@/lib/actions/inbox";

type Hit = { id: string; label: string; description?: string };

export function ItemPicker({
  workspaceId,
  value,
  onChange,
}: {
  workspaceId: string;
  value: { id: string; label: string } | null;
  onChange: (next: { id: string; label: string } | null) => void;
}) {
  const [query, setQuery] = useState(value?.label || "");
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const next = query.trim();
    if (next.length < 2) {
      setHits([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void searchWorkspaceItems(workspaceId, next).then(setHits);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query, workspaceId]);

  return (
    <div className="relative flex-1">
      <Input
        placeholder="Search a board item"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          if (value) onChange(null);
        }}
        onFocus={() => setOpen(true)}
        aria-label="Search board item"
      />
      {open && hits.length > 0 ? (
        <div className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border bg-popover shadow-md">
          {hits.map((hit) => (
            <button
              key={hit.id}
              type="button"
              className="block w-full px-3 py-2 text-left text-sm hover:bg-muted"
              onClick={() => {
                onChange({ id: hit.id, label: hit.label });
                setQuery(hit.label);
                setOpen(false);
              }}
            >
              <span className="font-medium">{hit.label}</span>
              {hit.description ? (
                <span className="ml-2 text-xs text-muted-foreground">{hit.description}</span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
