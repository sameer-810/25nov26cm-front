// Student referrals ("Refer a Friend") and their rewards. The server (routes/referrals.js) decides
// who sees what; these are the shapes it returns.
export const REFERRAL_STATUSES = ["submitted", "pending", "contacted", "follow_up", "interested", "admitted", "rejected", "cancelled"] as const;
export type ReferralStatus = (typeof REFERRAL_STATUSES)[number];

export const REWARD_TYPES = [
  { value: "fee_concession", label: "Fee concession" },
  { value: "fixed_amount", label: "Fixed amount" },
  { value: "percentage", label: "Percentage" },
  { value: "other", label: "Other" },
] as const;
export type RewardType = (typeof REWARD_TYPES)[number]["value"];
export const rewardLabel = (type: string) => REWARD_TYPES.find((t) => t.value === type)?.label || type;
export const rewardValue = (r: { type: string; amount: number }) => (r.type === "percentage" ? `${r.amount}%` : r.type === "other" ? "" : r.amount.toLocaleString());

interface Person { _id: string; firstName: string; lastName: string; username?: string }
export const personName = (p?: Person | null) => (p ? `${p.firstName} ${p.lastName}`.trim() : "");

// What the referring student sees of one of their own referrals.
export interface MyReferral {
  _id: string;
  referralCode: string;
  friendName: string;
  friendPhone: string;
  course: string;
  location: string;
  details: string;
  status: ReferralStatus;
  assignedTo: string;
  admittedAt?: string;
  createdAt: string;
  history: { kind: string; body: string; createdAt: string }[];
}

export interface Reward {
  _id: string;
  referralId: string | { _id: string; referralCode: string; friendName: string };
  referrerId?: Person;
  newStudentId?: Person;
  courseId?: { _id: string; title: string };
  type: RewardType;
  amount: number;
  description: string;
  status: "pending" | "approved" | "rejected";
  approvedBy?: Person;
  approvedAt?: string;
  remarks?: string;
  createdAt: string;
  history?: { action: string; byName: string; note: string; createdAt: string }[];
}

export interface Referral {
  _id: string;
  referralCode: string;
  referrerId: Person;
  friendName: string;
  friendPhone: string;
  courseId?: { _id: string; title: string };
  location: string;
  details: string;
  status: ReferralStatus;
  assignedTo?: Person;
  newStudentId?: Person;
  enquiryId?: string;
  admittedAt?: string;
  createdAt: string;
  history: { _id: string; kind: string; body: string; internal: boolean; byName: string; createdAt: string }[];
  rewards?: Reward[];
}

export interface ReferralList { referrals: Referral[]; total: number; pages: number; canAssign: boolean }

export interface ReferralHistory {
  summary: { total: number; pending: number; successful: number; rejected: number; rewardsApproved: number; rewardsPending: number; rewardAmount: number; concessionAmount: number };
  referrals: { _id: string; referralCode: string; friendName: string; course: string; status: ReferralStatus; createdAt: string; admittedAt?: string; newStudent: string; reward: { type: string; amount: number; status: string; description: string }[] }[];
}

export const dateOf = (iso?: string) => (iso ? new Date(iso).toLocaleDateString() : "");
