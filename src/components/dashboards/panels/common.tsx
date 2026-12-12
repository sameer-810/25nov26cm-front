import type { ReactNode } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { formatTime12 } from "@/lib/utils";

interface PanelProps {
  title: string;
  link?: { href: string; label: string };
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  testId?: string;
  className?: string;
  children: ReactNode;
}

// One dashboard card: a heading, an optional "open the page" link, and its loading and error states.
export function Panel({ title, link, isLoading, error, onRetry, testId, className, children }: PanelProps) {
  return (
    <Card className={className} data-testid={testId}>
      <CardHeader className="pb-2 flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-sm font-semibold uppercase tracking-wider">{title}</CardTitle>
        {link && <Button variant="ghost" size="sm" asChild><Link href={link.href}>{link.label}</Link></Button>}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2" aria-busy="true">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : error ? (
          <ErrorState what={title.toLowerCase()} onRetry={onRetry} />
        ) : children}
      </CardContent>
    </Card>
  );
}

export const Empty = ({ text }: { text: string }) => <p className="text-sm text-muted-foreground text-center py-6">{text}</p>;

// The grid the role sections sit in, under the page header each dashboard already has.
export const Section = ({ children }: { children: ReactNode }) => (
  <div className="px-4 md:px-6 pb-6 space-y-4 md:space-y-6">{children}</div>
);

export interface LectureRow {
  _id: string; title: string; date: string; startTime: string; endTime: string; room?: string; status: string;
  batch: string; teacher: string; marked?: number; expected?: number;
}

const shortDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

export function LectureList({ rows, empty, showDate, showTeacher, testId }: { rows: LectureRow[]; empty: string; showDate?: boolean; showTeacher?: boolean; testId?: string }) {
  if (!rows.length) return <Empty text={empty} />;
  return (
    <ul className="divide-y" data-testid={testId}>
      {rows.map((l) => (
        <li key={l._id} className="py-2.5 flex items-start justify-between gap-3 text-sm">
          <div className="min-w-0">
            <p className="font-medium truncate">{l.title}</p>
            <p className="text-xs text-muted-foreground truncate">
              {[showDate && shortDate(l.date), `${formatTime12(l.startTime)}–${formatTime12(l.endTime)}`, l.batch, showTeacher && l.teacher, l.room].filter(Boolean).join(" · ")}
            </p>
          </div>
          {l.expected !== undefined
            ? <Badge variant="secondary" className="shrink-0">{l.marked}/{l.expected} marked</Badge>
            : l.status !== "scheduled" && <Badge variant="outline" className="shrink-0 capitalize">{l.status.replace(/_/g, " ")}</Badge>}
        </li>
      ))}
    </ul>
  );
}
