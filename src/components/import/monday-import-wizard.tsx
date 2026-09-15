"use client";

import { useState } from "react";
import Link from "next/link";
import { Upload, KeyRound, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { commitMondayImport, previewMondayImport } from "@/lib/actions/import-monday";
import type { MondayBoard, MondayPreview } from "@/lib/import/monday";
import { workspacePath } from "@/lib/nav";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { ChecklistOnVisit } from "@/components/learn/ChecklistOnVisit";

export function MondayImportWizard({
  workspaceId,
  canCommit,
}: {
  workspaceId: string;
  canCommit: boolean;
}) {
  const [token, setToken] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<(MondayPreview & { jobId: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reports, setReports] = useState<
    Array<{ boardName: string; created: boolean; skipped: boolean; itemsCreated: number; boardId: string | null }>
  >([]);

  const runPreview = async () => {
    setBusy(true);
    setError(null);
    setReports([]);
    const form = new FormData();
    if (file) form.set("file", file);
    if (token.trim()) form.set("token", token.trim());
    const result = await previewMondayImport(workspaceId, form);
    setBusy(false);
    if (!result.success || !result.data) {
      setError(result.error || "Could not preview import");
      return;
    }
    setPreview(result.data);
  };

  const runCommit = async () => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    const next = [];
    for (const board of preview.dump.boards as MondayBoard[]) {
      const result = await commitMondayImport(workspaceId, board, {
        token: token.trim() || undefined,
        jobId: preview.jobId,
      });
      if (!result.success || !result.data) {
        setError(result.error || `Could not import ${board.name}`);
        break;
      }
      next.push(result.data);
    }
    setReports(next);
    setBusy(false);
  };

  return (
    <div className="max-w-3xl space-y-8" data-testid="monday-import-page" data-tour="import-page">
      <ChecklistOnVisit itemId="import" />
      {!canCommit && (
        <p className="text-sm text-muted-foreground">
          Only workspace owners and admins can import Monday dumps.
        </p>
      )}

      <LearnSpot id="migrate.source" className="block">
      <section className="space-y-3 rounded-lg border p-4">
        <h2 className="font-semibold">1. Source</h2>
        <p className="text-sm text-muted-foreground">
          Upload a Monday Excel, CSV, or zip export. Or paste a one-time API token — it is never stored.
        </p>
        <label className="flex items-center gap-2 text-sm font-medium">
          <Upload className="h-4 w-4" />
          File dump
        </label>
        <Input
          type="file"
          accept=".csv,.xlsx,.xls,.zip"
          data-testid="monday-import-file"
          disabled={!canCommit || busy}
          onChange={(event) => setFile(event.target.files?.[0] || null)}
        />
        <label className="flex items-center gap-2 text-sm font-medium">
          <KeyRound className="h-4 w-4" />
          Optional Monday API token
        </label>
        <p className="text-xs text-muted-foreground">
          Paste a personal token from monday.com/developers. It is used for this request only and is
          never stored. Do not put it in chat or MCP config.
        </p>
        <Textarea
          value={token}
          onChange={(event) => setToken(event.target.value)}
          placeholder="Monday personal API token (request-scoped)"
          disabled={!canCommit || busy}
          className="min-h-20"
          data-testid="monday-import-token"
        />
        <Button type="button" onClick={() => void runPreview()} disabled={!canCommit || busy || (!file && !token.trim())}>
          {busy && !preview ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Preview receivers
        </Button>
      </section>
      </LearnSpot>

      {error && (
        <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
          <AlertTriangle className="h-4 w-4 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      {preview && (
        <LearnSpot id="migrate.preview" className="block">
        <section className="space-y-3 rounded-lg border p-4">
          <h2 className="font-semibold">2. Receiver map</h2>
          <p className="text-sm text-muted-foreground">
            {preview.stats.boards} boards, {preview.stats.items} items, {preview.stats.comments} updates,{" "}
            {preview.stats.files} files, {preview.stats.dependencies} dependencies, {preview.stats.timeEntries} time
            entries.
          </p>
          <div className="overflow-auto border rounded-md">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left p-2">Board</th>
                  <th className="text-left p-2">Monday field</th>
                  <th className="text-left p-2">Receiver</th>
                </tr>
              </thead>
              <tbody>
                {preview.receivers.map((row, index) => (
                  <tr key={`${row.boardExternalId}-${row.columnName}-${index}`} className="border-t">
                    <td className="p-2">{row.boardName}</td>
                    <td className="p-2">
                      {row.columnName}
                      <span className="text-muted-foreground"> ({row.mondayType})</span>
                    </td>
                    <td className="p-2">{row.receiver}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button
            type="button"
            data-testid="monday-import-commit"
            onClick={() => void runCommit()}
            disabled={!canCommit || busy}
          >
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Import boards
          </Button>
        </section>
        </LearnSpot>
      )}

      {reports.length > 0 && (
        <section className="space-y-3 rounded-lg border p-4" data-testid="monday-import-report">
          <h2 className="font-semibold flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            3. Report
          </h2>
          <ul className="space-y-2 text-sm">
            {reports.map((report) => (
              <li key={report.boardName} className="flex items-center justify-between gap-3">
                <span>
                  {report.boardName}: {report.skipped ? "skipped (already imported)" : `created ${report.itemsCreated} items`}
                </span>
                {report.boardId && (
                  <Link
                    className="text-primary hover:underline"
                    href={workspacePath(workspaceId, `boards/${report.boardId}`)}
                  >
                    Open board
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
