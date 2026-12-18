import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Gift, Search } from "lucide-react";
import { useMcqApi } from "@/mcq/lib/api";
import { ListState, Pager, Picker, StatusBadge } from "@/academy/components/common";
import { ReferralDialog } from "@/academy/components/ReferralDialog";
import { REFERRAL_STATUSES, dateOf, personName, rewardLabel, rewardValue, type ReferralList, type Reward } from "@/academy/lib/referrals";
import { useHistoryState } from "@/lib/navigation";

// Staff side of student referrals. The list is what the server lets this person see: the ones
// assigned to them, or every one with "All Referrals".
export default function ReferralsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "org_admin";
  const seesRewards = isAdmin || user?.permissions?.referralRewards === true;
  return (
    <div className="p-4 md:p-6 space-y-4 max-w-6xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold flex items-center gap-2"><Gift className="w-6 h-6" />Referrals</h1>
        <p className="text-muted-foreground text-sm">Friends referred by students. Contact them, follow up, and link them once admitted.</p>
      </div>
      {seesRewards ? (
        <Tabs defaultValue="referrals">
          <TabsList><TabsTrigger value="referrals">Referrals</TabsTrigger><TabsTrigger value="rewards">Rewards</TabsTrigger></TabsList>
          <TabsContent value="referrals"><ReferralTable /></TabsContent>
          <TabsContent value="rewards"><RewardTable /></TabsContent>
        </Tabs>
      ) : <ReferralTable />}
    </div>
  );
}

function ReferralTable() {
  const api = useMcqApi();
  const [q, setQ] = useHistoryState("q", "");
  const [status, setStatus] = useHistoryState("status", "");
  const [page, setPage] = useHistoryState("page", 1);
  const [openId, setOpenId] = useState<string | null>(null);
  const params = new URLSearchParams({ page: String(page) });
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/referrals", params.toString()],
    queryFn: () => api.get<ReferralList>(`/api/referrals?${params}`),
  });

  return (
    <div className="space-y-3 mt-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search name, phone or referral ID" aria-label="Search referrals" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        </div>
        <div className="sm:w-48">
          <Picker testId="select-referral-filter" label="Status" allLabel="All statuses" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={REFERRAL_STATUSES.map((s) => ({ value: s, label: s.replace("_", " ") }))} />
        </div>
      </div>
      <ListState isLoading={isLoading} error={error as Error | null} isEmpty={!data?.referrals.length} emptyText="No referrals to show." icon={Gift}>
        <div className="space-y-2">
          {data?.referrals.map((r) => (
            <Card key={r._id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpenId(r._id)} data-testid={`referral-row-${r._id}`}>
              <CardContent className="p-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="font-medium">{r.friendName}</span>
                <span className="text-muted-foreground">{r.friendPhone}</span>
                <span className="text-xs text-muted-foreground">{r.referralCode}</span>
                <StatusBadge status={r.status} />
                <span className="text-muted-foreground">by {personName(r.referrerId)}</span>
                {r.courseId && <span className="text-muted-foreground">{r.courseId.title}</span>}
                <span className="sm:ml-auto text-muted-foreground">{r.assignedTo ? personName(r.assignedTo) : "Unassigned"} · {dateOf(r.createdAt)}</span>
              </CardContent>
            </Card>
          ))}
        </div>
      </ListState>
      <Pager page={page} pages={data?.pages || 0} onChange={setPage} />
      {openId && <ReferralDialog id={openId} canAssign={!!data?.canAssign} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function RewardTable() {
  const api = useMcqApi();
  const { user } = useAuth();
  const { toast } = useToast();
  const [status, setStatus] = useState("");
  const canDecide = user?.role === "org_admin" || user?.permissions?.rewardApprove === true;
  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/referrals/rewards", status],
    queryFn: () => api.get<Reward[]>(`/api/referrals/rewards${status ? `?status=${status}` : ""}`),
  });
  const decide = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: "approved" | "rejected" }) => api.post(`/api/referrals/rewards/${id}/decision`, { status: decision }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/referrals"] }),
    onError: (e: Error) => toast({ title: "Couldn't update the reward", description: e.message, variant: "destructive" }),
  });

  return (
    <div className="space-y-3 mt-3">
      <div className="sm:w-48">
        <Picker testId="select-reward-filter" label="Status" allLabel="All rewards" value={status} onChange={setStatus} options={["pending", "approved", "rejected"].map((s) => ({ value: s, label: s }))} />
      </div>
      <ListState isLoading={isLoading} error={error as Error | null} isEmpty={!data?.length} emptyText="No rewards recorded." icon={Gift}>
        <div className="space-y-2">
          {data?.map((w) => {
            const ref = typeof w.referralId === "object" ? w.referralId : null;
            return (
              <Card key={w._id}>
                <CardContent className="p-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="font-medium">{personName(w.referrerId)}</span>
                  <span className="text-muted-foreground">referred {personName(w.newStudentId) || ref?.friendName}</span>
                  {ref && <span className="text-xs text-muted-foreground">{ref.referralCode}</span>}
                  <span>{rewardLabel(w.type)} {rewardValue(w)}</span>
                  {w.description && <span className="text-muted-foreground">{w.description}</span>}
                  <StatusBadge status={w.status} />
                  {w.approvedBy && <span className="text-xs text-muted-foreground">by {personName(w.approvedBy)} · {dateOf(w.approvedAt)}</span>}
                  {canDecide && w.status === "pending" && (
                    <span className="sm:ml-auto flex gap-2">
                      <Button size="sm" disabled={decide.isPending} onClick={() => decide.mutate({ id: w._id, decision: "approved" })}>Approve</Button>
                      <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => decide.mutate({ id: w._id, decision: "rejected" })}>Reject</Button>
                    </span>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </ListState>
    </div>
  );
}
