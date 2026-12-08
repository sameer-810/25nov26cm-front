import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useMcqApi } from "@/mcq/lib/api";
import { useAuth } from "@/lib/auth";
import { queryClient } from "@/lib/queryClient";
import { downloadAuthorized } from "@/lib/download";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Paperclip } from "lucide-react";
import { ListState, StatusBadge } from "@/academy/components/common";
import { ApproverPickers } from "./ApproverPickers";
import { KEY, STATUS_TONE, approverNames, dateTime, day, money, nameOf, statusOf, type ClaimDetail } from "./lib";

const Field = ({ label, value }: { label: string; value?: string }) => (value ? (
  <div><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words">{value}</dd></div>
) : null);

const nowLocal = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function RequestDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const api = useMcqApi();
  const { token, user } = useAuth();
  const { toast } = useToast();
  const [mode, setMode] = useState<"" | "pay" | "reject" | "approvers">("");
  const [pay, setPay] = useState({ paidBy: "", paidAt: "", reference: "", remarks: "" });
  const [reason, setReason] = useState("");
  const [approvers, setApprovers] = useState<[string, string]>(["", ""]);
  const { data: claim, isLoading, error } = useQuery({ queryKey: [KEY, "one", id], queryFn: () => api.get<ClaimDetail>(`${KEY}/${id}`) });

  const act = useMutation({
    mutationFn: () => (mode === "pay" ? api.post(`${KEY}/${id}/pay`, { ...pay, paidAt: new Date(pay.paidAt).toISOString() })
      : mode === "reject" ? api.post(`${KEY}/${id}/reject`, { reason })
      : api.put(`${KEY}/${id}/approvers`, { approvers: approvers.filter(Boolean) })),
    onSuccess: () => { toast({ title: mode === "pay" ? "Marked as paid" : mode === "reject" ? "Request rejected" : "Approvers changed" }); setMode(""); },
    onError: (err: Error) => toast({ title: "Not saved", description: err.message, variant: "destructive" }),
    // Also after a refusal: someone else may have settled it meanwhile.
    onSettled: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
  });

  const open = (next: "pay" | "reject" | "approvers") => {
    if (next === "pay") setPay({ paidBy: [user?.firstName, user?.lastName].filter(Boolean).join(" "), paidAt: nowLocal(), reference: "", remarks: "" });
    if (next === "approvers") setApprovers([claim?.approvers?.[0]?._id || "", claim?.approvers?.[1]?._id || ""]);
    if (next === "reject") setReason("");
    setMode(next);
  };
  const download = (path: string, name: string) => downloadAuthorized(path, token, name)
    .catch((err: Error) => toast({ title: "Could not download", description: err.message, variant: "destructive" }));
  const blocked = mode === "pay" ? !pay.paidAt : mode === "reject" ? !reason.trim() : !approvers[0];
  const d = claim?.decision;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="break-words pr-6">{claim ? claim.title || claim.type : "Request"}</DialogTitle></DialogHeader>
        <ListState isLoading={isLoading} error={error} isEmpty={!claim} emptyText="Request not found" icon={Paperclip}>
          {claim && (
            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-2xl font-semibold" data-testid="text-detail-amount">{money(claim.amount)}</span>
                <StatusBadge status={statusOf(claim.status)} tone={STATUS_TONE[statusOf(claim.status)]} />
                <span className="text-muted-foreground">{claim.requestNo}</span>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Requester" value={nameOf(claim.userId) || claim.requesterName} />
                <Field label="Category" value={claim.type} />
                <Field label="Expense date" value={day(claim.expenseDate)} />
                <Field label="Submitted" value={dateTime(claim.createdAt)} />
                <Field label="Approvers" value={approverNames(claim)} />
                <Field label="Decided by" value={d?.byName} />
                <Field label="Paid by" value={d?.paidBy} />
                <Field label="Payment date" value={d?.paidAt ? dateTime(d.paidAt) : ""} />
                <Field label="Payment reference" value={d?.reference} />
                <Field label="Remarks" value={d?.remarks} />
                <Field label="Rejection reason" value={d?.reason || claim.rejectionReason} />
              </dl>
              <p className="whitespace-pre-wrap break-words">{claim.description}</p>
              {(!!claim.files?.length || claim.invoice) && (
                <div className="flex flex-wrap gap-2">
                  {claim.files?.map((f) => (
                    <Button key={f._id} size="sm" variant="outline" className="max-w-full" onClick={() => download(`${KEY}/${id}/files/${f._id}`, f.name)}>
                      <Paperclip className="w-3.5 h-3.5 mr-1 shrink-0" /><span className="truncate">{f.name}</span>
                    </Button>
                  ))}
                  {claim.invoice && (
                    <Button size="sm" variant="outline" onClick={() => download(`${KEY}/${id}/invoice`, "invoice")}><Paperclip className="w-3.5 h-3.5 mr-1" />Invoice</Button>
                  )}
                </div>
              )}
              {!!claim.activity.length && (
                <div>
                  <h3 className="font-medium mb-1">Activity</h3>
                  <ul className="divide-y" data-testid="list-activity">
                    {claim.activity.map((a) => (
                      <li key={a._id} className="py-1.5">
                        <span className="capitalize">{a.action.replace(/_/g, " ")}</span> by {a.byName} · <span className="text-muted-foreground">{dateTime(a.createdAt)}</span>
                        {a.details && <p className="text-xs text-muted-foreground break-words">{a.details}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {!mode && (claim.canPay || claim.canReject || claim.canChangeApprovers) && (
                <div className="flex flex-wrap gap-2 justify-end">
                  {claim.canChangeApprovers && <Button variant="ghost" onClick={() => open("approvers")} data-testid="button-change-approvers">Change approvers</Button>}
                  {claim.canReject && <Button variant="outline" className="text-destructive" onClick={() => open("reject")} data-testid="button-reject">Reject</Button>}
                  {claim.canPay && <Button onClick={() => open("pay")} data-testid="button-mark-paid">Mark as Paid</Button>}
                </div>
              )}
              {mode && (
                <form className="space-y-3 rounded-md border p-3" onSubmit={(e: FormEvent) => { e.preventDefault(); if (!blocked) act.mutate(); }}>
                  {mode === "pay" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1"><Label htmlFor="rb-paid-by">Paid by</Label><Input id="rb-paid-by" maxLength={120} value={pay.paidBy} onChange={(e) => setPay({ ...pay, paidBy: e.target.value })} /></div>
                      <div className="space-y-1"><Label htmlFor="rb-paid-at">Payment date and time</Label><Input id="rb-paid-at" type="datetime-local" value={pay.paidAt} onChange={(e) => setPay({ ...pay, paidAt: e.target.value })} data-testid="input-paid-at" /></div>
                      <div className="space-y-1"><Label htmlFor="rb-reference">Reference (optional)</Label><Input id="rb-reference" maxLength={120} value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} data-testid="input-reference" /></div>
                      <div className="space-y-1"><Label htmlFor="rb-remarks">Remarks (optional)</Label><Input id="rb-remarks" maxLength={500} value={pay.remarks} onChange={(e) => setPay({ ...pay, remarks: e.target.value })} /></div>
                    </div>
                  )}
                  {mode === "reject" && (
                    <div className="space-y-1"><Label htmlFor="rb-reason">Reason for rejection (required)</Label><Textarea id="rb-reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} data-testid="input-reject-reason" /></div>
                  )}
                  {mode === "approvers" && <ApproverPickers enabled value={approvers} onChange={setApprovers} exclude={claim.userId?._id} />}
                  {mode !== "approvers" && <p className="text-xs text-muted-foreground">This decision is final and can't be changed afterwards.</p>}
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setMode("")}>Cancel</Button>
                    <Button type="submit" variant={mode === "reject" ? "destructive" : "default"} disabled={blocked || act.isPending} data-testid="button-confirm-decision">
                      {mode === "pay" ? "Confirm payment" : mode === "reject" ? "Confirm rejection" : "Save approvers"}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}
        </ListState>
      </DialogContent>
    </Dialog>
  );
}
