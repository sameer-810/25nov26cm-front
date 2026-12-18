import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Loader2, Pencil, Plus, Search, Trash2, Wallet } from "lucide-react";
import { useMcqApi } from "@/mcq/lib/api";
import { formatMoney, INVOICE_STATUS_OPTIONS, labelOf, localToday, PAYMENT_METHODS, peopleOptions, toMinor, toOptions, type InvoiceList, type Person } from "@/academy/lib/academy";
import { ListState, Pager, Picker, StatusBadge } from "@/academy/components/common";
import InvoiceDialog from "@/academy/components/InvoiceDialog";
import FeePlans from "@/academy/components/FeePlans";
import FeeReportPanel from "@/academy/components/FeeReportPanel";
import { useHistoryState } from "@/lib/navigation";

const EMPTY = { studentId: "", title: "", amount: "", dueDate: "", notes: "" };

type PaidInvoice = InvoiceList["invoices"][number];

// Records the rest of an invoice as paid, with how it was paid. Uses the same payment endpoint as
// the invoice's own Record payment section, so the payment appears in its history.
function MarkPaidDialog({ invoice, onClose }: { invoice: PaidInvoice; onClose: () => void }) {
  const api = useMcqApi();
  const { toast } = useToast();
  const [amount, setAmount] = useState((invoice.balanceMinor / 100).toFixed(2));
  const [date, setDate] = useState(localToday());
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");

  const pay = useMutation({
    mutationFn: () => {
      const amountMinor = toMinor(amount);
      if (!amountMinor) throw new Error("Enter an amount such as 1500 or 1500.50");
      if (amountMinor > invoice.balanceMinor) throw new Error(`Only ${formatMoney(invoice.balanceMinor)} is left to pay`);
      return api.post(`/api/fees/invoices/${invoice._id}/payments`, { amountMinor, date, method, reference });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/fees"] });
      toast({ title: "Marked as paid", description: `${labelOf(method)} · ${invoice.invoiceKey}` });
      onClose();
    },
    onError: (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Mark paid · {invoice.invoiceKey}</DialogTitle>
          <DialogDescription>{invoice.title} · {formatMoney(invoice.balanceMinor)} left to pay</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); pay.mutate(); }}>
          <div className="space-y-1">
            <Label htmlFor="mark-paid-amount">Amount (₹)</Label>
            <Input id="mark-paid-amount" required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="input-mark-paid-amount" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor="mark-paid-date">Date paid</Label>
              <Input id="mark-paid-date" type="date" required max={localToday()} value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-mark-paid-date" />
            </div>
            <Picker label="Payment mode" value={method} onChange={setMethod} options={toOptions(PAYMENT_METHODS)} testId="select-mark-paid-method" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="mark-paid-reference">Reference (optional)</Label>
            <Input id="mark-paid-reference" maxLength={120} placeholder="Receipt or transaction number" value={reference} onChange={(e) => setReference(e.target.value)} data-testid="input-mark-paid-reference" />
          </div>
          <Button type="submit" className="w-full" disabled={pay.isPending} data-testid="button-mark-paid-submit">
            {pay.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Mark Paid
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Invoices({ isAdmin, isStudent }: { isAdmin: boolean; isStudent: boolean }) {
  const api = useMcqApi();
  const { toast } = useToast();
  const [q, setQ] = useHistoryState("q", "");
  const [status, setStatus] = useHistoryState("status", "");
  const [page, setPage] = useHistoryState("page", 1);
  const [form, setForm] = useState(EMPTY);
  const [createOpen, setCreateOpen] = useState(false);
  const [openId, setOpenId] = useState("");
  const [markPaid, setMarkPaid] = useState<PaidInvoice | null>(null);
  // The same form creates an invoice and edits one; `editing` is the invoice being changed.
  const [editing, setEditing] = useState<PaidInvoice | null>(null);
  const [deleting, setDeleting] = useState<PaidInvoice | null>(null);
  const set =(field: keyof typeof EMPTY, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const params = new URLSearchParams({ page: String(page) });
  if (q) params.set("q", q);
  if (status) params.set("status", status);

  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/fees", "invoices", params.toString()],
    queryFn: () => api.get<InvoiceList>(`/api/fees/invoices?${params}`),
  });
  const { data: students } = useQuery({
    queryKey: ["/api/users", "student"],
    queryFn: () => api.get<Person[]>("/api/users?role=student"),
    enabled: isAdmin,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/fees"] });
    queryClient.invalidateQueries({ queryKey: ["/api/members"] });
  };
  const failed = (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" });
  const openCreate = () => { setEditing(null); setForm(EMPTY); setCreateOpen(true); };
  const openEdit = (invoice: PaidInvoice) => {
    setEditing(invoice);
    setForm({ studentId: "", title: invoice.title, amount: (invoice.amountMinor / 100).toFixed(2), dueDate: invoice.dueDate, notes: invoice.notes || "" });
    setCreateOpen(true);
  };
  const closeForm = () => { setCreateOpen(false); setEditing(null); setForm(EMPTY); };

  const save = useMutation({
    mutationFn: () => {
      const amountMinor = toMinor(form.amount);
      if (!amountMinor) throw new Error("Enter an amount such as 1500 or 1500.50");
      const fields = { title: form.title, amountMinor, dueDate: form.dueDate, notes: form.notes };
      return editing ? api.put(`/api/fees/invoices/${editing._id}`, fields) : api.post("/api/fees/invoices", { studentId: form.studentId, ...fields });
    },
    onSuccess: () => {
      refresh();
      toast({ title: editing ? "Invoice updated" : "Invoice created" });
      closeForm();
    },
    onError: failed,
  });
  const remove = useMutation({
    mutationFn: (invoice: PaidInvoice) => api.delete(`/api/fees/invoices/${invoice._id}`),
    onSuccess: () => { refresh(); toast({ title: "Invoice deleted" }); setDeleting(null); },
    onError: (err: Error) => { failed(err); setDeleting(null); },
  });

  const invoices = data?.invoices || [];

  return (
    <div className="space-y-4">
      {!isStudent && (
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_11rem_auto] gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search name, username, student ID or invoice" aria-label="Search invoices" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} data-testid="input-invoice-search" />
          </div>
          <Picker label="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={INVOICE_STATUS_OPTIONS} allLabel="All statuses" testId="filter-invoice-status" />
          {isAdmin && <Button onClick={openCreate} data-testid="button-new-invoice"><Plus className="w-4 h-4 mr-2" />New Invoice</Button>}
        </div>
      )}

      <ListState isLoading={isLoading} error={error} isEmpty={invoices.length === 0} emptyText="No invoices found" icon={Wallet}>
        <div className="space-y-2">
          {invoices.map((invoice) => {
            const student = typeof invoice.studentId === "object" ? invoice.studentId : null;
            const sheetSaid = invoice.sourceStatus && invoice.sourceStatus.toLowerCase().replace(/[^a-z]/g, "") !== invoice.status.replace(/_/g, "");
            return (
            <Card key={invoice._id} data-testid={`card-invoice-${invoice.invoiceKey}`}>
              <CardContent className="p-4 flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono text-muted-foreground">{invoice.invoiceKey}</span>
                    <StatusBadge status={invoice.status} />
                    {sheetSaid && <Badge variant="outline" className="text-[10px]" title="Payment status in the imported sheet" data-testid={`badge-source-status-${invoice.invoiceKey}`}>Sheet: {invoice.sourceStatus}</Badge>}
                    {!!invoice.reviewNotes?.length && <Badge variant="outline" className="text-[10px] border-amber-500/60 text-amber-700 dark:text-amber-400" title={invoice.reviewNotes.join(", ")}>Check amounts</Badge>}
                  </div>
                  {!isStudent && (student
                    ? <Link href={`/members/${student._id}`} className="block mt-1 font-semibold hover:underline break-words" data-testid={`link-invoice-student-${invoice.invoiceKey}`}>{invoice.studentName}</Link>
                    : <p className="mt-1 font-semibold break-words">{invoice.studentName}</p>)}
                  <button type="button" className="block mt-0.5 text-sm text-left hover:underline break-words" onClick={() => setOpenId(invoice._id)} data-testid={`button-open-invoice-${invoice.invoiceKey}`}>{invoice.title}</button>
                  <p className="text-xs text-muted-foreground mt-1">
                    {[student?.username && `@${student.username}`, student?.userId && `ID ${student.userId}`, student?.course, student?.joiningDate && `Joined ${student.joiningDate}`, `Due ${invoice.dueDate}`].filter(Boolean).join(" · ")}
                  </p>
                  {!!invoice.reviewNotes?.length && <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">{invoice.reviewNotes.join(" · ")}</p>}
                </div>
                <div className="text-right text-sm">
                  <p className="font-semibold">{formatMoney(invoice.amountMinor)}</p>
                  <p className="text-xs text-muted-foreground">Received {formatMoney(invoice.paidMinor)}</p>
                  <p className={`text-xs ${invoice.balanceMinor > 0 ? "font-medium" : "text-muted-foreground"}`}>Balance {formatMoney(invoice.balanceMinor)}</p>
                  {isAdmin && (
                    <div className="mt-2 flex items-center justify-end gap-1">
                      {invoice.balanceMinor > 0 && <Button size="sm" variant="outline" onClick={() => setMarkPaid(invoice)} data-testid={`button-mark-paid-${invoice.invoiceKey}`}>Mark paid</Button>}
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(invoice)} aria-label={`Edit ${invoice.invoiceKey}`} data-testid={`button-edit-invoice-${invoice.invoiceKey}`}><Pencil className="w-4 h-4" /></Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => setDeleting(invoice)} aria-label={`Delete ${invoice.invoiceKey}`} data-testid={`button-delete-invoice-${invoice.invoiceKey}`}><Trash2 className="w-4 h-4" /></Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
            );
          })}
        </div>
      </ListState>

      <Pager page={page} pages={data?.pages || 1} onChange={setPage} />
      {markPaid && <MarkPaidDialog invoice={markPaid} onClose={() => setMarkPaid(null)} />}

      {openId && <InvoiceDialog id={openId} isAdmin={isAdmin} onClose={() => setOpenId("")} />}

      <Dialog open={createOpen} onOpenChange={(open) => { if (!open) closeForm(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.invoiceKey}` : "New Invoice"}</DialogTitle>
            <DialogDescription>
              {editing ? `${editing.studentName}. The amount can't go below the ${formatMoney(editing.paidMinor)} already received.` : "To bill a whole batch or course at once, use Plans."}
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
            {!editing && <Picker label="Student" value={form.studentId} onChange={(v) => set("studentId", v)} options={peopleOptions(students)} testId="select-invoice-student" />}
            <div className="space-y-1">
              <Label htmlFor="invoice-title">Course name</Label>
              <Input id="invoice-title" required maxLength={150} value={form.title} onChange={(e) => set("title", e.target.value)} data-testid="input-invoice-title" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="invoice-amount">Amount (₹)</Label>
                <Input id="invoice-amount" required inputMode="decimal" value={form.amount} onChange={(e) => set("amount", e.target.value)} data-testid="input-invoice-amount" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="invoice-due">Due date</Label>
                <Input id="invoice-due" type="date" required value={form.dueDate} onChange={(e) => set("dueDate", e.target.value)} data-testid="input-invoice-due" />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="invoice-notes">Notes (optional)</Label>
              <Textarea id="invoice-notes" rows={2} maxLength={2000} value={form.notes} onChange={(e) => set("notes", e.target.value)} data-testid="input-invoice-notes" />
            </div>
            <Button type="submit" className="w-full" disabled={save.isPending || (!editing && !form.studentId)} data-testid="button-submit-invoice">
              {save.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}{editing ? "Save Changes" : "Create Invoice"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(open) => { if (!open) setDeleting(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.invoiceKey}?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting && deleting.paidMinor > 0
                ? `${formatMoney(deleting.paidMinor)} has been received on this invoice. Reverse those payments first (open the invoice), then delete it.`
                : `"${deleting?.title}" for ${deleting?.studentName} will be removed from Fees and from the student's profile.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            {deleting && deleting.paidMinor === 0 && (
              <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={remove.isPending} onClick={(e) => { e.preventDefault(); remove.mutate(deleting); }} data-testid="button-confirm-delete-invoice">
                Delete
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function FeesPage() {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const isAdmin = user?.role === "org_admin";

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div>
        <h1 className="page-title">{isStudent ? "My Fees" : "Fees"}</h1>
        <p className="text-muted-foreground text-sm mt-1">Records of fees charged and paid. Payments aren't taken online.</p>
      </div>
      {isStudent ? <Invoices isAdmin={false} isStudent /> : (
        <Tabs defaultValue="invoices" className="space-y-4">
          <TabsList>
            <TabsTrigger value="invoices" data-testid="tab-fees-invoices">Invoices</TabsTrigger>
            <TabsTrigger value="plans" data-testid="tab-fees-plans">Plans</TabsTrigger>
            {isAdmin && <TabsTrigger value="report" data-testid="tab-fees-report">Report</TabsTrigger>}
          </TabsList>
          <TabsContent value="invoices"><Invoices isAdmin={isAdmin} isStudent={false} /></TabsContent>
          <TabsContent value="plans"><FeePlans isAdmin={isAdmin} /></TabsContent>
          {isAdmin && <TabsContent value="report"><FeeReportPanel /></TabsContent>}
        </Tabs>
      )}
    </div>
  );
}
