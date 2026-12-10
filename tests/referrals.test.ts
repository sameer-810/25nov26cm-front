import test from "node:test";
import assert from "node:assert/strict";
import { canReferFriend, canUseAcademy, canUseDocuments, canUseReferrals } from "../src/academy/lib/academy.ts";

const academy = { type: "academy", features: {} };
const company = { type: "company", features: {} };

test("Documents are for admins and managers only", () => {
  assert.equal(canUseDocuments({ role: "org_admin", organizationId: academy }), true);
  assert.equal(canUseDocuments({ role: "manager", organizationId: academy }), true);
  for (const role of ["teacher", "employee", "member", "student"]) assert.equal(canUseDocuments({ role, organizationId: academy }), false, role);
});

test("students get Refer a Friend, never the staff Referrals or Admissions", () => {
  const student = { role: "student", organizationId: academy, permissions: { referrals: true, admissions: true } };
  assert.equal(canReferFriend(student), true);
  assert.equal(canUseReferrals(student), false);
  assert.equal(canUseAcademy(student, "admissions"), false);
  assert.equal(canReferFriend({ role: "student", organizationId: { type: "academy", features: { admissions: false } } }), false);
  assert.equal(canReferFriend({ role: "student", organizationId: company }), false);
  assert.equal(canReferFriend({ role: "teacher", organizationId: academy }), false);
});

test("staff see Referrals and Admissions only when given them", () => {
  assert.equal(canUseReferrals({ role: "employee", organizationId: academy, permissions: {} }), false);
  assert.equal(canUseReferrals({ role: "employee", organizationId: academy, permissions: { referrals: true } }), true);
  assert.equal(canUseReferrals({ role: "org_admin", organizationId: academy }), true);
  assert.equal(canUseAcademy({ role: "teacher", organizationId: academy, permissions: { admissions: false } }, "admissions"), false);
  assert.equal(canUseAcademy({ role: "member", organizationId: academy, permissions: { admissions: true } }, "admissions"), true);
});
