import { Link } from "wouter";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth";
import { canSeeMembers, canUseStudentDirectory } from "@/academy/lib/academy";

// Members | Students: one page with a tab for each, each tab its own address (/members, /students).
// Shown only to people who may open both; everyone else sees their one page as before.
export function PeopleTabs({ current }: { current: "members" | "students" }) {
  const { user } = useAuth();
  if (!canSeeMembers(user) || !canUseStudentDirectory(user)) return null;
  return (
    <Tabs value={current}>
      <TabsList aria-label="Members and students">
        <TabsTrigger value="members" asChild><Link href="/members" data-testid="tab-members">Members</Link></TabsTrigger>
        <TabsTrigger value="students" asChild><Link href="/students" data-testid="tab-students">Students</Link></TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
