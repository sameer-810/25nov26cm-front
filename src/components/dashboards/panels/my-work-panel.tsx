import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, Receipt, XCircle, ClipboardCheck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useMcqApi } from "@/mcq/lib/api";
import { canUseReimbursements, labelOf, permitted } from "@/academy/lib/academy";
import { StatusBadge } from "@/academy/components/common";
import { StatCard } from "@/components/stat-card";
import { Empty, Panel } from "./common";

interface LeaveRow { _id: string; leaveType: string; startDate: string; endDate: string; days?: number; status: string }
interface Totals { count: number; pending: { count: number }; approved: { count: number }; paid: { count: number }; rejected: { count: number } }
interface ReimbursementPage { total: number; totals?: Totals; permissions?: { approve?: boolean; reject?: boolean } }

const LEAVES_SHOWN = 5;

function MyLeaves() {
  const api = useMcqApi();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["/api/leaves/my"], queryFn: () => api.get<LeaveRow[]>("/api/leaves/my") });
  const rows = (data || []).slice(0, LEAVES_SHOWN);
  return (
    <Panel title="My leave requests" link={{ href: "/leaves", label: "Leaves" }} isLoading={isLoading} error={error} onRetry={() => refetch()} testId="panel-my-leaves">
      {rows.length === 0 ? <Empty text="No leave requests yet" /> : (
        <ul className="divide-y">
          {rows.map((l) => (
            <li key={l._id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium">{labelOf(l.leaveType)} leave</p>
                <p className="text-xs text-muted-foreground">{l.startDate === l.endDate ? l.startDate : `${l.startDate} to ${l.endDate}`}{l.days ? ` · ${l.days} day${l.days === 1 ? "" : "s"}` : ""}</p>
              </div>
              <StatusBadge status={l.status} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

// The person's own requests by status, and the requests waiting for their decision.
function MyReimbursements() {
  const api = useMcqApi();
  const mine = useQuery({ queryKey: ["/api/reimbursements", "dashboard", "mine"], queryFn: () => api.get<ReimbursementPage>("/api/reimbursements?tab=mine") });
  const toDecide = useQuery({ queryKey: ["/api/reimbursements", "dashboard", "assigned"], queryFn: () => api.get<ReimbursementPage>("/api/reimbursements?tab=assigned&status=pending") });
  const t = mine.data?.totals;
  const decides = toDecide.data?.permissions?.approve || toDecide.data?.permissions?.reject;
  return (
    <Panel title="Reimbursements" link={{ href: "/reimbursements", label: "Reimbursements" }} isLoading={mine.isLoading} error={mine.error} onRetry={() => mine.refetch()} testId="panel-reimbursements">
      <div className="grid grid-cols-2 gap-3">
        {decides && <StatCard label="Waiting for me" value={toDecide.data?.total ?? 0} icon={<ClipboardCheck />} tone={toDecide.data?.total ? "4" : "2"} hint="To approve or reject" testId="text-reimbursements-to-decide" />}
        <StatCard label="My pending" value={t?.pending.count ?? 0} icon={<Clock />} tone="3" testId="text-reimbursements-pending" />
        <StatCard label="Approved / paid" value={(t?.approved.count ?? 0) + (t?.paid.count ?? 0)} icon={<CheckCircle2 />} tone="2" testId="text-reimbursements-approved" />
        <StatCard label="Rejected" value={t?.rejected.count ?? 0} icon={<XCircle />} tone="destructive" testId="text-reimbursements-rejected" />
        {!decides && <StatCard label="All my requests" value={t?.count ?? 0} icon={<Receipt />} tone="1" testId="text-reimbursements-total" />}
      </div>
    </Panel>
  );
}

// Leave and reimbursements, for staff who have those modules.
export function MyWorkPanel() {
  const { user } = useAuth();
  const leaves = !!user && user.role !== "student" && permitted(user, "leaves");
  const reimbursements = canUseReimbursements(user);
  if (!leaves && !reimbursements) return null;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
      {leaves && <MyLeaves />}
      {reimbursements && <MyReimbursements />}
    </div>
  );
}
