import test from "node:test";
import assert from "node:assert/strict";
import { groupModules, parseSyllabus, percent, rowProblems, syllabusDays } from "../src/academy/lib/syllabus.ts";

test("pasted syllabus becomes module and topic rows", () => {
  const { rows, errors } = parseSyllabus(`
MODULE: Module 01 – AI Foundation
- What is Artificial Intelligence?
- AI in Everyday Life

module:   Module 02 – Prompt Engineering
* What is a Prompt?
1. Why Prompts Matter
Module 03 – AI Research & Knowledge
• Deep research
`);
  assert.deepEqual(errors, []);
  assert.deepEqual(rows, [
    { subject: "Module 01 – AI Foundation", title: "What is Artificial Intelligence?" },
    { subject: "Module 01 – AI Foundation", title: "AI in Everyday Life" },
    { subject: "Module 02 – Prompt Engineering", title: "What is a Prompt?" },
    { subject: "Module 02 – Prompt Engineering", title: "Why Prompts Matter" },
    { subject: "Module 03 – AI Research & Knowledge", title: "Deep research" },
  ]);
});

test("topics without a module and modules without a name are reported", () => {
  const { rows, errors } = parseSyllabus("- Loose topic\nMODULE:\n- Orphan\nMODULE: Real\n- Kept");
  assert.deepEqual(rows, [{ subject: "Real", title: "Kept" }]);
  assert.equal(errors.length, 2);
  assert.match(errors[0], /Line 1/);
  assert.match(errors[1], /Line 2: the module has no name/);
});

test("preview rows flag repeats, existing topics and empty fields", () => {
  const existing = [{ _id: "1", subject: "M1", title: "Intro", order: 0 }];
  const problems = rowProblems([
    { subject: "M1", title: "intro " },
    { subject: "M1", title: "New" },
    { subject: "m1", title: "new" },
    { subject: "", title: "X" },
    { subject: "M2", title: " " },
  ], existing);
  assert.deepEqual(problems, ["Already in the syllabus", null, "Repeated in this list", "Module name is empty", "Topic is empty"]);
});

test("modules keep syllabus order and percentages round", () => {
  const modules = groupModules([
    { _id: "c", subject: "B", title: "b1", order: 2 },
    { _id: "a", subject: "A", title: "a1", order: 0 },
    { _id: "b", subject: "B", title: "b0", order: 1 },
    { _id: "d", subject: "A", title: "a2", order: 3 },
  ]);
  assert.deepEqual(modules.map((m) => [m.name, m.topics.map((t) => t._id)]), [["A", ["a", "d"]], ["B", ["b", "c"]]]);
  assert.equal(percent(1, 3), 33);
  assert.equal(percent(0, 0), 0);
});

test("DAY lines put the topics after them on that day", () => {
  const { rows, errors } = parseSyllabus("MODULE: Basics\nDAY 1\n- Intro\n- Threats\nDay: 2 – Networks\n- Ports\nMODULE: Extra\n- Kept on day 2");
  assert.deepEqual(errors, []);
  assert.deepEqual(rows.map((r) => r.day), [1, 1, 2, 2]);
  assert.deepEqual(syllabusDays(rows.map((r, i) => ({ ...r, _id: String(i), order: i }))), [1, 2]);
});
