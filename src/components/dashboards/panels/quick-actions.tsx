import { Link } from "wouter";
import { useAuth } from "@/lib/auth";
import { navItemsFor } from "@/components/nav-items";
import { Card, CardContent } from "@/components/ui/card";

// What each role reaches for first. Only pages the sidebar offers this person are shown, so a quick
// action can never point somewhere their role or permissions close.
const ORDER: Record<string, string[]> = {
  org_admin: ["/members", "/admissions", "/enquiries", "/fees", "/batches", "/lectures", "/attendance", "/leaves", "/reports"],
  manager: ["/attendance", "/leaves", "/reimbursements", "/enquiries", "/admissions", "/lectures", "/batches", "/progress", "/fees"],
  teacher: ["/lectures", "/attendance", "/progress", "/batches", "/syllabus", "/mcq", "/leaves", "/enquiries"],
  student: ["/progress", "/mcq", "/fees", "/refer", "/attendance", "/tickets"],
};
const FALLBACK = ["/attendance", "/leaves", "/reimbursements", "/time-tracking", "/enquiries", "/admissions", "/mcq", "/tickets"];
const SHOWN = 8;

export function QuickActions() {
  const { user } = useAuth();
  if (!user) return null;
  const items = navItemsFor(user);
  const picks = (ORDER[user.role] || FALLBACK)
    .map((url) => items.find((i) => i.url === url))
    .filter((i): i is NonNullable<typeof i> => !!i)
    .slice(0, SHOWN);
  if (!picks.length) return null;
  return (
    <nav aria-label="Quick actions" data-testid="section-quick-actions">
      <Card>
        <CardContent className="p-3 md:p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {picks.map(({ url, title, icon: Icon }) => (
            <Link key={url} href={url} className="flex flex-col items-center gap-1.5 rounded-md p-2 text-center text-xs font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid={`quick-action-${url.slice(1)}`}>
              <Icon className="w-5 h-5 text-primary" />
              <span className="leading-tight">{title}</span>
            </Link>
          ))}
        </CardContent>
      </Card>
    </nav>
  );
}
