import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useMcqApi } from "@/mcq/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Hash } from "lucide-react";

interface Settings { memberCodePrefix: string; memberCodeDigits: number; memberCodeLetters: number; memberCodeNext: number; studentCodePrefix: string; studentCodeDigits: number; studentCodeLetters: number; studentCodeNext: number }
const KEY = ["/api/policy/org-settings"];

// New members get the next User ID after this prefix, e.g. STU-0001. Existing IDs never change.
export default function MemberCodeCard() {
  const api = useMcqApi();
  const { toast } = useToast();
  const { data } = useQuery({ queryKey: KEY, queryFn: () => api.get<Settings>("/api/policy/org-settings") });
  const [prefix, setPrefix] = useState("");
  const [digits, setDigits] = useState(4);
  const [letters, setLetters] = useState(0);
  const [next, setNext] = useState(1);
  const [studentPrefix, setStudentPrefix] = useState("");
  const [studentDigits, setStudentDigits] = useState(4);
  const [studentLetters, setStudentLetters] = useState(0);
  const [studentNext, setStudentNext] = useState(1);
  useEffect(() => {
    if (data) { setPrefix(data.memberCodePrefix ?? "ID-"); setDigits(data.memberCodeDigits || 4); setLetters(data.memberCodeLetters || 0); setNext(data.memberCodeNext || 1); setStudentPrefix(data.studentCodePrefix ?? "ID-"); setStudentDigits(data.studentCodeDigits || 4); setStudentLetters(data.studentCodeLetters || 0); setStudentNext(data.studentCodeNext || 1); }
  }, [data]);

  const save = useMutation({
    mutationFn: () => api.put<Settings>("/api/policy/org-settings", { memberCodePrefix: prefix, memberCodeDigits: digits, memberCodeLetters: letters, ...(next !== data?.memberCodeNext ? { memberCodeNext: next } : {}), studentCodePrefix: studentPrefix, studentCodeDigits: studentDigits, studentCodeLetters: studentLetters, ...(studentNext !== data?.studentCodeNext ? { studentCodeNext: studentNext } : {}) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KEY });
      toast({ title: "ID formats saved", description: "They apply to new members and students only." });
    },
    onError: (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const clean = prefix.trim().toUpperCase();
  const cleanStudent = studentPrefix.trim().toUpperCase();
  const valid = /^[A-Z0-9][A-Z0-9/_-]{0,11}$/.test(clean) && /^[A-Z0-9][A-Z0-9/_-]{0,11}$/.test(cleanStudent) && digits >= 1 && digits <= 8 && letters >= 0 && letters <= 6 && studentDigits >= 1 && studentDigits <= 8 && studentLetters >= 0 && studentLetters <= 6 && Number.isSafeInteger(next) && next >= 1 && Number.isSafeInteger(studentNext) && studentNext >= 1;
  const dirty = !!data && (clean !== data.memberCodePrefix || digits !== data.memberCodeDigits || letters !== data.memberCodeLetters || next !== data.memberCodeNext || cleanStudent !== data.studentCodePrefix || studentDigits !== data.studentCodeDigits || studentLetters !== data.studentCodeLetters || studentNext !== data.studentCodeNext);

  return (
    <Card data-testid="card-member-codes">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2"><Hash className="w-5 h-5" />Member and student IDs</CardTitle>
        <CardDescription>Each format has its own sequence. Existing IDs never change.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 max-w-3xl">
          <div>
            <Label htmlFor="member-code-letters">Alphabetic characters</Label>
            <Input id="member-code-letters" type="number" min={0} max={6} value={letters} onChange={(e) => setLetters(Number(e.target.value))} />
          </div>
          <div>
            <Label htmlFor="member-code-prefix">Prefix</Label>
            <Input id="member-code-prefix" value={prefix} maxLength={12} onChange={(e) => setPrefix(e.target.value.toUpperCase())} placeholder="STU-" data-testid="input-member-code-prefix" aria-invalid={!valid} />
          </div>
          <div>
            <Label htmlFor="member-code-digits">Digits</Label>
            <Input id="member-code-digits" type="number" min={1} max={8} value={digits} onChange={(e) => setDigits(Number(e.target.value))} data-testid="input-member-code-digits" />
          </div>
          <div>
            <Label htmlFor="member-code-next">Start from</Label>
            <Input id="member-code-next" type="number" min={1} value={next} onChange={(e) => setNext(Number(e.target.value))} data-testid="input-member-code-next" />
          </div>
        </div>
        <div className="border-t pt-3">
          <p className="text-sm font-medium mb-2">Student ID format</p>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 max-w-3xl">
            <div><Label htmlFor="student-code-prefix">Prefix</Label><Input id="student-code-prefix" value={studentPrefix} maxLength={12} onChange={(e) => setStudentPrefix(e.target.value.toUpperCase())} placeholder="STU-" /></div>
            <div><Label htmlFor="student-code-letters">Alphabetic characters</Label><Input id="student-code-letters" type="number" min={0} max={6} value={studentLetters} onChange={(e) => setStudentLetters(Number(e.target.value))} /></div>
            <div><Label htmlFor="student-code-digits">Digits</Label><Input id="student-code-digits" type="number" min={1} max={8} value={studentDigits} onChange={(e) => setStudentDigits(Number(e.target.value))} /></div>
            <div><Label htmlFor="student-code-next">Start from</Label><Input id="student-code-next" type="number" min={1} value={studentNext} onChange={(e) => setStudentNext(Number(e.target.value))} /></div>
          </div>
          <p className="text-sm text-muted-foreground mt-2">{valid ? <>Next student IDs look like <span className="font-mono text-foreground">{cleanStudent}{studentLetters ? "A".repeat(studentLetters) : ""}{String(studentNext).padStart(studentDigits, "0")}</span>.</> : "Use a valid prefix, 0-6 alphabetic characters, 1-8 digits, and a start number of 1 or more."}</p>
        </div>
        <p className="text-sm text-muted-foreground" data-testid="text-member-code-example">
          {valid ? <>Next member IDs look like <span className="font-mono text-foreground">{clean}{letters ? "A".repeat(letters) : ""}{String(next).padStart(digits, "0")}</span>. A number someone already has is skipped.</> : "Use a valid prefix, 0-6 alphabetic characters, 1-8 digits, and start from 1 or more."}
        </p>
        <Button size="sm" disabled={!valid || !dirty || save.isPending} onClick={() => save.mutate()} data-testid="button-save-member-codes">{save.isPending ? "Saving..." : "Save"}</Button>
      </CardContent>
    </Card>
  );
}
