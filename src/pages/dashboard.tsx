import { useAuth } from "@/lib/auth";
import { canUseAcademy } from "@/academy/lib/academy";
import SuperAdminDashboard from "@/components/dashboards/superadmin-dashboard";
import OrgAdminDashboard from "@/components/dashboards/org-admin-dashboard";
import MemberDashboard from "@/components/dashboards/member-dashboard";
import { MobileGreeting } from "@/components/dashboards/mobile-greeting";
import { Section } from "@/components/dashboards/panels/common";
import { QuickActions } from "@/components/dashboards/panels/quick-actions";
import { InsightsPanel } from "@/components/dashboards/panels/insights-panel";
import { TeachingPanel } from "@/components/dashboards/panels/teaching-panel";
import { MyWorkPanel } from "@/components/dashboards/panels/my-work-panel";
import { StudentPanel } from "@/components/dashboards/panels/student-panel";
import { TeamTodayPanel } from "@/components/dashboards/panels/team-today";
import { PersonalAttendance } from "@/components/dashboards/panels/personal-attendance";

// One dashboard per role, for the role the person is acting in (the sidebar's role switcher picks it
// for people who hold several). Every panel shows only when the person may open its module, and
// the server scopes every figure to what they may see.
export default function DashboardPage() {
  const { user } = useAuth();
  if (!user) return null;

  const lectures = canUseAcademy(user, "lectures");
  let dashboard;
  switch (user.role) {
    case "superadmin":
      dashboard = <SuperAdminDashboard />;
      break;
    case "org_admin":
      dashboard = (
        <>
          <div className="px-4 md:px-6 pt-4 md:pt-6"><PersonalAttendance checkIn history={false} /></div>
          <OrgAdminDashboard />
          <Section>
            <QuickActions />
            <InsightsPanel />
            {lectures && <TeachingPanel isTeacher={false} />}
            <PersonalAttendance />
          </Section>
        </>
      );
      break;
    case "manager":
      // Their own day, then their team's (the server limits it to the people they manage).
      dashboard = (
        <>
          <MemberDashboard />
          <Section>
            <QuickActions />
            <TeamTodayPanel title="My team today" />
            <MyWorkPanel />
            <InsightsPanel />
            {lectures && <TeachingPanel isTeacher={false} />}
            <PersonalAttendance />
          </Section>
        </>
      );
      break;
    case "teacher":
      dashboard = (
        <>
          <MemberDashboard />
          <Section>
            <QuickActions />
            {lectures && <TeachingPanel isTeacher />}
            <MyWorkPanel />
            <InsightsPanel />
            <PersonalAttendance />
          </Section>
        </>
      );
      break;
    case "student":
      dashboard = (
        <>
          <MemberDashboard />
          <Section>
            <QuickActions />
            <StudentPanel />
            <PersonalAttendance />
          </Section>
        </>
      );
      break;
    default:
      // Employees and any other role: their own attendance, leave, reimbursements and what they're given.
      dashboard = (
        <>
          <MemberDashboard />
          <Section>
            <QuickActions />
            <MyWorkPanel />
            <InsightsPanel />
            <PersonalAttendance />
          </Section>
        </>
      );
  }

  return (
    <>
      <MobileGreeting />
      {dashboard}
    </>
  );
}
