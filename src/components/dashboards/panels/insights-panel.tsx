import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CalendarClock, Flame, PhoneCall, Snowflake, UserPlus, Wallet, Banknote } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useMcqApi } from "@/mcq/lib/api";
import { canUseAcademy, canUseCrm, formatMoney, type FeeReport } from "@/academy/lib/academy";
import { StatCard } from "@/components/stat-card";
import { Panel } from "./common";

interface LeadReport { total: number; dueCount: number; stages: Record<string, number> }
interface Page { total: number }

// Fee totals: org admins only, as the server's fee report is (GET /api/fees/report).
function Fees() {
  const api = useMcqApi();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["/api/fees/report", ""], queryFn: () => api.get<FeeReport>("/api/fees/report") });
  return (
    <Panel title="Fees" link={{ href: "/fees", label: "Fees" }} isLoading={isLoading} error={error} onRetry={() => refetch()} testId="panel-fees">
      {data && (
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Collected" value={formatMoney(data.collectedMinor)} icon={<Banknote />} tone="2" hint="All time" testId="text-fees-collected" />
          <StatCard label="Outstanding" value={formatMoney(data.outstandingMinor)} icon={<Wallet />} tone="3" hint={`${data.count} invoices`} testId="text-fees-outstanding" />
          <StatCard label="Overdue" value={formatMoney(data.overdueMinor)} icon={<AlertTriangle />} tone={data.overdueCount ? "destructive" : "2"} hint={`${data.overdueCount} invoices`} testId="text-fees-overdue" />
          <StatCard label="Billed" value={formatMoney(data.billedMinor)} icon={<Wallet />} tone="1" testId="text-fees-billed" />
        </div>
      )}
    </Panel>
  );
}

// The lead pipeline the person may see (the server scopes managers to their leads).
function Leads() {
  const api = useMcqApi();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["/api/enquiries", "report"], queryFn: () => api.get<LeadReport>("/api/enquiries/report") });
  return (
    <Panel title="Leads" link={{ href: "/enquiries", label: "Leads" }} isLoading={isLoading} error={error} onRetry={() => refetch()} testId="panel-leads">
      {data && (
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Total leads" value={data.total} icon={<PhoneCall />} tone="1" testId="text-leads-total" />
          <StatCard label="Follow-ups due" value={data.dueCount} icon={<CalendarClock />} tone={data.dueCount ? "4" : "2"} hint="Today or earlier" testId="text-leads-due" />
          <StatCard label="Hot" value={data.stages.hot || 0} icon={<Flame />} tone="destructive" testId="text-leads-hot" />
          <StatCard label="Cold" value={data.stages.cold || 0} icon={<Snowflake />} tone="3" testId="text-leads-cold" />
        </div>
      )}
    </Panel>
  );
}

// Admissions waiting for a decision, out of all the person may see.
function Admissions() {
  const api = useMcqApi();
  const all = useQuery({ queryKey: ["/api/admissions", "count"], queryFn: () => api.get<Page>("/api/admissions?limit=1") });
  const applied = useQuery({ queryKey: ["/api/admissions", "count", "applied"], queryFn: () => api.get<Page>("/api/admissions?status=applied&limit=1") });
  return (
    <Panel title="Admissions" link={{ href: "/admissions", label: "Admissions" }} isLoading={all.isLoading || applied.isLoading} error={all.error || applied.error} onRetry={() => { all.refetch(); applied.refetch(); }} testId="panel-admissions">
      <div className="grid grid-cols-2 gap-3">
        <StatCard label="To review" value={applied.data?.total ?? 0} icon={<UserPlus />} tone={applied.data?.total ? "4" : "2"} hint="Applied, not decided" testId="text-admissions-applied" />
        <StatCard label="All admissions" value={all.data?.total ?? 0} icon={<UserPlus />} tone="1" testId="text-admissions-total" />
      </div>
    </Panel>
  );
}

// Business figures for the people allowed them: fees for admins, leads for admins and managers,
// admissions for anyone given Admissions. Each card shows only when its module is open to the person.
export function InsightsPanel() {
  const { user } = useAuth();
  const fees = user?.role === "org_admin" && canUseAcademy(user, "fees");
  const leads = ["org_admin", "manager"].includes(user?.role || "") && canUseCrm(user);
  const admissions = canUseAcademy(user, "admissions");
  if (!fees && !leads && !admissions) return null;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
      {fees && <Fees />}
      {leads && <Leads />}
      {admissions && <Admissions />}
    </div>
  );
}
