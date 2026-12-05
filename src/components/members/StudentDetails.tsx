import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useMcqApi } from "@/mcq/lib/api";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/lib/auth";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Pencil } from "lucide-react";
import type { MemberProfile } from "@/lib/memberProfile";

type Member = MemberProfile["member"];
type StudentSection = NonNullable<MemberProfile["sections"]["student"]>;
type Field = "firstName" | "lastName" | "phone" | "studentWhatsapp" | "email" | "location" | "address" | "course" | "joiningDate" | "education";

const LABELS: Record<Field, string> = {
  firstName: "First name", lastName: "Last name", phone: "Phone", studentWhatsapp: "WhatsApp", email: "Email", location: "Location",
  address: "Address", course: "Course", joiningDate: "Joining date", education: "Current education",
};
const GROUPS: { title: string; fields: Field[] }[] = [
  { title: "Name", fields: ["firstName", "lastName"] },
  { title: "Academic", fields: ["course", "joiningDate", "education"] },
  { title: "Contact", fields: ["phone", "studentWhatsapp", "email", "location", "address"] },
];
const valueOf = (m: Member, f: Field) => String(m[f] ?? "");
// Students imported without a last name carry "-" for it; it isn't part of their name.
export const studentName = (m: Member) => `${m.firstName} ${m.lastName === "-" ? "" : m.lastName}`.trim();

function EditDialog({ member, onClose }: { member: Member; onClose: () => void }) {
  const api = useMcqApi();
  const { toast } = useToast();
  const all = GROUPS.flatMap((g) => g.fields);
  const [form, setForm] = useState<Record<Field, string>>(() => Object.fromEntries(all.map((f) => [f, valueOf(member, f)])) as Record<Field, string>);
  const save = useMutation({
    // Only what changed is sent, so nothing the admin didn't touch can be blanked.
    mutationFn: () => api.put(`/api/users/${member._id}`, Object.fromEntries(all.filter((f) => form[f].trim() !== valueOf(member, f)).map((f) => [f, form[f].trim()]))),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/members", member._id] });
      queryClient.invalidateQueries({ queryKey: ["/api/fees"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Student details saved" });
      onClose();
    },
    onError: (err: Error) => toast({ title: "Not saved", description: err.message, variant: "destructive" }),
  });
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit student details</DialogTitle>
          <DialogDescription>Changes show on the profile, on Members and on the student's fee records.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          {GROUPS.map((g) => (
            <fieldset key={g.title} className="space-y-2">
              <legend className="text-sm font-semibold">{g.title}</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {g.fields.map((f) => (
                  <div key={f} className={`space-y-1 ${f === "address" ? "sm:col-span-2" : ""}`}>
                    <Label htmlFor={`student-${f}`}>{LABELS[f]}</Label>
                    {f === "address"
                      ? <Textarea id={`student-${f}`} rows={2} maxLength={500} value={form[f]} onChange={(e) => setForm({ ...form, [f]: e.target.value })} data-testid={`input-student-${f}`} />
                      : <Input id={`student-${f}`} type={f === "joiningDate" ? "date" : f === "email" ? "email" : "text"} maxLength={200} value={form[f]} onChange={(e) => setForm({ ...form, [f]: e.target.value })} data-testid={`input-student-${f}`} />}
                  </div>
                ))}
              </div>
            </fieldset>
          ))}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={save.isPending} data-testid="button-student-save">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Certificate given / not given. Given ends the student's enrolment: the server makes the account inactive.
function CertificateField({ member }: { member: Member }) {
  const api = useMcqApi();
  const { user } = useAuth();
  const { toast } = useToast();
  const [confirming, setConfirming] = useState(false);
  const value = member.certificate || "not_given";
  const save = useMutation({
    mutationFn: (certificate: "given" | "not_given") => api.put(`/api/users/${member._id}/certificate`, { certificate }),
    onSuccess: (_d, certificate) => {
      setConfirming(false);
      queryClient.invalidateQueries({ queryKey: ["/api/members", member._id] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: certificate === "given" ? "Certificate given" : "Certificate marked not given", description: certificate === "given" ? "The student's account is now inactive." : undefined });
    },
    onError: (err: Error) => toast({ title: "Not saved", description: err.message, variant: "destructive" }),
  });
  const canChange = !!user && user.role !== "student" && user._id !== member._id;
  return (
    <dd className="flex items-center gap-2 flex-wrap">
      <span className="text-muted-foreground shrink-0">Certificate:</span>
      {canChange ? (
        <Select value={value} onValueChange={(v) => (v === "given" ? setConfirming(true) : save.mutate("not_given"))} disabled={save.isPending}>
          <SelectTrigger className="h-8 w-36" aria-label="Certificate" data-testid="select-student-certificate"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="not_given">Not given</SelectItem>
            <SelectItem value="given">Given</SelectItem>
          </SelectContent>
        </Select>
      ) : <span data-testid="text-student-certificate">{value === "given" ? "Given" : "Not given"}</span>}
      {value === "given" && member.certificateGivenAt && <span className="text-xs text-muted-foreground">on {new Date(member.certificateGivenAt).toLocaleDateString()}</span>}
      {confirming && (
        <Dialog open onOpenChange={(o) => { if (!o) setConfirming(false); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Mark certificate as given?</DialogTitle>
              <DialogDescription>{studentName(member)}'s account will become inactive and they will be signed out. An admin can reactivate it later.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirming(false)}>Cancel</Button>
              <Button disabled={save.isPending} onClick={() => save.mutate("given")} data-testid="button-confirm-certificate">Certificate given</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </dd>
  );
}

const Row = ({ label, value, testId }: { label: string; value?: string; testId?: string }) => (
  <dd className="flex gap-2"><span className="text-muted-foreground shrink-0">{label}:</span><span className="break-words min-w-0" data-testid={testId}>{value || <span className="text-muted-foreground">Not added</span>}</span></dd>
);
const Group = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <dl className="space-y-1 text-sm"><dt className="font-semibold">{title}</dt>{children}</dl>
);

// A student's profile details in the academy's sections: basic, academic, contact and additional.
// Fees & payments follow in their own section (StudentFees), read from the same fee records as Fees.
export function StudentDetails({ member: m, student: s, canEdit }: { member: Member; student: StudentSection; canEdit: boolean }) {
  const [editing, setEditing] = useState(false);
  const extra = Object.entries(s.import?.extra || {});
  return (
    <Card data-testid="section-student-details">
      <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2 space-y-0 flex-wrap">
        <CardTitle className="text-base">Student details</CardTitle>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 w-40" title="Profile completion">
            <Progress value={s.completion} className="flex-1" aria-label="Profile completion" />
            <span className="text-xs font-medium" data-testid="text-profile-completion">{s.completion}%</span>
          </div>
          {canEdit && <Button size="sm" variant="outline" onClick={() => setEditing(true)} data-testid="button-edit-student"><Pencil className="w-4 h-4 mr-1" />Edit details</Button>}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <Group title="Basic information">
            <Row label="Full name" value={studentName(m)} testId="text-student-name" />
            <Row label="Username" value={m.username} />
            <Row label="Student ID" value={m.userId} />
            <Row label="Account" value={m.isActive ? "Active" : "Inactive"} />
            <CertificateField member={m} />
          </Group>
          <Group title="Academic information">
            <Row label="Course" value={m.course} testId="text-student-course" />
            <Row label="Joining date" value={m.joiningDate} testId="text-student-joining" />
            <Row label="Current education" value={m.education === "Not provided" ? "" : m.education} />
            <Row label="Batches" value={s.batches.map((b) => `${b.batchName}${b.course ? ` (${b.course})` : ""}${b.status ? ` · ${b.status}` : ""}`).join(", ")} />
          </Group>
          <Group title="Contact information">
            <Row label="Phone" value={m.phone} testId="text-student-phone" />
            <Row label="WhatsApp" value={m.studentWhatsapp} />
            <Row label="Email" value={m.email} />
            <Row label="Location" value={m.location} />
            <Row label="Address" value={m.address} />
          </Group>
        </div>
        <div className="border-t pt-3 space-y-2" data-testid="section-student-additional">
          <p className="text-sm font-semibold">Additional information</p>
          {s.missing.length
            ? <p className="text-sm"><Badge variant="outline" className="mr-2 border-amber-500/60 text-amber-700 dark:text-amber-400">Incomplete</Badge>Missing: {s.missing.join(", ")}</p>
            : <p className="text-sm text-muted-foreground">Profile complete.</p>}
          {s.import && (
            <div className="text-xs space-y-1" data-testid="student-import-record">
              <p className="text-muted-foreground">
                Imported from {s.import.fileName || "Excel"}{s.import.row ? `, row ${s.import.row}` : ""} on {new Date(s.import.createdAt).toLocaleDateString()}
                {s.import.timesImported > 1 ? ` (imported ${s.import.timesImported} times, last ${new Date(s.import.updatedAt).toLocaleDateString()})` : ""}
              </p>
              {!!s.import.warnings.length && <ul className="list-disc pl-4 text-amber-700 dark:text-amber-400">{s.import.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
              {!!extra.length && <p><span className="font-medium">Other columns: </span>{extra.map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>}
              <details>
                <summary className="cursor-pointer text-muted-foreground">Original values in the sheet</summary>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 mt-1">
                  {Object.entries(s.import.original).map(([k, v]) => <div key={k} className="flex gap-2"><dt className="text-muted-foreground">{k}:</dt><dd className="break-words">{v}</dd></div>)}
                </dl>
              </details>
            </div>
          )}
        </div>
      </CardContent>
      {editing && <EditDialog member={m} onClose={() => setEditing(false)} />}
    </Card>
  );
}
