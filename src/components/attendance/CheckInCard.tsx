import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { getCurrentCoordinates, isLocationRequired } from "@/lib/geolocation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { queryClient } from "@/lib/queryClient";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { formatClock } from "@/lib/utils";
import { CheckCircle2, Clock, XCircle, CalendarDays, LogIn, LogOut, Timer } from "lucide-react";

const statusColors: Record<string, string> = {
  present: "bg-chart-2/10 text-chart-2",
  late: "bg-chart-4/10 text-chart-4",
  half_day: "bg-chart-5/10 text-chart-5",
  absent: "bg-destructive/10 text-destructive",
  pending: "bg-chart-3/10 text-chart-3",
  not_marked: "bg-muted text-muted-foreground",
};

const statusLabels: Record<string, string> = {
  present: "Present",
  late: "Late",
  half_day: "Half Day",
  absent: "Absent",
  pending: "Pending",
  not_marked: "Not Marked",
};

export interface AttendanceSession { checkIn: string; checkOut: string | null; checkInSource?: string | null; checkOutSource?: string | null }

// "7h 05m"; under an hour, "35m".
export const formatMinutes = (minutes: number) => {
  const m = Math.max(0, Math.round(minutes));
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
};

// Minutes across the sessions; an open one counts up to now, so the figure runs while checked in.
export const sessionMinutes = (sessions: AttendanceSession[], now = Date.now()) =>
  sessions.reduce((sum, s) => (s.checkIn ? sum + Math.max(0, (s.checkOut ? Date.parse(s.checkOut) : now) - Date.parse(s.checkIn)) / 60000 : sum), 0);

// Today's part of GET /api/dashboard/personal.
export interface TodayAttendance {
  todayStatus?: string;
  todayCheckIn?: string | null;
  todayCheckOut?: string | null;
  hasActiveSession?: boolean;
  todaySessions?: AttendanceSession[];
  todayEarlyDeparture?: boolean;
  todayPolicy?: { name: string; startTime: string; endTime: string } | null;
}

// Today's status with Check In / Check Out (students: Mark Present). Shown on the dashboard, and on
// the Attendance page for Member accounts, which have no dashboard.
export function CheckInCard({ today }: { today?: TodayAttendance }) {
  const { token, user } = useAuth();
  const { toast } = useToast();

  const { data: orgSettings } = useQuery<any>({
    queryKey: ["/api/organizations/my"],
    queryFn: async () => {
      const res = await apiFetch("/api/organizations/my", { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error("Failed to load organization");
      return res.json();
    },
  });

  // Who confirms a pending check-in: the admin for a Member account, the manager for an employee.
  const approver = user?.role === "member" ? "admin" : user?.role === "employee" ? "manager" : "teacher";

  const refresh = () => {
    for (const key of ["/api/dashboard/personal", "/api/attendance/my", "/api/attendance/stats"]) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  };

  const markAttendance = useMutation({
    mutationFn: async () => {
      // Send the position whenever the server will ask for it.
      const coords = isLocationRequired(user, orgSettings) ? await getCurrentCoordinates() : null;
      const res = await apiFetch("/api/attendance/mark", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(coords ?? {}),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message);
      }
      return res.json();
    },
    onSuccess: (data) => {
      refresh();
      if (data.status === "pending") {
        toast({ title: "Attendance submitted", description: `Your attendance has been submitted for ${approver} confirmation.` });
      } else {
        toast({ title: "Attendance marked successfully" });
      }
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const checkOut = useMutation({
    mutationFn: async () => {
      const res = await apiFetch("/api/attendance/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message);
      }
      return res.json();
    },
    onSuccess: () => {
      refresh();
      toast({ title: "Checked out successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Re-render each minute while a session is open, so the worked time keeps up.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!today?.hasActiveSession) return;
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, [today?.hasActiveSession]);

  const status = today?.todayStatus || "not_marked";
  const sessions = today?.todaySessions || [];
  const firstIn = sessions[0]?.checkIn;
  const lastOut = sessions.length && !today?.hasActiveSession ? sessions[sessions.length - 1].checkOut : null;
  // Students mark themselves present and never check out, so there is no working time to show.
  const worked = sessions.length && user?.role !== "student" ? formatMinutes(sessionMinutes(sessions, now)) : "";
  const done = sessions.length > 0 && !today?.hasActiveSession;
  const isStudent = user?.role === "student";
  const canMarkPresent = isStudent && today?.todayStatus === "not_marked";
  const canMarkAttendance = !isStudent && !!today && !today.hasActiveSession;
  const canCheckOut = !isStudent && !!today?.hasActiveSession;

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className={`w-14 h-14 rounded-full flex items-center justify-center ${statusColors[status]}`}>
              {status === "present" && <CheckCircle2 className="w-7 h-7" />}
              {status === "late" && <Clock className="w-7 h-7" />}
              {status === "absent" && <XCircle className="w-7 h-7" />}
              {status === "pending" && <Clock className="w-7 h-7" />}
              {status === "not_marked" && <CalendarDays className="w-7 h-7" />}
            </div>
            <div>
              <p className="text-lg font-semibold">Today's Status</p>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="secondary" className={statusColors[status]}>
                  {statusLabels[status]}
                </Badge>
                {status === "pending" && (
                  <span className="text-xs text-chart-3">Awaiting {approver} confirmation</span>
                )}
                {status === "late" && <Badge variant="outline" className="text-chart-4 border-chart-4/40">Late arrival</Badge>}
                {today?.todayEarlyDeparture && <Badge variant="outline" className="text-chart-4 border-chart-4/40" data-testid="badge-early-departure">Left early</Badge>}
                {done && <Badge variant="outline" data-testid="badge-checked-out">Checked out</Badge>}
              </div>
              <div className="flex items-center gap-x-4 gap-y-1 mt-2 flex-wrap text-sm text-muted-foreground">
                {(firstIn || today?.todayCheckIn) && (
                  <span data-testid="text-today-checkin">In: {firstIn ? formatClock(firstIn, false, user?.organizationId?.timezone) : today?.todayCheckIn}</span>
                )}
                {(lastOut || today?.todayCheckOut) && (
                  <span data-testid="text-today-checkout">Out: {lastOut ? formatClock(lastOut, false, user?.organizationId?.timezone) : today?.todayCheckOut}</span>
                )}
                {worked && (
                  <span className="flex items-center gap-1" data-testid="text-today-worked">
                    <Timer className="w-3.5 h-3.5" />{worked}{today?.hasActiveSession ? " so far" : " worked"}
                    {sessions.length > 1 ? ` · ${sessions.length} sessions` : ""}
                  </span>
                )}
                {today?.todayPolicy && <span className="text-xs">{today.todayPolicy.name} {today.todayPolicy.startTime}–{today.todayPolicy.endTime}</span>}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            {canMarkPresent && (
              <Button
                onClick={() => markAttendance.mutate()}
                disabled={markAttendance.isPending}
                data-testid="button-mark-present"
              >
                <CheckCircle2 className="w-4 h-4 mr-2" />
                {markAttendance.isPending ? "Marking..." : "Mark Present"}
              </Button>
            )}
            {canMarkAttendance && (
              <Button
                onClick={() => markAttendance.mutate()}
                disabled={markAttendance.isPending}
                data-testid="button-mark-attendance"
              >
                <LogIn className="w-4 h-4 mr-2" />
                {markAttendance.isPending ? "Checking in..." : done ? "Check In Again" : "Check In"}
              </Button>
            )}
            {canCheckOut && (
              <Button
                variant="secondary"
                onClick={() => checkOut.mutate()}
                disabled={checkOut.isPending}
                data-testid="button-checkout"
              >
                <LogOut className="w-4 h-4 mr-2" />
                {checkOut.isPending ? "Checking out..." : "Check Out"}
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
