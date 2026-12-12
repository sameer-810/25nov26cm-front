// Types and formatting shared by the reimbursement screens.
export const CATEGORIES = ["travel", "mobile", "food", "accommodation", "equipment", "medical", "other"];
export const KEY = "/api/reimbursements";

export interface Person { _id: string; firstName?: string; lastName?: string; username?: string; role?: string }
export interface Attachment { _id: string; name: string; size: number }
export interface Decision { byName?: string; at?: string; paidBy?: string; paidAt?: string; reference?: string; remarks?: string; reason?: string }
export interface Activity { _id: string; action: string; byName: string; details: string; createdAt: string }
export interface Claim {
  _id: string; requestNo?: string; title?: string; type: string; amount: number; description: string; status: string;
  expenseDate?: string; createdAt: string; requesterName?: string; userId?: Person; approvers?: Person[]; assignedTo?: Person;
  files?: Attachment[]; invoice?: string; decision?: Decision; rejectionReason?: string;
}
export interface ClaimDetail extends Claim { activity: Activity[]; canPay: boolean; canReject: boolean; canChangeApprovers: boolean; canEdit?: boolean; canCancel?: boolean }
export interface Bucket { count: number; amount: number }
export interface Totals extends Bucket { pending: Bucket; paid: Bucket; rejected: Bucket; approved: Bucket }
export interface ClaimList {
  items: Claim[]; total: number; page: number; pages: number; totals?: Totals;
  permissions: { viewAll: boolean; viewOwn: boolean; create: boolean; assign: boolean; approve: boolean; reject: boolean; reports: boolean };
}

const OPEN = ["pending", "pending_manager", "forwarded", "approved_manager"];
export const statusOf = (status: string) => (OPEN.includes(status) ? "pending" : status === "approved_final" ? "approved" : status);
export const STATUS_TONE: Record<string, string> = {
  pending: "bg-chart-4/10 text-chart-4", paid: "bg-chart-2/10 text-chart-2",
  approved: "bg-chart-1/10 text-chart-1", rejected: "bg-destructive/10 text-destructive",
  cancelled: "bg-muted text-muted-foreground",
};

export const money = (n: number) => `₹${n.toLocaleString("en-IN")}`;
export const day = (value?: string | null) => (value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—");
export const dateTime = (value?: string | null) => (value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—");
export const nameOf = (p?: Person) => [p?.firstName, p?.lastName].filter(Boolean).join(" ") || p?.username || "";
export const approverNames = (c: Claim) => (c.approvers?.length ? c.approvers.map(nameOf).join(", ") : nameOf(c.assignedTo)) || "—";
