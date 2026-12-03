import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, BookOpen, ListPlus, Pencil, Trash2 } from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useMcqApi } from "@/mcq/lib/api";
import { Picker, ListState } from "@/academy/components/common";
import CourseImage from "@/academy/components/CourseImage";
import SyllabusChecklist from "@/academy/components/SyllabusChecklist";
import BulkSyllabusDialog from "@/academy/components/BulkSyllabusDialog";
import TopicDialog from "@/academy/components/TopicDialog";
import BatchLectureTopics, { type BatchSyllabus } from "@/academy/components/BatchLectureTopics";
import type { Batch, Course, CourseTopic } from "@/academy/lib/academy";
import { groupModules, NO_MODULE, percent, syllabusDays } from "@/academy/lib/syllabus";

type SyllabusCourse = Course & { canEdit: boolean };
type Renaming = { name: string };

const nameOf = (p?: { firstName?: string; lastName?: string } | null) => `${p?.firstName || ""} ${p?.lastName || ""}`.trim();

// A course's syllabus as module checklists. Staff choose a batch: its ticks are that batch's progress,
// from its lectures and from topics ticked here, and never touch another batch.
export default function SyllabusTopics({ course }: { course: SyllabusCourse }) {
  const api = useMcqApi();
  const { user } = useAuth();
  const { toast } = useToast();
  const staff = user?.role !== "student";
  const [form, setForm] = useState({ subject: "", title: "", day: "" });
  const [editingTopic, setEditingTopic] = useState<CourseTopic | null>(null);
  const [pickedBatch, setPickedBatch] = useState("");
  const [editing, setEditing] = useState(false);
  const [bulk, setBulk] = useState(false);
  const [renaming, setRenaming] = useState<Renaming | null>(null);
  const [newName, setNewName] = useState("");
  const [removingModule, setRemovingModule] = useState<string | null>(null);

  const key = ["/api/courses", course._id, "topics"];
  const { data: topics = [], isLoading, error } = useQuery({ queryKey: key, queryFn: () => api.get<CourseTopic[]>(`/api/courses/${course._id}/topics`) });
  const { data: allBatches = [] } = useQuery({ queryKey: ["/api/batches"], queryFn: () => api.get<Batch[]>("/api/batches"), enabled: staff });
  const batches = allBatches.filter((b) => b.courseId?._id === course._id);
  const batchId = batches.some((b) => b._id === pickedBatch) ? pickedBatch : batches.length === 1 ? batches[0]._id : "";
  const batchKey = ["/api/progress/batches", batchId, "syllabus"];
  const { data: progress } = useQuery({
    queryKey: batchKey,
    queryFn: () => api.get<BatchSyllabus>(`/api/progress/batches/${batchId}/syllabus`),
    enabled: !!batchId,
  });

  // Lecture dialogs and batch progress read the same syllabus.
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: key });
    queryClient.invalidateQueries({ queryKey: ["/api/progress/courses", course._id, "topics"] });
    queryClient.invalidateQueries({ queryKey: ["/api/progress/batches"] });
  };
  const failed = (err: Error) => toast({ title: "Not saved", description: err.message, variant: "destructive" });

  const add = useMutation({
    mutationFn: () => api.post(`/api/progress/courses/${course._id}/topics`, { ...form, day: form.day ? Number(form.day) : null }),
    onSuccess: () => { refresh(); setForm({ ...form, title: "" }); },
    onError: failed,
  });
  const remove = useMutation({ mutationFn: (id: string) => api.delete(`/api/progress/topics/${id}`), onSuccess: refresh, onError: failed });
  const rename = useMutation({
    mutationFn: (r: Renaming) => api.put(`/api/progress/courses/${course._id}/modules`, { from: r.name, to: newName }),
    onSuccess: () => { refresh(); setRenaming(null); },
    onError: failed,
  });
  const removeModule = useMutation({
    mutationFn: (name: string) => api.delete(`/api/progress/courses/${course._id}/modules?name=${encodeURIComponent(name)}`),
    onSuccess: () => { refresh(); setRemovingModule(null); toast({ title: "Module removed" }); },
    onError: failed,
  });
  const reorder = useMutation({ mutationFn: (ids: string[]) => api.put(`/api/progress/courses/${course._id}/topics/order`, { ids }), onSuccess: refresh, onError: failed });
  const tick = useMutation({
    mutationFn: ({ ids, done }: { ids: string[]; done: boolean }) => api.put(`/api/progress/batches/${batchId}/syllabus`, { topicIds: ids, done }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: batchKey }),
    onError: failed,
  });

  const modules = groupModules(topics);
  // Moves a topic within its module, or a whole module, by one place; the server saves the full order.
  const move = (list: string[][], from: number, to: number) => {
    if (to < 0 || to >= list.length) return;
    const next = [...list];
    [next[from], next[to]] = [next[to], next[from]];
    reorder.mutate(next.flat());
  };
  const moduleIds = modules.map((m) => m.topics.map((t) => t._id));
  const moveTopic = (topic: CourseTopic, by: number) => {
    const m = modules.findIndex((x) => x.name === topic.subject);
    const within = modules[m].topics.map((t) => [t._id]);
    const i = within.findIndex(([id]) => id === topic._id);
    if (i + by < 0 || i + by >= within.length) return;
    [within[i], within[i + by]] = [within[i + by], within[i]];
    reorder.mutate(moduleIds.map((ids, j) => (j === m ? within.flat() : ids)).flat());
  };

  // This batch's progress: topics its held lectures taught, and topics ticked for it here.
  const taughtBy = new Map<string, BatchSyllabus["lectures"]>();
  for (const l of progress?.lectures || []) {
    if (!l.taught) continue;
    for (const id of l.topicIds) taughtBy.set(id, [...(taughtBy.get(id) || []), l]);
  }
  const ticked = new Map((progress?.done || []).map((d) => [d.topicId, d]));
  const checked = new Set(topics.filter((t) => taughtBy.has(t._id) || ticked.has(t._id)).map((t) => t._id));
  const locked = new Set(taughtBy.keys());

  const days = syllabusDays(topics);
  const meta = (t: CourseTopic) => {
    const lectures = taughtBy.get(t._id);
    const tick = ticked.get(t._id);
    const plan = [t.day && `Day ${t.day}`, t.description, t.objectives && `Objectives: ${t.objectives}`, t.assignment && `Assignment: ${t.assignment}`].filter(Boolean);
    if (!lectures && !tick && !plan.length) return null;
    return (
      <>
      {!!plan.length && <p className="text-xs text-muted-foreground whitespace-pre-line" data-testid={`text-topic-plan-${t._id}`}>{plan.join(" · ")}</p>}
      {(lectures || tick) && <p className="text-xs text-muted-foreground">
        {lectures?.map((l) => `${l.title} (${l.date}${nameOf(l.teacherId) ? `, ${nameOf(l.teacherId)}` : ""})`).join(" · ")}
        {lectures && tick && " · "}
        {tick && `Ticked${tick.markedBy ? ` by ${tick.markedBy}` : ""} on ${new Date(tick.markedAt).toLocaleDateString()}`}
      </p>}
      </>
    );
  };

  const iconButton = "h-7 w-7";
  const topicActions = editing ? (t: CourseTopic) => (
    <div className="flex shrink-0">
      <Button variant="ghost" size="icon" className={iconButton} aria-label={`Move ${t.title} up`} onClick={() => moveTopic(t, -1)}><ArrowUp className="h-3.5 w-3.5" /></Button>
      <Button variant="ghost" size="icon" className={iconButton} aria-label={`Move ${t.title} down`} onClick={() => moveTopic(t, 1)}><ArrowDown className="h-3.5 w-3.5" /></Button>
      <Button variant="ghost" size="icon" className={iconButton} aria-label={`Edit ${t.title}`} onClick={() => setEditingTopic(t)}><Pencil className="h-3.5 w-3.5" /></Button>
      <Button variant="ghost" size="icon" className={`${iconButton} text-destructive`} aria-label={`Remove ${t.title}`} onClick={() => remove.mutate(t._id)}><Trash2 className="h-3.5 w-3.5" /></Button>
    </div>
  ) : undefined;
  const moduleActions = editing ? (m: { name: string }, i: number) => (
    <div className="flex">
      <Button variant="ghost" size="icon" className={iconButton} aria-label={`Move ${m.name || NO_MODULE} up`} onClick={() => move(moduleIds, i, i - 1)}><ArrowUp className="h-3.5 w-3.5" /></Button>
      <Button variant="ghost" size="icon" className={iconButton} aria-label={`Move ${m.name || NO_MODULE} down`} onClick={() => move(moduleIds, i, i + 1)}><ArrowDown className="h-3.5 w-3.5" /></Button>
      <Button variant="ghost" size="icon" className={iconButton} aria-label={`Rename ${m.name || NO_MODULE}`} onClick={() => { setNewName(m.name); setRenaming({ name: m.name }); }}><Pencil className="h-3.5 w-3.5" /></Button>
      <Button variant="ghost" size="icon" className={`${iconButton} text-destructive`} aria-label={`Remove ${m.name || NO_MODULE}`} onClick={() => setRemovingModule(m.name)}><Trash2 className="h-3.5 w-3.5" /></Button>
    </div>
  ) : undefined;

  return (
    <div className="space-y-4">
      <CourseImage course={course} readOnly={!course.canEdit} />

      {staff && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full max-w-xs">
            <Picker label="Batch" value={batchId} onChange={setPickedBatch} options={batches.map((b) => ({ value: b._id, label: b.batchName }))} placeholder={batches.length ? "Choose a batch to track" : "No batches for this course"} testId="select-syllabus-batch" />
          </div>
          {course.canEdit && (
            <>
              <Button variant="outline" onClick={() => setBulk(true)} data-testid="button-bulk-syllabus"><ListPlus className="mr-2 h-4 w-4" />Bulk Add Syllabus</Button>
              <Button variant={editing ? "default" : "outline"} onClick={() => setEditing((e) => !e)} data-testid="button-edit-syllabus"><Pencil className="mr-2 h-4 w-4" />{editing ? "Done editing" : "Edit syllabus"}</Button>
            </>
          )}
        </div>
      )}

      {batchId && progress && (
        <div className="space-y-1.5 rounded-lg border bg-card p-3" data-testid="batch-syllabus-progress">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <span className="font-medium">{progress.batch.batchName}: {checked.size}/{topics.length} topics completed · {percent(checked.size, topics.length)}%</span>
            <span className="text-xs text-muted-foreground">{topics.length - checked.size} pending{days.length ? ` · ${days.length} teaching days planned` : ""}</span>
          </div>
          <Progress value={percent(checked.size, topics.length)} className="h-2" aria-label="Batch syllabus progress" />
          <p className="text-xs text-muted-foreground">Topics are completed by the lectures that teach them, or by ticking them here. A topic a lecture taught can be changed in that lecture.</p>
        </div>
      )}

      {course.canEdit && (
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (form.title.trim()) add.mutate(); }}>
          <Input className="w-full sm:w-56" list={`modules-${course._id}`} placeholder="Module" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} aria-label="Module" data-testid="input-topic-subject" />
          <datalist id={`modules-${course._id}`}>{modules.filter((m) => m.name).map((m) => <option key={m.name} value={m.name} />)}</datalist>
          <Input className="w-20" type="number" min={1} max={1000} placeholder="Day" value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} aria-label="Day" data-testid="input-topic-day" />
          <Input className="min-w-[180px] flex-1" placeholder="Topic" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} aria-label="Topic" data-testid="input-topic-title" />
          <Button type="submit" disabled={!form.title.trim() || add.isPending} data-testid="button-add-topic">Add Topic</Button>
        </form>
      )}

      <ListState isLoading={isLoading} error={error} isEmpty={topics.length === 0} emptyText="No topics yet" icon={BookOpen}>
        <SyllabusChecklist
          key={batchId}
          idPrefix="syllabus"
          topics={topics}
          checked={checked}
          locked={locked}
          onChange={batchId && progress ? (ids, done) => tick.mutate({ ids: done ? ids : ids.filter((id) => !locked.has(id)), done }) : undefined}
          disabled={tick.isPending}
          meta={meta}
          topicActions={topicActions}
          moduleActions={moduleActions}
        />
      </ListState>

      {batchId && progress && <BatchLectureTopics progress={progress} topics={topics} />}

      {editingTopic && <TopicDialog topic={editingTopic} onClose={() => setEditingTopic(null)} onSaved={refresh} />}
      {bulk && <BulkSyllabusDialog courseId={course._id} courseTitle={course.title} existing={topics} onClose={() => setBulk(false)} onImported={refresh} />}

      <Dialog open={!!renaming} onOpenChange={(o) => { if (!o) setRenaming(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Rename module</DialogTitle></DialogHeader>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (renaming && newName.trim()) rename.mutate(renaming); }}>
            <Input autoFocus maxLength={200} value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="New name" data-testid="input-rename" />
            <p className="text-xs text-muted-foreground">Giving it another module's name merges the two.</p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenaming(null)}>Cancel</Button>
              <Button type="submit" disabled={!newName.trim() || rename.isPending}>Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={removingModule !== null} onOpenChange={(o) => { if (!o) setRemovingModule(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removingModule || NO_MODULE}?</AlertDialogTitle>
            <AlertDialogDescription>Its topics leave the syllabus. Lectures that taught them and students' progress records stay.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => removingModule !== null && removeModule.mutate(removingModule)} data-testid="button-confirm-remove-module">Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
