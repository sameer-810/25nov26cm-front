import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { CalendarOff, Clock, UserCheck, UserX } from "lucide-react";
import { useMcqApi } from "@/mcq/lib/api";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";

interface TeamToday { totalMembers: number; presentCount: number; absentCount: number; pendingCount: number; pendingLeaves: number }

// Today's attendance of the people this person is responsible for: a manager's team, a teacher's
// students (role="student"). GET /api/dashboard/org already limits it to them.
export function TeamTodayPanel({ title, role }: { title: string; role?: "student" }) {
  const api = useMcqApi();
  const { data } = useQuery({
    queryKey: ["/api/dashboard/org", "daily", role || ""],
    queryFn: () => api.get<TeamToday>(`/api/dashboard/org?period=daily${role ? `&role=${role}` : ""}`),
  });
  if (!data || !data.totalMembers) return null;
  const id = `team-today-${role || "team"}`;
  return (
    <section className="space-y-3" aria-labelledby={id} data-testid={`section-${id}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 id={id} className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{title} ({data.totalMembers})</h2>
        <Button variant="ghost" size="sm" asChild><Link href="/attendance">Attendance</Link></Button>
      </div>
      <div className={`grid grid-cols-2 ${role ? "md:grid-cols-3" : "md:grid-cols-4"} gap-3 md:gap-4`}>
        <StatCard label="Present" value={data.presentCount} icon={<UserCheck />} tone="2" testId={`text-${id}-present`} />
        <StatCard label="Absent" value={data.absentCount} icon={<UserX />} tone="destructive" testId={`text-${id}-absent`} />
        <StatCard label="Awaiting approval" value={data.pendingCount} icon={<Clock />} tone="3" testId={`text-${id}-pending`} />
        {!role && <StatCard label="Leave requests" value={data.pendingLeaves} icon={<CalendarOff />} tone={data.pendingLeaves ? "4" : "2"} hint="Waiting for review" testId={`text-${id}-leaves`} />}
      </div>
    </section>
  );
}
