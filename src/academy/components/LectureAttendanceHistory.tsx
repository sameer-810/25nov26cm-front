import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { formatTime12 } from "@/lib/utils";
import { useMcqApi } from "@/mcq/lib/api";
import { Pager, Picker } from "@/academy/components/common";

type RowStatus = "attended" | "absent" | "rejected" | "pending" | "review";

interface HistoryRow {
  lectureId: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  lecture: string;
  course: string;
  batch: string;
  topics: { topicId: string | null; title: string }[];
  teacher: string;
  dailyStatus: string | null;
  method: string;
  markedBy: string;
  lastChange: { from: string; to: string; by: string; at: string } | null;
  status: RowStatus;
}

interface HistoryResponse {
  summary: { daysPresent: number; daysAbsent: number; daysPending: number; lecturesConducted: number; lecturesAttended: number; lecturesMissed: number; pending: number; review: number };
  rows: HistoryRow[];
  total: number;
  page: number;
  pages: number;
  filters: { batches: { _id: string; name: string; courseId: string | null; course: string }[] };
}

const STATUS: Record<RowStatus, { label: string; tone: string }> = {
  attended: { label: "Attended", tone: "text-green-700 dark:text-green-400" },
  absent: { label: "Absent", tone: "text-destructive" },
  rejected: { label: "Rejected", tone: "text-destructive" },
  pending: { label: "Pending", tone: "text-amber-600" },
  review: { label: "Needs review", tone: "text-amber-600" },
};
const DAILY: Record<string, string> = { present: "Present", late: "Late", half_day: "Half day", pending: "Pending", absent: "Absent" };

// Why a row has its status, in a few words, under the badge.
function reason(r: HistoryRow): string {
  if (r.status === "review") return "Marked present, but absent for the day";
  if (r.status === "pending") return r.method || r.markedBy ? "Day check-in awaiting approval" : "Not marked yet";
  if (r.status === "rejected" && r.lastChange) return `Check-in rejected by ${r.lastChange.by}`;
  if (r.status === "rejected") return `Check-in rejected${r.markedBy ? ` by ${r.markedBy}` : ""}`;
  return r.method === "checkin" ? "Check-in decision" : r.method === "manual" ? "Marked by hand" : "";
}

function Stat({ label, value, testId }: { label: string; value: number; testId: string }) {
  return (
    <div className="rounded-md border p-3">
      <p className="text-xl font-semibold" data-testid={testId}>{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

// Lecture Attendance History on a student's profile: daily and lecture attendance side by side.
// Each lecture is its own row, so two lectures on one day are two rows. Without studentId: the
// signed-in student's own (their dashboard).
export default function LectureAttendanceHistory({ studentId }: { studentId?: string }) {
  const url = studentId ? `/api/progress/students/${studentId}/lecture-attendance` : "/api/progress/me/lecture-attendance";
  const api = useMcqApi();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [batchId, setBatchId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ page: String(page) });
  for (const [k, v] of Object.entries({ from, to, batchId, courseId, status })) if (v) params.set(k, v);
  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/progress", url, params.toString()],
    queryFn: () => api.get<HistoryResponse>(`${url}?${params}`),
    placeholderData: (previous) => previous,
  });
  const set = (fn: (v: string) => void) => (v: string) => { fn(v); setPage(1); };
  const courses = [...new Map((data?.filters.batches || []).filter((b) => b.courseId).map((b) => [b.courseId as string, b.course])).entries()];
  const s = data?.summary;

  return (
    <Card data-testid="section-lecture-attendance-history">
      <CardHeader className="pb-2"><CardTitle className="text-base">Lecture Attendance History</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {s && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            <Stat label="Days present" value={s.daysPresent} testId="stat-days-present" />
            <Stat label="Days absent" value={s.daysAbsent} testId="stat-days-absent" />
            <Stat label="Lectures conducted" value={s.lecturesConducted} testId="stat-lectures-conducted" />
            <Stat label="Lectures attended" value={s.lecturesAttended} testId="stat-lectures-attended" />
            <Stat label="Lectures missed" value={s.lecturesMissed} testId="stat-lectures-missed" />
            <Stat label="Pending" value={s.pending + s.review + s.daysPending} testId="stat-pending" />
          </div>
        )}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 items-end">
          <div><Label htmlFor="lah-from" className="text-xs">From</Label><Input id="lah-from" type="date" value={from} onChange={(e) => set(setFrom)(e.target.value)} data-testid="input-lah-from" /></div>
          <div><Label htmlFor="lah-to" className="text-xs">To</Label><Input id="lah-to" type="date" min={from || undefined} value={to} onChange={(e) => set(setTo)(e.target.value)} data-testid="input-lah-to" /></div>
          <Picker label="Course" allLabel="All courses" value={courseId} onChange={set(setCourseId)} options={courses.map(([value, label]) => ({ value, label }))} testId="select-lah-course" />
          <Picker label="Batch" allLabel="All batches" value={batchId} onChange={set(setBatchId)} options={(data?.filters.batches || []).map((b) => ({ value: b._id, label: b.name }))} testId="select-lah-batch" />
          <Picker label="Status" allLabel="All statuses" value={status} onChange={set(setStatus)} options={Object.entries(STATUS).map(([value, v]) => ({ value, label: v.label }))} testId="select-lah-status" />
        </div>
        {(from || to || batchId || courseId || status) && (
          <Button variant="ghost" size="sm" onClick={() => { setFrom(""); setTo(""); setBatchId(""); setCourseId(""); setStatus(""); setPage(1); }}>Clear filters</Button>
        )}
        {isLoading && <Skeleton className="h-40 w-full" />}
        {error && <p className="text-sm text-destructive">{(error as Error).message}</p>}
        {data && !data.rows.length && <p className="text-sm text-muted-foreground">No lectures in these filters.</p>}
        {data && !!data.rows.length && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[820px]" data-testid="table-lecture-attendance-history">
              <thead><tr className="text-left text-xs text-muted-foreground border-b">
                <th className="py-2 pr-2">Date</th><th className="pr-2">Course</th><th className="pr-2">Batch</th><th className="pr-2">Syllabus Topic</th><th className="pr-2">Lecture</th><th className="pr-2">Teacher</th><th className="pr-2">Day</th><th>Status</th>
              </tr></thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.lectureId} className="border-b last:border-0 align-top" data-testid={`row-lah-${r.lectureId}`}>
                    <td className="py-2 pr-2 whitespace-nowrap">{r.date}</td>
                    <td className="pr-2">{r.course || "—"}</td>
                    <td className="pr-2">{r.batch || "—"}</td>
                    <td className="pr-2">{r.topics.length ? r.topics.map((t) => t.title).join(", ") : <span className="text-muted-foreground">Not linked</span>}</td>
                    <td className="pr-2">
                      {r.lecture}
                      <span className="block text-xs text-muted-foreground">{formatTime12(r.startTime)}{r.endTime ? ` – ${formatTime12(r.endTime)}` : ""}{r.durationMinutes ? ` · ${r.durationMinutes} min` : ""}</span>
                    </td>
                    <td className="pr-2">{r.teacher || "—"}</td>
                    <td className="pr-2 whitespace-nowrap text-xs">{r.dailyStatus ? DAILY[r.dailyStatus] || r.dailyStatus : "—"}</td>
                    <td>
                      <Badge variant="outline" className={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                      {reason(r) && <span className="block text-xs text-muted-foreground mt-0.5">{reason(r)}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pager page={data.page} pages={data.pages} onChange={setPage} />}
      </CardContent>
    </Card>
  );
}
