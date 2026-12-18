import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

// The system roles one account can hold besides its main role (backend utils/roleAccess.js).
export const EXTRA_ROLE_CHOICES = [
  { value: "org_admin", label: "Admin" },
  { value: "manager", label: "Manager" },
  { value: "teacher", label: "Teacher" },
  { value: "employee", label: "Employee" },
  { value: "member", label: "Member" },
];

interface Props {
  mainRole: string;
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  // After the role cleanup only Admin and Teacher can be added.
  coreRolesOnly?: boolean;
}

// "Also works as": e.g. a teacher who is also an admin. One account, one attendance history;
// the person picks the role they act in from the sidebar.
export function ExtraRolesField({ mainRole, value, onChange, disabled, coreRolesOnly }: Props) {
  if (!EXTRA_ROLE_CHOICES.some((r) => r.value === mainRole)) return null;
  const choices = EXTRA_ROLE_CHOICES.filter((r) => r.value !== mainRole && (!coreRolesOnly || ["org_admin", "teacher"].includes(r.value) || value.includes(r.value)));
  const toggle = (role: string, on: boolean) => onChange(on ? [...value, role] : value.filter((r) => r !== role));
  return (
    <fieldset className="space-y-2" data-testid="extra-roles">
      <legend className="text-sm font-medium">Also works as</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {choices.map((r) => (
          <div key={r.value} className="flex items-center gap-2">
            <Checkbox id={`extra-role-${r.value}`} checked={value.includes(r.value)} onCheckedChange={(on) => toggle(r.value, on === true)} disabled={disabled} data-testid={`checkbox-extra-role-${r.value}`} />
            <Label htmlFor={`extra-role-${r.value}`} className="font-normal">{r.label}</Label>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Same account and attendance. They switch the role they act in from the sidebar.</p>
    </fieldset>
  );
}
