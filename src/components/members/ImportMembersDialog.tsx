import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useMcqApi } from "@/mcq/lib/api";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, FileSpreadsheet } from "lucide-react";

type Field = string;
interface FieldSpec { key: Field; label: string; required?: boolean; guesses: string[] }
const USER_ID: FieldSpec = { key: "userId", label: "User ID (blank: next number from Settings)", guesses: ["user id", "userid", "id", "id no", "id no.", "id number", "roll no", "roll no.", "roll number", "student id", "member id", "employee id"] };
const MEMBER_FIELDS: FieldSpec[] = [
  USER_ID,
  { key: "firstName", label: "First name", required: true, guesses: ["first name", "firstname", "first_name", "given name"] },
  { key: "lastName", label: "Last name", required: true, guesses: ["last name", "lastname", "last_name", "surname", "family name"] },
  { key: "username", label: "Username", required: true, guesses: ["username", "user name", "login", "user_name"] },
  { key: "email", label: "Email", required: true, guesses: ["email", "e-mail", "email address", "mail"] },
  { key: "role", label: "Role", required: true, guesses: ["role", "user role", "type"] },
  { key: "password", label: "Password", guesses: ["password", "initial password"] },
  { key: "phone", label: "Phone", guesses: ["phone", "mobile", "phone number", "contact", "phone_number"] },
  { key: "education", label: "Current education (students)", guesses: ["education", "current education", "qualification"] },
  { key: "studentWhatsapp", label: "Student WhatsApp", guesses: ["student whatsapp", "whatsapp"] },
  { key: "parentWhatsapp", label: "Parent WhatsApp", guesses: ["parent whatsapp", "parent phone", "guardian phone"] },
  { key: "position", label: "Position", guesses: ["position", "designation", "job title", "title"] },
  { key: "department", label: "Department", guesses: ["department", "dept"] },
  { key: "biometricId", label: "Biometric ID", guesses: ["biometric id", "biometric", "fingerprint id"] },
  { key: "status", label: "Status (Active / Inactive)", guesses: ["status", "account status", "active"] },
  { key: "location", label: "Location (Default / Required / Not required)", guesses: ["location", "location rule"] },
];
// The student sheet as academies keep it: who, contact, and fees. The rest is added later on Members.
const STUDENT_FIELDS: FieldSpec[] = [
  USER_ID,
  { key: "name", label: "Name", required: true, guesses: ["name", "full name", "student name", "student"] },
  { key: "phone", label: "Contact", required: true, guesses: ["contact", "phone", "mobile", "phone number", "contact number", "whatsapp"] },
  { key: "location", label: "Location", guesses: ["location", "city", "branch", "address"] },
  { key: "course", label: "Course", guesses: ["course", "program", "course name"] },
  { key: "totalFees", label: "Total fees", guesses: ["total fees", "total fee", "fees", "fee", "course fees"] },
  { key: "received", label: "Total received", guesses: ["total received", "received", "paid", "amount paid", "fees paid"] },
  { key: "balance", label: "Balance (checked against fees − received)", guesses: ["balance", "due", "pending amount", "balance amount"] },
  { key: "joiningDate", label: "Joining date", guesses: ["joining date", "join date", "date of joining", "admission date", "date"] },
  { key: "dueDate", label: "Due date (blank: joining date, or today if Partial / Unpaid)", guesses: ["due date", "balance due date", "next due date", "fee due date"] },
  { key: "paymentStatus", label: "Payment status (Paid / Partial / Unpaid / Overdue, checked against the amounts)", guesses: ["payment status", "status", "fee status"] },
  { key: "email", label: "Email", guesses: ["email", "e-mail", "email address", "mail"] },
  { key: "education", label: "Current education", guesses: ["education", "current education", "qualification"] },
];
// Update mode: find each person by User ID, email or phone and fill in only the cells that have
// something in them. Names, usernames, emails and roles are never changed this way.
const UPDATE_FIELDS: FieldSpec[] = [
  { ...USER_ID, label: "User ID (to find the person)" },
  { key: "email", label: "Email (to find the person)", guesses: ["email", "e-mail", "email address", "mail"] },
  { key: "phone", label: "Phone (to find the person; also saved)", guesses: ["phone", "mobile", "phone number", "contact"] },
  { key: "firstName", label: "First name", guesses: ["first name", "firstname", "given name"] },
  { key: "lastName", label: "Last name", guesses: ["last name", "lastname", "surname"] },
  { key: "position", label: "Position", guesses: ["position", "designation", "job title"] },
  { key: "department", label: "Department", guesses: ["department", "dept"] },
  { key: "dateOfBirth", label: "Date of birth", guesses: ["date of birth", "dob", "birth date", "birthday"] },
  { key: "gender", label: "Gender", guesses: ["gender", "sex"] },
  { key: "address", label: "Address", guesses: ["address", "home address", "residential address"] },
  { key: "alternatePhone", label: "Alternate phone", guesses: ["alternate phone", "alternate number", "other phone"] },
  { key: "emergencyContactName", label: "Emergency contact name", guesses: ["emergency contact", "emergency contact name"] },
  { key: "emergencyContactPhone", label: "Emergency contact phone", guesses: ["emergency phone", "emergency contact phone", "emergency number"] },
  { key: "joiningDate", label: "Joining date", guesses: ["joining date", "date of joining", "doj", "join date"] },
  { key: "employmentType", label: "Employment type (Full time / Part time / Contract / Intern / Consultant)", guesses: ["employment type", "type of employment", "employment"] },
  { key: "education", label: "Education", guesses: ["education", "qualification"] },
  { key: "biometricId", label: "Biometric ID", guesses: ["biometric id", "biometric", "fingerprint id"] },
  { key: "status", label: "Status (Active / Inactive)", guesses: ["status", "account status"] },
];
const MATCH_KEYS = ["userId", "email", "phone"];
const SKIP = "__skip";

const KINDS: Record<string, { fields: FieldSpec[]; endpoint: string; noun: string; button: string; file: string; description: string; sample: Record<string, string | number>; mode?: "update" }> = {
  members: {
    fields: MEMBER_FIELDS, endpoint: "/api/users/import", noun: "Members", button: "Import Excel", file: "member",
    description: "Excel (.xlsx, .xls) or CSV, up to 500 rows. Each row is added with the same rules as Add Member. Rows with no password get a random one: use Reset Password on Members to give them a sign-in.",
    sample: {
      "First name": "Asha", "Last name": "Khan", Username: "asha.k", Email: "asha.k@example.com", Role: "Employee",
      Password: "", Phone: "9876543210", "Current education (students)": "", "Student WhatsApp": "", "Parent WhatsApp": "",
      Position: "", Department: "", "Biometric ID": "", "Status (Active / Inactive)": "Active", "Location (Default / Required / Not required)": "Default",
    } as Record<string, string | number>,
  },
  students: {
    fields: STUDENT_FIELDS, endpoint: "/api/users/import-students", noun: "Students", button: "Import Students", file: "student",
    description: "Excel (.xlsx, .xls) or CSV, up to 500 rows. Name and contact are required; a username is made from them, and the email, education and batch can be filled in later on Members. Total fees becomes a fee invoice and the amount received one payment against it, recorded as 'Excel import' (not an online payment). Payment status must agree with the amounts; after that it follows every payment recorded. A contact already on a student is skipped. Use Reset Password on Members to give a student a sign-in.",
    sample: {
      "User ID": "", Location: "Pune", Name: "Asha Khan", Course: "AI Mastery", "Total Fees": 25000, "Total Received": 10000, Balance: 15000,
      "Joining Date": "2026-01-05", "Due Date": "", "Payment Status": "Partial", contact: "9876543210",
    } as Record<string, string | number>,
  },
  update: {
    fields: UPDATE_FIELDS, endpoint: "/api/users/import", noun: "People", button: "Update from Excel", file: "employee-update", mode: "update",
    description: "Fill in details for people already on Members. Each row is matched by User ID, then email, then phone. Only cells with something in them are saved: an empty cell never clears what a profile already has. Names, usernames, emails and roles are not changed here. You see every change before anything is saved.",
    sample: {
      "User ID": "EMP-0001", Email: "", Phone: "", "Date of birth": "1994-05-20", Gender: "", Address: "12 MG Road, Pune",
      "Emergency contact name": "", "Emergency contact phone": "", "Joining date": "2024-07-01", "Employment type": "Full time", Department: "",
    },
  },
};

interface Report {
  total: number; valid: number; created?: number; invoices?: number;
  updated?: number; unchanged?: number;
  changes?: { row: number; name: string; matchedBy: string; fields: string[] }[];
  unmatched?: { row: number; name: string; reason: string }[];
  duplicates: { row: number; name: string; reason: string }[];
  failed: { row: number; name: string; message: string }[];
}

async function saveSheet(rows: Record<string, string | number>[], fileName: string, sheetName: string) {
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), sheetName);
  XLSX.writeFile(book, fileName);
}

// Admin bulk add from Excel, built like the lead import: columns are matched to member fields
// here, the server checks every row without saving (the preview), then creates each one through
// the same rules as Add Member. Passwords never come back; leave the column empty and use
// Reset Password on Members to give someone a sign-in.
export default function ImportMembersDialog({ kind = "members" }: { kind?: "members" | "students" | "update" }) {
  const { fields: FIELDS, endpoint, noun, button, file: filePrefix, description, sample, mode } = KINDS[kind];
  const labelOf = (key: string) => FIELDS.find((f) => f.key === key)?.label.replace(/ \(.*\)$/, "") || key;
  const api = useMcqApi();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [sheet, setSheet] = useState<Record<string, string>[]>([]);
  const [map, setMap] = useState<Record<Field, string>>({} as Record<Field, string>);
  const [preview, setPreview] = useState<Report | null>(null);
  const [done, setDone] = useState<Report | null>(null);

  const reset = () => { setFileName(""); setHeaders([]); setSheet([]); setPreview(null); setDone(null); };
  const read = async (file: File) => {
    try {
      const XLSX = await import("xlsx");
      // Raw values, so a date cell reads as a date rather than in whatever order the sheet displays it.
      const book = XLSX.read(await file.arrayBuffer(), { cellDates: true });
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets[book.SheetNames[0]], { defval: "", raw: true });
      const cols = Object.keys(rows[0] || {});
      if (!rows.length) throw new Error("The first sheet has no rows under its header");
      setFileName(file.name);
      setHeaders(cols);
      setSheet(rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, (v instanceof Date ? XLSX.SSF.format("yyyy-mm-dd", v) : String(v ?? "")).trim()]))));
      const guess = (f: FieldSpec) => cols.find((c) => [f.label.toLowerCase(), ...f.guesses].includes(c.trim().toLowerCase()));
      setMap(Object.fromEntries(FIELDS.map((f) => [f.key, guess(f) || SKIP])) as Record<Field, string>);
      setPreview(null);
      setDone(null);
    } catch (err) {
      toast({ title: "Can't read this file", description: (err as Error).message, variant: "destructive" });
    }
  };
  const mappedFields = FIELDS.filter((f) => map[f.key] && map[f.key] !== SKIP);
  const mapped = () => sheet.map((r) => Object.fromEntries(mappedFields.map((f) => [f.key, r[map[f.key]] || ""])));
  const unmappedRequired = FIELDS.filter((f) => f.required && !mappedFields.includes(f));
  const noMatchColumn = mode === "update" && !mappedFields.some((f) => MATCH_KEYS.includes(f.key));
  const ready = !!sheet.length && !unmappedRequired.length && !noMatchColumn;

  const run = useMutation({
    mutationFn: (dryRun: boolean) => api.post<Report>(endpoint, { rows: mapped(), dryRun, ...(mode ? { mode } : {}) }),
    onSuccess: (report, dryRun) => {
      if (dryRun) { setPreview(report); return; }
      setDone(report);
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/policy"] });
      queryClient.invalidateQueries({ queryKey: ["/api/members"] });
      if (mode === "update") { toast({ title: `${report.updated} people updated`, description: `${report.unmatched?.length || 0} not found, ${report.duplicates.length} duplicates, ${report.failed.length} had problems` }); return; }
      toast({ title: `${report.created} ${noun.toLowerCase()} added`, description: `${report.invoices ? `${report.invoices} fee invoices, ` : ""}${report.duplicates.length} already exist, ${report.failed.length} had problems` });
    },
    onError: (err: Error) => toast({ title: "Import failed", description: err.message, variant: "destructive" }),
  });

  // Import is enabled by a check of every row, so run it as soon as a file is read or a column changes.
  const checkKey = ready && !done ? JSON.stringify([fileName, sheet.length, map]) : "";
  useEffect(() => {
    if (checkKey) run.mutate(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkKey]);

  // The rows that weren't imported, as they were in the file, with the reason. Passwords are left out.
  const downloadProblems = (report: Report) => {
    const reasons = new Map<number, string>([
      ...report.failed.map((f) => [f.row, f.message] as const),
      ...report.duplicates.map((d) => [d.row, `Duplicate: ${d.reason}`] as const),
      ...(report.unmatched || []).map((u) => [u.row, `Not found: ${u.reason}`] as const),
    ]);
    const passwordColumn = map.password && map.password !== SKIP ? map.password : "";
    const rows = [...reasons.keys()].sort((a, b) => a - b).map((row) => {
      const { [passwordColumn]: _password, ...original } = sheet[row - 2] || {};
      return { Row: row, Reason: reasons.get(row) || "", ...original };
    });
    return saveSheet(rows, `${filePrefix}-import-problems.xlsx`, noun);
  };

  const report = done || preview;
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); setOpen(o); }}>
      <DialogTrigger asChild>
        <Button variant="outline" data-testid={`button-import-${kind}`}><FileSpreadsheet className="w-4 h-4 mr-2" />{button}</Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import {noun}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <Input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => { const f = e.target.files?.[0]; if (f) read(f); e.target.value = ""; }} aria-label="Spreadsheet" data-testid="input-import-members-file" />
            <Button type="button" variant="outline" className="shrink-0" onClick={() => saveSheet([sample], `${filePrefix}s-template.xlsx`, noun)} data-testid="button-members-template">
              <Download className="w-4 h-4 mr-2" />Template
            </Button>
          </div>
          {!!headers.length && (
            <>
              <p className="text-sm text-muted-foreground">{fileName} · {sheet.length} rows. Match each field to a column (* required):</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {FIELDS.map((f) => (
                  <div key={f.key} className="space-y-1">
                    <Label className="text-xs">{f.label}{f.required ? " *" : ""}</Label>
                    <Select value={map[f.key]} onValueChange={(v) => { setMap({ ...map, [f.key]: v }); setPreview(null); }}>
                      <SelectTrigger data-testid={`select-member-map-${f.key}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value={SKIP}>Don't import</SelectItem>
                        {headers.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
              {!!unmappedRequired.length && <p className="text-sm text-destructive" data-testid="text-members-map-missing">Choose a column for: {unmappedRequired.map((f) => f.label).join(", ")}</p>}
              {noMatchColumn && <p className="text-sm text-destructive" data-testid="text-members-map-missing">Choose a column for User ID, email or phone, so each row can be matched to a person.</p>}
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-xs min-w-[520px]" data-testid="table-members-sample">
                  <thead><tr className="bg-muted/50">{mappedFields.map((f) => <th key={f.key} className="text-left p-2">{f.label}</th>)}</tr></thead>
                  <tbody>{mapped().slice(0, 5).map((r, i) => (
                    <tr key={i} className="border-t">{mappedFields.map((f) => <td key={f.key} className="p-2">{f.key === "password" && r[f.key] ? "••••••" : r[f.key]}</td>)}</tr>
                  ))}</tbody>
                </table>
              </div>
              {!done && (
                <div className="flex gap-2 flex-wrap">
                  <Button variant="outline" disabled={!ready || run.isPending} onClick={() => run.mutate(true)} data-testid="button-members-check">{run.isPending && !preview ? "Checking rows…" : "Check Again"}</Button>
                  <Button disabled={!preview || !preview.valid || run.isPending} onClick={() => run.mutate(false)} data-testid="button-members-import">{mode === "update" ? `Save ${preview?.changes?.length ?? ""} changes` : `Import ${preview ? preview.valid : ""} ${noun}`}</Button>
                  {preview && !preview.valid && <p className="text-xs text-destructive self-center" data-testid="text-members-none-valid">No row can be imported yet: see the problems below.</p>}
                </div>
              )}
            </>
          )}
          {report && (
            <div className="space-y-2 rounded-md border p-3" data-testid="members-import-report">
              <div className="flex gap-2 flex-wrap text-sm">
                <Badge variant="outline">{report.total} rows</Badge>
                {mode === "update"
                  ? (done ? <Badge>{done.updated} updated</Badge> : <Badge variant="secondary">{report.changes?.length || 0} to update</Badge>)
                  : done ? <Badge>{done.created} imported{done.invoices ? `, ${done.invoices} fee invoices` : ""}</Badge> : <Badge variant="secondary">{report.valid} valid</Badge>}
                {mode === "update" && <Badge variant="outline">{report.unchanged || 0} already up to date</Badge>}
                {mode === "update" && <Badge variant={report.unmatched?.length ? "destructive" : "outline"}>{report.unmatched?.length || 0} not found</Badge>}
                <Badge variant="outline">{report.duplicates.length} duplicates</Badge>
                <Badge variant={report.failed.length ? "destructive" : "outline"}>{report.failed.length} invalid</Badge>
                {done && mode !== "update" && done.valid > (done.created || 0) && <Badge variant="destructive">{done.valid - (done.created || 0)} failed</Badge>}
              </div>
              {!!report.changes?.length && (
                <ul className="text-xs max-h-40 overflow-y-auto space-y-0.5" data-testid="list-members-changes">
                  {report.changes.map((c) => <li key={c.row}>Row {c.row}: {c.name} (found by {c.matchedBy === "userId" ? "User ID" : c.matchedBy}) · {c.fields.map(labelOf).join(", ")}</li>)}
                </ul>
              )}
              {!!report.unmatched?.length && (
                <ul className="text-xs text-destructive max-h-32 overflow-y-auto space-y-0.5" data-testid="list-members-unmatched">
                  {report.unmatched.map((u) => <li key={u.row}>Row {u.row}{u.name ? ` (${u.name})` : ""}: {u.reason}</li>)}
                </ul>
              )}
              {!!report.failed.length && (
                <ul className="text-xs text-destructive max-h-40 overflow-y-auto space-y-0.5" data-testid="list-members-failed">
                  {report.failed.map((f) => <li key={f.row}>Row {f.row}{f.name ? ` (${f.name})` : ""}: {f.message}</li>)}
                </ul>
              )}
              {!!report.duplicates.length && (
                <ul className="text-xs text-muted-foreground max-h-32 overflow-y-auto space-y-0.5" data-testid="list-members-duplicates">
                  {report.duplicates.map((d) => <li key={d.row}>Row {d.row}{d.name ? ` (${d.name})` : ""}: {d.reason}</li>)}
                </ul>
              )}
              {!!(report.failed.length || report.duplicates.length || report.unmatched?.length) && (
                <div className="flex gap-2 flex-wrap">
                  <Button size="sm" variant="outline" onClick={() => downloadProblems(report)} data-testid="button-members-problems"><Download className="w-4 h-4 mr-2" />Download problem rows</Button>
                  {!done && <p className="text-xs text-muted-foreground self-center">Fix them in the file and choose it again, or import the valid rows now.</p>}
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
