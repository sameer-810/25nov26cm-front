import type { CourseTopic } from "@/academy/lib/academy";

export const NO_MODULE = "Other topics";

export interface SyllabusModule { name: string; topics: CourseTopic[] }

// Topics grouped by module (their subject), in syllabus order; a module sits where its first topic does.
export function groupModules(topics: CourseTopic[]): SyllabusModule[] {
  const modules = new Map<string, CourseTopic[]>();
  for (const t of [...topics].sort((a, b) => a.order - b.order)) {
    const list = modules.get(t.subject) || [];
    list.push(t);
    modules.set(t.subject, list);
  }
  return [...modules].map(([name, list]) => ({ name, topics: list }));
}

export const percent = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);

// ---- Bulk Add Syllabus ----

export interface ImportRow { subject: string; title: string; day?: number | null }
export interface ParsedSyllabus { rows: ImportRow[]; errors: string[] }

const MODULE_LINE = /^module\s*:\s*(.*)$/i;
const NUMBERED_MODULE = /^module\s+\d+\b/i;
const BULLET = /^(?:[-*•–]|\d+[.)])\s*/;
const DAY_LINE = /^day\s*:?\s*(\d{1,4})\s*(?:[-–:].*)?$/i;

// The teaching days a syllabus plans, in order.
export const syllabusDays = (topics: CourseTopic[]) => [...new Set(topics.map((t) => t.day).filter((d): d is number => !!d))].sort((a, b) => a - b);

// Reads pasted text in this shape (blank lines are ignored):
//   MODULE: Module 01 – AI Foundation
//   - What is Artificial Intelligence?
//   - AI in Everyday Life
// A line "Module 02 – ..." without "MODULE:" also starts a module. Topics may start with -, *, • or "1.".
// A line "DAY 3" (or "Day: 3") puts the topics after it on day 3, until the next DAY line.
export function parseSyllabus(text: string): ParsedSyllabus {
  const rows: ImportRow[] = [];
  const errors: string[] = [];
  let module: string | null = null;
  let day: number | null = null;
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim().replace(/\s+/g, " ");
    if (!line) return;
    const dayLine = DAY_LINE.exec(line);
    if (dayLine) {
      day = Number(dayLine[1]) || null;
      if (!day) errors.push(`Line ${i + 1}: the day must be 1 or more`);
      return;
    }
    const named = MODULE_LINE.exec(line);
    if (named || NUMBERED_MODULE.test(line)) {
      module = (named ? named[1] : line).trim();
      if (!module) errors.push(`Line ${i + 1}: the module has no name`);
      return;
    }
    if (module === null) {
      errors.push(`Line ${i + 1}: "${line}" comes before any MODULE: line`);
      return;
    }
    if (!module) return; // under a module without a name, already reported
    const title = line.replace(BULLET, "").trim();
    if (title) rows.push({ subject: module, title, ...(day ? { day } : {}) });
  });
  return { rows, errors };
}

const keyOf = (r: ImportRow) => `${r.subject.trim().toLowerCase()}|${r.title.trim().toLowerCase()}`;

// Why a preview row won't be added: empty, repeated in the paste, or already in the syllabus.
export function rowProblems(rows: ImportRow[], existing: CourseTopic[]): (string | null)[] {
  const have = new Set(existing.map((t) => keyOf(t)));
  const seen = new Set<string>();
  return rows.map((r) => {
    if (!r.subject.trim()) return "Module name is empty";
    if (!r.title.trim()) return "Topic is empty";
    const key = keyOf(r);
    if (have.has(key)) return "Already in the syllabus";
    if (seen.has(key)) return "Repeated in this list";
    seen.add(key);
    return null;
  });
}
