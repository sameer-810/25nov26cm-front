import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useMcqApi } from "@/mcq/lib/api";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Pencil } from "lucide-react";
import { EMPLOYMENT_LABELS, type MemberProfile } from "@/lib/memberProfile";

type Member = MemberProfile["member"];
type Field = "dateOfBirth" | "gender" | "address" | "phone" | "alternatePhone" | "emergencyContactName" | "emergencyContactPhone" | "joiningDate" | "employmentType" | "position";

const LABELS: Record<Field, string> = {
  dateOfBirth: "Date of birth", gender: "Gender", address: "Address", phone: "Phone", alternatePhone: "Alternate phone",
  emergencyContactName: "Emergency contact", emergencyContactPhone: "Emergency phone", joiningDate: "Joining date",
  employmentType: "Employment type", position: "Position",
};
const GROUPS: { title: string; fields: Field[] }[] = [
  { title: "Personal", fields: ["dateOfBirth", "gender", "address"] },
  { title: "Contact", fields: ["phone", "alternatePhone", "emergencyContactName", "emergencyContactPhone"] },
  { title: "Employment", fields: ["position", "joiningDate", "employmentType"] },
];
const DATE_FIELDS: Field[] = ["dateOfBirth", "joiningDate"];
const shown = (m: Member, f: Field) => (f === "employmentType" ? EMPLOYMENT_LABELS[m.employmentType || ""] || "" : (m[f] as string | undefined) || "");

function DetailsDialog({ member, onClose }: { member: Member; onClose: () => void }) {
  const api = useMcqApi();
  const { toast } = useToast();
  const all = GROUPS.flatMap((g) => g.fields);
  const [form, setForm] = useState<Record<Field, string>>(() => Object.fromEntries(all.map((f) => [f, (member[f] as string | undefined) || ""])) as Record<Field, string>);
  const save = useMutation({
    // Only what changed is sent; an empty box clears that detail.
    mutationFn: () => api.put(`/api/users/${member._id}`, Object.fromEntries(all.filter((f) => form[f] !== ((member[f] as string | undefined) || "")).map((f) => [f, form[f]]))),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/members", member._id] }); toast({ title: "Details saved" }); onClose(); },
    onError: (err: Error) => toast({ title: "Not saved", description: err.message, variant: "destructive" }),
  });
  const input = (f: Field) => {
    if (f === "address") return <Textarea id={`detail-${f}`} rows={2} maxLength={500} value={form[f]} onChange={(e) => setForm({ ...form, [f]: e.target.value })} data-testid={`input-detail-${f}`} />;
    if (f === "employmentType") {
      return (
        <Select value={form[f] || "none"} onValueChange={(v) => setForm({ ...form, [f]: v === "none" ? "" : v })}>
          <SelectTrigger id={`detail-${f}`} data-testid={`select-detail-${f}`}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Not set</SelectItem>
            {Object.entries(EMPLOYMENT_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
      );
    }
    return <Input id={`detail-${f}`} type={DATE_FIELDS.includes(f) ? "date" : "text"} maxLength={200} value={form[f]} onChange={(e) => setForm({ ...form, [f]: e.target.value })} data-testid={`input-detail-${f}`} />;
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Edit details</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          {GROUPS.map((g) => (
            <fieldset key={g.title} className="space-y-2">
              <legend className="text-sm font-semibold">{g.title}</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {g.fields.map((f) => <div key={f} className={`space-y-1 ${f === "address" ? "sm:col-span-2" : ""}`}><Label htmlFor={`detail-${f}`}>{LABELS[f]}</Label>{input(f)}</div>)}
              </div>
            </fieldset>
          ))}
          <p className="text-xs text-muted-foreground">Anything left empty can be filled in later.</p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={save.isPending} data-testid="button-detail-save">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Personal, contact and employment details, the roles and the department, on a member's profile.
export function ProfileDetails({ member, canEdit, roleLabel }: { member: Member; canEdit: boolean; roleLabel: (role: string) => string }) {
  const [editing, setEditing] = useState(false);
  const roles = [member.role, ...(member.extraRoles || [])];
  return (
    <Card data-testid="section-details">
      <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base">Details</CardTitle>
        {canEdit && <Button size="sm" variant="outline" onClick={() => setEditing(true)} data-testid="button-edit-details"><Pencil className="w-4 h-4 mr-1" />Edit details</Button>}
      </CardHeader>
      <CardContent className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <dl className="space-y-1 text-sm">
          <dt className="font-semibold">Roles and department</dt>
          <dd data-testid="text-profile-roles">{roles.map(roleLabel).join(" + ")}</dd>
          <dd className="text-muted-foreground">{member.departmentId?.departmentName || "No department"}{member.managerId ? ` · reports to ${member.managerId.firstName} ${member.managerId.lastName}` : ""}</dd>
        </dl>
        {GROUPS.map((g) => (
          <dl key={g.title} className="space-y-1 text-sm">
            <dt className="font-semibold">{g.title}</dt>
            {g.fields.map((f) => (
              <dd key={f} className="flex gap-2"><span className="text-muted-foreground shrink-0">{LABELS[f]}:</span><span className="break-words min-w-0" data-testid={`text-detail-${f}`}>{shown(member, f) || <span className="text-muted-foreground">Not added</span>}</span></dd>
            ))}
          </dl>
        ))}
      </CardContent>
      {editing && <DetailsDialog member={member} onClose={() => setEditing(false)} />}
    </Card>
  );
}
