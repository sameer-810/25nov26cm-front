import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, CheckCircle2, Clock, History, Timer, XCircle } from "lucide-react";
import { useMcqApi } from "@/mcq/lib/api";
import { useAuth } from "@/lib/auth";
import { formatClock, formatTime12, localDateString } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { StatCard } from "@/components/stat-card";
import { Pager, StatusBadge } from "@/academy/components/common";
import { formatMinutes, sessionMinutes, type AttendanceSession } from "./CheckInCard";

interface AttendanceRecord {
  _id: string; date: string; status: string; source?: string | null;
  checkInTime?: string; checkOutTime?: string; sessions?: AttendanceSession[];
  policyId?: { name?: string } | null;
}
interface Correction { _id: string; date: string; previousStatus: string | null; newStatus: string; reason: string; editedAt: string; by: string; byRole: string }

// "auto": nobody checked out, so the session closed itself 24 hours after check-in.
const SOURCES: Record<string, string> = { app: "Self", manual: "Staff", biometric: "Fingerprint", auto: "Auto check-out" };
const PRESENT = ["present", "late", "half_day"];
const PER_PAGE = 10;

const monthStart = (date: string) => `${date.slice(0, 7)}-01`;
const sourcesOf = (r: AttendanceRecord) => {
  const all = new Set<string>();
  if (r.source) all.add(r.source);
  for (const s of r.sessions || []) {
    if (s.checkInSource) all.add(s.checkInSource);
    if (s.checkOut && s.checkOutSource) all.add(s.checkOutSource);
  }
  return [...all].map((s) => SOURCES[s] || s).join(", ") || "—";
};
const shortDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

// The signed-in person's own attendance: a date range (this month by default), its summary, every
// day's times, worked hours and how it was recorded, and any corrections staff made. Read-only.
export function MyAttendanceHistory() {
  const api = useMcqApi();
  const { user } = useAuth();
  // Students mark themselves present and don't check out: no check-out or working time to show.
  const timed = user?.role !== "student";
  const today = localDateString();
  const [from, setFrom] = useState(monthStart(today));
  const [to, setTo] = useState(today);
  const [page, setPage] = useState(1);
  const range = new URLSearchParams(Object.entries({ from, to }).filter(([, v]) => v)).toString();

  const records = useQuery({ queryKey: ["/api/attendance/my", range], queryFn: () => api.get<AttendanceRecord[]>(`/api/attendance/my?${range}`) });
  const corrections = useQuery({ queryKey: ["/api/attendance/my/corrections", range], queryFn: () => api.get<Correction[]>(`/api/attendance/my/corrections?${range}`) });

  const rows = records.data || [];
  const count = (statuses: string[]) => rows.filter((r) => statuses.includes(r.status)).length;
  const worked = rows.reduce((sum, r) => sum + sessionMinutes(r.sessions || []), 0);
  const pages = Math.ceil(rows.length / PER_PAGE);
  const shown = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const fixes = corrections.data || [];
  const setRange = (f: string, t: string) => { setFrom(f); setTo(t); setPage(1); };

  return (
    <Card data-testid="section-my-attendance-history">
      <CardHeader className="pb-2 space-y-3">
        <CardTitle className="text-sm font-semibold uppercase tracking-wider">My attendance history</CardTitle>
        <div className="flex gap-2 items-end flex-wrap">
          <div><Label htmlFor="my-att-from" className="text-xs">From</Label><Input id="my-att-from" type="date" value={from} max={to || undefined} onChange={(e) => setRange(e.target.value, to)} className="w-[150px]" data-testid="input-my-att-from" /></div>
          <div><Label htmlFor="my-att-to" className="text-xs">To</Label><Input id="my-att-to" type="date" value={to} min={from || undefined} onChange={(e) => setRange(from, e.target.value)} className="w-[150px]" data-testid="input-my-att-to" /></div>
          <Button variant="ghost" size="sm" onClick={() => setRange(monthStart(today), today)}>This month</Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className={`grid grid-cols-2 ${timed ? "md:grid-cols-4" : "md:grid-cols-3"} gap-3`}>
          <StatCard label="Days present" value={count(PRESENT)} icon={<CheckCircle2 />} tone="2" hint={count(["late"]) ? `${count(["late"])} late` : undefined} testId="text-my-att-present" />
          <StatCard label="Days absent" value={count(["absent"])} icon={<XCircle />} tone="destructive" testId="text-my-att-absent" />
          <StatCard label="Awaiting approval" value={count(["pending"])} icon={<Clock />} tone="3" testId="text-my-att-pending" />
          {timed && <StatCard label="Time worked" value={formatMinutes(worked)} icon={<Timer />} tone="1" testId="text-my-att-worked" />}
        </div>

        {records.isLoading ? <Skeleton className="h-40 w-full" /> : records.error ? (
          <ErrorState what="your attendance" onRetry={() => records.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState icon={CalendarCheck} title="No attendance in these dates" description="Days you check in, or staff mark you, appear here." testId="state-empty-my-attendance" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table data-testid="table-my-attendance">
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Check in</TableHead>
                    {timed && <TableHead>Check out</TableHead>}
                    {timed && <TableHead>Worked</TableHead>}
                    <TableHead>Status</TableHead>
                    <TableHead>Recorded by</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.map((r) => {
                    const sessions = (r.sessions || []).filter((s) => s.checkIn);
                    const last = sessions[sessions.length - 1];
                    const open = !!last && !last.checkOut;
                    return (
                      <TableRow key={r._id} data-testid={`row-my-att-${r._id}`}>
                        <TableCell className="font-medium whitespace-nowrap">{shortDate(r.date)}{r.policyId?.name && <span className="block text-xs text-muted-foreground font-normal">{r.policyId.name}</span>}</TableCell>
                        <TableCell className="whitespace-nowrap">{sessions[0] ? formatClock(sessions[0].checkIn, false, user?.organizationId?.timezone) : formatTime12(r.checkInTime) || "—"}</TableCell>
                        {timed && <TableCell className="whitespace-nowrap">{open ? "Checked in" : last?.checkOut ? formatClock(last.checkOut, false, user?.organizationId?.timezone) : formatTime12(r.checkOutTime) || "—"}</TableCell>}
                        {timed && <TableCell className="whitespace-nowrap">{sessions.length ? `${formatMinutes(sessionMinutes(sessions))}${sessions.length > 1 ? ` (${sessions.length})` : ""}` : "—"}</TableCell>}
                        <TableCell><StatusBadge status={r.status} /></TableCell>
                        <TableCell className="text-muted-foreground whitespace-nowrap">{sourcesOf(r)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <Pager page={page} pages={pages} onChange={setPage} />
          </>
        )}

        {fixes.length > 0 && (
          <div className="space-y-2" data-testid="list-my-att-corrections">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5"><History className="w-3.5 h-3.5" />Changes by staff</p>
            <ul className="divide-y text-sm">
              {fixes.map((h) => (
                <li key={h._id} className="py-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium">{h.date ? shortDate(h.date) : ""}</span>
                  {h.previousStatus ? <><StatusBadge status={h.previousStatus} /><span aria-label="changed to">→</span></> : <span className="text-muted-foreground">Marked</span>}
                  <StatusBadge status={h.newStatus} />
                  <span className="text-muted-foreground">by {h.by}{h.byRole ? ` (${h.byRole.replace(/_/g, " ")})` : ""} · {new Date(h.editedAt).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
