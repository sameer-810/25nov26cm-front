import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, School, Share2 } from "lucide-react";
import ShareDialog from "@/components/sharing/ShareDialog";
import { useMcqApi } from "@/mcq/lib/api";
import { addDays, dayLabel, featureOn, localToday, mondayOf, nameOf, weekOf, type Lecture } from "@/academy/lib/academy";
import { ListState, StatusBadge } from "@/academy/components/common";
import LectureDialog from "@/academy/components/LectureDialog";
import LectureAttendanceDialog from "@/academy/components/LectureAttendanceDialog";
import { formatTime12 } from "@/lib/utils";

const isLink = (room: string) => /^https?:\/\//i.test(room);

export default function LecturesPage() {
  const api = useMcqApi();
  const { user } = useAuth();
  const today = localToday();
  const [monday, setMonday] = useState(mondayOf(today));
  // null is closed, "new" is the create form, otherwise the lecture being edited.
  const [editing, setEditing] = useState<Lecture | "new" | null>(null);
  const [marking, setMarking] = useState<Lecture | null>(null);
  const [sharing, setSharing] = useState<Lecture | null>(null);
  const canManage = user?.role !== "student";
  // Same rule as the /classes route in App.tsx.
  const canOpenClasses = ["org_admin", "teacher", "manager"].includes(user?.role || "") && featureOn(user, "classes");
  const days = weekOf(monday);
  const url = `/api/lectures?from=${days[0]}&to=${days[6]}`;

  const { data, isLoading, error } = useQuery({ queryKey: ["/api/lectures", days[0]], queryFn: () => api.get<Lecture[]>(url) });
  const lectures = data || [];

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="page-title">Lectures</h1>
          <p className="text-muted-foreground text-sm mt-1">{dayLabel(days[0])} to {dayLabel(days[6])}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="icon" onClick={() => setMonday(addDays(monday, -7))} aria-label="Previous week" data-testid="button-previous-week"><ChevronLeft className="w-4 h-4" /></Button>
          <Button variant="outline" onClick={() => setMonday(mondayOf(today))} data-testid="button-this-week">This Week</Button>
          <Button variant="outline" size="icon" onClick={() => setMonday(addDays(monday, 7))} aria-label="Next week" data-testid="button-next-week"><ChevronRight className="w-4 h-4" /></Button>
          {canOpenClasses && (
            <Button variant="outline" asChild data-testid="button-classes">
              <Link href="/classes"><School className="w-4 h-4 mr-2" />Classes</Link>
            </Button>
          )}
          {canManage && <Button onClick={() => setEditing("new")} data-testid="button-new-lecture"><Plus className="w-4 h-4 mr-2" />New Lecture</Button>}
        </div>
      </div>

      <ListState isLoading={isLoading} error={error} isEmpty={lectures.length === 0} emptyText="No lectures this week" icon={CalendarDays}>
        <div className="grid grid-cols-1 lg:grid-cols-7 gap-3">
          {days.map((day) => {
            const items = lectures.filter((l) => l.date === day);
            // On a phone, empty days are left out so the list stays short.
            return (
              <div key={day} className={`space-y-2 min-w-0 ${items.length ? "" : "hidden lg:block"}`} data-testid={`day-${day}`}>
                <p className={`text-xs font-semibold ${day === today ? "text-primary" : "text-muted-foreground"}`}>{dayLabel(day)}</p>
                {items.map((lecture) => (
                  <Card key={lecture._id} data-testid={`card-lecture-${lecture._id}`}>
                    <CardContent className="p-3 space-y-1">
                      <p className="text-xs font-mono text-muted-foreground">{formatTime12(lecture.startTime)} to {formatTime12(lecture.endTime)}</p>
                      {canManage ? (
                        <button type="button" className="font-medium text-sm text-left hover:underline break-words" onClick={() => setEditing(lecture)} data-testid={`button-edit-lecture-${lecture._id}`}>{lecture.title}</button>
                      ) : (
                        <p className="font-medium text-sm break-words">{lecture.title}</p>
                      )}
                      <p className="text-xs text-muted-foreground break-words">{lecture.batchId?.batchName} · {nameOf(lecture.teacherId)}</p>
                      {lecture.room && (isLink(lecture.room)
                        ? <a className="text-xs text-primary underline break-all" href={lecture.room} target="_blank" rel="noreferrer">Join link</a>
                        : <p className="text-xs text-muted-foreground break-words">{lecture.room}</p>)}
                      {(lecture.subject || lecture.portion) && <p className="text-xs break-words">{[lecture.subject, lecture.portion].filter(Boolean).join(" · ")}</p>}
                      {lecture.status !== "scheduled" && <StatusBadge status={lecture.status} />}
                      {canManage && lecture.status !== "cancelled" && lecture.date <= addDays(today, 1) && (
                        <Button type="button" size="sm" variant="outline" className="h-7 text-xs w-full mt-1" onClick={() => setMarking(lecture)} data-testid={`button-attendance-${lecture._id}`}>
                          {lecture.status === "completed" ? "Attendance" : "Mark Attendance"}
                        </Button>
                      )}
                      {canManage && (
                        <Button type="button" size="sm" variant="ghost" className="h-7 text-xs w-full" onClick={() => setSharing(lecture)} data-testid={`button-share-lecture-${lecture._id}`}>
                          <Share2 className="w-3.5 h-3.5 mr-1" />Share
                        </Button>
                      )}
                      {!canManage && lecture.notes && <p className="text-xs break-words">{lecture.notes}</p>}
                    </CardContent>
                  </Card>
                ))}
              </div>
            );
          })}
        </div>
      </ListState>

      {marking && <LectureAttendanceDialog lecture={marking} onClose={() => setMarking(null)} />}
      {sharing && (
        <ShareDialog
          title={sharing.title}
          description="Colleagues you pick can open this lecture, read only, under Shared with me. Students are never listed here."
          recipientsUrl="/api/lectures/share-recipients"
          sharesUrl={`/api/lectures/${sharing._id}/shares`}
          permissions={["view"]}
          share={(recipientIds) => api.post(`/api/lectures/${sharing._id}/shares`, { recipientIds })}
          revoke={(id) => api.delete(`/api/lectures/${sharing._id}/shares/${id}`)}
          onClose={() => setSharing(null)}
        />
      )}
      {editing && <LectureDialog lecture={editing === "new" ? null : editing} defaultDate={days.includes(today) ? today : days[0]} onClose={() => setEditing(null)} />}
    </div>
  );
}
