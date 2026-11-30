import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import type { CourseTopic } from "@/academy/lib/academy";
import { groupModules, NO_MODULE, percent, type SyllabusModule } from "@/academy/lib/syllabus";

interface Props {
  topics: CourseTopic[];
  // The topics shown ticked.
  checked: Set<string>;
  // Ticks or unticks topics; without it the ticks are read only.
  onChange?: (ids: string[], done: boolean) => void;
  // Ticked by something else (a lecture): shown ticked, and can't be unticked here.
  locked?: Set<string>;
  disabled?: boolean;
  // A line under a topic, such as the lectures that taught it.
  meta?: (topic: CourseTopic) => ReactNode;
  topicActions?: (topic: CourseTopic, module: SyllabusModule) => ReactNode;
  moduleActions?: (module: SyllabusModule, index: number) => ReactNode;
  // Long syllabi start folded; a short one starts open.
  defaultOpen?: boolean;
  idPrefix: string;
}

// The syllabus as module cards: each folds open to its topics' checkboxes and shows "done/total" and a percentage.
export default function SyllabusChecklist({ topics, checked, onChange, locked, disabled, meta, topicActions, moduleActions, defaultOpen, idPrefix }: Props) {
  const modules = groupModules(topics);
  const [open, setOpen] = useState<Set<string>>(() => new Set((defaultOpen ?? modules.length <= 2) ?modules.map((m) => m.name) : []));
  const toggleOpen = (name: string) => setOpen((o) => {
    const next = new Set(o);
    if (next.has(name)) next.delete(name); else next.add(name);
    return next;
  });

  return (
    <div className="space-y-2">
      {modules.length > 1 && (
        <div className="flex justify-end gap-1">
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(new Set(modules.map((m) => m.name)))}>Expand all</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(new Set())}>Collapse all</Button>
        </div>
      )}
      {modules.map((module, index) => {
        const done = module.topics.filter((t) => checked.has(t._id)).length;
        const total = module.topics.length;
        const isOpen = open.has(module.name);
        const unlocked = module.topics.filter((t) => !locked?.has(t._id)).map((t) => t._id);
        const allDone = done === total;
        return (
          <Collapsible key={module.name || NO_MODULE} open={isOpen} onOpenChange={() => toggleOpen(module.name)} className="rounded-lg border bg-card">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5">
              <CollapsibleTrigger asChild>
                <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-label={`${isOpen ? "Collapse" : "Expand"} ${module.name || NO_MODULE}`} data-testid={`${idPrefix}-module-${index}`}>
                  {isOpen ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
                  <span className="truncate font-medium">{module.name || NO_MODULE}</span>
                </button>
              </CollapsibleTrigger>
              <span className="text-xs text-muted-foreground tabular-nums">{done}/{total} completed · {percent(done, total)}%</span>
              <Progress value={percent(done, total)} className="h-1.5 w-full sm:w-24" aria-label={`${module.name || NO_MODULE} progress`} />
              {onChange && !!unlocked.length && (
                <Button type="button" variant="outline" size="sm" className="h-7 text-xs" disabled={disabled}
                  onClick={() => onChange(allDone ? unlocked : module.topics.filter((t) => !checked.has(t._id)).map((t) => t._id), !allDone)}
                  data-testid={`${idPrefix}-module-toggle-${index}`}>
                  {allDone ? "Untick module" : "Mark module complete"}
                </Button>
              )}
              {moduleActions?.(module, index)}
            </div>
            <CollapsibleContent>
              <ul className="divide-y border-t">
                {module.topics.map((t) => {
                  const isLocked = locked?.has(t._id);
                  const id = `${idPrefix}-topic-${t._id}`;
                  return (
                    <li key={t._id} className="flex items-start gap-3 px-3 py-2 text-sm">
                      {onChange || checked.size ? (
                        <Checkbox id={id} className="mt-0.5" checked={checked.has(t._id)} disabled={disabled || !onChange || isLocked}
                          onCheckedChange={(v) => onChange?.([t._id], v === true)} data-testid={id} />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <label htmlFor={id} className={cn("block", checked.has(t._id) && "text-muted-foreground")}>{t.title}</label>
                        {meta?.(t)}
                      </div>
                      {topicActions?.(t, module)}
                    </li>
                  );
                })}
              </ul>
            </CollapsibleContent>
          </Collapsible>
        );
      })}
    </div>
  );
}
