import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useMcqApi } from "@/mcq/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface Row { title: string; duration: string; description: string }
interface Result { created: number; skipped: { row: number; title: string; reason: string }[] }

// One course per line: Title, Duration, Description. Rows copied from Excel arrive tab-separated;
// typed rows may use "|" instead. A header row (Title...) is ignored.
const parse = (text: string): Row[] => text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  .map((line) => line.split(line.includes("\t") ? "\t" : "|").map((cell) => cell.trim()))
  .filter(([title], i) => !(i === 0 && /^(course )?(title|name)$/i.test(title || "")))
  .map(([title = "", duration = "", ...rest]) => ({ title, duration, description: rest.join(" ") }));

const fromSheet = async (file: File): Promise<string> => {
  const XLSX = await import("xlsx");
  const book = XLSX.read(await file.arrayBuffer());
  const rows = XLSX.utils.sheet_to_json<string[]>(book.Sheets[book.SheetNames[0]], { header: 1, defval: "", raw: false });
  return rows.map((r) => r.slice(0, 3).map((c) => String(c ?? "").replace(/[\t\r\n]+/g, " ")).join("\t")).join("\n");
};

export function BulkCoursesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const api = useMcqApi();
  const { toast } = useToast();
  const [text, setText] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const rows = parse(text);
  const close = () => { setText(""); setResult(null); onClose(); };
  const save = useMutation({
    mutationFn: () => api.post<Result>("/api/courses/bulk", { courses: rows }),
    onSuccess: (r) => {
      queryClient.invalidateQueries({ queryKey: ["/api/courses"] });
      toast({ title: `${r.created} ${r.created === 1 ? "course" : "courses"} added`, description: r.skipped.length ? `${r.skipped.length} skipped` : undefined });
      if (r.skipped.length) { setResult(r); setText(""); } else close();
    },
    onError: (err: Error) => toast({ title: "Not saved", description: err.message, variant: "destructive" }),
  });
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Many Courses</DialogTitle>
          <DialogDescription>One course per line: Title, Duration, Description. Paste rows from Excel, or choose a CSV or Excel file with those three columns. Titles the academy already has are skipped.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Input type="file" accept=".csv,.xlsx,.xls" aria-label="Course spreadsheet" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setText(await fromSheet(f)); }} data-testid="input-bulk-courses-file" />
          <div className="space-y-1.5">
            <Label htmlFor="bulk-courses">Courses</Label>
            <Textarea id="bulk-courses" rows={8} value={text} onChange={(e) => { setText(e.target.value); setResult(null); }} placeholder={"Full Stack Development | 6 months | MERN projects\nPython Basics | 12 weeks"} className="font-mono text-xs" data-testid="input-bulk-courses" />
          </div>
          {!!rows.length && (
            <div className="overflow-x-auto rounded-md border max-h-60">
              <table className="w-full text-xs" data-testid="table-bulk-courses">
                <thead><tr className="bg-muted/50 text-left"><th className="p-2">Title</th><th className="p-2">Duration</th><th className="p-2">Description</th></tr></thead>
                <tbody>{rows.slice(0, 50).map((r, i) => <tr key={i} className="border-t"><td className={`p-2 ${r.title ? "" : "text-destructive"}`}>{r.title || "No title"}</td><td className="p-2">{r.duration}</td><td className="p-2">{r.description}</td></tr>)}</tbody>
              </table>
              {rows.length > 50 && <p className="p-2 text-xs text-muted-foreground">and {rows.length - 50} more</p>}
            </div>
          )}
          {result && (
            <ul className="text-xs text-amber-700 dark:text-amber-400 space-y-0.5" data-testid="list-bulk-skipped">
              {result.skipped.map((s) => <li key={s.row}>Row {s.row}{s.title ? ` (${s.title})` : ""}: {s.reason}</li>)}
            </ul>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={close}>{result ? "Done" : "Cancel"}</Button>
          <Button disabled={!rows.length || rows.length > 500 || save.isPending} onClick={() => save.mutate()} data-testid="button-save-bulk-courses">
            {save.isPending ? "Saving..." : `Add ${rows.length || ""} ${rows.length === 1 ? "Course" : "Courses"}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
