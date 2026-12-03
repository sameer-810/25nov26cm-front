import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useMcqApi } from "@/mcq/lib/api";
import type { CourseTopic } from "@/academy/lib/academy";

// Edits one syllabus topic: its name, teaching day and what the day covers.
export default function TopicDialog({ topic, onClose, onSaved }: { topic: CourseTopic; onClose: () => void; onSaved: () => void }) {
  const api = useMcqApi();
  const { toast } = useToast();
  const [form, setForm] = useState({
    title: topic.title, day: topic.day ? String(topic.day) : "",
    description: topic.description || "", objectives: topic.objectives || "", assignment: topic.assignment || "",
  });
  const set = (field: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const save = useMutation({
    mutationFn: () => api.put(`/api/progress/topics/${topic._id}`, { ...form, day: form.day ? Number(form.day) : null }),
    onSuccess: () => { onSaved(); onClose(); },
    onError: (err: Error) => toast({ title: "Not saved", description: err.message, variant: "destructive" }),
  });

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Edit topic</DialogTitle></DialogHeader>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (form.title.trim()) save.mutate(); }}>
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <div className="space-y-1">
              <Label htmlFor="topic-title">Topic</Label>
              <Input id="topic-title" autoFocus maxLength={300} value={form.title} onChange={set("title")} data-testid="input-topic-edit-title" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="topic-day">Day</Label>
              <Input id="topic-day" type="number" min={1} max={1000} value={form.day} onChange={set("day")} data-testid="input-topic-edit-day" />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="topic-description">Description</Label>
            <Textarea id="topic-description" rows={2} maxLength={2000} value={form.description} onChange={set("description")} data-testid="input-topic-edit-description" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="topic-objectives">Learning objectives</Label>
            <Textarea id="topic-objectives" rows={2} maxLength={2000} value={form.objectives} onChange={set("objectives")} data-testid="input-topic-edit-objectives" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="topic-assignment">Practical assignment</Label>
            <Textarea id="topic-assignment" rows={2} maxLength={2000} value={form.assignment} onChange={set("assignment")} data-testid="input-topic-edit-assignment" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!form.title.trim() || save.isPending} data-testid="button-topic-edit-save">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
