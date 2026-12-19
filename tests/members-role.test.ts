import test from "node:test";
import assert from "node:assert/strict";
import { shownRole } from "../src/lib/memberRole.ts";

test("the Members list shows the saved custom role, else the built-in one", () => {
  const labels = { teacher: "Teacher", manager: "Manager", employee: "Employee" };
  const roles = [{ _id: "r1", roleName: "Intern" }, { _id: "r2", roleName: "Teacher" }];
  assert.equal(shownRole({ role: "member", roleId: "r1" }, labels, roles), "Intern");
  assert.equal(shownRole({ role: "teacher", roleId: null }, labels, roles), "Teacher");
  assert.equal(shownRole({ role: "manager", roleId: "gone" }, labels, roles), "Manager", "a deleted custom role falls back");
  assert.equal(shownRole({ role: "employee" }, labels, undefined), "Employee");
});
