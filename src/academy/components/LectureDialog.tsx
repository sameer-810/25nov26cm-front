import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ListChecks, Loader2, Plus, X } from "lucide-react";
import { useMcqApi } from "@/mcq/lib/api";
import { LECTURE_STATUSES, peopleOptions, toOptions, type Batch, type CourseTopic, type Lecture, type Person } from "@/academy/lib/academy";
import { Picker } from "@/academy/components/common";
import QuickBatchForm from "@/academy/components/QuickBatchForm";
import SyllabusChecklist from "@/academy/components/SyllabusChecklist";
import { Checkbox } from "@/components/ui/checkbox";
import { syllabusDays } from "@/academy/lib/syllabus";

// The syllabus topics a saved lecture taught: its list, or the one topic of an older lecture.
const savedTopicIds = (lecture: Lecture | null): string[] => {
  const listed = (lecture?.coveredTopics || []).map((c) => (typeof c.topicId === "string" ? c.topicId : c.topicId?._id || "")).filter(Boolean);
  return listed.length ? listed : lecture?.topicId?._id ? [lecture.topicId._id] : [];
};

interface Props {
  lecture: Lecture | null;
  defaultDate: string;
  onClose: () => void;
}

export default function LectureDialog({ lecture, defaultDate, onClose }: Props) {
  const api = useMcqApi();
  const { user } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState({
    title: lecture?.title || "",
    batchId: lecture?.batchId?._id || "",
    teacherId: lecture?.teacherId?._id || "",
    date: lecture?.date || defaultDate,
    startTime: lecture?.startTime || "",
    endTime: lecture?.endTime || "",
    room: lecture?.room || "",
    status: lecture?.status || "scheduled",
    notes: lecture?.notes || "",
    subject: lecture?.subject || "",
    portion: lecture?.portion || "",
    description: lecture?.description || "",
  });
  const set = (field: keyof typeof form, value: string) => setForm((f) => ({ ...f, [field]: value }));
  const [topicIds, setTopicIds] = useState<string[]>(() => savedTopicIds(lecture));
  const [customTopics, setCustomTopics] = useState<string[]>(lecture?.customTopics || []);
  const [customDraft, setCustomDraft] = useState("");
  const [showSyllabus, setShowSyllabus] = useState(false);
  const [teachAgain, setTeachAgain] = useState(false);
  const addCustom = () => {
    const text = customDraft.trim();
    if (text && !customTopics.includes(text)) setCustomTopics([...customTopics, text]);
    setCustomDraft("");
  };
  const chooseTeacher = user?.role !== "teacher";
  const [creatingBatch, setCreatingBatch] = useState(false);

  const { data: batches } = useQuery({ queryKey: ["/api/batches"], queryFn: () => api.get<Batch[]>("/api/batches") });
  // The syllabus of the chosen batch's course, so the lecture can name the topic it covers.
  const courseId = (batches || []).find((b) => b._id === form.batchId)?.courseId?._id;
  const { data: topics } = useQuery({
    queryKey: ["/api/progress/courses", courseId, "topics"],
    queryFn: () => api.get<CourseTopic[]>(`/api/progress/courses/${courseId}/topics`).catch(() => [] as CourseTopic[]),
    enabled: !!courseId,
  });
  const days = syllabusDays(topics || []);
  // Choosing a teaching day selects that day's topics; the teacher then unticks any not actually taught.
  const pickDay = (value: string) => {
    const day = Number(value);
    const ofDay = (topics || []).filter((t) => t.day === day);
    setTopicIds(ofDay.map((t) => t._id));
    setShowSyllabus(true);
    if (ofDay[0]) setForm((f) => ({ ...f, subject: f.subject || ofDay[0].subject || "", title: f.title || `Day ${day}: ${ofDay[0].title}` }));
  };
  const { data: teachers } = useQuery({
    queryKey: ["/api/lectures/teachers"],
    queryFn: () => api.get<Person[]>("/api/lectures/teachers"),
    enabled: chooseTeacher,
  });

  const done = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/lectures"] });
    onClose();
  };
  const failed = (err: Error) => toast({ title: "Not saved", description: err.message, variant: "destructive" });

  const save = useMutation({
    mutationFn: () => {
      const { teacherId, status, ...rest } = form;
      const body = { ...rest, topicIds, customTopics, allowRepeatTopic: teachAgain, ...(chooseTeacher && teacherId ? { teacherId } : {}) };
      return lecture ? api.put(`/api/lectures/${lecture._id}`, { ...body, status }) : api.post("/api/lectures", body);
    },
    onSuccess: done,
    onError: failed,
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/api/lectures/${lecture?._id}`),
    onSuccess: done,
    onError: failed,
  });

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{lecture ? "Edit Lecture" : "New Lecture"}</DialogTitle>
          <DialogDescription>A lecture can't overlap another for the same teacher or batch.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <div className="space-y-1">
            <Label htmlFor="lecture-title">Lecture topic</Label>
            <Input id="lecture-title" required maxLength={200} value={form.title} onChange={(e) => set("title", e.target.value)} data-testid="input-lecture-title" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex items-end gap-2">
              <div className="flex-1 min-w-0">
                <Picker label="Batch" value={form.batchId} onChange={(v) => { set("batchId", v); setTopicIds([]); }} options={(batches || []).map((b) => ({ value: b._id, label: b.batchName }))} testId="select-lecture-batch" />
              </div>
              <Button type="button" variant="outline" size="icon" aria-label="Create batch" title="Create batch" onClick={() => setCreatingBatch((open) => !open)} data-testid="button-new-batch">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            {creatingBatch && (
              <QuickBatchForm
                defaultDate={form.date}
                chooseTeacher={chooseTeacher}
                onCancel={() => setCreatingBatch(false)}
                onCreated={(batch) => { set("batchId", batch._id); setTopicIds([]); setCreatingBatch(false); }}
              />
            )}
            {chooseTeacher && <Picker label="Teacher" value={form.teacherId} onChange={(v) => set("teacherId", v)} options={peopleOptions(teachers)} placeholder="Batch teacher" testId="select-lecture-teacher" />}
            <div className="space-y-1">
              <Label htmlFor="lecture-date">Date</Label>
              <Input id="lecture-date" type="date" required value={form.date} onChange={(e) => set("date", e.target.value)} data-testid="input-lecture-date" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="lecture-start">Start</Label>
                <Input id="lecture-start" type="time" required value={form.startTime} onChange={(e) => set("startTime", e.target.value)} data-testid="input-lecture-start" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="lecture-end">End</Label>
                <Input id="lecture-end" type="time" required value={form.endTime} onChange={(e) => set("endTime", e.target.value)} data-testid="input-lecture-end" />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="lecture-room">Room or link</Label>
              <Input id="lecture-room" maxLength={300} value={form.room} onChange={(e) => set("room", e.target.value)} data-testid="input-lecture-room" />
            </div>
            {lecture && <Picker label="Status" value={form.status} onChange={(v) => set("status", v)} options={toOptions(LECTURE_STATUSES)} testId="select-lecture-status" />}
          </div>
          <div className="space-y-1">
            <Label htmlFor="lecture-subject">Subject or module</Label>
            <Input id="lecture-subject" maxLength={200} value={form.subject} onChange={(e) => set("subject", e.target.value)} data-testid="input-lecture-subject" />
          </div>
          <fieldset className="space-y-2 rounded-md border p-3">
            <legend className="px-1 text-sm font-medium">Topics taught in this lecture</legend>
            <p className="text-xs text-muted-foreground">
              Ticks here count for this lecture and this batch only. Students marked present complete these topics.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" disabled={!topics?.length} onClick={() => setShowSyllabus((s) => !s)} data-testid="button-select-syllabus">
                <ListChecks className="mr-2 h-4 w-4" />{showSyllabus ? "Hide syllabus" : "Select from existing syllabus"}
              </Button>
              <span className="text-xs text-muted-foreground" data-testid="text-topics-selected">
                {!form.batchId ? "Choose a batch to see its course syllabus" : !topics?.length ? "This batch's course has no syllabus yet" : `${topicIds.length} syllabus topic${topicIds.length === 1 ? "" : "s"} selected`}
              </span>
            </div>
            {!!days.length && (
              <div className="max-w-xs">
                <Picker label="Teaching day" value="" onChange={pickDay} options={days.map((d) => ({ value: String(d), label: `Day ${d} (${(topics || []).filter((t) => t.day === d).length} topics)` }))} placeholder="Choose a day to select its topics" testId="select-lecture-day" />
              </div>
            )}
            {showSyllabus && !!topics?.length && (
              <div className="max-h-80 overflow-y-auto pr-1">
                <SyllabusChecklist
                  idPrefix="lecture"
                  topics={topics}
                  checked={new Set(topicIds)}
                  defaultOpen={false}
                  onChange={(ids, done) => {
                    setTopicIds((cur) => (done ? [...cur, ...ids.filter((id) => !cur.includes(id))] : cur.filter((id) => !ids.includes(id))));
                    const first = topics.find((t) => t._id === ids[0]);
                    if (done && first) setForm((f) => ({ ...f, subject: f.subject || first.subject || "", title: f.title || first.title }));
                  }}
                />
              </div>
            )}
            {!!topicIds.length && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Checkbox checked={teachAgain} onCheckedChange={(v) => setTeachAgain(v === true)} data-testid="checkbox-teach-again" />
                Teach again: save even if this batch was already taught one of these topics on this date
              </label>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="lecture-custom-topic" className="text-xs">Add a custom topic (not in the syllabus)</Label>
              <div className="flex gap-2">
                <Input id="lecture-custom-topic" maxLength={300} value={customDraft} onChange={(e) => setCustomDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }} data-testid="input-custom-topic" />
                <Button type="button" variant="outline" disabled={!customDraft.trim() || customTopics.length >= 50} onClick={addCustom} data-testid="button-add-custom-topic">Add</Button>
              </div>
              {!!customTopics.length && (
                <ul className="flex flex-wrap gap-1.5">
                  {customTopics.map((t) => (
                    <li key={t} className="flex items-center gap-1 rounded-md border bg-muted px-2 py-0.5 text-xs">
                      {t}
                      <button type="button" aria-label={`Remove ${t}`} onClick={() => setCustomTopics(customTopics.filter((x) => x !== t))}><X className="h-3 w-3" /></button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </fieldset>
          <div className="space-y-1">
            <Label htmlFor="lecture-portion">Portion taught</Label>
            <Input id="lecture-portion" maxLength={1000} placeholder="e.g. Chapter 1, pages 1-10" value={form.portion} onChange={(e) => set("portion", e.target.value)} data-testid="input-lecture-portion" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="lecture-description">What was taught</Label>
            <Textarea id="lecture-description" rows={2} maxLength={2000} value={form.description} onChange={(e) => set("description", e.target.value)} data-testid="input-lecture-description" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="lecture-notes">Notes</Label>
            <Textarea id="lecture-notes" rows={2} maxLength={2000} value={form.notes} onChange={(e) => set("notes", e.target.value)} data-testid="input-lecture-notes" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" className="flex-1" disabled={save.isPending || !form.batchId} data-testid="button-submit-lecture">
              {save.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Save Lecture
            </Button>
            {lecture && <Button type="button" variant="ghost" className="text-destructive" disabled={remove.isPending} onClick={() => remove.mutate()} data-testid="button-delete-lecture">Delete</Button>}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
