"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { searchWorkspaceWork } from "@/lib/actions/inbox";

type Hit = { id: string; label: string; description?: string };

export function WorkPicker({
  workspaceId,
  kind,
  value,
  onChange,
}: {
  workspaceId: string;
  kind: "item" | "board";
  value: { id: string; label: string } | null;
  onChange: (next: { id: string; label: string } | null) => void;
}) {
  const [query, setQuery] = useState(value?.label || "");
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setQuery(value?.label || "");
  }, [kind, value?.label]);

  useEffect(() => {
    const next = query.trim();
    if (next.length < 2) {
      setHits([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void searchWorkspaceWork(workspaceId, next, kind).then(setHits);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [kind, query, workspaceId]);

  return (
    <div className="relative flex-1">
      <Input
        placeholder={kind === "board" ? "Search a board" : "Search a task"}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          if (value) onChange(null);
        }}
        onFocus={() => setOpen(true)}
        aria-label={kind === "board" ? "Search board" : "Search task"}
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

export function ItemPicker({
  workspaceId,
  value,
  onChange,
}: {
  workspaceId: string;
  value: { id: string; label: string } | null;
  onChange: (next: { id: string; label: string } | null) => void;
}) {
  return (
    <WorkPicker workspaceId={workspaceId} kind="item" value={value} onChange={onChange} />
  );
}
