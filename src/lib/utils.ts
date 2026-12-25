import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Builds up-to-two-letter initials from a first/last name, tolerating missing
 * or empty parts (avoids `firstName[0]` crashes when a record is incomplete).
 */
export function getInitials(firstName?: string | null, lastName?: string | null): string {
  const first = firstName?.trim()?.[0] ?? "";
  const last = lastName?.trim()?.[0] ?? "";
  return (first + last).toUpperCase() || "?";
}

// Calendar date (YYYY-MM-DD) on the user's own clock. `toISOString()` converts
// to UTC first, which names the wrong day for several hours every day in any
// time zone away from UTC.
export function localDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// "13:25" -> "1:25 PM", "13:25:09" -> "1:25:09 PM". Anything else is returned as it is.
export function formatTime12(hhmm: string | null | undefined): string {
  const match = /^(\d{1,2}):(\d{2})(:\d{2})?$/.exec(hhmm || "");
  if (!match) return hhmm || "";
  const hours = Number(match[1]);
  return `${hours % 12 || 12}:${match[2]}${match[3] || ""} ${hours < 12 ? "AM" : "PM"}`;
}

// "HH:MM-HH:MM" ranges inside text, e.g. a batch schedule "Mon, Wed 15:30-16:30" -> "Mon, Wed 3:30 PM-4:30 PM".
export const formatTimesIn = (text: string | null | undefined): string =>
  (text || "").replace(/\b(\d{1,2}:\d{2})\b/g, (t) => formatTime12(t));

const toDate = (value: string | number | Date | null | undefined) => (value instanceof Date ? value : new Date(value ?? ""));

// The organization's time zone, set once the signed-in user is known. Every clock shown for an instant
// uses it, so the portal reads the same on any device; without one the device clock is used.
let clockZone: string | undefined;
export const setClockZone = (zone?: string | null) => { clockZone = zone || undefined; };

// The time of an instant in the organization's zone, 12-hour: "3:05 PM" (or "3:05:09 PM").
export function formatClock(value: string | number | Date | null | undefined, withSeconds = false, zone?: string): string {
  const d = toDate(value);
  if (Number.isNaN(d.getTime())) return "";
  const timeZone = zone || clockZone;
  if (timeZone) {
    try {
      return new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit", hour12: true, ...(withSeconds ? { second: "2-digit" } : {}) }).format(d);
    } catch { /* malformed legacy setting: retain the device-clock fallback */ }
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return formatTime12(`${d.getHours()}:${pad(d.getMinutes())}${withSeconds ? `:${pad(d.getSeconds())}` : ""}`);
}

// Date in the user's locale followed by the 12-hour time: "4/12/2026, 3:05 PM".
export function formatDateTime(value: string | number | Date | null | undefined, dateOptions?: Intl.DateTimeFormatOptions): string {
  const d = toDate(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.toLocaleDateString(undefined, dateOptions)}, ${formatClock(d)}`;
}
