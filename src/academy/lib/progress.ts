export interface ProgressCourse {
  batchId: string; batchName: string; course: string; status: string;
  totalPortion: number; completed: number; pending: number; notYetTaught: number; progress: number;
  recoveryRequired?: number; lecturesAssigned?: number;
  lecturesAttended: number; lecturesMissed: number; makeups: number;
  teacher?: string; syllabusTopics?: number; syllabusDays?: number;
}
export interface ProgressTopic {
  _id: string; batchId: string; subject: string; topicTitle: string; originalDate: string; originalLectureId?: string;
  day?: number | null; // the syllabus day the topic belongs to
  lecturerId?: { firstName: string; lastName: string } | null;
  status: "pending" | "completed"; completedDate: string; completedVia: "" | "lecture" | "makeup" | "manual";
  // Pending because the student was absent or their check-in was denied: needs a recovery lecture.
  recoveryRequired?: boolean;
  history?: { action: string; note?: string; byName?: string; at: string }[];
}
type Who = { firstName: string; lastName: string };
export interface ProgressAttendance {
  _id: string; batchId: string; kind: "regular" | "makeup"; status: "present" | "absent" | "rejected"; date: string; notes?: string;
  method?: "" | "checkin" | "manual"; markedBy?: Who | null; startTime?: string; durationMinutes?: number; topicTaught?: string;
  lectureId?: {
    _id?: string; title: string; subject?: string; portion?: string; date: string; startTime?: string; endTime?: string;
    actualStartTime?: string; actualEndTime?: string; durationMinutes?: number; teacherId?: Who | null;
  } | null;
}
// A topic a student missed and hasn't recovered yet, for the recovery list.
// Display status of a topic for one student.
export const topicState = (t: ProgressTopic) => (t.status === "completed" ? "Completed" : t.recoveryRequired ? "Recovery Required" : "Pending");
export const ATTENDANCE_LABEL: Record<string, string> = { present: "Present", absent: "Absent", rejected: "Rejected" };
export interface StudentProgress {
  student: { _id: string; firstName: string; lastName: string; username: string; email?: string; userId?: string; phone?: string; photoUrl?: string; createdAt?: string };
  courses: ProgressCourse[];
  topics: ProgressTopic[];
  attendance: ProgressAttendance[];
  dailyAttendance: Record<string, number>;
  fees: { billed: number; paid: number; balance: number; status?: "none" | "paid" | "partial" | "pending" | "overdue" };
  mcq?: {
    assigned: number; completed: number; attempted: number; pending: number; missed: number;
    tests: { testId: string; title: string; state: string; attempts: number; lastAttemptAt?: string | null; score?: number; totalMarks?: number; percentage?: number; result?: string; endDate?: string | null }[];
  };
}

export const person = (p?: { firstName?: string; lastName?: string } | null) => (p ? `${p.firstName || ""} ${p.lastName || ""}`.trim() : "");
