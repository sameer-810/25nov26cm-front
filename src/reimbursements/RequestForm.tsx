import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useMcqApi } from "@/mcq/lib/api";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Picker } from "@/academy/components/common";
import { ApproverPickers } from "./ApproverPickers";
import { CATEGORIES, KEY, money, type Claim } from "./lib";

interface Policy { _id: string; type: string; minAmount: number; maxAmount: number }

const MAX_FILES = 5;
const MAX_BYTES = 5 * 1024 * 1024;
const today = () => new Date().toLocaleDateString("en-CA");
const EMPTY = { title: "", category: "", amount: "", expenseDate: "", description: "" };

export function RequestForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const api = useMcqApi();
  const { toast } = useToast();
  const [form, setForm] = useState(EMPTY);
  const [approvers, setApprovers] = useState<[string, string]>(["", ""]);
  const [files, setFiles] = useState<File[]>([]);
  const { data: policies = [] } = useQuery({ queryKey: [KEY, "policies"], queryFn: () => api.get<Policy[]>(`${KEY}/policies`), enabled: open });

  const set = (patch: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...patch }));
  const policy = policies.find((p) => p.type === form.category);
  const amount = Number(form.amount);
  // The reason Submit is greyed out, shown beside it.
  const blocked = !form.title.trim() ? "Add a title"
    : !form.category ? "Choose a category"
    : !(amount > 0) ? "Enter an amount"
    : policy && (amount < policy.minAmount || amount > policy.maxAmount) ? `Amount must be between ${money(policy.minAmount)} and ${money(policy.maxAmount)}`
    : !form.expenseDate ? "Choose the expense date"
    : !form.description.trim() ? "Add a description"
    : !approvers[0] ? "Choose Approver 1"
    : files.length > MAX_FILES ? `Attach at most ${MAX_FILES} files`
    : files.some((f) => f.size > MAX_BYTES) ? "Each file must be 5 MB or smaller"
    : "";

  const submit = useMutation({
    mutationFn: () => {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => body.append(key, value));
      body.append("approvers", JSON.stringify(approvers.filter(Boolean)));
      files.forEach((file) => body.append("attachments", file));
      return api.post<Claim>(KEY, body);
    },
    onSuccess: (claim) => {
      queryClient.invalidateQueries({ queryKey: [KEY] });
      setForm(EMPTY);
      setApprovers(["", ""]);
      setFiles([]);
      onClose();
      toast({ title: `Request ${claim.requestNo} submitted` });
    },
    onError: (err: Error) => toast({ title: "Not submitted", description: err.message, variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Raise a reimbursement request</DialogTitle></DialogHeader>
        <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); if (!blocked) submit.mutate(); }}>
          <div className="space-y-1">
            <Label htmlFor="rb-title">Title</Label>
            <Input id="rb-title" maxLength={150} value={form.title} onChange={(e) => set({ title: e.target.value })} data-testid="input-rb-title" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Picker label="Category" testId="select-rb-category" value={form.category} onChange={(category) => set({ category })}
              options={[...new Set([...CATEGORIES, ...policies.map((p) => p.type)])].map((c) => ({ value: c, label: c.charAt(0).toUpperCase() + c.slice(1) }))} />
            <div className="space-y-1">
              <Label htmlFor="rb-amount">Amount (₹)</Label>
              <Input id="rb-amount" type="number" min="0" step="0.01" value={form.amount} onChange={(e) => set({ amount: e.target.value })} data-testid="input-amount" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rb-date">Expense date</Label>
              <Input id="rb-date" type="date" max={today()} value={form.expenseDate} onChange={(e) => set({ expenseDate: e.target.value })} data-testid="input-rb-date" />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="rb-description">Description</Label>
            <Textarea id="rb-description" rows={3} maxLength={2000} value={form.description} onChange={(e) => set({ description: e.target.value })} data-testid="input-description" />
          </div>
          <ApproverPickers enabled={open} value={approvers} onChange={setApprovers} />
          <div className="space-y-1">
            <Label htmlFor="rb-files">Attachments <span className="text-xs text-muted-foreground font-normal">(PDF, PNG or JPG, up to {MAX_FILES} files of 5 MB)</span></Label>
            <Input id="rb-files" type="file" multiple accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => setFiles(Array.from(e.target.files || []))} data-testid="input-invoice" />
            {files.length > 0 && <p className="text-xs text-muted-foreground break-all">{files.map((f) => f.name).join(", ")}</p>}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {blocked && <p className="text-xs text-muted-foreground mr-auto" data-testid="text-rb-blocked">{blocked}</p>}
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!!blocked || submit.isPending} data-testid="button-submit-claim">{submit.isPending ? "Submitting..." : "Submit"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
