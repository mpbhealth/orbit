"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { RichEditor } from "@/components/composer/rich-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveWorkDocAction } from "@/lib/actions/docs";
import { toast } from "@/lib/hooks/use-toast";
import type { WorkDoc } from "@/types/database.types";

export function DocEditorClient({
  doc,
  canEdit,
}: {
  doc: WorkDoc;
  canEdit: boolean;
}) {
  const [title, setTitle] = useState(doc.title);
  const [content, setContent] = useState(doc.content);
  const [version, setVersion] = useState(doc.version);
  const [pending, setPending] = useState(false);

  const save = async () => {
    setPending(true);
    const result = await saveWorkDocAction({
      docId: doc.id,
      title,
      content,
      expectedVersion: version,
    });
    setPending(false);
    if (!result.success || !result.data) {
      toast({
        title: result.error || "Could not save doc",
        variant: "destructive",
      });
      return;
    }
    setVersion(result.data.version);
    toast({ title: "Doc saved" });
  };

  return (
    <LearnSpot id="docs.editor" className="block space-y-4 max-w-3xl">
    <div className="space-y-4 max-w-3xl">
      <Input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        disabled={!canEdit}
        className="h-11 text-lg font-semibold"
        aria-label="Doc title"
      />
      <RichEditor
        valueHtml={content}
        placeholder="Write the doc…"
        disabled={!canEdit}
        minHeightClass="min-h-[360px]"
        onChange={(html) => setContent(html)}
      />
      {canEdit ? (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">Version {version}</p>
          <Button type="button" onClick={() => void save()} disabled={pending}>
            {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Save
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">You can read this doc, but not edit it.</p>
      )}
    </div>
    </LearnSpot>
  );
}
