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
import { Checkbox } from "@/components/ui/checkbox";
import { Download, FileSpreadsheet } from "lucide-react";

type Field = string;
interface FieldSpec { key: Field; label: string; required?: boolean; guesses: string[] }
const USER_ID: FieldSpec = { key: "userId", label: "User ID (blank: next number from Settings)", guesses: ["user id", "userid", "student user id", "id", "id no", "id no.", "id number", "roll no", "roll no.", "roll number", "student id", "member id", "employee id"] };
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
// The student sheet as academies keep it: login, who, contact, and fees. Username, password and name are
// required (a row missing one is held back); every other cell may be empty and filled in later on the profile.
const STUDENT_FIELDS: FieldSpec[] = [
  { ...USER_ID, label: "Student ID (blank: next number from Settings)", guesses: [...USER_ID.guesses.filter((g) => g !== "user id" && g !== "userid")] },
  { key: "username", label: "Username (the student's login)", required: true, guesses: ["username", "user name", "login", "login id", "user_name", "user id", "userid"] },
  { key: "password", label: "Password (blank: give a sign-in later with Reset Password)", guesses: ["password", "initial password", "pass"] },
  { key: "name", label: "Full name (or first name)", required: true, guesses: ["name", "full name", "student name", "student", "first name", "firstname"] },
  { key: "lastName", label: "Last name (when the name is split)", guesses: ["last name", "lastname", "surname"] },
  { key: "phone", label: "Contact", guesses: ["contact", "phone", "mobile", "phone number", "contact number", "mobile number"] },
  { key: "whatsapp", label: "WhatsApp", guesses: ["whatsapp", "whatsapp number", "whats app", "student whatsapp"] },
  { key: "location", label: "Location", guesses: ["location", "city", "branch", "address"] },
  { key: "course", label: "Course", guesses: ["course", "program", "course name"] },
  { key: "totalFees", label: "Total fees", guesses: ["total fees", "total fee", "fees", "fee", "course fees"] },
  { key: "received", label: "Total received", guesses: ["total received", "received", "paid", "amount paid", "fees paid"] },
  { key: "balance", label: "Balance (checked against fees − received)", guesses: ["balance", "due", "pending amount", "balance amount"] },
  { key: "joiningDate", label: "Joining date", guesses: ["joining date", "join date", "date of joining", "admission date", "date"] },
  { key: "dueDate", label: "Due date (blank: joining date, or today if Partial / Unpaid)", guesses: ["due date", "balance due date", "next due date", "fee due date"] },
  { key: "paymentStatus", label: "Payment status (kept as written; Completed, Pending, Bad debts are understood)", guesses: ["payment status", "status", "fee status"] },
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
    fields: STUDENT_FIELDS, endpoint: "/api/users/import-students", noun: "Students", button: "Add Students from Excel", file: "student",
    description: "Excel (.xlsx, .xls) or CSV, up to 500 rows. Each row needs a username or a name; everything else is imported when it's there and can be completed later on the student's profile. The username and password become the student's login (they change the password at first sign-in). Username and name are required; a password is optional (without one, give the student a sign-in with Reset Password). Total fees becomes a fee record and Total received an opening balance against it; the sheet's amounts and status are kept as written, and anything that doesn't add up is flagged for review, never changed. A username already imported updates that student without billing them again, and empty cells never clear saved details.",
    sample: {
      Username: "AK1011", Password: "Temp@1234", Name: "Asha Khan", Location: "Pune", Course: "AI Mastery", "Total Fees": 25000, "Total Received": 10000, Balance: 15000,
      "Joining Date": "2026-01-05", "Due Date": "", "Payment Status": "Partial", Contact: "9876543210", WhatsApp: "",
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
  incomplete?: number; discrepancies?: number;
  warnings?: { row: number; name: string; messages: string[] }[];
  incompleteRows?: { row: number; name: string; missing: string[] }[];
  updated?: number; unchanged?: number;
  changes?: { row: number; name: string; matchedBy: string; fields: string[] }[];
  unmatched?: { row: number; name: string; reason: string }[];
  duplicates: { row: number; name: string; reason: string }[];
  failed: { row: number; name: string; message: string }[];
}

// A student import is saved in batches, so no single request runs longer than a request may.
const BATCH = 10;
const COUNTS = ["valid", "created", "updated", "unchanged", "invoices", "incomplete", "discrepancies"] as const;
const LISTS = ["warnings", "incompleteRows", "duplicates", "failed"] as const;
function mergeReports(parts: Report[], base: Pick<Report, "total" | "duplicates" | "failed">): Report {
  const merged: Report = { ...base, valid: 0, created: 0, updated: 0, unchanged: 0, invoices: 0, incomplete: 0, discrepancies: 0, warnings: [], incompleteRows: [], duplicates: [...base.duplicates], failed: [...base.failed] };
  for (const part of parts) {
    for (const key of COUNTS) merged[key] = (merged[key] || 0) + (part[key] || 0);
    for (const key of LISTS) (merged[key] as unknown[]).push(...((part[key] as unknown[] | undefined) || []));
  }
  return merged;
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
  // Each row's line in the spreadsheet (blank lines are skipped when reading), for reports.
  const [lines, setLines] = useState<number[]>([]);
  const [importAvailable, setImportAvailable] = useState(true);
  const isStudents = kind === "students";
  const [map, setMap] = useState<Record<Field, string>>({} as Record<Field, string>);
  const [preview, setPreview] = useState<Report | null>(null);
  const [done, setDone] = useState<Report | null>(null);
  const [progress, setProgress] = useState("");

  const reset = () => { setFileName(""); setHeaders([]); setSheet([]); setLines([]); setPreview(null); setDone(null); };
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
      setLines(rows.map((r, i) => ((r as { __rowNum__?: number }).__rowNum__ ?? i + 1) + 1));
      // A "Status" column of Active / Inactive is the account's status, not the fee status.
      const accountStatus = (c: string) => rows.every((r) => ["", "active", "inactive"].includes(String(r[c] ?? "").trim().toLowerCase()));
      const guess = (f: FieldSpec) => cols.find((c) => [f.label.toLowerCase(), ...f.guesses].includes(c.trim().toLowerCase()) && !(f.key === "paymentStatus" && accountStatus(c)));
      setMap(Object.fromEntries(FIELDS.map((f) => [f.key, guess(f) || SKIP])) as Record<Field, string>);
      setPreview(null);
      setDone(null);
    } catch (err) {
      toast({ title: "Can't read this file", description: (err as Error).message, variant: "destructive" });
    }
  };
  const mappedFields = FIELDS.filter((f) => map[f.key] && map[f.key] !== SKIP);
  // Student imports keep the columns no field is matched to, for review on the profile. Never a password.
  const usedColumns = new Set(mappedFields.map((f) => map[f.key]));
  const extraColumns = isStudents ? headers.filter((h) => !usedColumns.has(h) && !/pass/i.test(h)) : [];
  // Columns without a header get a numbered name, so one can't overwrite another.
  const columnName = (h: string) => (h.startsWith("__EMPTY") ? `(no header ${Number(h.split("_").pop()) + 1 || 1})` : h.trim());
  const cells = (r: Record<string, string>) => Object.fromEntries(mappedFields.map((f) => [f.key, r[map[f.key]] || ""]));
  const mapped = () => sheet.map((r, i) => ({
    ...cells(r),
    ...(isStudents ? { row: lines[i], extra: Object.fromEntries(extraColumns.map((h) => [columnName(h), r[h] || ""]).filter(([, v]) => v)) } : {}),
  }));
  const unmappedRequired = FIELDS.filter((f) => f.required && !mappedFields.includes(f));
  const noMatchColumn = mode === "update" && !mappedFields.some((f) => MATCH_KEYS.includes(f.key));
  const ready = !!sheet.length && !unmappedRequired.length && !noMatchColumn;

  const run = useMutation({
    mutationFn: async (dryRun: boolean) => {
      const send = (rows: ReturnType<typeof mapped>, check: boolean) => api.post<Report>(endpoint, { rows, dryRun: check, ...(mode ? { mode } : {}), ...(isStudents ? { strict: !importAvailable, fileName } : {}) });
      if (dryRun || !isStudents || !preview) return send(mapped(), dryRun);
      // Rows the check blocked or found twice in the sheet are left out, so a later batch can't take
      // a duplicate row for the student an earlier batch just created; they stay in the report.
      const skip = new Set([...preview.failed, ...preview.duplicates].map((x) => x.row));
      const rows = mapped().filter((r) => !skip.has(Number(r.row)));
      const parts: Report[] = [];
      try {
        for (let i = 0; i < rows.length; i += BATCH) {
          setProgress(`Importing ${Math.min(i + BATCH, rows.length)} of ${rows.length}…`);
          parts.push(await send(rows.slice(i, i + BATCH), false));
        }
      } catch (err) {
        const saved = parts.reduce((n, p) => n + (p.created || 0) + (p.updated || 0) + (p.unchanged || 0), 0);
        throw new Error(`${(err as Error).message}. ${saved} rows were saved before this; import the same file again to finish (saved students are not added twice).`);
      } finally {
        setProgress("");
      }
      return mergeReports(parts, { total: preview.total, duplicates: preview.duplicates, failed: preview.failed });
    },
    onSuccess: (report, dryRun) => {
      if (dryRun) { setPreview(report); return; }
      setDone(report);
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/policy"] });
      queryClient.invalidateQueries({ queryKey: ["/api/members"] });
      if (mode === "update") { toast({ title: `${report.updated} people updated`, description: `${report.unmatched?.length || 0} not found, ${report.duplicates.length} duplicates, ${report.failed.length} had problems` }); return; }
      toast({ title: `${report.created} ${noun.toLowerCase()} added${report.updated ? `, ${report.updated} updated` : ""}`, description: `${report.invoices ? `${report.invoices} fee invoices, ` : ""}${report.duplicates.length} duplicates, ${report.failed.length} blocked` });
    },
    onError: (err: Error) => toast({ title: "Import failed", description: err.message, variant: "destructive" }),
  });

  // Import is enabled by a check of every row, so run it as soon as a file is read or a column changes.
  const checkKey = ready && !done ? JSON.stringify([fileName, sheet.length, map, importAvailable]) : "";
  useEffect(() => {
    if (checkKey) run.mutate(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkKey]);

  // Every row that needs someone to look at it, as it was in the file, with the reasons: blocked,
  // duplicate or not found, and (students) imported with warnings or missing details. Passwords are left out.
  const downloadProblems = (report: Report) => {
    const reasons = new Map<number, string[]>();
    const add = (row: number, reason: string) => reasons.set(row, [...(reasons.get(row) || []), reason]);
    report.failed.forEach((f) => add(f.row, `Blocked: ${f.message}`));
    report.duplicates.forEach((d) => add(d.row, `Duplicate: ${d.reason}`));
    (report.unmatched || []).forEach((u) => add(u.row, `Not found: ${u.reason}`));
    (report.warnings || []).forEach((x) => x.messages.forEach((m) => add(x.row, `Check: ${m}`)));
    (report.incompleteRows || []).forEach((x) => add(x.row, `Missing: ${x.missing.join(", ")}`));
    const passwordColumn = map.password && map.password !== SKIP ? map.password : "";
    const indexOf = (row: number) => (lines.length ? lines.indexOf(row) : row - 2);
    const rows = [...reasons.keys()].sort((a, b) => a - b).map((row) => {
      const { [passwordColumn]: _password, ...original } = sheet[indexOf(row)] || {};
      return { Row: row, Reason: (reasons.get(row) || []).join(" | "), ...original };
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
              {isStudents && (
                <div className="space-y-1">
                  <div className="flex items-start gap-2">
                    <Checkbox id="import-available" checked={importAvailable} onCheckedChange={(v) => { setImportAvailable(v === true); setPreview(null); }} data-testid="checkbox-import-available" />
                    <Label htmlFor="import-available" className="font-normal text-sm leading-snug">Import available data (rows with warnings are imported; the bad values are left empty and flagged)</Label>
                  </div>
                  <p className="text-xs text-muted-foreground">{mappedFields.length} fields matched{extraColumns.length ? ` · ${extraColumns.length} other column${extraColumns.length === 1 ? "" : "s"} kept for review on the profile (${extraColumns.slice(0, 6).map(columnName).join(", ")}${extraColumns.length > 6 ? ", …" : ""})` : ""}</p>
                </div>
              )}
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-xs min-w-[520px]" data-testid="table-members-sample">
                  <thead><tr className="bg-muted/50">{mappedFields.map((f) => <th key={f.key} className="text-left p-2">{f.label}</th>)}</tr></thead>
                  <tbody>{sheet.slice(0, 5).map(cells).map((r, i) => (
                    <tr key={i} className="border-t">{mappedFields.map((f) => <td key={f.key} className="p-2">{f.key === "password" && r[f.key] ? "••••••" : r[f.key]}</td>)}</tr>
                  ))}</tbody>
                </table>
              </div>
              {!done && (
                <div className="flex gap-2 flex-wrap">
                  <Button variant="outline" disabled={!ready || run.isPending} onClick={() => run.mutate(true)} data-testid="button-members-check">{run.isPending && !preview ? "Checking rows…" : "Check Again"}</Button>
                  <Button disabled={!preview || !preview.valid || run.isPending} onClick={() => run.mutate(false)} data-testid="button-members-import">{progress || (mode === "update" ? `Save ${preview?.changes?.length ?? ""} changes` : `Import ${preview ? preview.valid : ""} ${noun}`)}</Button>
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
                {isStudents && !!report.updated && <Badge variant={done ? "default" : "secondary"}>{report.updated} {done ? "updated" : "to update"}</Badge>}
                {isStudents && !!report.unchanged && <Badge variant="outline">{report.unchanged} already up to date</Badge>}
                {isStudents && <Badge variant="outline" data-testid="badge-import-incomplete">{report.incomplete || 0} incomplete profiles</Badge>}
                {isStudents && <Badge variant={report.warnings?.length ? "secondary" : "outline"} data-testid="badge-import-warnings">{report.warnings?.length || 0} with warnings</Badge>}
                {isStudents && <Badge variant="outline">{report.discrepancies || 0} fee discrepancies</Badge>}
                <Badge variant="outline">{report.duplicates.length} duplicates</Badge>
                <Badge variant={report.failed.length ? "destructive" : "outline"}>{report.failed.length} {isStudents ? "blocked" : "invalid"}</Badge>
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
              {!!report.warnings?.length && (
                <ul className="text-xs text-amber-700 dark:text-amber-400 max-h-40 overflow-y-auto space-y-0.5" data-testid="list-students-warnings">
                  {report.warnings.map((x) => <li key={x.row}>Row {x.row}{x.name ? ` (${x.name})` : ""}: {x.messages.join("; ")}</li>)}
                </ul>
              )}
              {!!report.duplicates.length && (
                <ul className="text-xs text-muted-foreground max-h-32 overflow-y-auto space-y-0.5" data-testid="list-members-duplicates">
                  {report.duplicates.map((d) => <li key={d.row}>Row {d.row}{d.name ? ` (${d.name})` : ""}: {d.reason}</li>)}
                </ul>
              )}
              {!!(report.failed.length || report.duplicates.length || report.unmatched?.length || report.warnings?.length || report.incompleteRows?.length) && (
                <div className="flex gap-2 flex-wrap">
                  <Button size="sm" variant="outline" onClick={() => downloadProblems(report)} data-testid="button-members-problems"><Download className="w-4 h-4 mr-2" />{isStudents ? "Download rows to correct" : "Download problem rows"}</Button>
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
