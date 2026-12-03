import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useMcqApi } from "@/mcq/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RemoteImage } from "@/components/remote-image";
import { EmptyState } from "@/components/ui/states";
import { CalendarOff, User } from "lucide-react";
import { LEAVE_TYPE_LABELS, leaveDates, personName, type SharedLeave } from "@/lib/leave";

interface Approved { visible: boolean; everyone: boolean; from: string; to: string; leaves: SharedLeave[] }
type Status = "present" | "absent" | "pending" | "on_leave" | "holiday" | "not_marked" | "hidden";
interface PersonStatus {
  _id: string; firstName: string; lastName: string; photoUrl: string; role: string; position: string; departmentName: string; status: Status;
  leave: { leaveType: string; startDate: string; endDate: string; isHalfDay?: boolean; halfDayPeriod?: string } | null;
}
interface TeamStatus { date: string; everyone: boolean; holiday: { name: string } | null; counts: Partial<Record<Status, number>>; people: PersonStatus[] }
interface Department { _id: string; departmentName: string }

const STATUS: Record<Status, { label: string; className: string }> = {
  present: { label: "Present", className: "bg-green-500/10 text-green-700 dark:text-green-400" },
  pending: { label: "Check-in awaiting approval", className: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  absent: { label: "Absent", className: "bg-destructive/10 text-destructive" },
  on_leave: { label: "On leave", className: "bg-blue-500/10 text-blue-700 dark:text-blue-400" },
  holiday: { label: "Holiday", className: "bg-purple-500/10 text-purple-700 dark:text-purple-400" },
  not_marked: { label: "Not marked yet", className: "bg-muted text-muted-foreground" },
  hidden: { label: "Working day", className: "bg-muted text-muted-foreground" },
};
const ORDER: Status[] = ["on_leave", "holiday", "absent", "pending", "present", "not_marked", "hidden"];
const ALL = "all";

const plus30 = (d: string) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + 30); return x.toISOString().slice(0, 10); };
const localToday = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

function Avatar({ src }: { src?: string }) {
  return (
    <div className="w-8 h-8 rounded-full bg-muted overflow-hidden flex items-center justify-center shrink-0">
      <RemoteImage src={src || ""} alt="" className="w-full h-full object-cover" fallback={<User className="w-4 h-4 text-muted-foreground" aria-hidden />} />
    </div>
  );
}

function PersonRow({ person }: { person: PersonStatus }) {
  const s = STATUS[person.status];
  const leave = person.leave;
  return (
    <li className="flex items-center gap-3 py-2" data-testid={`row-status-${person._id}`}>
      <Avatar src={person.photoUrl} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium truncate">{person.firstName} {person.lastName}</p>
        <p className="text-xs text-muted-foreground truncate">
          {[person.departmentName, person.position].filter(Boolean).join(" · ") || "No department"}
          {leave && ` · ${LEAVE_TYPE_LABELS[leave.leaveType] || leave.leaveType}, ${leaveDates(leave)} · Approved`}
        </p>
      </div>
      <span className={`text-xs px-2 py-0.5 rounded-sm whitespace-nowrap ${s.className}`} data-testid={`status-${person._id}`}>{s.label}</span>
    </li>
  );
}

function LeaveRow({ leave }: { leave: SharedLeave }) {
  const person = typeof leave.userId === "object" ? leave.userId : null;
  return (
    <li className="flex items-center gap-3 py-2">
      <Avatar src={person?.photoUrl} />
      <div className="min-w-0">
        <p className="text-sm font-medium truncate">{personName(leave.userId)}</p>
        <p className="text-xs text-muted-foreground">{LEAVE_TYPE_LABELS[leave.leaveType] || leave.leaveType} · {leaveDates(leave)} · Approved</p>
      </div>
    </li>
  );
}

// Who is present, absent, on approved leave or on holiday on a date, and approved leave over the
// following 30 days. Pending and rejected requests never appear. Filters: date, department, person.
export default function WhoIsAway() {
  const api = useMcqApi();
  const [date, setDate] = useState(localToday);
  const [departmentId, setDepartmentId] = useState(ALL);
  const [personId, setPersonId] = useState(ALL);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date);
  const dept = departmentId === ALL ? "" : `&departmentId=${departmentId}`;

  const { data: departments } = useQuery({ queryKey: ["/api/departments"], queryFn: () => api.get<Department[]>("/api/departments") });
  const team = useQuery({
    queryKey: ["/api/leaves/team-status", date, departmentId],
    queryFn: () => api.get<TeamStatus>(`/api/leaves/team-status?date=${date}${dept}`),
    enabled: validDate,
  });
  const approved = useQuery({
    queryKey: ["/api/leaves/approved", date, departmentId],
    queryFn: () => api.get<Approved>(`/api/leaves/approved?from=${date}&to=${plus30(date)}${dept}`),
    enabled: validDate,
  });

  const people = (team.data?.people || []).filter((p) => personId === ALL || p._id === personId)
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  const later = (approved.data?.leaves || []).filter((l) => l.startDate > date)
    .filter((l) => personId === ALL || (typeof l.userId === "object" ? l.userId._id : l.userId) === personId);
  const counts = people.reduce<Partial<Record<Status, number>>>((acc, p) => ({ ...acc, [p.status]: (acc[p.status] || 0) + 1 }), {});

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-3 flex-wrap">
        <div>
          <Label htmlFor="away-date">Date</Label>
          <Input id="away-date" type="date" className="w-44" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-away-date" />
        </div>
        <div>
          <Label htmlFor="away-department">Department</Label>
          <Select value={departmentId} onValueChange={(v) => { setDepartmentId(v); setPersonId(ALL); }}>
            <SelectTrigger id="away-department" className="w-48" data-testid="select-away-department"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All departments</SelectItem>
              {(departments || []).map((d) => <SelectItem key={d._id} value={d._id}>{d.departmentName}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="away-person">Person</Label>
          <Select value={personId} onValueChange={setPersonId}>
            <SelectTrigger id="away-person" className="w-52" data-testid="select-away-person"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Everyone</SelectItem>
              {(team.data?.people || []).map((p) => <SelectItem key={p._id} value={p._id}>{p.firstName} {p.lastName}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        {team.data && !team.data.everyone && (
          <p className="text-xs text-muted-foreground pb-2">You see yourself{team.data.people.length > 1 ? " and your team" : ""}. Your admin can let everyone see approved leave in Settings.</p>
        )}
      </div>

      {team.data?.holiday && <p className="text-sm font-medium" data-testid="text-holiday">Holiday: {team.data.holiday.name}</p>}
      {!!people.length && (
        <div className="flex gap-2 flex-wrap" aria-label="Totals">
          {ORDER.filter((s) => counts[s]).map((s) => <Badge key={s} variant="outline" data-testid={`count-${s}`}>{STATUS[s].label}: {counts[s]}</Badge>)}
        </div>
      )}

      {team.isLoading || approved.isLoading ? <Skeleton className="h-32 w-full" /> : team.error ? <p className="text-sm text-destructive">Couldn't load who is in today.</p> : (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardContent className="p-4">
              <h2 className="text-sm font-semibold mb-1">On {date} ({people.length})</h2>
              {people.length ? <ul className="divide-y" data-testid="list-team-status">{people.map((p) => <PersonRow key={p._id} person={p} />)}</ul>
                : <EmptyState icon={CalendarOff} title="Nobody to show" description="Try another department or person." />}
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <h2 className="text-sm font-semibold mb-1">Approved leave, next 30 days ({later.length})</h2>
              {later.length ? <ul className="divide-y" data-testid="list-away-upcoming">{later.map((l) => <LeaveRow key={l._id} leave={l} />)}</ul>
                : <p className="text-sm text-muted-foreground py-4">No approved leave coming up.</p>}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
