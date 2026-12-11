import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Users, Home, Camera, Loader2, UserMinus, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import ShareDialog from "@/components/sharing/ShareDialog";
import { useMcqApi } from "@/mcq/lib/api";
import { type McqAssignment, type OrgUser } from "@/mcq/lib/types";

// Existing app endpoint: returns the organization's users (teachers only see
// the students assigned to them).
export function useOrgUsers(enabled = true) {
  return useQuery<OrgUser[]>({ queryKey: ["/api/users"], enabled });
}

function invalidateTest(testId: string) {
  queryClient.invalidateQueries({ queryKey: ["/api/mcq/tests"] });
  queryClient.invalidateQueries({ queryKey: ["/api/mcq/tests", testId] });
}

interface BaseProps {
  testId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface StudentHit { _id: string; name: string; username: string; studentId: string; batches: string[]; assigned: boolean }
interface StudentPage { students: StudentHit[]; total: number; page: number; pages: number }

// Search the students this person may assign (server side, one page at a time), pick any number,
// review them, then assign. Students already on the test are shown but can't be picked again.
export function AssignStudentsDialog({ testId, open, onOpenChange, mode }: BaseProps & { mode: "class" | "home" }) {
  const api = useMcqApi();
  const { toast } = useToast();
  const [selected, setSelected] = useState<Map<string, StudentHit>>(new Map());
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => { setQuery(q.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/mcq/tests", testId, "students", query, page],
    queryFn: () => api.get<StudentPage>(`/api/mcq/tests/${testId}/students?q=${encodeURIComponent(query)}&page=${page}`),
    enabled: open && !!testId,
    placeholderData: (previous) => previous,
  });
  const hits = data?.students || [];
  const free = hits.filter((s) => !s.assigned);
  const reset = () => { setSelected(new Map()); setQ(""); setQuery(""); setPage(1); };

  const assign = useMutation({
    mutationFn: () => api.post<{ message?: string }>(`/api/mcq/tests/${testId}/assign`, { studentIds: [...selected.keys()], allowHomeTest: mode === "home" }),
    onSuccess: (result) => {
      if (testId) invalidateTest(testId);
      queryClient.invalidateQueries({ queryKey: ["/api/mcq/tests", testId, "students"] });
      const count = selected.size;
      reset();
      onOpenChange(false);
      toast({
        title: mode === "home" ? `${count} student(s) assigned for home test` : `${count} student(s) assigned for class test`,
        description: result?.message || (mode === "home" ? "Camera monitoring will be enabled for these students." : undefined),
      });
    },
    onError: (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const toggle = (s: StudentHit) => setSelected((prev) => {
    const next = new Map(prev);
    if (next.has(s._id)) next.delete(s._id); else next.set(s._id, s);
    return next;
  });
  const allOnPage = free.length > 0 && free.every((s) => selected.has(s._id));
  const togglePage = () => setSelected((prev) => {
    const next = new Map(prev);
    free.forEach((s) => (allOnPage ? next.delete(s._id) : next.set(s._id, s)));
    return next;
  });

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {mode === "home" ? <><Home className="w-5 h-5 text-primary" />Assign to Home</> : <><Users className="w-5 h-5" />Assign for Class</>}
          </DialogTitle>
          <DialogDescription>
            {mode === "home" ? "Search and select students to assign this test for home with camera monitoring." : "Search and select students to assign this test for classroom."}
          </DialogDescription>
        </DialogHeader>
        {mode === "home" && (
          <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-md p-3 flex items-start gap-2">
            <Camera className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Students assigned to home will be required to enable their camera and share their screen during the test. Face detection monitoring stays active throughout.
            </p>
          </div>
        )}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            className="pl-9"
            placeholder="Search by name, username or student ID"
            aria-label="Search students"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            data-testid="input-search-students"
          />
        </div>
        <div className="flex items-center justify-between">
          <Label>{data ? `${data.total} student(s) found` : "Searching"} · {selected.size} selected</Label>
          {free.length > 0 && (
            <Button variant="ghost" size="sm" onClick={togglePage} data-testid="button-select-all-students">
              {allOnPage ? "Deselect this page" : "Select this page"}
            </Button>
          )}
        </div>
        <div className="max-h-64 overflow-y-auto border border-border rounded-md divide-y" data-testid="list-students">
          {isLoading ? (
            <div className="space-y-2 p-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
          ) : error ? (
            <p className="text-destructive text-sm text-center py-4">{(error as Error).message}</p>
          ) : hits.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-4">{query ? `No students match "${query}"` : "No students available"}</p>
          ) : hits.map((s) => (
            <label key={s._id} className={`flex items-center gap-3 px-3 py-2 text-sm ${s.assigned ? "opacity-60" : "cursor-pointer hover:bg-muted/40"}`}>
              <Checkbox checked={s.assigned || selected.has(s._id)} disabled={s.assigned} onCheckedChange={() => toggle(s)} data-testid={`checkbox-student-${s._id}`} />
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-foreground truncate">{s.name}</span>
                <span className="block text-xs text-muted-foreground truncate">
                  {[s.username, s.studentId && s.studentId !== s.username ? `ID ${s.studentId}` : "", s.batches.join(", ")].filter(Boolean).join(" · ")}
                </span>
              </span>
              {s.assigned && <Badge variant="secondary">Assigned</Badge>}
            </label>
          ))}
        </div>
        {data && data.pages > 1 && (
          <div className="flex items-center justify-center gap-3 text-sm">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span>Page {page} of {data.pages}</span>
            <Button variant="outline" size="sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        )}
        {selected.size > 0 && (
          <div className="space-y-1">
            <Label>Selected</Label>
            <div className="flex flex-wrap gap-1.5" data-testid="selected-students">
              {[...selected.values()].map((s) => (
                <Badge key={s._id} variant="outline" className="gap-1">
                  {s.name}
                  <button type="button" aria-label={`Remove ${s.name}`} onClick={() => toggle(s)}><X className="w-3 h-3" /></button>
                </Badge>
              ))}
            </div>
          </div>
        )}
        <Button className="w-full" disabled={selected.size === 0 || assign.isPending} onClick={() => assign.mutate()} data-testid="button-confirm-assign">
          {assign.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {mode === "home" ? `Assign to Home (${selected.size})` : `Assign to Class (${selected.size})`}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export function ManageAssignmentsDialog({ testId, open, onOpenChange }: BaseProps) {
  const api = useMcqApi();
  const { toast } = useToast();
  const [selected, setSelected] = useState<string[]>([]);

  const { data: assignments, isLoading } = useQuery({
    queryKey: ["/api/mcq/tests", testId, "assignments"],
    queryFn: () => api.get<McqAssignment[]>(`/api/mcq/tests/${testId}/assignments`),
    enabled: !!testId && open,
  });

  const unassign = useMutation({
    mutationFn: () => api.post<{ results: { unassigned: boolean }[] }>(`/api/mcq/tests/${testId}/unassign`, { studentIds: selected }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/mcq/tests", testId, "assignments"] });
      if (testId) invalidateTest(testId);
      setSelected([]);
      const failed = data.results.filter((r) => !r.unassigned).length;
      if (failed > 0) {
        toast({ title: "Some students could not be unassigned", description: `${failed} student(s) have already submitted and cannot be removed.`, variant: "destructive" });
      } else {
        toast({ title: "Students unassigned successfully" });
      }
    },
    onError: (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const removable = (assignments || []).filter((a) => !a.hasSubmitted).map((a) => a.studentId);
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) setSelected([]); onOpenChange(v); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><UserMinus className="w-5 h-5" />Manage Assignments</DialogTitle>
          <DialogDescription>View assigned students and unassign if needed. Students who have already submitted cannot be unassigned.</DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <div className="space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
        ) : !assignments || assignments.length === 0 ? (
          <p className="text-muted-foreground text-sm text-center py-4">No students assigned to this test</p>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>{selected.length} selected for removal</Label>
              <Button variant="ghost" size="sm" onClick={() => setSelected(selected.length === removable.length ? [] : removable)} data-testid="button-select-all-unassign">
                {selected.length === removable.length && removable.length > 0 ? "Deselect All" : "Select All"}
              </Button>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-2 border border-border rounded-md p-3">
              {assignments.map((a) => (
                <label key={a._id} className="flex items-center gap-2 cursor-pointer text-sm">
                  <Checkbox checked={selected.includes(a.studentId)} disabled={a.hasSubmitted} onCheckedChange={() => toggle(a.studentId)} data-testid={`checkbox-unassign-${a.studentId}`} />
                  <span className="text-foreground">{a.studentName}</span>
                  {a.allowHomeTest && <Badge variant="secondary" className="text-[10px] px-1.5 py-0"><Home className="w-2.5 h-2.5 mr-0.5" />Home</Badge>}
                  {a.hasSubmitted && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Submitted</Badge>}
                  <span className="text-xs text-muted-foreground ml-auto truncate">{a.studentEmail}</span>
                </label>
              ))}
            </div>
            <Button className="w-full" variant="destructive" disabled={selected.length === 0 || unassign.isPending} onClick={() => unassign.mutate()} data-testid="button-confirm-unassign">
              {unassign.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              <UserMinus className="w-4 h-4 mr-2" />
              Unassign ({selected.length})
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// Internal collaboration: the owner or an admin shares the test with colleagues who use MCQ.
// "Can edit" lets them work on it like the owner (questions, settings, assigning students);
// "Can view" lets them read it and follow results. Students are never listed (they get assignments).
export function ShareTestDialog({ testId, open, onOpenChange, title }: BaseProps & { title: string }) {
  const api = useMcqApi();
  if (!open) return null;
  return (
    <ShareDialog
      title={title}
      description="Pick colleagues who use MCQ. You can change their access or remove it any time."
      recipientsUrl="/api/mcq/tests/share-recipients"
      sharesUrl={`/api/mcq/tests/${testId}/shares`}
      permissions={["edit", "view"]}
      share={(recipientIds, permission) => api.post(`/api/mcq/tests/${testId}/share`, { recipientIds, permission })}
      revoke={(id) => api.post(`/api/mcq/tests/${testId}/unshare`, { teacherId: id })}
      onClose={() => onOpenChange(false)}
    />
  );
}
