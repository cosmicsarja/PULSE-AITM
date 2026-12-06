import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Download, FileJson, LoaderCircle, Upload } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth-context";
import { invokeAdminErp } from "@/lib/erp-queries";
import type {
  EventRow,
  NoticeRow,
  StudentWithDetails,
  TimetableSlotWithDetails,
} from "@/lib/erp-types";
import {
  downloadSampleJson,
  SAMPLE_JSON_TEMPLATES,
  validateJsonUploadRows,
  type JsonPreviewRow,
  type JsonUploadKind,
} from "@/lib/json-templates";
import { cn } from "@/lib/utils";

interface JsonUploaderProps {
  kind: JsonUploadKind;
  onKindChange?: (next: JsonUploadKind) => void;
  showKindTabs?: boolean;
  existingStudents?: StudentWithDetails[];
  existingTimetable?: TimetableSlotWithDetails[];
  existingNotices?: NoticeRow[];
  existingEvents?: EventRow[];
  onImported?: () => void;
}

const KIND_META: Record<
  JsonUploadKind,
  { label: string; description: string; action: string; duplicateLabel: string }
> = {
  students: {
    label: "Students JSON",
    description: "Bulk register student accounts and USNs with department, semester, and section.",
    action: "bulk_import_students",
    duplicateLabel: "Update existing students",
  },
  timetable: {
    label: "Timetable JSON",
    description: "Populate subjects, teachers, teacher assignments, periods, days, and room slots.",
    action: "bulk_import_timetable",
    duplicateLabel: "Overwrite matching time slots",
  },
  notices: {
    label: "Notices JSON",
    description: "Publish notices to all students or targeted departments/sections.",
    action: "bulk_import_notices",
    duplicateLabel: "Publish even if title & date match",
  },
  events: {
    label: "Events JSON",
    description:
      "Publish campus events with dates, venues, descriptions, and registration details.",
    action: "bulk_import_events",
    duplicateLabel: "Publish even if title & date match",
  },
};

export function JsonUploader({
  kind,
  onKindChange,
  showKindTabs = false,
  existingStudents,
  existingTimetable,
  existingNotices,
  existingEvents,
  onImported,
}: JsonUploaderProps) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [rawJson, setRawJson] = useState("");
  const [fileName, setFileName] = useState("");
  const [previewRows, setPreviewRows] = useState<JsonPreviewRow[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [duplicatePolicy, setDuplicatePolicy] = useState<"skip" | "overwrite">("skip");
  const [submitting, setSubmitting] = useState(false);
  const [importSummary, setImportSummary] = useState<{
    inserted: number;
    updated: number;
    skipped: number;
    errors: { row: number; reason: string }[];
  } | null>(null);

  const runPreview = (text: string, activeKind = kind) => {
    setImportSummary(null);
    if (!text.trim()) {
      setPreviewRows([]);
      setParseError(null);
      return;
    }
    try {
      const parsed: unknown = JSON.parse(text);
      const { rows, fatalError } = validateJsonUploadRows(activeKind, parsed, {
        ...(existingStudents ? { students: existingStudents } : {}),
        ...(existingTimetable ? { timetable: existingTimetable } : {}),
        ...(existingNotices ? { notices: existingNotices } : {}),
        ...(existingEvents ? { events: existingEvents } : {}),
      });
      if (fatalError) {
        setPreviewRows([]);
        setParseError(fatalError);
      } else {
        setPreviewRows(rows);
        setParseError(null);
      }
    } catch (err) {
      setPreviewRows([]);
      setParseError(
        err instanceof Error ? `Invalid JSON syntax: ${err.message}` : "Invalid JSON syntax",
      );
    }
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    setRawJson(text);
    runPreview(text);
  };

  const loadSampleIntoEditor = () => {
    const sample = JSON.stringify(SAMPLE_JSON_TEMPLATES[kind], null, 2);
    setFileName(`pulse-${kind}-template.json`);
    setRawJson(sample);
    runPreview(sample);
  };

  const validRows = previewRows.filter(
    (r) => r.status === "valid" || (r.status === "duplicate" && duplicatePolicy === "overwrite"),
  );
  const duplicateCount = previewRows.filter((r) => r.status === "duplicate").length;
  const invalidCount = previewRows.filter((r) => r.status === "invalid").length;

  const handleImport = async () => {
    if (!session?.access_token) {
      toast.error("Admin session expired. Sign in again.");
      return;
    }
    if (previewRows.length === 0 || parseError) {
      toast.error("Fix JSON errors and preview records before importing.");
      return;
    }
    const rowsToSend = previewRows.filter((r) => r.status !== "invalid").map((r) => r.raw);

    if (rowsToSend.length === 0) {
      toast.error("No valid rows available to import.");
      return;
    }

    setSubmitting(true);
    try {
      const duplicateMode =
        duplicatePolicy === "skip"
          ? "skip"
          : kind === "students"
            ? "update"
            : kind === "timetable"
              ? "upsert"
              : "insert";

      const res = await invokeAdminErp<{
        results: {
          inserted: number;
          updated: number;
          skipped: number;
          errors: { row: number; reason: string }[];
        };
      }>(session.access_token, {
        action: KIND_META[kind].action,
        rows: rowsToSend,
        duplicateMode,
      });

      setImportSummary(res.results);
      await queryClient.invalidateQueries({ queryKey: ["erp"] });
      toast.success(
        `Import complete: ${res.results.inserted} added, ${res.results.updated} updated, ${res.results.skipped} skipped.`,
      );
      onImported?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bulk import failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {showKindTabs && onKindChange && (
        <div className="flex flex-wrap gap-1 border-b border-border">
          {(["students", "timetable", "notices", "events"] as const).map((item) => (
            <Button
              key={item}
              variant="ghost"
              size="sm"
              className={cn(
                "rounded-none border-b-2 border-transparent px-3 text-xs",
                kind === item ? "border-primary text-primary" : "text-muted-foreground",
              )}
              onClick={() => {
                onKindChange(item);
                setRawJson("");
                setFileName("");
                setPreviewRows([]);
                setParseError(null);
                setImportSummary(null);
              }}
            >
              {KIND_META[item].label}
            </Button>
          ))}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="rounded-lg border-border/80 p-4 shadow-none sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold">{KIND_META[kind].label}</h3>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {KIND_META[kind].description}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-[11px]"
                onClick={() => downloadSampleJson(kind)}
              >
                <Download className="size-3.5" />
                Sample JSON
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-[11px]"
                onClick={loadSampleIntoEditor}
              >
                Load template
              </Button>
            </div>
          </div>

          <div
            className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-md border border-dashed border-border bg-muted/30 px-4 py-3 hover:bg-muted/50"
            onClick={() => fileRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") fileRef.current?.click();
            }}
          >
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => void handleFile(e.currentTarget.files?.item(0) ?? undefined)}
            />
            <div className="flex items-center gap-3 min-w-0">
              <div className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                <Upload className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium">
                  {fileName || "Choose a .json file to upload"}
                </p>
                <p className="text-[10px] text-muted-foreground">Or paste a JSON array below</p>
              </div>
            </div>
            <FileJson className="size-4 shrink-0 text-muted-foreground" />
          </div>

          <Textarea
            value={rawJson}
            onChange={(e) => {
              const next = e.currentTarget.value;
              setRawJson(next);
              runPreview(next);
            }}
            placeholder={`Paste ${kind} JSON array here…`}
            className="mt-3 min-h-48 font-mono text-[11px] leading-5"
          />

          {parseError && (
            <div className="mt-3 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <input
                type="checkbox"
                checked={duplicatePolicy === "overwrite"}
                onChange={(e) => setDuplicatePolicy(e.currentTarget.checked ? "overwrite" : "skip")}
                className="size-3.5 accent-primary"
              />
              {KIND_META[kind].duplicateLabel}
            </label>
            <Button
              size="sm"
              disabled={submitting || Boolean(parseError) || validRows.length === 0}
              onClick={() => void handleImport()}
            >
              {submitting ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Upload className="size-4" />
              )}
              {submitting
                ? "Importing…"
                : `Import ${validRows.length} record${validRows.length === 1 ? "" : "s"}`}
            </Button>
          </div>
        </Card>

        <Card className="rounded-lg border-border/80 p-4 shadow-none sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold">Validation & duplicate preview</h3>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {previewRows.length
                  ? `${previewRows.length} rows parsed · ${validRows.length} ready · ${duplicateCount} duplicate · ${invalidCount} invalid`
                  : "Upload or paste JSON to validate rows before writing to Supabase."}
              </p>
            </div>
            {previewRows.length > 0 && (
              <div className="flex gap-1.5">
                <Badge variant="outline" className="text-[10px]">
                  {previewRows.filter((r) => r.status === "valid").length} valid
                </Badge>
                {duplicateCount > 0 && (
                  <Badge
                    variant="outline"
                    className="border-tone-amber/30 text-[10px] text-tone-amber"
                  >
                    {duplicateCount} duplicate
                  </Badge>
                )}
                {invalidCount > 0 && (
                  <Badge
                    variant="outline"
                    className="border-destructive/30 text-[10px] text-destructive"
                  >
                    {invalidCount} error
                  </Badge>
                )}
              </div>
            )}
          </div>

          {importSummary && (
            <div className="mt-3 rounded-md border border-success/30 bg-success/10 p-3 text-xs">
              <p className="flex items-center gap-1.5 font-semibold text-success">
                <CheckCircle2 className="size-4" />
                Database import completed
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Inserted: {importSummary.inserted} · Updated: {importSummary.updated} · Skipped:{" "}
                {importSummary.skipped}
                {importSummary.errors.length > 0 ? ` · Errors: ${importSummary.errors.length}` : ""}
              </p>
              {importSummary.errors.slice(0, 4).map((e) => (
                <p key={`${e.row}-${e.reason}`} className="mt-1 text-[10px] text-destructive">
                  Row {e.row}: {e.reason}
                </p>
              ))}
            </div>
          )}

          <div className="mt-4 max-h-80 divide-y divide-border overflow-y-auto rounded-md border border-border">
            {previewRows.length > 0 ? (
              previewRows.map((row) => (
                <div
                  key={row.rowIndex}
                  className="flex items-start justify-between gap-3 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">
                      <span className="mr-1.5 text-[10px] text-muted-foreground">
                        #{row.rowIndex}
                      </span>
                      {row.summary}
                    </p>
                    <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                      {row.detail}
                    </p>
                    <p
                      className={cn(
                        "mt-0.5 text-[10px]",
                        row.status === "valid"
                          ? "text-success"
                          : row.status === "duplicate"
                            ? "text-tone-amber"
                            : "text-destructive",
                      )}
                    >
                      {row.message}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "shrink-0 text-[9px] capitalize",
                      row.status === "valid"
                        ? "border-success/30 text-success"
                        : row.status === "duplicate"
                          ? "border-tone-amber/30 text-tone-amber"
                          : "border-destructive/30 text-destructive",
                    )}
                  >
                    {row.status}
                  </Badge>
                </div>
              ))
            ) : (
              <div className="grid min-h-56 place-items-center px-4 text-center text-xs text-muted-foreground">
                No JSON rows loaded yet. Click &ldquo;Sample JSON&rdquo; or &ldquo;Load
                template&rdquo; to inspect the expected schema.
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
