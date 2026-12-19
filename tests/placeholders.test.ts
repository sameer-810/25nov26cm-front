import test from "node:test";
import assert from "node:assert/strict";
import { fieldOf, memberValue, printDate, salaryKeys, startingValue } from "../src/lib/placeholders.ts";

test("any placeholder name becomes a readable label and a sensible input", () => {
  const seen = (key: string) => {
    const field = fieldOf(key);
    return `${field.label}:${field.type}`;
  };
  const keys = ["name", "joining_date", "joiningDate", "Joining Date", "company-name", "salary", "dob", "date_of_birth", "address", "email", "phone", "employee_id"];
  assert.deepEqual(keys.map(seen), [
    "Name:text", "Joining Date:date", "Joining Date:date", "Joining Date:date", "Company Name:text", "Salary:text",
    "DOB:date", "Date Of Birth:date", "Address:textarea", "Email:email", "Phone:tel", "Employee ID:text",
  ]);
  assert.deepEqual(["candidate", "last_update", "mandate"].map((k) => fieldOf(k).type), ["text", "text", "text"], "only real dates");
});

test("dates print in words; typed text is left alone", () => {
  assert.equal(printDate("2026-12-05"), "05 December 2026");
  assert.equal(printDate("Present"), "Present");
});

test("a member and the organization only offer starting values", () => {
  const member = { firstName: "Asha", lastName: "Rao", position: "Analyst", joiningDate: "2026-01-02" };
  assert.equal(memberValue("employee_name", member), "Asha Rao");
  assert.equal(memberValue("first_name", member), "Asha");
  assert.equal(memberValue("designation", member), "Analyst");
  assert.equal(memberValue("joining_date", member), "2026-01-02");
  assert.equal(memberValue("name", undefined), "");
  for (const key of ["company_name", "course", "salary"]) assert.equal(memberValue(key, member), null);
  assert.equal(startingValue("date", "2026-12-19", "NF"), "2026-12-19");
  assert.equal(startingValue("company_name", "2026-12-19", "NF"), "NF");
  assert.equal(startingValue("start_date", "2026-12-19", "NF"), "");
});

test("a salary structure supplies its own keys", () => {
  assert.deepEqual([...salaryKeys(["House Rent"], ["basic"])], ["totalEarnings", "totalDeductions", "netSalary", "basic", "houserent"]);
});
