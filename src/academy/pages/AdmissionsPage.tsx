import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useSearch } from "wouter";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GraduationCap, Loader2, Plus, Search } from "lucide-react";
import { useMcqApi } from "@/mcq/lib/api";
import { ADMISSION_STATUSES, PAYMENT_METHODS, formatMoney, nameOf, toMinor, toOptions, type Admission, type AdmissionList, type Batch, type Course, type EnrolResult, type Enquiry } from "@/academy/lib/academy";
import { ListState, Pager, Picker, StatusBadge } from "@/academy/components/common";
import ConfirmDeleteButton from "@/components/ConfirmDeleteButton";
import { useHistoryState } from "@/lib/navigation";

// "enrolled" is stored for an approved application (its student exists). "approved" is only on
// applications approved before approval made the student: they still need their account created.
const STATUS_LABELS: Record<string, string> = { applied: "Pending", enrolled: "Approved", approved: "Approved, no account yet", rejected: "Rejected" };

const NO_BATCH = "none";
const EMPTY = { enquiryId: "", firstName: "", lastName: "", email: "", phone: "", parentPhone: "", education: "", courseId: "", batchId: "", notes: "", totalFee: "", paidNow: "", paymentMethod: "cash", feeDueDate: "" };
// Rupees as typed, for the fee fields when editing an application.
const rupees = (minor?: number) => (minor ? String(minor / 100) : "");
interface CodeSettings { memberCodePrefix: string; memberCodeDigits: number; memberCodeNext: number }
type Field = keyof typeof EMPTY;

export default function AdmissionsPage() {
  const api = useMcqApi();
  const { user } = useAuth();
  const { toast } = useToast();
  const search = useSearch();
  const enquiryId = new URLSearchParams(search).get("enquiry") || "";
  // The Students page's Admission button opens the form straight away.
  const startNew = new URLSearchParams(search).get("new") === "1";
  const [q, setQ] = useHistoryState("q", "");
  const [status, setStatus] = useHistoryState("status", "");
  const [page, setPage] = useHistoryState("page", 1);
  const [form, setForm] = useState(EMPTY);
  const [createOpen, setCreateOpen] = useState(startNew);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [enrolled, setEnrolled] = useState<EnrolResult | null>(null);
  const isAdmin = user?.role === "org_admin";
  const set = (field: Field, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const params = new URLSearchParams({ page: String(page) });
  if (q) params.set("q", q);
  if (status) params.set("status", status);

  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/admissions", params.toString()],
    queryFn: () => api.get<AdmissionList>(`/api/admissions?${params}`),
  });
  const { data: courses } = useQuery({ queryKey: ["/api/courses"], queryFn: () => api.get<Course[]>("/api/courses") });
  const { data: batches } = useQuery({ queryKey: ["/api/batches"], queryFn: () => api.get<Batch[]>("/api/batches") });
  const { data: enquiry } = useQuery({
    queryKey: ["/api/enquiries", "detail", enquiryId],
    queryFn: () => api.get<Enquiry>(`/api/enquiries/${enquiryId}`),
    enabled: !!enquiryId,
  });

  // "Start Application" on an enquiry lands here with its details filled in.
  useEffect(() => {
    if (!enquiry) return;
    const [firstName, ...rest] = enquiry.name.split(/\s+/);
    setForm({ ...EMPTY, enquiryId: enquiry._id, firstName, lastName: rest.join(" "), email: enquiry.email, phone: enquiry.phone, courseId: enquiry.courseId?._id || "" });
    setCreateOpen(true);
  }, [enquiry]);

  // The next User ID in the organization's format. It is given only when the application is approved.
  const { data: codes } = useQuery({
    queryKey: ["/api/policy/org-settings"],
    queryFn: () => api.get<CodeSettings>("/api/policy/org-settings"),
    enabled: createOpen && !editingId,
  });
  const nextUserId = codes ? `${codes.memberCodePrefix}${String(codes.memberCodeNext).padStart(codes.memberCodeDigits, "0")}` : "";

  // Remaining Fees = Total Fees - Amount Paid, in whole paise.
  const totalMinor = form.totalFee ? toMinor(form.totalFee) : 0;
  const paidMinor = form.paidNow ? toMinor(form.paidNow) : 0;
  const feeError = totalMinor === null || paidMinor === null ? "Enter amounts like 25000 or 25000.50"
    : paidMinor > totalMinor ? "The amount paid can't be more than the total fees" : "";
  const remainingMinor = feeError ? 0 : (totalMinor || 0) - (paidMinor || 0);

  const closeForm = () => { setCreateOpen(false); setEditingId(null); setForm(EMPTY); };
  const openEdit = (a: Admission) => {
    setForm({
      enquiryId: "", firstName: a.firstName, lastName: a.lastName, email: a.email, phone: a.phone || "", parentPhone: a.parentPhone || "",
      education: a.education || "", courseId: a.courseId?._id || "", batchId: a.batchId?._id || "", notes: a.notes || "",
      totalFee: rupees(a.totalFeeMinor), paidNow: rupees(a.paidAtAdmissionMinor), paymentMethod: a.paymentMethod || "cash", feeDueDate: a.feeDueDate || "",
    });
    setEditingId(a._id);
    setCreateOpen(true);
  };
  const payload = () => {
    const { totalFee, paidNow, ...rest } = form;
    return { ...Object.fromEntries(Object.entries(rest).filter(([, value]) => value)), totalFeeMinor: totalMinor || 0, paidAtAdmissionMinor: paidMinor || 0 };
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["/api/admissions"] });
  const failed = (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" });

  const create = useMutation({
    mutationFn: () => (editingId ? api.put(`/api/admissions/${editingId}`, payload()) : api.post("/api/admissions", payload())),
    onSuccess: () => { refresh(); toast({ title: editingId ? "Application updated" : "Application added" }); closeForm(); },
    onError: failed,
  });
  // The student, User ID, login and fees are made on approval: shown once, like a new member's password.
  const studentMade = (result: EnrolResult) => {
    refresh();
    queryClient.invalidateQueries({ queryKey: ["/api/enquiries"] });
    queryClient.invalidateQueries({ queryKey: ["/api/batches"] });
    queryClient.invalidateQueries({ queryKey: ["/api/users"] });
    queryClient.invalidateQueries({ queryKey: ["/api/students"] });
    setEnrolled(result);
  };
  const review = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: string }) => api.post<EnrolResult>(`/api/admissions/${id}/review`, { decision }),
    onSuccess: (result, { decision }) => (decision === "approved" ? studentMade(result) : refresh()),
    onError: failed,
  });
  const enrol = useMutation({
    mutationFn: (id: string) => api.post<EnrolResult>(`/api/admissions/${id}/enrol`),
    onSuccess: studentMade,
    onError: failed,
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admissions/${id}`),
    onSuccess: () => { refresh(); toast({ title: "Application deleted" }); },
    onError: failed,
  });

  const courseBatches = (batches || []).filter((b) => b.courseId?._id === form.courseId);
  const admissions = data?.admissions || [];

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="page-title">Admissions</h1>
          <p className="text-muted-foreground text-sm mt-1">{data?.total ?? 0} applications</p>
        </div>
        <Button onClick={() => setCreateOpen(true)} data-testid="button-new-application"><Plus className="w-4 h-4 mr-2" />New Application</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[1fr_11rem] gap-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search name, email or phone" aria-label="Search applications" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} data-testid="input-admission-search" />
        </div>
        <Picker label="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={ADMISSION_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))} allLabel="All statuses" testId="filter-admission-status" />
      </div>

      <ListState isLoading={isLoading} error={error} isEmpty={admissions.length === 0} emptyText="No applications found" icon={GraduationCap}>
        <div className="space-y-2">
          {admissions.map((a) => (
            <Card key={a._id} data-testid={`card-admission-${a._id}`}>
              <CardContent className="p-4 flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{a.firstName} {a.lastName}</span>
                    <StatusBadge status={a.status} label={STATUS_LABELS[a.status]} />
                    <span className="text-xs text-muted-foreground" data-testid={`text-admission-user-id-${a._id}`}>
                      Student ID: {a.studentId?.userId ? <span className="font-mono">{a.studentId.userId}</span> : "Not assigned"}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 break-words">
                    {[a.email, a.phone, a.courseId?.title, a.batchId?.batchName, a.parentPhone && `Parent ${a.parentPhone}`, a.status === "enrolled" && (a.studentId?.username || nameOf(a.studentId))].filter(Boolean).join(" · ")}
                  </p>
                  {!!a.totalFeeMinor && (
                    <p className="text-xs text-muted-foreground mt-1" data-testid={`text-admission-fees-${a._id}`}>
                      Fees {formatMoney(a.totalFeeMinor)} · paid {formatMoney(a.paidAtAdmissionMinor || 0)} · remaining {formatMoney(a.totalFeeMinor - (a.paidAtAdmissionMinor || 0))}
                    </p>
                  )}
                </div>
                  <div className="flex gap-2">
                    {/* Anyone who sees an application may correct it until it is approved; the server checks their scope. */}
                    {["applied", "approved"].includes(a.status) && (
                      <Button size="sm" variant="outline" onClick={() => openEdit(a)} data-testid={`button-edit-admission-${a._id}`}>Edit</Button>
                    )}
                    {isAdmin && a.status === "applied" && (
                      <>
                        <Button size="sm" disabled={review.isPending} onClick={() => review.mutate({ id: a._id, decision: "approved" })} data-testid={`button-approve-${a._id}`}>Approve</Button>
                        <Button size="sm" variant="outline" disabled={review.isPending} onClick={() => review.mutate({ id: a._id, decision: "rejected" })} data-testid={`button-reject-${a._id}`}>Reject</Button>
                      </>
                    )}
                    {isAdmin && a.status === "approved" && (
                      <Button size="sm" disabled={enrol.isPending} onClick={() => enrol.mutate(a._id)} data-testid={`button-enrol-${a._id}`}>
                        {enrol.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Create student account
                      </Button>
                    )}
                    {/* An approved application is the student's record: it has no Delete. */}
                    {isAdmin && a.status !== "enrolled" && (
                      <ConfirmDeleteButton
                        title="Delete this application?"
                        description={`${a.firstName} ${a.lastName}'s application will be removed from the list. No student account or Student ID is made, and the Activity Log keeps a note of who deleted it.`}
                        onConfirm={() => remove.mutate(a._id)}
                        disabled={remove.isPending}
                        testId={`button-delete-admission-${a._id}`}
                      />
                    )}
                  </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </ListState>

      <Pager page={page} pages={data?.pages || 1} onChange={setPage} />

      <Dialog open={createOpen} onOpenChange={(open) => (open ? setCreateOpen(true) : closeForm())}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Application" : "New Application"}</DialogTitle>
            <DialogDescription>{editingId ? "Change the student's details or fees before the application is approved." : form.enquiryId ? "Filled in from the enquiry. Check the details." : "Enter the student's details."}</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
            {!editingId && (
              <div className="rounded-md bg-muted px-3 py-2 text-sm" data-testid="text-next-student-id">
                Student User ID: <span className="font-mono font-medium">{nextUserId || "…"}</span>
                <span className="block text-xs text-muted-foreground">Given only when the application is approved, in order, so it moves up if someone else is approved first.</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {([["firstName", "First name", true], ["lastName", "Last name", true], ["email", "Email", true], ["phone", "Phone", false], ["parentPhone", "Parent WhatsApp", false], ["education", "Education", false]] as [Field, string, boolean][]).map(([field, label, required]) => (
                <div className="space-y-1" key={field}>
                  <Label htmlFor={`admission-${field}`}>{label}</Label>
                  <Input id={`admission-${field}`} type={field === "email" ? "email" : "text"} required={required} value={form[field]} onChange={(e) => set(field, e.target.value)} data-testid={`input-admission-${field}`} />
                </div>
              ))}
              <Picker label="Course" value={form.courseId} onChange={(v) => setForm((f) => ({ ...f, courseId: v, batchId: "" }))} options={(courses || []).map((c) => ({ value: c._id, label: c.title }))} testId="select-admission-course" />
              <Picker label="Batch (optional)" value={form.courseId ? form.batchId || NO_BATCH : ""} onChange={(v) => set("batchId", v === NO_BATCH ? "" : v)} options={[{ value: NO_BATCH, label: "No batch yet (assign later)" }, ...courseBatches.map((b) => ({ value: b._id, label: b.batchName }))]} placeholder="Choose a course first" testId="select-admission-batch" />
            </div>
            <fieldset className="space-y-3 rounded-md border p-3">
              <legend className="px-1 text-sm font-medium">Fees</legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="admission-total-fee">Total fees (₹)</Label>
                  <Input id="admission-total-fee" inputMode="decimal" placeholder="0" value={form.totalFee} onChange={(e) => set("totalFee", e.target.value)} data-testid="input-admission-total-fee" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="admission-paid">Paid now (₹)</Label>
                  <Input id="admission-paid" inputMode="decimal" placeholder="0" value={form.paidNow} onChange={(e) => set("paidNow", e.target.value)} data-testid="input-admission-paid" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="admission-remaining">Remaining fees</Label>
                  <Input id="admission-remaining" readOnly tabIndex={-1} value={feeError ? "" : formatMoney(remainingMinor)} data-testid="text-admission-remaining" />
                </div>
              </div>
              {feeError && <p className="text-xs text-destructive" role="alert">{feeError}</p>}
              {(!!paidMinor || remainingMinor > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {!!paidMinor && <Picker label="Payment method" value={form.paymentMethod} onChange={(v) => set("paymentMethod", v)} options={toOptions(PAYMENT_METHODS)} testId="select-admission-payment-method" />}
                  {remainingMinor > 0 && (
                    <div className="space-y-1">
                      <Label htmlFor="admission-due">Remaining due by <span className="text-xs text-muted-foreground">(optional)</span></Label>
                      <Input id="admission-due" type="date" value={form.feeDueDate} onChange={(e) => set("feeDueDate", e.target.value)} data-testid="input-admission-due-date" />
                    </div>
                  )}
                </div>
              )}
              <p className="text-xs text-muted-foreground">On approval the total becomes the student's invoice and the amount paid its first receipt.</p>
            </fieldset>
            <div className="space-y-1">
              <Label htmlFor="admission-notes">Notes</Label>
              <Textarea id="admission-notes" rows={2} maxLength={2000} value={form.notes} onChange={(e) => set("notes", e.target.value)} />
            </div>
            <Button type="submit" className="w-full" disabled={create.isPending || !form.courseId || !!feeError} data-testid="button-submit-application">
              {create.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}{editingId ? "Save Changes" : "Add Application"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!enrolled} onOpenChange={(open) => { if (!open) setEnrolled(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{enrolled?.alreadyEnrolled ? "Already approved" : "Application approved: student created"}</DialogTitle>
            <DialogDescription>
              {enrolled?.tempPassword ? "Copy this password now. It won't be shown again, and the student must change it at first sign-in." : "This student already has an account. Reset the password on the Members page if needed."}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg bg-muted p-3 text-sm space-y-1 break-all">
            <p>{enrolled?.student.name}</p>
            {enrolled?.student.userId && <p>Student User ID: <span className="font-mono" data-testid="text-enrolled-user-id">{enrolled.student.userId}</span></p>}
            <p>Username: <span className="font-mono" data-testid="text-enrolled-username">{enrolled?.student.username}</span></p>
            {enrolled?.tempPassword && <p>Temporary password: <span className="font-mono" data-testid="text-temp-password">{enrolled.tempPassword}</span></p>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
