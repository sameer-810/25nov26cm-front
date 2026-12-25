import { useState, type ReactNode } from "react";
import { Link } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { canUseAcademy } from "@/academy/lib/academy";
import { useMcqApi } from "@/mcq/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GraduationCap, History, Plus, Search, Trash2, UserPlus } from "lucide-react";
import { ListState, Pager, Picker } from "@/academy/components/common";
import StudentSheetActions from "@/academy/components/StudentSheetActions";
import ImportMembersDialog from "@/components/members/ImportMembersDialog";
import { useHistoryState } from "@/lib/navigation";

interface DirectoryStudent {
  _id: string; firstName: string; lastName: string; username: string; userId?: string; isActive: boolean; course?: string;
  courses: { _id: string; title: string }[];
  teacher: { _id: string; name: string } | null; batches: { _id: string; batchName: string }[];
}
// The courses the course filter finds the student under, else the course typed on their record.
const courseLabel = (s: DirectoryStudent) => s.courses.map((c) => c.title).join(", ") || s.course || "";
interface Directory { students: DirectoryStudent[]; total: number; page: number; pages: number; canAssign: boolean; canEdit: boolean }
interface Options { batches: { _id: string; batchName: string; course: string }[]; courses: { _id: string; title: string }[]; teachers: { _id: string; name: string }[] }
interface HistoryEntry { _id: string; kind: "batch_added" | "batch_removed" | "teacher_set" | "teacher_cleared"; createdAt: string; batch: string; teacher: string; previousTeacher: string; by: string }
interface AssignResult { added: number; removed: number; unchanged: number; teacherChanged: number }

const STATUSES = [{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }];
const SORTS = [
  { value: "name:asc", label: "Name A to Z" }, { value: "name:desc", label: "Name Z to A" },
  { value: "userId:asc", label: "User ID ascending" }, { value: "userId:desc", label: "User ID descending" },
  { value: "username:asc", label: "Username A to Z" }, { value: "username:desc", label: "Username Z to A" },
];
const KEEP = "__keep";
const CLEAR = "__clear";
const fullName = (s: DirectoryStudent) => `${s.firstName} ${s.lastName === "-" ? "" : s.lastName}`.trim();
const describe = (h: HistoryEntry) => ({
  batch_added: `Added to ${h.batch || "a batch"}`,
  batch_removed: `Removed from ${h.batch || "a batch"}`,
  teacher_set: `Teacher set to ${h.teacher || "a teacher"}${h.previousTeacher ? ` (was ${h.previousTeacher})` : ""}`,
  teacher_cleared: `Teacher removed${h.previousTeacher ? ` (was ${h.previousTeacher})` : ""}`,
}[h.kind]);

function AssignDialog({ ids, options, onClose }: { ids: string[]; options?: Options; onClose: () => void }) {
  const api = useMcqApi();
  const { toast } = useToast();
  const [batchId, setBatchId] = useHistoryState("batchId", KEEP);
  const [batchAction, setBatchAction] = useState("add");
  const [teacher, setTeacher] = useState(KEEP);
  const assign = useMutation({
    mutationFn: () => api.post<AssignResult>("/api/students/assign", {
      studentIds: ids,
      ...(batchId === KEEP ? {} : { batchId, batchAction }),
      ...(teacher === KEEP ? {} : { teacherId: teacher === CLEAR ? null : teacher }),
    }),
    onSuccess: (r) => {
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
      queryClient.invalidateQueries({ queryKey: ["/api/batches"] });
      const parts = [r.added && `${r.added} added to the batch`, r.removed && `${r.removed} removed from the batch`, r.teacherChanged && `${r.teacherChanged} given the teacher`, r.unchanged && `${r.unchanged} already there`].filter(Boolean);
      toast({ title: "Students assigned", description: parts.join(", ") || "Nothing needed to change" });
      onClose();
    },
    onError: (err: Error) => toast({ title: "Not assigned", description: err.message, variant: "destructive" }),
  });
  const ready = batchId !== KEEP || teacher !== KEEP;
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Assign {ids.length} {ids.length === 1 ? "student" : "students"}</DialogTitle>
          <DialogDescription>Students already in the batch or with the teacher are left as they are.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Picker label="Batch" value={batchId} onChange={setBatchId} options={[{ value: KEEP, label: "No batch change" }, ...(options?.batches || []).map((b) => ({ value: b._id, label: b.course ? `${b.batchName} (${b.course})` : b.batchName }))]} testId="select-assign-batch" />
          {batchId !== KEEP && <Picker label="Batch action" value={batchAction} onChange={setBatchAction} options={[{ value: "add", label: "Add to this batch" }, { value: "remove", label: "Remove from this batch" }]} testId="select-assign-batch-action" />}
          <Picker label="Teacher" value={teacher} onChange={setTeacher} options={[{ value: KEEP, label: "No teacher change" }, { value: CLEAR, label: "Remove teacher" }, ...(options?.teachers || []).map((t) => ({ value: t._id, label: t.name }))]} testId="select-assign-teacher" />
          {!ready && <p className="text-xs text-muted-foreground">Choose a batch or a teacher.</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!ready || assign.isPending} onClick={() => assign.mutate()} data-testid="button-assign-students">Assign</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Nothing is deleted until the Delete button here is pressed: opening this only reads what would go.
function DeleteStudentDialog({ student, onClose }: { student: DirectoryStudent; onClose: () => void }) {
  const api = useMcqApi();
  const { toast } = useToast();
  const { data, isLoading, error } = useQuery({ queryKey: ["/api/users", student._id, "delete-impact"], queryFn: () => api.get<{ items: { label: string; count: number }[] }>(`/api/users/${student._id}/delete-impact`) });
  const remove = useMutation({
    mutationFn: () => api.delete(`/api/users/${student._id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/batches"] });
      toast({ title: "Student deleted", description: `${fullName(student)} and their records were removed` });
      onClose();
    },
    onError: (e: Error) => toast({ title: "Could not delete", description: e.message, variant: "destructive" }),
  });
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !remove.isPending) onClose(); }}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Delete {fullName(student)}?</DialogTitle>
          <DialogDescription>This permanently removes the student and everything below from the database. It cannot be undone.</DialogDescription>
        </DialogHeader>
        <ListState isLoading={isLoading} error={error as Error | null} isEmpty={!data?.items.length} emptyText="No other records are linked to this student" icon={Trash2}>
          <ul className="text-sm space-y-1" data-testid="list-delete-impact">
            {data?.items.map((i) => <li key={i.label} className="flex justify-between border-b py-1 last:border-0"><span>{i.label}</span><span className="font-medium">{i.count}</span></li>)}
          </ul>
        </ListState>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={remove.isPending}>Cancel</Button>
          <Button variant="destructive" onClick={() => remove.mutate()} disabled={isLoading || !!error || remove.isPending} data-testid="button-confirm-delete-student">{remove.isPending ? "Deleting..." : "Delete permanently"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function HistoryDialog({ student, onClose }: { student: DirectoryStudent; onClose: () => void }) {
  const api = useMcqApi();
  const { data, isLoading, error } = useQuery({ queryKey: ["/api/students", student._id, "assignments"], queryFn: () => api.get<HistoryEntry[]>(`/api/students/${student._id}/assignments`) });
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Assignment history</DialogTitle>
          <DialogDescription>{fullName(student)}: batch and teacher changes, newest first.</DialogDescription>
        </DialogHeader>
        <ListState isLoading={isLoading} error={error as Error | null} isEmpty={!data?.length} emptyText="No changes recorded yet" icon={History}>
          <ul className="space-y-2 text-sm" data-testid="list-assignment-history">
            {data?.map((h) => (
              <li key={h._id} className="border-b pb-2 last:border-0">
                <p>{describe(h)}</p>
                <p className="text-xs text-muted-foreground">{new Date(h.createdAt).toLocaleString()}{h.by ? ` · by ${h.by}` : ""}</p>
              </li>
            ))}
          </ul>
        </ListState>
      </DialogContent>
    </Dialog>
  );
}

// Every student this person may see (the server decides: admins and "All Students" everyone, teachers
// their own), with search, filters, profiles, batch and teacher assignment, and assignment history.
// Students join through Admission only. Inside Members | Students, `rowActions` adds each student's
// account actions (edit, password, status), which belong to the Members page.
export default function StudentsPage({ rowActions }: { rowActions?: (studentId: string) => ReactNode }) {
  const api = useMcqApi();
  const { user } = useAuth();
  const [q, setQ] = useHistoryState("q", "");
  const [userIdQ, setUserIdQ] = useHistoryState("userIdQ", "");
  const [usernameQ, setUsernameQ] = useHistoryState("usernameQ", "");
  const [sortBy, setSortBy] = useHistoryState("sortBy", "");
  const [courseId, setCourseId] = useHistoryState("courseId", "");
  const [batchId, setBatchId] = useState("");
  const [teacherId, setTeacherId] = useHistoryState("teacherId", "");
  const [status, setStatus] = useHistoryState("status", "");
  const [page, setPage] = useHistoryState("page", 1);
  const [pageSize, setPageSize] = useHistoryState("limit", 50);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<DirectoryStudent | null>(null);
  const [assigning, setAssigning] = useState<string[] | null>(null);
  const [history, setHistory] = useState<DirectoryStudent | null>(null);

  const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
  if (sortBy) { const [sort, order] = sortBy.split(":"); params.set("sort", sort); params.set("order", order); }
  for (const [key, value] of Object.entries({ q: q.trim(), userId: userIdQ.trim(), username: usernameQ.trim(), courseId, batchId, teacherId, status })) if (value) params.set(key, value);
  const { data, isLoading, error } = useQuery({ queryKey: ["/api/students", params.toString()], queryFn: () => api.get<Directory>(`/api/students?${params}`) });
  const { data: options } = useQuery({ queryKey: ["/api/students", "options"], queryFn: () => api.get<Options>("/api/students/options") });
  const filter = (setter: (v: string) => void) => (v: string) => { setter(v); setPage(1); setSelected(new Set()); };
  const students = data?.students || [];
  const toggle = (id: string) => setSelected((s) => { const next = new Set(s); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const allOnPage = students.length > 0 && students.every((s) => selected.has(s._id));

  return (
    <div className={rowActions ? "space-y-6" : "p-4 sm:p-6 space-y-6"}>
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="page-title">Students</h1>
          <p className="text-muted-foreground text-sm mt-1">{data?.total ?? 0} students</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <StudentSheetActions canImport={!!data?.canEdit} />
          {user?.role === "org_admin" && <ImportMembersDialog kind="students" />}
          {data?.canAssign && (
            <Button variant="outline" disabled={!selected.size} onClick={() => setAssigning([...selected])} data-testid="button-assign-selected">
              <UserPlus className="w-4 h-4 mr-2" />Assign {selected.size || ""} selected
            </Button>
          )}
          {canUseAcademy(user, "admissions") && (
            <Button asChild data-testid="button-student-admission">
              <Link href="/admissions?new=1"><Plus className="w-4 h-4 mr-2" />Admission</Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Name, username or ID" aria-label="Search students" value={q} onChange={(e) => filter(setQ)(e.target.value)} data-testid="input-search-students" />
        </div>
        <Input placeholder="User ID" aria-label="Filter by User ID" value={userIdQ} onChange={(e) => filter(setUserIdQ)(e.target.value)} data-testid="input-filter-userid" />
        <Input placeholder="Username" aria-label="Filter by username" value={usernameQ} onChange={(e) => filter(setUsernameQ)(e.target.value)} data-testid="input-filter-username" />
        <Picker label="Course" allLabel="All courses" value={courseId} onChange={filter(setCourseId)} options={(options?.courses || []).map((c) => ({ value: c._id, label: c.title }))} testId="select-filter-course" />
        <Picker label="Batch" allLabel="All batches" value={batchId} onChange={filter(setBatchId)} options={(options?.batches || []).map((b) => ({ value: b._id, label: b.batchName }))} testId="select-filter-batch" />
        <Picker label="Teacher" allLabel="All teachers" value={teacherId} onChange={filter(setTeacherId)} options={(options?.teachers || []).map((t) => ({ value: t._id, label: t.name }))} testId="select-filter-teacher" />
        <Picker label="Status" allLabel="Any status" value={status} onChange={filter(setStatus)} options={STATUSES} testId="select-filter-status" />
        <Picker label="Sort" allLabel="Sort: default" value={sortBy} onChange={filter(setSortBy)} options={SORTS} testId="select-sort-students" />
      </div>

      <ListState isLoading={isLoading} error={error as Error | null} isEmpty={!students.length} emptyText="No students match" icon={GraduationCap}>
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm min-w-[860px]" data-testid="table-students">
              <thead>
                <tr className="border-b bg-muted/40 text-left">
                  {data?.canAssign && (
                    <th className="p-3 w-10">
                      <Checkbox aria-label="Select all on this page" checked={allOnPage} onCheckedChange={(on) => setSelected(on ? new Set(students.map((s) => s._id)) : new Set())} />
                    </th>
                  )}
                  <th className="p-3">User ID</th>
                  <th className="p-3">Username</th>
                  <th className="p-3">Student</th>
                  <th className="p-3">Batches</th>
                  <th className="p-3">Teacher</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s._id} className="border-b last:border-0" data-testid={`row-student-${s._id}`}>
                    {data?.canAssign && <td className="p-3"><Checkbox aria-label={`Select ${fullName(s)}`} checked={selected.has(s._id)} onCheckedChange={() => toggle(s._id)} /></td>}
                    <td className="p-3 whitespace-nowrap" data-testid={`text-student-userid-${s._id}`}>{s.userId || <span className="text-muted-foreground">-</span>}</td>
                    <td className="p-3 whitespace-nowrap">{s.username}</td>
                    <td className="p-3">
                      <Link href={`/members/${s._id}`} className="font-medium hover:underline">{fullName(s)}</Link>
                      {courseLabel(s) && <p className="text-xs text-muted-foreground">{courseLabel(s)}</p>}
                    </td>
                    <td className="p-3">{s.batches.length ? s.batches.map((b) => b.batchName).join(", ") : <span className="text-muted-foreground">None</span>}</td>
                    <td className="p-3">{s.teacher?.name || <span className="text-muted-foreground">None</span>}</td>
                    <td className="p-3"><Badge variant={s.isActive ? "outline" : "destructive"}>{s.isActive ? "Active" : "Inactive"}</Badge></td>
                    <td className="p-3">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setHistory(s)} aria-label={`Assignment history of ${fullName(s)}`}><History className="w-4 h-4" /></Button>
                        {data?.canAssign && <Button size="sm" variant="outline" onClick={() => setAssigning([s._id])}>Assign</Button>}
                        {rowActions?.(s._id)}
                        {user?.role === "org_admin" && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDeleting(s)} aria-label={`Delete ${fullName(s)}`} data-testid={`button-delete-student-${s._id}`}><Trash2 className="w-4 h-4" /></Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </ListState>
      <Pager page={page} pages={data?.pages || 1} onChange={(p) => { setPage(p); setSelected(new Set()); }} size={pageSize} onSizeChange={(n) => { setPageSize(n); setPage(1); setSelected(new Set()); }} />

      {assigning && <AssignDialog ids={assigning} options={options} onClose={() => { setAssigning(null); setSelected(new Set()); }} />}
      {deleting && <DeleteStudentDialog student={deleting} onClose={() => setDeleting(null)} />}
      {history && <HistoryDialog student={history} onClose={() => setHistory(null)} />}
    </div>
  );
}
