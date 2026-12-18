import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMcqApi } from "@/mcq/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileSpreadsheet, FileText, Plus, Receipt, Settings2 } from "lucide-react";
import { ListState, Pager, Picker, StatusBadge } from "@/academy/components/common";
import { RequestForm } from "@/reimbursements/RequestForm";
import { RequestDetail } from "@/reimbursements/RequestDetail";
import { ClaimLimits } from "@/reimbursements/ClaimLimits";
import { TotalCards } from "@/reimbursements/Totals";
import type { ExportRow } from "@/reimbursements/exportClaims";
import { CATEGORIES, KEY, STATUS_TONE, approverNames, day, money, nameOf, statusOf, type ClaimList, type Person } from "@/reimbursements/lib";
import { useHistoryState } from "@/lib/navigation";

const TABS = [["all", "All"], ["mine", "My Requests"], ["assigned", "Assigned to Me"], ["pending", "Pending"], ["paid", "Paid"], ["rejected", "Rejected"]];
const NO_FILTERS = { q: "", requester: "", approver: "", category: "", status: "", expenseFrom: "", expenseTo: "", submittedFrom: "", submittedTo: "" };
const DATES = [["expenseFrom", "Expense from"], ["expenseTo", "Expense to"], ["submittedFrom", "Submitted from"], ["submittedTo", "Submitted to"]] as const;

export default function ReimbursementsPage() {
  const api = useMcqApi();
  const { user } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useHistoryState("tab", "all");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [page, setPage] = useHistoryState("page", 1);
  const [openId, setOpenId] = useState("");
  const [creating, setCreating] = useState(false);
  const [limits, setLimits] = useState(false);

  const params = new URLSearchParams([["tab", tab], ...Object.entries(filters).filter(([, v]) => v)]).toString();
  const { data, isLoading, error } = useQuery({
    queryKey: [KEY, "list", params, page],
    queryFn: () => api.get<ClaimList>(`${KEY}?${params}&page=${page}`),
    placeholderData: keepPreviousData,
  });
  const can = data?.permissions;
  // Filter choices: the people on the requests shown, plus whoever is already chosen.
  const people = (list: (Person | undefined)[], chosen: string) => {
    const found = new Map(list.filter((p): p is Person => !!p).map((p) => [p._id, nameOf(p)]));
    if (chosen && !found.has(chosen)) found.set(chosen, "Selected person");
    return [...found].map(([value, label]) => ({ value, label }));
  };
  const set = (patch: Partial<typeof NO_FILTERS>) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };

  const download = async (kind: "excel" | "pdf") => {
    try {
      const [rows, exporter] = await Promise.all([api.get<ExportRow[]>(`${KEY}/export?${params}`), import("@/reimbursements/exportClaims")]);
      if (!rows.length) return toast({ title: "Nothing to download", description: "No requests match these filters." });
      (kind === "excel" ? exporter.downloadExcel : exporter.downloadPdf)(rows);
    } catch (err) {
      toast({ title: "Could not download", description: (err as Error).message, variant: "destructive" });
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Receipt className="w-6 h-6 text-primary" />
          <h1 className="text-xl font-semibold" data-testid="text-page-title">Reimbursements</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {can?.reports && (
            <>
              <Button variant="outline" size="sm" onClick={() => download("excel")} data-testid="button-export-excel"><FileSpreadsheet className="w-4 h-4 mr-1.5" />Excel</Button>
              <Button variant="outline" size="sm" onClick={() => download("pdf")} data-testid="button-export-pdf"><FileText className="w-4 h-4 mr-1.5" />PDF</Button>
            </>
          )}
          {user?.role === "org_admin" && <Button variant="outline" size="sm" onClick={() => setLimits(true)} data-testid="button-manage-policies"><Settings2 className="w-4 h-4 mr-1.5" />Claim limits</Button>}
          {can?.create && <Button size="sm" onClick={() => setCreating(true)} data-testid="button-new-claim"><Plus className="w-4 h-4 mr-1.5" />New request</Button>}
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => { setTab(v); setPage(1); }}>
        <TabsList className="flex flex-wrap h-auto justify-start">
          {TABS.map(([value, label]) => <TabsTrigger key={value} value={value} data-testid={`tab-${value}`}>{label}</TabsTrigger>)}
        </TabsList>
      </Tabs>

      {data?.totals && <TotalCards totals={data.totals} />}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        <Input className="col-span-2 md:col-span-1" aria-label="Search" placeholder="Search ID, title, name..." value={filters.q} onChange={(e) => set({ q: e.target.value })} data-testid="input-search-claims" />
        <Picker label="Requester" allLabel="All requesters" testId="filter-requester" value={filters.requester} onChange={(requester) => set({ requester })}
          options={people(data?.items.map((c) => c.userId) || [], filters.requester)} />
        <Picker label="Approver" allLabel="All approvers" testId="filter-approver" value={filters.approver} onChange={(approver) => set({ approver })}
          options={people(data?.items.flatMap((c) => c.approvers || []) || [], filters.approver)} />
        <Picker label="Category" allLabel="All categories" testId="filter-category" value={filters.category} onChange={(category) => set({ category })}
          options={CATEGORIES.map((c) => ({ value: c, label: c.charAt(0).toUpperCase() + c.slice(1) }))} />
        <Picker label="Status" allLabel="All statuses" testId="filter-status" value={filters.status} onChange={(status) => set({ status })}
          options={[{ value: "pending", label: "Pending" }, { value: "paid", label: "Paid" }, { value: "rejected", label: "Rejected" }]} />
        {DATES.map(([key, label]) => (
          <div key={key} className="space-y-1">
            <Label htmlFor={key} className="text-xs">{label}</Label>
            <Input id={key} type="date" value={filters[key]} onChange={(e) => set({ [key]: e.target.value })} />
          </div>
        ))}
        {Object.values(filters).some(Boolean) && <Button variant="ghost" size="sm" className="self-end" onClick={() => set(NO_FILTERS)}>Clear filters</Button>}
      </div>

      <ListState isLoading={isLoading} error={error} isEmpty={!data?.items.length} emptyText="No reimbursement requests here." icon={Receipt}>
        <p className="text-sm text-muted-foreground" data-testid="text-claim-count">{data?.total} request{data?.total === 1 ? "" : "s"}</p>
        <div className="space-y-2">
          {data?.items.map((c) => (
            <Card key={c._id} data-testid={`card-claim-${c._id}`}>
              <CardContent className="p-0">
                <button type="button" className="w-full p-3 text-left flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md hover:bg-muted/50" onClick={() => setOpenId(c._id)} data-testid={`button-open-claim-${c._id}`}>
                  <span className="font-medium break-words">{c.title || c.type}</span>
                  <StatusBadge status={statusOf(c.status)} tone={STATUS_TONE[statusOf(c.status)]} />
                  <span className="ml-auto font-semibold">{money(c.amount)}</span>
                  <span className="w-full text-xs text-muted-foreground">
                    {[c.requestNo, nameOf(c.userId) || c.requesterName, c.type, `Expense ${day(c.expenseDate)}`, `Submitted ${day(c.createdAt)}`, `Approvers: ${approverNames(c)}`].filter(Boolean).join(" · ")}
                  </span>
                </button>
              </CardContent>
            </Card>
          ))}
        </div>
        <Pager page={page} pages={data?.pages || 0} onChange={setPage} />
      </ListState>

      <RequestForm open={creating} onClose={() => setCreating(false)} />
      {openId && <RequestDetail id={openId} onClose={() => setOpenId("")} />}
      {limits && <ClaimLimits onClose={() => setLimits(false)} />}
    </div>
  );
}
