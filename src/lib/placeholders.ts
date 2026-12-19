// Turns a template's placeholder names into form fields. Nothing here lists which fields exist:
// the template decides that. Names only choose a friendlier label, input and starting value.

export type FieldType = "text" | "date" | "textarea" | "email" | "tel";

export interface TemplateField {
  key: string;
  label: string;
  type: FieldType;
}

export interface FieldMember {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  position?: string;
  joiningDate?: string;
}

// The organization's saved images; the server adds them.
const IMAGE_KEYS = ["signature", "stamp"];
export const isImageKey = (key: string) => IMAGE_KEYS.includes(key);

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_WORDS = /^(date|dob|doj|today)$|^(joining|start|end|issue|birth|relieving|leaving|completion|valid|expiry|due)date$/;
const LONG_WORDS = /^(address|description|details|remarks?|notes?|reason|responsibilities|duties|message|comments?)$/;
const ACRONYMS = /^(dob|doj|id|pan|uan|ctc|url)$/;

const wordsOf = (key: string) => key.replace(/([\p{Ll}\d])(\p{Lu})/gu, "$1 $2").split(/[\s_./-]+/).filter(Boolean);
const compact = (key: string) => key.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");

// joining_date → "Joining Date", a date input.
export function fieldOf(key: string): TemplateField {
  const words = wordsOf(key);
  const label = words
    .map((w) => (ACRONYMS.test(w.toLowerCase()) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
  const has = (pattern: RegExp) => words.some((w) => pattern.test(w.toLowerCase()));
  let type: FieldType = "text";
  if (has(DATE_WORDS)) type = "date";
  else if (has(/^e?mail$/)) type = "email";
  else if (has(/^(phone|mobile|whatsapp)$/)) type = "tel";
  else if (has(LONG_WORDS)) type = "textarea";
  return { key, label, type };
}

// "2026-12-19" → "19 December 2026", as documents print dates. Anything else is left as typed.
export function printDate(value: string): string {
  if (!ISO_DATE.test(value)) return value;
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
}

// Starting values the user can change: today's date and the organization's name.
export function startingValue(key: string, today: string, organization: string): string {
  const name = compact(key);
  if (/^(date|today|todaysdate|currentdate|issuedate)$/.test(name)) return today;
  if (/^(organization|company|employer)(name)?$/.test(name)) return organization;
  return "";
}

// What a chosen member can fill in for this placeholder; null when it isn't about the member.
export function memberValue(key: string, member?: FieldMember): string | null {
  const first = member?.firstName || "";
  const last = member?.lastName || "";
  const name = compact(key);
  if (/^(full|employee|student|candidate|recipient|intern)?name$/.test(name)) return `${first} ${last}`.trim();
  if (name === "firstname") return first;
  if (name === "lastname" || name === "surname") return last;
  if (name === "email" || name === "emailaddress") return member?.email || "";
  if (/^(phone|mobile)(number|no)?$/.test(name)) return member?.phone || "";
  if (/^(position|designation|postname|jobtitle)$/.test(name)) return member?.position || "";
  if (/^(joiningdate|dateofjoining|doj)$/.test(name)) {
    const joined = member?.joiningDate || "";
    return ISO_DATE.test(joined) ? joined : "";
  }
  return null;
}

const TOTAL_KEYS = ["totalEarnings", "totalDeductions", "netSalary"];

// Placeholders a chosen salary structure calculates, so they are not typed.
export const salaryKeys = (componentLabels: string[], inputKeys: string[]) =>
  new Set([...TOTAL_KEYS, ...inputKeys, ...componentLabels.map((label) => label.toLowerCase().replace(/\s+/g, ""))]);
