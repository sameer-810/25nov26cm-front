// A person's own reimbursements on their profile: totals, history with payment details, and activity.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useMcqApi } from "@/mcq/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/academy/components/common";
import { TotalCards } from "./Totals";
import { RequestDetail } from "./RequestDetail";
import { KEY, STATUS_TONE, dateTime, day, money, statusOf, type Activity, type Claim, type Totals } from "./lib";

export function ProfileReimbursements({ userId }: { userId: string }) {
  const api = useMcqApi();
  const [openId, setOpenId] = useState("");
  const { data } = useQuery({
    queryKey: [KEY, "summary", userId],
    queryFn: () => api.get<{ totals: Totals; requests: Claim[]; activity: Activity[] }>(`${KEY}/people/${userId}/summary`),
  });
  if (!data) return null;
  return (
    <Card data-testid="section-reimbursements">
      <CardHeader className="pb-2"><CardTitle className="text-base">Reimbursements</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-sm">
        <TotalCards totals={data.totals} />
        {!data.requests.length && <p className="text-muted-foreground">No requests yet.</p>}
        <ul className="divide-y max-h-64 overflow-y-auto">
          {data.requests.map((c) => (
            <li key={c._id}>
              <button type="button" className="w-full flex flex-wrap items-center gap-2 py-2 text-left hover:bg-muted/50" onClick={() => setOpenId(c._id)}>
                <span className="font-medium">{c.title || c.type}</span>
                <StatusBadge status={statusOf(c.status)} tone={STATUS_TONE[statusOf(c.status)]} />
                <span className="ml-auto font-semibold">{money(c.amount)}</span>
                <span className="w-full text-xs text-muted-foreground">
                  {c.requestNo} · {day(c.expenseDate || c.createdAt)}
                  {c.decision?.paidAt && ` · paid ${dateTime(c.decision.paidAt)} by ${c.decision.paidBy}${c.decision.reference ? `, ref ${c.decision.reference}` : ""}`}
                  {!!c.files?.length && ` · ${c.files.length} file${c.files.length > 1 ? "s" : ""}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {!!data.activity.length && (
          <details>
            <summary className="cursor-pointer font-medium">Activity</summary>
            <ul className="divide-y max-h-48 overflow-y-auto">
              {data.activity.map((a) => <li key={a._id} className="py-1.5 break-words"><span className="capitalize">{a.action.replace(/_/g, " ")}</span> by {a.byName} · <span className="text-muted-foreground">{dateTime(a.createdAt)}</span></li>)}
            </ul>
          </details>
        )}
        {openId && <RequestDetail id={openId} onClose={() => setOpenId("")} />}
      </CardContent>
    </Card>
  );
}
