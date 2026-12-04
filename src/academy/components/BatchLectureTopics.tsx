import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { CourseTopic } from "@/academy/lib/academy";
import { formatTime12 } from "@/lib/utils";

export interface BatchSyllabus {
  batch: { _id: string; batchName: string; courseId: string };
  topics: CourseTopic[];
  done: { topicId: string; markedAt: string; markedBy: string }[];
  lectures: {
    _id: string; title: string; date: string; startTime: string; status: string; taught: boolean;
    teacherId?: { _id: string; firstName?: string; lastName?: string } | null;
    topicIds: string[]; customTopics?: string[];
  }[];
}

const nameOf = (p?: { firstName?: string; lastName?: string } | null) => `${p?.firstName || ""} ${p?.lastName || ""}`.trim() || "Unknown";

// What each lecture of the batch taught, and what each teacher taught across them.
export default function BatchLectureTopics({ progress, topics }: { progress: BatchSyllabus; topics: CourseTopic[] }) {
  const [open, setOpen] = useState(false);
  const titles = new Map(topics.map((t) => [t._id, t.title]));
  const lectures = progress.lectures;
  const teachers = new Map<string, { name: string; lectures: number; topics: Set<string> }>();
  for (const l of lectures.filter((x) => x.taught)) {
    const id = l.teacherId?._id || "";
    const row = teachers.get(id) || { name: nameOf(l.teacherId), lectures: 0, topics: new Set<string>() };
    row.lectures += 1;
    l.topicIds.forEach((t) => row.topics.add(t));
    teachers.set(id, row);
  }

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-lg border bg-card">
      <CollapsibleTrigger asChild>
        <button type="button" className="flex w-full items-center gap-2 px-3 py-2.5 text-left font-medium" data-testid="button-batch-lectures">
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          Lecture-wise topics ({lectures.length} lecture{lectures.length === 1 ? "" : "s"})
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-4 border-t p-3">
        {!!teachers.size && (
          <div className="flex flex-wrap gap-2" aria-label="Teacher-wise">
            {[...teachers.values()].map((t) => (
              <span key={t.name} className="rounded-md border px-2 py-1 text-xs">{t.name}: {t.lectures} lecture{t.lectures === 1 ? "" : "s"}, {t.topics.size} topic{t.topics.size === 1 ? "" : "s"}</span>
            ))}
          </div>
        )}
        {lectures.length ? (
          <ol className="space-y-3 text-sm">
            {lectures.map((l, i) => (
              <li key={l._id} className="rounded-md border p-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium">Lecture {String(i + 1).padStart(2, "0")} – {l.title}</span>
                  <span className="text-xs text-muted-foreground">{l.date} {formatTime12(l.startTime)} · {nameOf(l.teacherId)} · {l.taught ? "Taught" : "Planned"}</span>
                </div>
                {l.topicIds.length || l.customTopics?.length ? (
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-muted-foreground">
                    {l.topicIds.map((id) => <li key={id}>{titles.get(id) || "A topic no longer in the syllabus"}</li>)}
                    {l.customTopics?.map((t) => <li key={t}>{t} <span className="text-xs">(custom)</span></li>)}
                  </ul>
                ) : <p className="mt-1 text-xs text-muted-foreground">No topics chosen</p>}
              </li>
            ))}
          </ol>
        ) : <p className="text-sm text-muted-foreground">No lectures for this batch yet.</p>}
      </CollapsibleContent>
    </Collapsible>
  );
}
