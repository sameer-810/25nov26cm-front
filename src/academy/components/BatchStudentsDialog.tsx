import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { enrolledStudents, nameOf, type Batch } from "@/academy/lib/academy";

// The students currently enrolled in one batch: the same list the batch card counts, so the two always match.
export function BatchStudentsDialog({ batch, onClose }: { batch: Batch | null; onClose: () => void }) {
  const [search, setSearch] = useState("");
  const students = enrolledStudents(batch).slice().sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  const term = search.trim().toLowerCase();
  const shown = term ? students.filter((s) => `${nameOf(s)} ${s.userId || ""}`.toLowerCase().includes(term)) : students;

  return (
    <Dialog open={!!batch} onOpenChange={(o) => { if (!o) { setSearch(""); onClose(); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle data-testid="text-batch-students-title">{batch?.batchName}: {students.length} {students.length === 1 ? "student" : "students"}</DialogTitle>
          <DialogDescription>{batch?.courseId?.title || "No course"}{batch?.teacherId ? ` · ${nameOf(batch.teacherId)}` : ""}</DialogDescription>
        </DialogHeader>
        <Input placeholder="Search by name or User ID" aria-label="Search students in this batch" value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-batch-students-search" />
        <ul className="max-h-80 overflow-y-auto rounded-md border divide-y" data-testid="list-batch-students">
          {shown.length === 0 ? (
            <li className="p-3 text-sm text-muted-foreground">{students.length ? "No student matches" : "No students in this batch"}</li>
          ) : shown.map((s) => (
            <li key={s._id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm" data-testid={`row-batch-student-${s._id}`}>
              <span className="truncate">{nameOf(s) || "Unnamed student"}</span>
              {s.userId && <span className="text-xs text-muted-foreground shrink-0">{s.userId}</span>}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
