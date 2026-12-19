export type AcademyFeature = "admissions" | "fees" | "lectures";

const FEATURE_ROLES: Record<AcademyFeature, string[]> = {
  admissions: ["org_admin", "manager", "teacher", "employee", "member"],
  fees: ["org_admin", "manager", "teacher", "employee", "member", "student"],
  lectures: ["org_admin", "manager", "teacher", "student"],
};

interface AcademyUser {
  role: string;
  organizationId?: { type?: string; features?: Partial<Record<string, boolean>> } | null;
  toolAccess?: { tickets?: boolean; crm?: boolean; mcq?: boolean; timeTracking?: boolean };
  permissions?: Record<string, boolean>;
}

// Org admins always have every tool; other members only the ones ticked on their Edit Member page.
// The superadmin has none: tickets and the CRM belong to each organization.
export type Tool = "tickets" | "crm";
export const hasTool = (user: AcademyUser | null | undefined, tool: Tool): boolean =>
  user?.role === "org_admin" || (user?.permissions ? user.permissions[tool] === true : user?.toolAccess?.[tool] === true);

// The read-only member directory (and, for managers and teachers, managing their people).
// Shared with me: colleagues' lectures and MCQs, in academies; never for students.
export const canSeeShared = (user: AcademyUser | null | undefined): boolean =>
  !!user && !["student", "superadmin"].includes(user.role) && user.organizationId?.type === "academy";
export const canSeeMembers = (user: AcademyUser | null | undefined): boolean =>
  user?.role === "org_admin" || (user?.role !== "superadmin" && user?.permissions?.members === true);
// Tickets are for everyone in an organization except students; the server decides which tickets each person sees.
export const canUseTickets = (user: AcademyUser | null | undefined): boolean =>
  !!user && user.role !== "superadmin" && user.role !== "student";

// Member access adds MCQ or Time Tracking to a person's own role. A "member" account has
// only what was ticked. MCQ access is decided in mcq/lib/roles.
export type MemberFeature = "mcq" | "timeTracking";
const TIME_TRACKING_ROLES = ["employee", "manager", "org_admin", "teacher"];
export const canUseTimeTracking = (user: AcademyUser | null | undefined): boolean =>
  featureOn(user, "timeTracking") && (user?.permissions
    ? user.permissions.timeTracking === true
    : TIME_TRACKING_ROLES.includes(user?.role || "") || user?.toolAccess?.timeTracking === true);

// A "member" account takes attendance (check-in, check-out, own records) only when its admin ticked it.
export const memberHasAttendance = (user: AcademyUser | null | undefined): boolean =>
  user?.role === "member" && featureOn(user, "attendance") && user.permissions?.attendance === true;

// The organization's feature switches (Super Admin / org admin). Missing means on.
export const featureOn = (user: AcademyUser | null | undefined, feature: string): boolean =>
  user?.organizationId?.features?.[feature] !== false;

// The person's own permission (role default, plus grants, minus revokes), as the server computed it.
// Before /me has loaded the map is absent and the role-based menu shows; the server decides either way.
export const permitted = (user: AcademyUser | null | undefined, key: string): boolean =>
  featureOn(user, key) && user?.permissions?.[key] !== false;


export const canUseReimbursements = (user: AcademyUser | null | undefined): boolean =>
  !!user && !["student", "superadmin"].includes(user.role) && user.permissions?.reimbursements === true;

// Decides what's shown. The server enforces the same rules on every request.
export function canUseAcademy(user: AcademyUser | null | undefined, feature: AcademyFeature): boolean {
  const org = user?.organizationId;
  // Fees for staff is a switch their admin gives them; it is never assumed.
  if (feature === "fees" && !["org_admin", "student"].includes(user?.role || "") && user?.permissions?.fees !== true) return false;
  return org?.type === "academy" && permitted(user, feature) && FEATURE_ROLES[feature].includes(user?.role || "");
}

// Batches and Syllabus come with Lectures; Employee and Member accounts get them through their own switch.
// Which batches and courses appear is decided by the server (teachers and students: their own).
export const canUseAcademyPage = (user: AcademyUser | null | undefined, key: "batches" | "syllabus"): boolean =>
  user?.organizationId?.type === "academy" && featureOn(user, "lectures")
  && (canUseAcademy(user, "lectures") || user?.permissions?.[key] === true || canManageBatches(user));

// Refer a Friend: every student of an academy with Admissions on. Students never see the staff side.
export const canReferFriend = (user: AcademyUser | null | undefined): boolean =>
  user?.role === "student" && user.organizationId?.type === "academy" && featureOn(user, "admissions");

// Working referrals: the admin, and staff given "Referrals" (assigned) or "All Referrals".
export const canUseReferrals = (user: AcademyUser | null | undefined): boolean =>
  !!user && user.organizationId?.type === "academy" && featureOn(user, "admissions")
  && (user.role === "org_admin" || (user.role !== "student" && user.permissions?.referrals === true));

// Document templates and generation: admins and managers only.
export const canUseDocuments = (user: AcademyUser | null | undefined): boolean => ["org_admin", "manager"].includes(user?.role || "");

// Creating, editing and archiving any batch: the admin, and anyone given "Manage Batches".
export const canManageBatches = (user: AcademyUser | null | undefined): boolean =>
  !!user && (user.role === "org_admin" || (user.role !== "student" && user.permissions?.manageBatches === true));

// Marking any student's attendance without being their teacher: "Student Attendance".
export const marksAllStudents = (user: AcademyUser | null | undefined): boolean =>
  !!user && user.organizationId?.type === "academy" && ["manager", "employee", "member"].includes(user.role) && user.permissions?.studentAttendance === true;

// The student directory: admins, teachers (their own students) and staff with "All Students".
export const canUseStudentDirectory = (user: AcademyUser | null | undefined): boolean =>
  user?.organizationId?.type === "academy" && user.role !== "student"
  && (["org_admin", "teacher"].includes(user.role || "") || user.permissions?.allStudents === true);

// Lecture-wise progress: staff follow their students, a student sees their own.
export const canUseProgress = (user: AcademyUser | null | undefined): boolean =>
  user?.organizationId?.type === "academy" && featureOn(user, "lectures") && ["org_admin", "manager", "teacher", "student"].includes(user?.role || "")
  && (user?.role === "org_admin" || user?.permissions?.studentProgress !== false);

// The CRM is for every organization type. Teachers, employees and members are telecallers
// and see only the leads assigned to them; admins and managers see all.
export const CRM_ROLES = ["org_admin", "manager", "teacher", "employee", "member"];
export const TELECALLER_ROLES = ["teacher", "employee", "member"];
export function canUseCrm(user: AcademyUser | null | undefined): boolean {
  return user?.organizationId?.features?.crm !== false && CRM_ROLES.includes(user?.role || "") && hasTool(user, "crm");
}

const LABELS: Record<string, string> = { nif_done: "NIF done" };
export const labelOf = (value: string) => {
  if (LABELS[value]) return LABELS[value];
  const text = value.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: labelOf(value) }));

export interface Person { _id: string; firstName?: string; lastName?: string; role?: string; username?: string; userId?: string; isActive?: boolean }
// A batch's students who are still enrolled: active student accounts (deleted accounts never come back from the server).
export const enrolledStudents = (batch?: { students?: Person[] } | null) => (batch?.students || []).filter((s) => s.role === "student" && s.isActive !== false);
export const nameOf = (person?: Person | null) => `${person?.firstName || ""} ${person?.lastName || ""}`.trim();
export const peopleOptions = (people: Person[] = []) => people.map((p) => ({ value: p._id, label: nameOf(p) || p.username || p._id }));

// Money is whole paise everywhere. Text is parsed by digits so 19.99 can't become 1998.
export function toMinor(text: string): number | null {
  const match = text.trim().match(/^(\d{1,10})(?:\.(\d{1,2}))?$/);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"));
}

export const formatMoney = (minor: number) => `₹${(minor / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const toDate = (value: string) => new Date(`${value}T00:00:00Z`);
export const addDays = (value: string, days: number) => new Date(toDate(value).getTime() + days * 86400000).toISOString().slice(0, 10);
export const mondayOf = (value: string) => addDays(value, -((toDate(value).getUTCDay() + 6) % 7));
export const weekOf = (monday: string) => Array.from({ length: 7 }, (_, i) => addDays(monday, i));
export const dayLabel = (value: string) => toDate(value).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export function localToday(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

// Lead statuses and stages as in Baker CRM. The server works out the stage from
// the status; the same map here only colours and groups the lists.
export type LeadStage = "cold" | "hot" | "dead";
export const LEAD_STAGES: Record<LeadStage, readonly string[]> = {
  cold: ["new", "not_answered", "busy", "visa_rejected"],
  hot: [
    "answered", "follow_up", "meeting_scheduled", "meeting_done", "agreement_pending", "agreement_done", "payment_pending",
    "payment_done", "documentation", "completed", "no_show", "appointment_booked", "visa_granted", "nif_done",
    "incorporation_done", "decision_pending", "endorsement_granted",
  ],
  dead: ["not_interested", "not_eligible", "wrong_number", "refunded"],
};
export const ENQUIRY_STATUSES = [...LEAD_STAGES.cold, ...LEAD_STAGES.hot, ...LEAD_STAGES.dead] as const;
const LEGACY_STAGE: Record<string, LeadStage> = { contacted: "hot", converted: "hot", lost: "dead" };
export const stageOf = (status: string): LeadStage =>
  (Object.keys(LEAD_STAGES) as LeadStage[]).find((stage) => LEAD_STAGES[stage].includes(status)) || LEGACY_STAGE[status] || "cold";
export const isOpenLead = (status: string) => stageOf(status) !== "dead" && !["completed", "converted"].includes(status);
export const STAGE_TONES: Record<LeadStage, string> = {
  cold: "bg-chart-1/10 text-chart-1",
  hot: "bg-chart-3/10 text-chart-3",
  dead: "bg-muted text-muted-foreground",
};
export const ENQUIRY_SOURCES = ["walk_in", "phone", "website", "referral", "social_media", "meta_ads", "instagram_ads", "google_ads", "whatsapp", "import", "other"] as const;
export const CALL_OUTCOMES = ["connected", "no_answer", "busy", "wrong_number", "call_back"] as const;
export const ADMISSION_STATUSES = ["applied", "approved", "rejected", "enrolled"] as const;
export const INVOICE_STATUSES = ["pending", "partial", "paid", "overdue", "bad_debt"] as const;
// The Fees filter in the academy's own words: an invoice with nothing paid yet is Unpaid.
export const INVOICE_STATUS_OPTIONS = [
  { value: "paid", label: "Paid" }, { value: "partial", label: "Partial" }, { value: "pending", label: "Unpaid" },
  { value: "overdue", label: "Overdue" }, { value: "bad_debt", label: "Bad debts" },
];
export const PAYMENT_METHODS = ["cash", "upi", "bank_transfer", "card", "cheque", "other"] as const;
export const LECTURE_STATUSES = ["scheduled", "completed", "cancelled"] as const;

export interface Course { _id: string; title: string; description?: string; duration?: string; imageUrl?: string }
export type BatchStatus = "upcoming" | "active" | "completed" | "cancelled";
export interface Batch {
  _id: string;
  batchName: string;
  courseId?: Course | null;
  teacherId?: Person | null;
  students?: Person[];
  startDate?: string;
  endDate?: string;
  schedule?: string;
  status?: BatchStatus;
  // The course syllabus the batch follows (from the batch list).
  syllabus?: { topics: number; days: number };
}

export type NoteKind = "note" | "call" | "discussion" | "whatsapp" | "status" | "assigned" | "followup";
export interface EnquiryNote { _id: string; body: string; kind?: NoteKind; outcome?: string; authorId?: string; authorName: string; createdAt: string; editedAt?: string }
export interface LeadTemplate { name: string; body: string }
// Previews a WhatsApp template for one lead; the server fills the same placeholders again before sending.
export const fillTemplate = (text: string, values: Record<string, string | undefined>) =>
  Object.entries(values).reduce((out, [key, value]) => out.split(`{${key}}`).join(value || ""), text);
export interface Enquiry {
  _id: string;
  campaign?: { name?: string; adSet?: string; ad?: string };
  name: string;
  phone: string;
  email: string;
  courseId?: Course | null;
  source: string;
  status: string;
  assignedTo?: Person | null;
  nextFollowUpDate: string;
  stage?: LeadStage;
  ticketId?: { _id: string; ticketKey: string; status: string } | null;
  notes?: EnquiryNote[];
  createdAt: string;
}
export interface EnquiryList { enquiries: Enquiry[]; total: number; pages: number; dueCount: number; stages: Record<LeadStage, number>; today: string }
export interface LeadReport {
  total: number;
  dueCount: number;
  stages: Record<LeadStage, number>;
  statuses: Record<string, number>;
  byAssignee: { assignedTo: string | null; name: string; total: number; open: number; hot: number }[];
}

export interface Admission {
  _id: string;
  enquiryId?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  parentPhone: string;
  education: string;
  courseId?: Course | null;
  batchId?: Batch | null;
  status: string;
  notes: string;
  totalFeeMinor?: number;
  paidAtAdmissionMinor?: number;
  paymentMethod?: string;
  feeDueDate?: string;
  invoiceId?: string | null;
  studentId?: Person | null;
  createdAt: string;
}
export interface AdmissionList { admissions: Admission[]; total: number; pages: number }
export interface EnrolResult {
  admission: Admission;
  student: { _id: string; username: string; userId?: string; name: string };
  tempPassword?: string;
  alreadyEnrolled?: boolean;
}

export interface FeePlan { _id: string; name: string; amountMinor: number; courseId?: Course | null; batchId?: Batch | null }
// The Fees list adds the student's account details to each invoice (GET /api/fees/invoices).
export interface InvoiceStudent { _id: string; username?: string; userId?: string; course?: string; joiningDate?: string }
export interface Invoice {
  _id: string;
  invoiceKey: string;
  studentId: string | InvoiceStudent;
  // From the student import: the sheet's status as written, and what didn't add up in its numbers.
  imported?: boolean;
  sourceStatus?: string;
  badDebt?: boolean;
  reviewNotes?: string[];
  studentName: string;
  title: string;
  amountMinor: number;
  paidMinor: number;
  balanceMinor: number;
  dueDate: string;
  notes: string;
  status: string;
  createdAt?: string;
}
export interface InvoiceList { invoices: Invoice[]; total: number; pages: number }
export interface Payment {
  _id: string;
  receiptKey: string;
  kind: "payment" | "reversal";
  amountMinor: number;
  date: string;
  method: string;
  reference: string;
  notes?: string;
  recordedBy?: Person | null;
  reversed: boolean;
  // The amount the student import brought in as already received: an opening balance.
  imported?: boolean;
}
export interface InvoiceDetail extends Invoice { payments: Payment[]; paymentsHidden?: boolean }
// One student's account, from GET /api/fees/students/:id.
export interface StudentAccount {
  summary: { billedMinor: number; paidMinor: number; outstandingMinor: number; overdueMinor: number; nextDueDate: string; status: "none" | "pending" | "partial" | "paid" | "overdue" };
  invoices: Invoice[];
  payments: (Payment & { invoiceId: { _id: string; invoiceKey: string; title: string } })[];
  paymentsHidden?: boolean;
}
export interface Receipt extends Payment { invoice: { invoiceKey: string; title: string; studentName: string; amountMinor: number } }
export interface FeeReport {
  collectedMinor: number;
  byMethod: { method: string; netMinor: number }[];
  count: number;
  billedMinor: number;
  outstandingMinor: number;
  overdueMinor: number;
  overdueCount: number;
}

export interface Lecture {
  _id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  room: string;
  status: string;
  notes: string;
  subject?: string;
  topicId?: { _id: string; title: string; subject?: string } | null;
  // Every syllabus topic the lecture taught (topicId is the first), and topics outside the syllabus.
  coveredTopics?: { topicId: { _id: string; title: string; subject?: string } | string | null; markedAt?: string }[];
  customTopics?: string[];
  portion?: string;
  description?: string;
  batchId?: Batch | null;
  teacherId?: Person | null;
  // Set when the lecture was taught with the Time Tracking lecture timer.
  source?: "schedule" | "timer";
  actualStartTime?: string;
  actualEndTime?: string;
  durationMinutes?: number;
}
export interface CourseTopic {
  _id: string; title: string; subject: string; order: number;
  // Day-wise plan; day is null for a topic not planned on a day.
  day?: number | null; description?: string; objectives?: string; assignment?: string;
}
