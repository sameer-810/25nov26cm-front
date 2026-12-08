// Admin-only: the smallest and largest amount allowed per category.
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useMcqApi } from "@/mcq/lib/api";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Trash2 } from "lucide-react";
import { Picker } from "@/academy/components/common";
import { CATEGORIES, KEY, money } from "./lib";

interface Policy { _id: string; type: string; minAmount: number; maxAmount: number }
const EMPTY = { type: "", minAmount: "0", maxAmount: "" };

export function ClaimLimits({ onClose }: { onClose: () => void }) {
  const api = useMcqApi();
  const { toast } = useToast();
  const [form, setForm] = useState(EMPTY);
  const { data: policies = [] } = useQuery({ queryKey: [KEY, "policies"], queryFn: () => api.get<Policy[]>(`${KEY}/policies`) });
  const done = (title: string) => () => { queryClient.invalidateQueries({ queryKey: [KEY, "policies"] }); setForm(EMPTY); toast({ title }); };
  const failed = (err: Error) => toast({ title: "Not saved", description: err.message, variant: "destructive" });
  const save = useMutation({
    mutationFn: () => api.post(`${KEY}/policies`, { type: form.type, minAmount: Number(form.minAmount) || 0, maxAmount: Number(form.maxAmount) }),
    onSuccess: done("Limit saved"), onError: failed,
  });
  const remove = useMutation({ mutationFn: (type: string) => api.delete(`${KEY}/policies/${encodeURIComponent(type)}`), onSuccess: done("Limit removed"), onError: failed });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Claim limits</DialogTitle></DialogHeader>
        <ul className="divide-y text-sm">
          {policies.map((p) => (
            <li key={p._id} className="flex items-center justify-between gap-2 py-1.5" data-testid={`row-policy-${p.type}`}>
              <button type="button" className="capitalize font-medium hover:underline" onClick={() => setForm({ type: p.type, minAmount: String(p.minAmount), maxAmount: String(p.maxAmount) })}>{p.type}</button>
              <span className="text-muted-foreground ml-auto">{money(p.minAmount)} – {money(p.maxAmount)}</span>
              <Button size="icon" variant="ghost" aria-label={`Remove ${p.type} limit`} onClick={() => remove.mutate(p.type)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
            </li>
          ))}
        </ul>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Picker label="Category" testId="trigger-policy-type" value={form.type} onChange={(type) => setForm({ ...form, type })}
            options={CATEGORIES.map((c) => ({ value: c, label: c.charAt(0).toUpperCase() + c.slice(1) }))} />
          <div className="space-y-1"><Label htmlFor="rb-min">Min (₹)</Label><Input id="rb-min" type="number" value={form.minAmount} onChange={(e) => setForm({ ...form, minAmount: e.target.value })} data-testid="input-policy-min" /></div>
          <div className="space-y-1"><Label htmlFor="rb-max">Max (₹)</Label><Input id="rb-max" type="number" value={form.maxAmount} onChange={(e) => setForm({ ...form, maxAmount: e.target.value })} data-testid="input-policy-max" /></div>
        </div>
        <Button onClick={() => save.mutate()} disabled={save.isPending || !form.type || !form.maxAmount} data-testid="button-save-policy">Save limit</Button>
      </DialogContent>
    </Dialog>
  );
}
