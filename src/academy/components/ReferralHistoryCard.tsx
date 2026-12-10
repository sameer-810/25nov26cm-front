import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Gift } from "lucide-react";
import { useMcqApi } from "@/mcq/lib/api";
import { StatusBadge } from "@/academy/components/common";
import { dateOf, rewardLabel, rewardValue, type ReferralHistory } from "@/academy/lib/referrals";

// A student's Referral History: totals, rewards and every referral, newest first. Shown on their
// profile to staff with Referrals, and to the student themself on Refer a Friend.
export function ReferralHistoryCard({ userId }: { userId: string }) {
  const api = useMcqApi();
  const { data, error } = useQuery({
    queryKey: ["/api/referrals/history", userId],
    queryFn: () => api.get<ReferralHistory>(`/api/referrals/history/${userId}`),
    retry: false,
  });
  if (error || !data) return null;
  const { summary } = data;
  const tiles = [
    ["Referrals", summary.total], ["Pending", summary.pending], ["Admitted", summary.successful], ["Not admitted", summary.rejected],
    ["Rewards approved", summary.rewardsApproved], ["Reward value", summary.rewardAmount.toLocaleString()], ["Concessions", summary.concessionAmount.toLocaleString()],
  ] as const;

  return (
    <Card data-testid="card-referral-history">
      <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Gift className="w-4 h-4" />Referral History</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {tiles.map(([label, value]) => (
            <div key={label} className="rounded-md border p-2">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-lg font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        {data.referrals.length === 0 ? (
          <p className="text-sm text-muted-foreground">No referrals yet.</p>
        ) : (
          <ul className="divide-y">
            {data.referrals.map((r) => (
              <li key={r._id} className="py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="font-medium">{r.friendName}</span>
                <span className="text-muted-foreground">{r.referralCode}</span>
                {r.course && <span className="text-muted-foreground">{r.course}</span>}
                <StatusBadge status={r.status} />
                <span className="text-muted-foreground">{dateOf(r.createdAt)}</span>
                {r.newStudent && <span>Joined as {r.newStudent}</span>}
                {r.reward.map((w, i) => (
                  <span key={i} className="text-xs rounded bg-muted px-2 py-0.5">{rewardLabel(w.type)} {rewardValue(w)} · {w.status}</span>
                ))}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
