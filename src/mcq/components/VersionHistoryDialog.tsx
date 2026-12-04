import { useQuery } from "@tanstack/react-query";
import { useMcqApi } from "@/mcq/lib/api";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/utils";

interface Revision { version: number; action: string; fields: string[]; changedByName: string; changedAt: string; before?: Record<string, unknown> }

const FIELD_NAMES: Record<string, string> = {
  questionText: "question", correctAnswer: "correct answer", negativeMarks: "negative marks", maxAttempts: "max attempts",
  publishRule: "result publishing", startDate: "start", endDate: "end", proctorWarningLimit: "warning limit",
};
const named = (fields: string[]) => fields.map((f) => FIELD_NAMES[f] || f).join(", ");

// Who changed an MCQ test or question, when and what (backend utils/mcq/revisions.js).
export default function VersionHistoryDialog({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  const api = useMcqApi();
  const { data, isLoading, error } = useQuery({ queryKey: [url], queryFn: () => api.get<Revision[]>(url) });
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Version history</DialogTitle>
          <DialogDescription className="break-words">{title}</DialogDescription>
        </DialogHeader>
        {isLoading ? <Skeleton className="h-24 w-full" /> : error ? <p className="text-sm text-destructive">{(error as Error).message}</p> : !data?.length ? (
          <p className="text-sm text-muted-foreground">No changes since it was created.</p>
        ) : (
          <ol className="divide-y text-sm" data-testid="list-versions">
            {data.map((r) => (
              <li key={r.version} className="py-2 space-y-0.5">
                <p><span className="font-medium">Version {r.version}</span> · {r.action}{r.fields.length ? `: ${named(r.fields)}` : ""}</p>
                <p className="text-xs text-muted-foreground">{r.changedByName} · {formatDateTime(r.changedAt)}</p>
                {typeof r.before?.questionText === "string" && r.fields.includes("questionText") && (
                  <p className="text-xs text-muted-foreground break-words">Before: {r.before.questionText}</p>
                )}
              </li>
            ))}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  );
}
