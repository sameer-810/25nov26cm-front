import { useQuery } from "@tanstack/react-query";
import { useMcqApi } from "@/mcq/lib/api";
import { TeamTodayPanel } from "./team-today";
import { AcademyOverview, type AcademyOverviewData } from "../org-admin/academy-overview";
import { LectureList, Panel, type LectureRow } from "./common";

interface TeachingData {
  today: string;
  lecturesToday: LectureRow[];
  upcoming: LectureRow[];
  awaitingAttendance: LectureRow[];
  awaitingAttendanceCount: number;
  overview: AcademyOverviewData | null;
}

// Lectures for staff: today's, the coming week, and recent ones whose attendance is still open.
// Teachers also get their own batches and students; each person sees the lectures they may open.
export function TeachingPanel({ isTeacher }: { isTeacher: boolean }) {
  const api = useMcqApi();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["/api/dashboard/teaching"],
    queryFn: () => api.get<TeachingData>("/api/dashboard/teaching"),
  });
  const state = { isLoading, error, onRetry: () => refetch() };
  const lectures = { href: "/lectures", label: "Lectures" };

  return (
    <>
      {isTeacher && data?.overview && <AcademyOverview data={data.overview} title="My batches" />}
      {isTeacher && <TeamTodayPanel title="My students today" role="student" />}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
        <Panel title="Today's lectures" link={lectures} testId="panel-lectures-today" {...state}>
          <LectureList rows={data?.lecturesToday || []} empty="No lectures today" showTeacher={!isTeacher} testId="list-lectures-today" />
        </Panel>
        <Panel title="Next 7 days" link={lectures} testId="panel-lectures-upcoming" {...state}>
          <LectureList rows={data?.upcoming || []} empty="Nothing scheduled this week" showDate showTeacher={!isTeacher} testId="list-lectures-upcoming" />
        </Panel>
        <Panel title={`Attendance to mark${data?.awaitingAttendanceCount ? ` (${data.awaitingAttendanceCount})` : ""}`} link={lectures} testId="panel-lectures-awaiting" {...state}>
          <LectureList rows={data?.awaitingAttendance || []} empty="Every lecture of the last 2 weeks is marked" showDate showTeacher={!isTeacher} testId="list-lectures-awaiting" />
        </Panel>
      </div>
    </>
  );
}
