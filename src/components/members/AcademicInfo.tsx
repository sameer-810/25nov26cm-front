import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRightLeft, BookPlus, Trash2, UsersRound } from "lucide-react";
import { useMcqApi } from "@/mcq/lib/api";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Picker, StatusBadge } from "@/academy/components/common";
import type { MemberProfile } from "@/lib/memberProfile";

type Student = NonNullable<MemberProfile["sections"]["student"]>;
type Batch = Student["batches"][number];
type Course = Student["courses"][number];
type Action =
  | { kind: "addCourse" } | { kind: "changeCourse"; course: Course } | { kind: "removeCourse"; course: Course }
  | { kind: "addBatch" } | { kind: "transfer"; batch: Batch } | { kind: "removeBatch"; batch: Batch };
interface Options { batches: { _id: string; batchName: string; course: string }[]; allCourses: { _id: string; title: string }[] }

const day = (d: string) => (d ? new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString() : "—");
const EVENTS: Record<string, (h: Student["history"][number]) => string> = {
  batch_added: (h) => `Added to batch ${h.batch}`,
  batch_removed: (h) => `Removed from batch ${h.batch}`,
  course_added: (h) => `Enrolled in ${h.course}`,
  course_removed: (h) => `Removed from ${h.course}`,
  teacher_set: (h) => `Teacher set to ${h.teacher}${h.previousTeacher ? ` (was ${h.previousTeacher})` : ""}`,
  teacher_cleared: (h) => `Teacher ${h.previousTeacher} removed`,
};
const TEXT: Record<Action["kind"], { title: string; button: string; pick?: "course" | "batch" }> = {
  addCourse: { title: "Assign a course", button: "Assign course", pick: "course" },
  changeCourse: { title: "Change course", button: "Change course", pick: "course" },
  removeCourse: { title: "Remove course", button: "Remove course" },
  addBatch: { title: "Add to a batch", button: "Add to batch", pick: "batch" },
  transfer: { title: "Transfer to another batch", button: "Transfer", pick: "batch" },
  removeBatch: { title: "Remove from batch", button: "Remove from batch" },
};

function ActionDialog({ studentId, name, student, action, onClose }: { studentId: string; name: string; student: Student; action: Action; onClose: () => void }) {
  const api = useMcqApi();
  const { toast } = useToast();
  const [choice, setChoice] = useState("");
  const { data: options } = useQuery({ queryKey: ["/api/students", "options"], queryFn: () => api.get<Options>("/api/students/options") });
  const text = TEXT[action.kind];
  // Nothing the student already has is offered, so nothing can be assigned twice.
  const choices = text.pick === "course"
    ? (options?.allCourses || []).filter((c) => !student.courses.some((x) => x.enrolled && x._id === c._id)).map((c) => ({ value: c._id, label: c.title }))
    : (options?.batches || []).filter((b) => !student.batches.some((x) => x._id === b._id)).map((b) => ({ value: b._id, label: `${b.batchName}${b.course ? ` (${b.course})` : ""}` }));
  const body = (): Record<string, string> => {
    switch (action.kind) {
      case "addCourse": return { courseId: choice };
      case "changeCourse": return { courseId: choice, courseAction: "change", fromCourseId: action.course._id };
      case "removeCourse": return { courseId: action.course._id, courseAction: "remove" };
      case "addBatch": return { batchId: choice };
      case "transfer": return { batchId: choice, batchAction: "transfer", fromBatchId: action.batch._id };
      case "removeBatch": return { batchId: action.batch._id, batchAction: "remove" };
    }
  };
  const save = useMutation({
    mutationFn: () => api.post("/api/students/assign", { studentIds: [studentId], ...body() }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/members", studentId] });
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
      queryClient.invalidateQueries({ queryKey: ["/api/batches"] });
      toast({ title: "Saved" });
      onClose();
    },
    onError: (err: Error) => toast({ title: "Not saved", description: err.message, variant: "destructive" }),
  });
  const description = {
    addCourse: `Enrol ${name} in a course. A batch can be chosen now or later.`,
    changeCourse: `Move ${name} from ${"course" in action ? action.course.title : ""} to another course. Their batches stay as they are.`,
    removeCourse: `${name} will no longer be enrolled in ${"course" in action ? action.course.title : ""}. Their account, attendance and records stay.`,
    addBatch: `${name} joins the batch and its upcoming lectures.`,
    transfer: `${name} moves out of ${"batch" in action ? action.batch.batchName : ""}. Attendance and lectures already recorded there are kept.`,
    removeBatch: `${name} leaves ${"batch" in action ? action.batch.batchName : ""}. Their account, attendance and records stay.`,
  }[action.kind];
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{text.title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {text.pick && (choices.length
          ? <Picker label={text.pick === "course" ? "Course" : "Batch"} value={choice} onChange={setChoice} options={choices} testId="select-academic-choice" />
          : <p className="text-sm text-muted-foreground" data-testid="text-academic-none">{options ? `No other ${text.pick === "course" ? "courses" : "batches"} to choose from.` : "Loading…"}</p>)}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant={text.pick ? "default" : "destructive"} disabled={save.isPending || (!!text.pick && !choice)} onClick={() => save.mutate()} data-testid="button-academic-save">{text.button}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// A student's courses and batches, with who teaches them and when, and every change made to them.
export function AcademicInfo({ studentId, name, student: s, canAssign }: { studentId: string; name: string; student: Student; canAssign: boolean }) {
  const [action, setAction] = useState<Action | null>(null);
  return (
    <Card data-testid="section-academic-info">
      <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2 space-y-0 flex-wrap">
        <CardTitle className="text-base">Academic information</CardTitle>
        {canAssign && (
          <div className="flex gap-2 flex-wrap">
            <Button size="sm" variant="outline" onClick={() => setAction({ kind: "addCourse" })} data-testid="button-assign-course"><BookPlus className="w-4 h-4 mr-1" />Assign course</Button>
            <Button size="sm" variant="outline" onClick={() => setAction({ kind: "addBatch" })} data-testid="button-assign-batch"><UsersRound className="w-4 h-4 mr-1" />Add to batch</Button>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p><span className="text-muted-foreground">Student: </span><span className="font-medium">{name}</span></p>
        <div className="space-y-2">
          <p className="font-semibold">Courses</p>
          {s.courses.length ? (
            <ul className="flex flex-wrap gap-2" data-testid="list-student-courses">
              {s.courses.map((c) => (
                <li key={c._id} className="flex items-center gap-2 rounded border px-2 py-1">
                  <span className="font-medium">{c.title}</span>
                  <StatusBadge status={c.status} />
                  {canAssign && c.enrolled && (
                    <>
                      <Button size="icon" variant="ghost" className="h-7 w-7" aria-label={`Change course ${c.title}`} onClick={() => setAction({ kind: "changeCourse", course: c })}><ArrowRightLeft className="w-4 h-4" /></Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" aria-label={`Remove course ${c.title}`} onClick={() => setAction({ kind: "removeCourse", course: c })}><Trash2 className="w-4 h-4" /></Button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          ) : <p className="text-muted-foreground">No course assigned yet.</p>}
        </div>
        <div className="space-y-2">
          <p className="font-semibold">Batches</p>
          {s.batches.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left" data-testid="table-student-batches">
                <thead className="text-xs text-muted-foreground">
                  <tr><th className="py-1 pr-3 font-medium">Batch</th><th className="py-1 pr-3 font-medium">Course</th><th className="py-1 pr-3 font-medium">Teacher</th><th className="py-1 pr-3 font-medium">Starts</th><th className="py-1 pr-3 font-medium">Expected completion</th><th className="py-1 pr-3 font-medium">Status</th>{canAssign && <th className="py-1 font-medium"><span className="sr-only">Actions</span></th>}</tr>
                </thead>
                <tbody>
                  {s.batches.map((b) => (
                    <tr key={b._id} className="border-t">
                      <td className="py-2 pr-3 font-medium">{b.batchName}</td>
                      <td className="py-2 pr-3">{b.course || "—"}</td>
                      <td className="py-2 pr-3">{b.teacher || "—"}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">{day(b.startDate)}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">{day(b.endDate)}</td>
                      <td className="py-2 pr-3"><StatusBadge status={b.status || "unknown"} /></td>
                      {canAssign && (
                        <td className="py-2 whitespace-nowrap text-right">
                          <Button size="sm" variant="ghost" onClick={() => setAction({ kind: "transfer", batch: b })} data-testid={`button-transfer-${b._id}`}><ArrowRightLeft className="w-4 h-4 mr-1" />Transfer</Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Remove from ${b.batchName}`} onClick={() => setAction({ kind: "removeBatch", batch: b })} data-testid={`button-remove-batch-${b._id}`}><Trash2 className="w-4 h-4" /></Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="text-muted-foreground">Not in a batch yet.</p>}
        </div>
        <details data-testid="section-academic-history">
          <summary className="cursor-pointer font-semibold">Assignment history ({s.history.length})</summary>
          {s.history.length ? (
            <ul className="mt-2 space-y-1">
              {s.history.map((h) => (
                <li key={h._id} className="flex flex-wrap gap-x-2">
                  <span className="text-muted-foreground whitespace-nowrap">{new Date(h.createdAt).toLocaleString()}</span>
                  <span>{(EVENTS[h.kind] || (() => h.kind))(h)}</span>
                  {h.by && <span className="text-muted-foreground">by {h.by}</span>}
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-muted-foreground">No changes recorded yet.</p>}
        </details>
      </CardContent>
      {action && <ActionDialog studentId={studentId} name={name} student={s} action={action} onClose={() => setAction(null)} />}
    </Card>
  );
}
