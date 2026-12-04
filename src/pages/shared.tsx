import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useAuth } from "@/lib/auth";
import { useMcqApi } from "@/mcq/lib/api";
import { hasMcqAccess } from "@/mcq/lib/roles";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PERMISSION_LABELS, type Permission } from "@/components/sharing/ShareDialog";
import { formatTime12 } from "@/lib/utils";

interface ShareInfo { shareId: string; permission: Permission; sharedByName: string; sharedAt: string }
interface SharedLecture extends ShareInfo { _id: string; title: string; date: string; startTime: string; endTime: string; status: string; batchName: string; teacherName: string }
interface SharedTest extends ShareInfo { _id: string; title: string; status: string; duration: number }
interface SharedQuestion extends ShareInfo { _id: string; subject: string; topic: string; questionText: string }
interface Inbox { lectures: SharedLecture[]; mcqTests: SharedTest[]; mcqQuestions: SharedQuestion[] }
interface LectureDetail {
  title: string; date: string; startTime: string; endTime: string; room?: string; subject?: string; portion?: string; description?: string; notes?: string;
  batchId?: { batchName: string }; teacherId?: { firstName: string; lastName: string };
  coveredTopics?: { topicId?: { title: string; subject: string } }[];
}

const Shared = ({ s }: { s: ShareInfo }) => (
  <span className="text-xs text-muted-foreground">Shared by {s.sharedByName} · {new Date(s.sharedAt).toLocaleDateString()} · <Badge variant="outline" className="text-[10px]">{PERMISSION_LABELS[s.permission]}</Badge></span>
);

function LectureView({ id, onClose }: { id: string; onClose: () => void }) {
  const api = useMcqApi();
  const { data, error } = useQuery({ queryKey: ["/api/shared/lectures", id], queryFn: () => api.get<LectureDetail>(`/api/shared/lectures/${id}`) });
  const topics = (data?.coveredTopics || []).map((t) => t.topicId?.title).filter(Boolean);
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{data?.title || "Lecture"}</DialogTitle>
          <DialogDescription>Read only. The person who shared it can take access away.</DialogDescription>
        </DialogHeader>
        {error ? <p className="text-sm text-destructive">{(error as Error).message}</p> : !data ? <Skeleton className="h-24 w-full" /> : (
          <dl className="text-sm space-y-1" data-testid="shared-lecture-detail">
            <div><dt className="inline font-medium">When: </dt><dd className="inline">{data.date}, {formatTime12(data.startTime)} to {formatTime12(data.endTime)}</dd></div>
            <div><dt className="inline font-medium">Batch: </dt><dd className="inline">{data.batchId?.batchName || "-"} · {data.teacherId ? `${data.teacherId.firstName} ${data.teacherId.lastName}` : ""}</dd></div>
            {data.room && <div><dt className="inline font-medium">Room: </dt><dd className="inline break-all">{data.room}</dd></div>}
            {(data.subject || data.portion) && <div><dt className="inline font-medium">Portion: </dt><dd className="inline">{[data.subject, data.portion].filter(Boolean).join(" · ")}</dd></div>}
            {!!topics.length && <div><dt className="inline font-medium">Topics: </dt><dd className="inline">{topics.join(", ")}</dd></div>}
            {data.description && <div><dt className="font-medium">Description</dt><dd className="whitespace-pre-wrap">{data.description}</dd></div>}
            {data.notes && <div><dt className="font-medium">Notes</dt><dd className="whitespace-pre-wrap">{data.notes}</dd></div>}
          </dl>
        )}
      </DialogContent>
    </Dialog>
  );
}

// Lectures and MCQs colleagues shared with me. Access ends when they remove it.
export default function SharedPage() {
  const api = useMcqApi();
  const { user } = useAuth();
  const [lectureId, setLectureId] = useState<string | null>(null);
  const { data, isLoading, error } = useQuery({ queryKey: ["/api/shared"], queryFn: () => api.get<Inbox>("/api/shared") });
  const mcq = hasMcqAccess(user);

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div>
        <h1 className="page-title">Shared with me</h1>
        <p className="text-muted-foreground text-sm mt-1">Lectures and MCQs your colleagues shared with you.</p>
      </div>
      {isLoading ? <Skeleton className="h-40 w-full" /> : error ? <p className="text-sm text-destructive">{(error as Error).message}</p> : (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Lectures ({data?.lectures.length || 0})</CardTitle></CardHeader>
            <CardContent>
              {!data?.lectures.length ? <p className="text-sm text-muted-foreground">Nothing shared yet.</p> : (
                <ul className="divide-y" data-testid="list-shared-lectures">
                  {data.lectures.map((l) => (
                    <li key={l.shareId} className="py-2 space-y-0.5">
                      <button type="button" className="text-sm font-medium text-left hover:underline" onClick={() => setLectureId(l._id)} data-testid={`button-shared-lecture-${l._id}`}>{l.title}</button>
                      <p className="text-xs text-muted-foreground">{l.date} · {formatTime12(l.startTime)} to {formatTime12(l.endTime)} · {l.batchName} · {l.teacherName}</p>
                      <Shared s={l} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">MCQ tests ({data?.mcqTests.length || 0})</CardTitle></CardHeader>
            <CardContent>
              {!data?.mcqTests.length ? <p className="text-sm text-muted-foreground">Nothing shared yet.</p> : (
                <ul className="divide-y" data-testid="list-shared-tests">
                  {data.mcqTests.map((t) => (
                    <li key={t.shareId} className="py-2 space-y-0.5">
                      <p className="text-sm font-medium">{t.title}</p>
                      <p className="text-xs text-muted-foreground">{t.status} · {t.duration} min</p>
                      <Shared s={t} />
                      {mcq && <Button asChild size="sm" variant="outline" className="h-7 text-xs mt-1"><Link href={`/mcq/tests/${t._id}`}>Open</Link></Button>}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">MCQ questions ({data?.mcqQuestions.length || 0})</CardTitle></CardHeader>
            <CardContent>
              {!data?.mcqQuestions.length ? <p className="text-sm text-muted-foreground">Nothing shared yet.</p> : (
                <ul className="divide-y" data-testid="list-shared-questions">
                  {data.mcqQuestions.map((q) => (
                    <li key={q.shareId} className="py-2 space-y-0.5">
                      <p className="text-sm break-words">{q.questionText}</p>
                      <p className="text-xs text-muted-foreground">{q.subject} · {q.topic}</p>
                      <Shared s={q} />
                    </li>
                  ))}
                </ul>
              )}
              {mcq && !!data?.mcqQuestions.length && <p className="text-xs text-muted-foreground mt-2">They also appear in your <Link href="/mcq/questions" className="underline">question bank</Link>.</p>}
            </CardContent>
          </Card>
        </div>
      )}
      {lectureId && <LectureView id={lectureId} onClose={() => setLectureId(null)} />}
    </div>
  );
}
