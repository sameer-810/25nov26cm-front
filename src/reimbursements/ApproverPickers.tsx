import { useQuery } from "@tanstack/react-query";
import { useMcqApi } from "@/mcq/lib/api";
import { Picker } from "@/academy/components/common";
import { KEY, nameOf, type Person } from "./lib";

const NONE = "none";

// Approver 1 (required) and an optional, different Approver 2.
export function ApproverPickers({ value, onChange, enabled, exclude }: {
  value: [string, string]; onChange: (next: [string, string]) => void; enabled: boolean; exclude?: string;
}) {
  const api = useMcqApi();
  const { data: people = [], isSuccess } = useQuery({ queryKey: [KEY, "approvers"], queryFn: () => api.get<Person[]>(`${KEY}/approvers`), enabled });
  const options = (other: string) => people.filter((p) => p._id !== other && p._id !== exclude)
    .map((p) => ({ value: p._id, label: `${nameOf(p)} (${p.role === "org_admin" ? "Admin" : p.role === "manager" ? "Manager" : "Member"})` }));

  return (
    <div className="space-y-1">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Picker label="Approver 1" testId="select-approver-1" value={value[0]} onChange={(v) => onChange([v, value[1] === v ? "" : value[1]])} options={options(value[1])} />
        <Picker label="Approver 2 (optional)" testId="select-approver-2" value={value[1] || NONE}
          onChange={(v) => onChange([value[0], v === NONE ? "" : v])} options={[{ value: NONE, label: "No second approver" }, ...options(value[0])]} />
      </div>
      {isSuccess && !people.length && <p className="text-xs text-destructive">Nobody can approve yet. Ask your admin to give a Manager or Member the Mark as Paid permission.</p>}
    </div>
  );
}
