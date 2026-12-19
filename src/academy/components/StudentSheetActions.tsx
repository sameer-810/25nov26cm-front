import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { useMcqApi } from "@/mcq/lib/api";
import { downloadAuthorized } from "@/lib/download";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Download, FileSpreadsheet } from "lucide-react";

// The columns an exported file must keep; the server checks the same list (utils/academy/studentSheet.js)
// and, like here, matches headers by their letters alone, so retyped or reordered headers still count.
const REQUIRED = ["Record ID", "Student User ID", "First Name", "Last Name"];
const letters = (header: string) => header.toLowerCase().replace(/\((do not edit|read only)\)/g, "").replace(/[^\p{L}\p{N}]/gu, "");
const hasColumn = (headers: string[], wanted: string) => headers.some((h) => letters(h) === letters(wanted) || (wanted === "Record ID" && letters(h) === "id"));

type Row = Record<string, string | number>;
interface Problem { row: number; name: string }
interface Report {
  total: number; valid: number; updated: number; unchanged: number;
  changes: (Problem & { fields: string[]; values: { field: string; from: string; to: string }[]; note?: string })[];
  unmatched: (Problem & { reason: string })[];
  duplicates: (Problem & { reason: string })[];
  failed: (Problem & { message: string })[];
  ignored: string[];
}

// Reads the first sheet as text cells. Read-only columns are left out: the server never uses them.
async function readSheet(file: File): Promise<Row[]> {
  const XLSX = await import("xlsx");
  const book = XLSX.read(await file.arrayBuffer(), { cellDates: true });
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets[book.SheetNames[0]], { defval: "", raw: true });
  if (!rows.length) throw new Error("The first sheet has no rows under its header");
  const headers = Object.keys(rows[0]);
  const missing = REQUIRED.filter((h) => !hasColumn(headers, h));
  if (missing.length) throw new Error(`Use a file exported from this page. Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}`);
  // A date cell is sent as a date; what a spreadsheet program made of it is left to the server to read.
  const text = (v: unknown) => (v instanceof Date ? XLSX.SSF.format("yyyy-mm-dd", v) : String(v ?? "")).trim();
  return rows.map((r, i) => ({
    row: ((r as { __rowNum__?: number }).__rowNum__ ?? i + 1) + 1,
    ...Object.fromEntries(Object.entries(r).filter(([k]) => !k.endsWith("(read only)")).map(([k, v]) => [k, text(v)])),
  }));
}

function ReportView({ report, done }: { report: Report; done: boolean }) {
  return (
    <div className="space-y-2 rounded-md border p-3" data-testid="student-sheet-report">
      <div className="flex gap-2 flex-wrap text-sm">
        <Badge variant="outline">{report.total} records</Badge>
        <Badge variant="outline">{report.valid} valid</Badge>
        {done ? <Badge data-testid="badge-sheet-updated">{report.updated} updated</Badge> : <Badge variant="secondary" data-testid="badge-sheet-to-update">{report.changes.length} to update</Badge>}
        <Badge variant="outline">{report.unchanged} unchanged</Badge>
        <Badge variant={report.failed.length ? "destructive" : "outline"}>{report.failed.length} invalid</Badge>
        <Badge variant={report.duplicates.length ? "destructive" : "outline"}>{report.duplicates.length} duplicates</Badge>
        <Badge variant={report.unmatched.length ? "destructive" : "outline"}>{report.unmatched.length} not found</Badge>
      </div>
      {!!report.ignored?.length && (
        <p className="text-xs text-muted-foreground" data-testid="text-sheet-ignored">
          Not imported, no such detail: {report.ignored.join(", ")}
        </p>
      )}
      {!!report.changes.length && (
        <ul className="text-xs max-h-48 overflow-y-auto space-y-1" data-testid="list-sheet-changes">
          {report.changes.map((c) => (
            <li key={c.row}>
              <span className="font-medium">Row {c.row}: {c.name}</span>{c.note && <span className="text-muted-foreground"> · {c.note}</span>}
              <ul className="ml-4 list-disc">
                {(c.values || c.fields.map((field) => ({ field, from: "", to: "" }))).map((v) => (
                  <li key={v.field}>
                    {v.field}{v.to || v.from ? <>: <span className="line-through text-muted-foreground">{v.from || "(empty)"}</span> → {v.to || "(empty)"}</> : null}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      {[...report.failed.map((f) => ({ ...f, reason: f.message })), ...report.duplicates, ...report.unmatched].length > 0 && (
        <ul className="text-xs text-destructive max-h-40 overflow-y-auto space-y-0.5" data-testid="list-sheet-problems">
          {[...report.failed.map((f) => ({ ...f, reason: f.message })), ...report.duplicates, ...report.unmatched]
            .sort((a, b) => a.row - b.row)
            .map((p, i) => <li key={`${p.row}-${i}`}>Row {p.row}{p.name ? ` (${p.name})` : ""}: {p.reason}</li>)}
        </ul>
      )}
    </div>
  );
}

// Export Excel and Import Excel for the Students page. Import updates existing students only, each
// found by the file's Record ID; new students still join through Admission.
export default function StudentSheetActions({ canImport }: { canImport: boolean }) {
  const { token } = useAuth();
  const api = useMcqApi();
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);
  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [preview, setPreview] = useState<Report | null>(null);
  const [done, setDone] = useState<Report | null>(null);
  const reset = () => { setFileName(""); setRows([]); setPreview(null); setDone(null); };

  const exportFile = async () => {
    setExporting(true);
    try {
      await downloadAuthorized("/api/students/export", token, `students-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (err) {
      toast({ title: "Export failed", description: (err as Error).message, variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  const run = useMutation({
    mutationFn: ({ sheet, dryRun }: { sheet: Row[]; dryRun: boolean }) => api.post<Report>("/api/students/import", { rows: sheet, dryRun }),
    onSuccess: (report, { dryRun }) => {
      if (dryRun) { setPreview(report); return; }
      setDone(report);
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: `${report.updated} students updated`, description: report.failed.length ? `${report.failed.length} could not be saved` : undefined });
    },
    onError: (err: Error) => toast({ title: "Import failed", description: err.message, variant: "destructive" }),
  });

  const choose = async (file: File) => {
    reset();
    try {
      const sheet = await readSheet(file);
      setFileName(file.name);
      setRows(sheet);
      run.mutate({ sheet, dryRun: true });
    } catch (err) {
      toast({ title: "Can't use this file", description: (err as Error).message, variant: "destructive" });
    }
  };

  return (
    <>
      <Button variant="outline" onClick={exportFile} disabled={exporting} data-testid="button-export-students">
        <Download className="w-4 h-4 mr-2" />{exporting ? "Exporting…" : "Export Excel"}
      </Button>
      {canImport && (
        <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); setOpen(o); }}>
          <DialogTrigger asChild>
            <Button variant="outline" data-testid="button-import-students-sheet"><FileSpreadsheet className="w-4 h-4 mr-2" />Import Excel</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Update students from Excel</DialogTitle>
              <DialogDescription>
                Export the students, edit the file, and choose it here. Each row updates the student with the same Record ID; no student is added.
                Empty cells keep what is saved, and the read-only columns are not imported. You see every change before anything is saved.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <Input type="file" accept=".xlsx,.xls,.csv" aria-label="Student spreadsheet" onChange={(e) => { const f = e.target.files?.[0]; if (f) choose(f); e.target.value = ""; }} data-testid="input-student-sheet-file" />
              {fileName && <p className="text-sm text-muted-foreground">{fileName} · {rows.length} rows</p>}
              {run.isPending && <p className="text-sm text-muted-foreground" data-testid="text-sheet-status">{preview ? "Saving changes…" : "Checking every row…"}</p>}
              {(done || preview) && <ReportView report={(done || preview)!} done={!!done} />}
              {preview && !done && (
                <div className="flex gap-2 flex-wrap items-center">
                  <Button disabled={!preview.changes.length || run.isPending} onClick={() => run.mutate({ sheet: rows, dryRun: false })} data-testid="button-confirm-student-sheet">
                    Update {preview.changes.length} {preview.changes.length === 1 ? "student" : "students"}
                  </Button>
                  {!preview.changes.length && <p className="text-xs text-muted-foreground">Nothing to update.</p>}
                  {preview.changes.length > 0 && preview.total > preview.valid && <p className="text-xs text-muted-foreground">Rows with problems are skipped.</p>}
                </div>
              )}
              {done && <Button variant="outline" onClick={() => { reset(); setOpen(false); }} data-testid="button-close-student-sheet">Close</Button>}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
