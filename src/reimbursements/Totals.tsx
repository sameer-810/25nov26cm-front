import { Card, CardContent } from "@/components/ui/card";
import { money, type Totals } from "./lib";

export function TotalCards({ totals }: { totals: Totals }) {
  const cards = [["Requested", totals], ["Pending", totals.pending], ["Paid", totals.paid], ["Rejected", totals.rejected]] as const;
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="reimbursement-totals">
      {cards.map(([label, bucket]) => (
        <Card key={label}>
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground">{label} ({bucket.count})</p>
            <p className="text-lg font-semibold">{money(bucket.amount)}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
