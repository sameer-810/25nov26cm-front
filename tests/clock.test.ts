import { test } from "node:test";
import assert from "node:assert/strict";
import { formatClock, setClockZone } from "../src/lib/utils.ts";

// 2026-12-25 15:00 IST is 09:30 UTC.
const instant = "2026-12-25T09:30:00.000Z";

test("an instant reads in the organization's zone, not UTC or the device's", () => {
  setClockZone("Asia/Kolkata");
  assert.equal(formatClock(instant), "3:00 PM");
  assert.equal(formatClock(instant, true), "3:00:00 PM");
});

test("changing the organization's zone changes the clock; an explicit zone wins", () => {
  setClockZone("America/New_York");
  assert.equal(formatClock(instant), "4:30 AM");
  assert.equal(formatClock(instant, false, "Asia/Kolkata"), "3:00 PM");
});

test("the date boundary follows the zone: 23:30 IST is still the same evening", () => {
  setClockZone("Asia/Kolkata");
  assert.equal(formatClock("2026-12-25T18:00:00.000Z"), "11:30 PM");
  assert.equal(formatClock("2026-12-25T18:45:00.000Z"), "12:15 AM");
});
