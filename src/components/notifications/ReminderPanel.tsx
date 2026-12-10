import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlarmClock } from "lucide-react";
import { useMcqApi } from "@/mcq/lib/api";
import { StatusBadge } from "@/academy/components/common";

interface Reminder { _id: string; dueAt: string; note: string; state: "pending" | "overdue" | "completed" | "dismissed" }

const TONES: Record<Reminder["state"], string> = {
  pending: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200",
  overdue: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200",
  completed: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200",
  dismissed: "bg-muted text-muted-foreground",
};

// The signed-in person's timed reminders on one lead or invoice: set one, mark done, dismiss.
// The server sends each once when due, with the reminder sound.
export function ReminderPanel({ kind, refId }: { kind: "lead" | "fee"; refId: string }) {
  const api = useMcqApi();
  const { toast } = useToast();
  const [dueAt, setDueAt] = useState("");
  const [note, setNote] = useState("");
  const key = ["/api/reminders", refId];
  const { data } = useQuery({ queryKey: key, queryFn: () => api.get<Reminder[]>(`/api/reminders?refId=${refId}`) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: key });
  const fail = (e: Error) => toast({ title: "Couldn't save the reminder", description: e.message, variant: "destructive" });
  const add = useMutation({
    mutationFn: () => api.post(kind === "lead" ? `/api/enquiries/${refId}/reminders` : `/api/fees/invoices/${refId}/reminders`, { dueAt: new Date(dueAt).toISOString(), note }),
    onSuccess: () => { setDueAt(""); setNote(""); refresh(); },
    onError: fail,
  });
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/api/reminders/${id}`, { status }),
    onSuccess: refresh,
    onError: fail,
  });

  return (
    <section className="space-y-2" aria-label="Reminders">
      <h3 className="text-sm font-medium flex items-center gap-2"><AlarmClock className="w-4 h-4" />{kind === "lead" ? "Follow-up reminders" : "Payment reminders"}</h3>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (dueAt) add.mutate(); }}>
        <div className="space-y-1">
          <Label htmlFor={`rem-at-${refId}`} className="text-xs">Remind me at</Label>
          <Input id={`rem-at-${refId}`} type="datetime-local" required value={dueAt} onChange={(e) => setDueAt(e.target.value)} className="w-52" data-testid="input-reminder-at" />
        </div>
        <div className="space-y-1 flex-1 min-w-32">
          <Label htmlFor={`rem-note-${refId}`} className="text-xs">Note</Label>
          <Input id={`rem-note-${refId}`} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <Button type="submit" size="sm" disabled={!dueAt || add.isPending} data-testid="button-add-reminder">Set reminder</Button>
      </form>
      {!!data?.length && (
        <ul className="divide-y text-sm">
          {data.map((r) => (
            <li key={r._id} className="py-1.5 flex flex-wrap items-center gap-2">
              <span>{new Date(r.dueAt).toLocaleString()}</span>
              <StatusBadge status={r.state} tone={TONES[r.state]} />
              {r.note && <span className="text-muted-foreground">{r.note}</span>}
              {["pending", "overdue"].includes(r.state) && (
                <span className="ml-auto flex gap-1">
                  <Button size="sm" variant="ghost" className="h-7" onClick={() => setStatus.mutate({ id: r._id, status: "completed" })}>Done</Button>
                  <Button size="sm" variant="ghost" className="h-7" onClick={() => setStatus.mutate({ id: r._id, status: "dismissed" })}>Dismiss</Button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
