import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, CalendarCheck, CalendarX, ClipboardList, Gift, Layers, Wallet } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { localDateString } from "@/lib/utils";
import { useMcqApi } from "@/mcq/lib/api";
import { canReferFriend, canUseAcademy, canUseProgress, formatMoney, type Lecture } from "@/academy/lib/academy";
import type { StudentProgress } from "@/academy/lib/progress";
import { StatusBadge } from "@/academy/components/common";
import LectureAttendanceHistory from "@/academy/components/LectureAttendanceHistory";
import { StatCard } from "@/components/stat-card";
import { Progress } from "@/components/ui/progress";
import { Empty, LectureList, Panel } from "./common";

const UPCOMING_DAYS = 14;
const SHOWN = 5;
const addDays = (date: string, days: number) => localDateString(new Date(new Date(`${date}T00:00:00`).getTime() + days * 86400000));

// The student's own courses, syllabus, MCQs and fees, from the same record as My Progress (GET /api/progress/me).
function Academics({ showFees }: { showFees: boolean }) {
  const api = useMcqApi();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["/api/progress", "/api/progress/me", ""], queryFn: () => api.get<StudentProgress>("/api/progress/me") });
  const courses = data?.courses || [];
  const attended = courses.reduce((n, c) => n + c.lecturesAttended, 0);
  const missed = courses.reduce((n, c) => n + c.lecturesMissed, 0);
  const measured = courses.filter((c) => c.totalPortion > 0);
  const syllabus = measured.length ? Math.round(measured.reduce((n, c) => n + c.progress, 0) / measured.length) : 0;
  const mcq = data?.mcq;
  const openTests = (mcq?.tests || []).filter((t) => t.state === "pending").slice(0, SHOWN);
  const state = { isLoading, error, onRetry: () => refetch() };

  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <StatCard label="My batches" value={courses.length} icon={<Layers />} tone="1" testId="text-student-batches" />
        <StatCard label="Syllabus done" value={`${syllabus}%`} icon={<BookOpenCheck />} tone="2" hint="Average of my courses" testId="text-student-syllabus" />
        <StatCard label="Lectures attended" value={attended} icon={<CalendarCheck />} tone="2" testId="text-student-attended" />
        <StatCard label="Lectures missed" value={missed} icon={<CalendarX />} tone={missed ? "destructive" : "2"} testId="text-student-missed" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
        <Panel title="My courses" link={{ href: "/progress", label: "My Progress" }} className="lg:col-span-2" testId="panel-student-courses" {...state}>
          {courses.length === 0 ? <Empty text="You're not in a batch yet" /> : (
            <ul className="space-y-4">
              {courses.map((c) => (
                <li key={c.batchId}>
                  <div className="flex items-center justify-between gap-3 text-sm mb-1.5">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{c.course || c.batchName}</p>
                      <p className="text-xs text-muted-foreground truncate">{[c.batchName, c.teacher, `${c.completed} of ${c.totalPortion} topics`].filter(Boolean).join(" · ")}</p>
                    </div>
                    <span className="stat-figure font-semibold shrink-0">{c.totalPortion ? `${c.progress}%` : "No syllabus"}</span>
                  </div>
                  <Progress value={c.progress} className="h-2" aria-label={`${c.course || c.batchName}: ${c.progress}% done`} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="MCQ tests" link={{ href: "/mcq", label: "MCQ" }} testId="panel-student-mcq" {...state}>
          {!mcq || mcq.assigned === 0 ? <Empty text="No tests assigned" /> : (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-md bg-chart-3/10 p-2"><p className="text-lg font-bold">{mcq.pending}</p><p className="text-xs text-muted-foreground">To take</p></div>
                <div className="rounded-md bg-chart-2/10 p-2"><p className="text-lg font-bold">{mcq.completed}</p><p className="text-xs text-muted-foreground">Done</p></div>
                <div className="rounded-md bg-destructive/10 p-2"><p className="text-lg font-bold">{mcq.missed}</p><p className="text-xs text-muted-foreground">Missed</p></div>
              </div>
              {openTests.length > 0 && (
                <ul className="divide-y text-sm">
                  {openTests.map((t) => (
                    <li key={t.testId} className="py-2 flex items-center justify-between gap-2">
                      <span className="truncate">{t.title}</span>
                      {t.endDate && <span className="text-xs text-muted-foreground shrink-0">by {t.endDate.slice(0, 10)}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Panel>
      </div>
      {showFees && data && (
        <Panel title="My fees" link={{ href: "/fees", label: "Fees" }} testId="panel-student-fees">
          {data.fees.billed === 0 ? <Empty text="No fee invoices" /> : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 items-center">
              <StatCard label="Billed" value={formatMoney(data.fees.billed)} icon={<Wallet />} tone="1" testId="text-student-fees-billed" />
              <StatCard label="Paid" value={formatMoney(data.fees.paid)} icon={<Wallet />} tone="2" testId="text-student-fees-paid" />
              <StatCard label="Balance" value={formatMoney(data.fees.balance)} icon={<Wallet />} tone={data.fees.balance ? "4" : "2"} testId="text-student-fees-balance" />
              {data.fees.status && <div className="text-center"><StatusBadge status={data.fees.status} /></div>}
            </div>
          )}
        </Panel>
      )}
    </>
  );
}

function UpcomingLectures() {
  const api = useMcqApi();
  const today = localDateString();
  const url = `/api/lectures?from=${today}&to=${addDays(today, UPCOMING_DAYS)}`;
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["/api/lectures", "student-upcoming", today], queryFn: () => api.get<Lecture[]>(url) });
  const rows = (data || []).filter((l) => l.status !== "cancelled" && l.status !== "completed").slice(0, SHOWN).map((l) => ({
    _id: l._id, title: l.title, date: l.date, startTime: l.startTime, endTime: l.endTime, room: l.room, status: l.status,
    batch: l.batchId?.batchName || "", teacher: l.teacherId ? `${l.teacherId.firstName || ""} ${l.teacherId.lastName || ""}`.trim() : "",
  }));
  return (
    <Panel title="Upcoming lectures" isLoading={isLoading} error={error} onRetry={() => refetch()} testId="panel-student-lectures">
      <LectureList rows={rows} empty="No lectures in the next 2 weeks" showDate showTeacher testId="list-student-lectures" />
    </Panel>
  );
}

function Referrals() {
  const api = useMcqApi();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["/api/referrals/mine"], queryFn: () => api.get<{ referrals: { status: string }[] }>("/api/referrals/mine") });
  const referrals = data?.referrals || [];
  const admitted = referrals.filter((r) => r.status === "admitted").length;
  return (
    <Panel title="Refer a friend" link={{ href: "/refer", label: "Refer" }} isLoading={isLoading} error={error} onRetry={() => refetch()} testId="panel-student-referrals">
      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Friends referred" value={referrals.length} icon={<Gift />} tone="1" testId="text-referrals-total" />
        <StatCard label="Admitted" value={admitted} icon={<ClipboardList />} tone="2" testId="text-referrals-admitted" />
      </div>
    </Panel>
  );
}

// The student's academic dashboard, under their attendance. Every figure is their own: the
// server answers these endpoints for the signed-in student only.
export function StudentPanel() {
  const { user } = useAuth();
  const progress = canUseProgress(user);
  const lectures = canUseAcademy(user, "lectures");
  const refer = canReferFriend(user);
  return (
    <>
      {progress && <Academics showFees={canUseAcademy(user, "fees")} />}
      {(lectures || refer) && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
          {lectures && <div className="lg:col-span-2"><UpcomingLectures /></div>}
          {refer && <Referrals />}
        </div>
      )}
      {progress && <LectureAttendanceHistory />}
    </>
  );
}
