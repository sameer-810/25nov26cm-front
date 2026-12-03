import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useMcqApi } from "@/mcq/lib/api";
import type { CourseTopic } from "@/academy/lib/academy";
import { parseSyllabus, rowProblems, type ImportRow } from "@/academy/lib/syllabus";

interface Props {
  courseId: string;
  courseTitle: string;
  existing: CourseTopic[];
  onClose: () => void;
  onImported: () => void;
}

interface Result { added: number; skipped: { row: number; subject: string; title: string; reason: string }[] }

const EXAMPLE = `MODULE: Module 01 – AI Foundation
DAY 1
- What is Artificial Intelligence?
- AI in Everyday Life

MODULE: Module 02 – Prompt Engineering
DAY 2
- What is a Prompt?
- Why Prompts Matter`;

// Paste a whole syllabus, check and correct the preview, then add it. Nothing already in the
// course is changed: topics it already has are skipped, and new topics join existing modules.
export default function BulkSyllabusDialog({ courseId, courseTitle, existing, onClose, onImported }: Props) {
  const api = useMcqApi();
  const { toast } = useToast();
  const [text, setText] = useState("");
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [result, setResult] = useState<Result | null>(null);

  const problems = rows ? rowProblems(rows, existing) : [];
  const ready = rows ? rows.filter((_, i) => !problems[i]) : [];
  const modules = new Set(ready.map((r) => r.subject.trim())).size;

  const preview = () => {
    const parsed = parseSyllabus(text);
    setRows(parsed.rows);
    setParseErrors(parsed.errors);
  };
  const setRow = (i: number, field: keyof ImportRow, value: string | number | null) => setRows((rs) => rs && rs.map((r, j) => (j === i ? { ...r, [field]: value } : r)));

  const save = useMutation({
    mutationFn: () => api.post<Result>(`/api/progress/courses/${courseId}/topics/bulk`, { topics: ready }),
    onSuccess: (res) => {
      setResult(res);
      onImported();
      toast({ title: `${res.added} topic${res.added === 1 ? "" : "s"} added`, description: res.skipped.length ? `${res.skipped.length} skipped` : undefined });
    },
    onError: (err: Error) => toast({ title: "Not imported", description: err.message, variant: "destructive" }),
  });

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bulk Add Syllabus</DialogTitle>
          <DialogDescription>
            Paste modules and their topics for {courseTitle}. Topics the course already has are skipped, so nothing is added twice.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-3" data-testid="bulk-result">
            <p className="text-sm"><span className="font-medium">{result.added}</span> topic{result.added === 1 ? "" : "s"} added.</p>
            {!!result.skipped.length && (
              <div className="rounded-md border p-3 text-sm">
                <p className="mb-2 font-medium">{result.skipped.length} skipped</p>
                <ul className="max-h-48 space-y-1 overflow-y-auto text-muted-foreground">
                  {result.skipped.map((s) => <li key={s.row}>{s.subject} · {s.title || "(empty)"}: {s.reason}</li>)}
                </ul>
              </div>
            )}
            <DialogFooter><Button onClick={onClose} data-testid="button-bulk-done">Done</Button></DialogFooter>
          </div>
        ) : rows === null ? (
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="bulk-syllabus">Syllabus</Label>
              <Textarea id="bulk-syllabus" rows={14} className="font-mono text-xs" placeholder={EXAMPLE} value={text} onChange={(e) => setText(e.target.value)} data-testid="input-bulk-syllabus" />
              <p className="text-xs text-muted-foreground">Start each module with <code>MODULE:</code> and each topic with <code>-</code>, one per line. A <code>DAY 1</code> line puts the topics after it on that teaching day (optional).</p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={preview} disabled={!text.trim()} data-testid="button-bulk-preview">Preview</Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-3">
            {!!parseErrors.length && (
              <ul className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive" data-testid="bulk-parse-errors">
                {parseErrors.map((e) => <li key={e}>{e}</li>)}
              </ul>
            )}
            <p className="text-sm text-muted-foreground">
              {ready.length} topic{ready.length === 1 ? "" : "s"} in {modules} module{modules === 1 ? "" : "s"} will be added.
              {rows.length - ready.length > 0 && ` ${rows.length - ready.length} will be skipped.`} Edit or remove rows below.
            </p>
            <div className="max-h-[45vh] overflow-y-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted text-left text-xs">
                  <tr><th className="p-2 w-20">Day</th><th className="p-2 w-2/5">Module</th><th className="p-2">Topic</th><th className="w-10" /></tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className="border-t align-top">
                      <td className="p-1.5"><Input className="h-8" type="number" min={1} max={1000} value={r.day ?? ""} onChange={(e) => setRow(i, "day", e.target.value ? Number(e.target.value) : null)} aria-label={`Day, row ${i + 1}`} /></td>
                      <td className="p-1.5"><Input className="h-8" value={r.subject} onChange={(e) => setRow(i, "subject", e.target.value)} aria-label={`Module, row ${i + 1}`} /></td>
                      <td className="p-1.5">
                        <Input className="h-8" value={r.title} onChange={(e) => setRow(i, "title", e.target.value)} aria-label={`Topic, row ${i + 1}`} />
                        {problems[i] && <p className="mt-1 text-xs text-destructive">{problems[i]}</p>}
                      </td>
                      <td className="p-1.5">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" aria-label={`Remove row ${i + 1}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </td>
                    </tr>
                  ))}
                  {!rows.length && <tr><td colSpan={4} className="p-4 text-center text-muted-foreground">No topics found in the text.</td></tr>}
                </tbody>
              </table>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setRows(null)}>Back to text</Button>
              <Button onClick={() => save.mutate()} disabled={!ready.length || save.isPending} data-testid="button-bulk-save">
                {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Add {ready.length} topic{ready.length === 1 ? "" : "s"}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
