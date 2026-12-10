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
import { Loader2 } from "lucide-react";
import { useMcqApi } from "@/mcq/lib/api";
import { Picker, StatusBadge } from "@/academy/components/common";
import { REFERRAL_STATUSES, REWARD_TYPES, dateOf, personName, rewardLabel, rewardValue, type Referral } from "@/academy/lib/referrals";

type Person = { _id: string; firstName: string; lastName: string; username?: string };

// One referral for staff: status, assignment, notes, linking the student it became, and rewards.
export function ReferralDialog({ id, canAssign, onClose }: { id: string; canAssign: boolean; onClose: () => void }) {
  const api = useMcqApi();
  const { user } = useAuth();
  const { toast } = useToast();
  const [note, setNote] = useState("");
  const [studentQ, setStudentQ] = useState("");
  const [reward, setReward] = useState({ type: "fee_concession", amount: "", description: "" });
  const canReward = user?.role === "org_admin" || user?.permissions?.referralRewards === true;

  const { data: r } = useQuery({ queryKey: ["/api/referrals", "detail", id], queryFn: () => api.get<Referral>(`/api/referrals/${id}`) });
  const { data: staff } = useQuery({ queryKey: ["/api/referrals/staff"], queryFn: () => api.get<Person[]>("/api/referrals/staff"), enabled: canAssign });
  const { data: students } = useQuery({
    queryKey: ["/api/referrals/students", studentQ],
    queryFn: () => api.get<Person[]>(`/api/referrals/students?q=${encodeURIComponent(studentQ)}`),
    enabled: !!r && r.status !== "admitted" && studentQ.length >= 2,
  });

  const done = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/referrals"] });
    queryClient.invalidateQueries({ queryKey: ["/api/referrals/rewards"] });
  };
  const fail = (e: Error) => toast({ title: "Couldn't save", description: e.message, variant: "destructive" });
  const update = useMutation({ mutationFn: (body: Record<string, unknown>) => api.put(`/api/referrals/${id}`, body), onSuccess: () => { setNote(""); done(); }, onError: fail });
  const admit = useMutation({ mutationFn: (studentId: string) => api.post(`/api/referrals/${id}/admit`, { studentId }), onSuccess: done, onError: fail });
  const addReward = useMutation({
    mutationFn: () => api.post(`/api/referrals/${id}/rewards`, { ...reward, amount: Number(reward.amount || 0) }),
    onSuccess: () => { setReward({ type: "fee_concession", amount: "", description: "" }); done(); toast({ title: "Reward recorded", description: "It waits for approval." }); },
    onError: fail,
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{r ? `${r.friendName} · ${r.referralCode}` : "Referral"}</DialogTitle>
          <DialogDescription>{r ? `Referred by ${personName(r.referrerId)} on ${dateOf(r.createdAt)}` : "Loading"}</DialogDescription>
        </DialogHeader>
        {!r ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : (
          <div className="space-y-4 text-sm">
            <dl className="grid grid-cols-2 gap-2">
              <div><dt className="text-muted-foreground">Phone</dt><dd><a className="underline" href={`tel:${r.friendPhone}`}>{r.friendPhone}</a></dd></div>
              <div><dt className="text-muted-foreground">Course</dt><dd>{r.courseId?.title || "—"}</dd></div>
              <div><dt className="text-muted-foreground">Location</dt><dd>{r.location || "—"}</dd></div>
              <div><dt className="text-muted-foreground">Joined as</dt><dd>{r.newStudentId ? personName(r.newStudentId) : "—"}</dd></div>
              {r.details && <div className="col-span-2"><dt className="text-muted-foreground">Details</dt><dd className="whitespace-pre-wrap">{r.details}</dd></div>}
            </dl>

            <div className="grid sm:grid-cols-2 gap-3">
              <Picker testId="select-referral-status" label="Status" value={r.status} onChange={(v) => update.mutate({ status: v })} options={REFERRAL_STATUSES.filter((s) => s !== "admitted" || r.newStudentId).map((s) => ({ value: s, label: s.replace("_", " ") }))} />
              {canAssign && (
                <Picker testId="select-referral-assignee" label="Assigned to" value={r.assignedTo?._id || ""} onChange={(v) => update.mutate({ assignedTo: v || null })} options={(staff || []).map((p) => ({ value: p._id, label: personName(p) }))} placeholder="Unassigned" />
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="ref-note">Add a note (staff only)</Label>
              <div className="flex gap-2">
                <Textarea id="ref-note" rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
                <Button disabled={!note.trim() || update.isPending} onClick={() => update.mutate({ note })}>Add</Button>
              </div>
            </div>

            {r.status !== "admitted" && (
              <div className="space-y-1">
                <Label htmlFor="ref-student">Admitted? Link the new student</Label>
                <Input id="ref-student" placeholder="Search the student by name or username" value={studentQ} onChange={(e) => setStudentQ(e.target.value)} />
                <div className="flex flex-wrap gap-2">
                  {(students || []).map((s) => (
                    <Button key={s._id} size="sm" variant="outline" disabled={admit.isPending} onClick={() => admit.mutate(s._id)}>{personName(s)} ({s.username})</Button>
                  ))}
                </div>
              </div>
            )}

            {r.status === "admitted" && (
              <div className="space-y-2">
                <h3 className="font-medium">Rewards</h3>
                {(r.rewards || []).map((w) => (
                  <p key={w._id}>{rewardLabel(w.type)} {rewardValue(w)} {w.description && `· ${w.description}`} <StatusBadge status={w.status} /></p>
                ))}
                {canReward && (
                  <div className="grid sm:grid-cols-3 gap-2 items-end">
                    <Picker testId="select-reward-type" label="Reward type" value={reward.type} onChange={(v) => setReward((x) => ({ ...x, type: v }))} options={REWARD_TYPES.map((t) => ({ value: t.value, label: t.label }))} />
                    <div className="space-y-1">
                      <Label htmlFor="reward-amount">{reward.type === "percentage" ? "Percent" : "Amount"}</Label>
                      <Input id="reward-amount" type="number" min={0} value={reward.amount} onChange={(e) => setReward((x) => ({ ...x, amount: e.target.value }))} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="reward-desc">Description</Label>
                      <Input id="reward-desc" maxLength={500} value={reward.description} onChange={(e) => setReward((x) => ({ ...x, description: e.target.value }))} />
                    </div>
                    <Button className="sm:col-span-3" disabled={addReward.isPending} onClick={() => addReward.mutate()}>Record reward</Button>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1">
              <h3 className="font-medium">History</h3>
              <ul className="space-y-1">
                {r.history.slice().reverse().map((h) => (
                  <li key={h._id} className="text-xs"><span className="text-muted-foreground">{dateOf(h.createdAt)} · {h.byName}{h.internal ? " · internal" : ""}:</span> {h.body}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
