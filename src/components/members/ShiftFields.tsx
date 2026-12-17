import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Clock } from "lucide-react";

// A member's own shift (server: utils/memberShift.js). An empty time follows their attendance schedule.
export interface MemberShift {
  kind: string;
  startTime: string;
  endTime: string;
  lateThreshold: string;
  attendanceCutoffTime: string;
  autoApprovalTime: string;
  autoAbsentTime: string;
}

export const EMPTY_SHIFT: MemberShift = { kind: "", startTime: "", endTime: "", lateThreshold: "", attendanceCutoffTime: "", autoApprovalTime: "", autoAbsentTime: "" };

const NOT_SET = "none";
const TYPES = [{ value: "general", label: "General" }, { value: "morning", label: "Morning" }, { value: "afternoon", label: "Afternoon" }, { value: "evening", label: "Evening" }];
const TIMES: { key: Exclude<keyof MemberShift, "kind">; label: string }[] = [
  { key: "startTime", label: "Shift start time" },
  { key: "endTime", label: "Shift end time" },
  { key: "lateThreshold", label: "Late marking time" },
  { key: "attendanceCutoffTime", label: "Attendance cut-off time" },
  { key: "autoApprovalTime", label: "Auto-approval time" },
  { key: "autoAbsentTime", label: "Auto-absent marking time" },
];

// The saved shift as the form edits it; members created before shifts existed have none.
export const shiftOf = (saved?: Partial<MemberShift> | null): MemberShift => ({ ...EMPTY_SHIFT, ...(saved || {}) });

interface ShiftFieldsProps {
  value: MemberShift;
  onChange: (shift: MemberShift) => void;
  idPrefix: string;
}

export function ShiftFields({ value, onChange, idPrefix }: ShiftFieldsProps) {
  const set = (key: keyof MemberShift, v: string) => onChange({ ...value, [key]: v });
  return (
    <fieldset className="space-y-3 rounded-md border bg-muted/30 p-3" data-testid={`${idPrefix}-shift`}>
      <legend className="flex items-center gap-2 px-1 text-sm font-medium"><Clock className="h-4 w-4" />Shift</legend>
      <p className="text-xs text-muted-foreground">
        Any time left empty follows the member's attendance schedule. Times are in your organization's time zone, and a shift ends on the day it starts.
      </p>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-shift-kind`}>Shift type</Label>
        <Select value={value.kind || NOT_SET} onValueChange={(v) => set("kind", v === NOT_SET ? "" : v)}>
          <SelectTrigger id={`${idPrefix}-shift-kind`} data-testid={`${idPrefix}-shift-kind`}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NOT_SET}>Not set</SelectItem>
            {TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {TIMES.map(({ key, label }) => (
          <div className="space-y-1" key={key}>
            <Label htmlFor={`${idPrefix}-${key}`}>{label}</Label>
            <Input id={`${idPrefix}-${key}`} type="time" value={value[key]} onChange={(e) => set(key, e.target.value)} data-testid={`${idPrefix}-${key}`} />
          </div>
        ))}
      </div>
    </fieldset>
  );
}
