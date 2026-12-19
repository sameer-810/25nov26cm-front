import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface SalaryStructure {
  _id: string;
  name: string;
  components: Array<{ label: string; type: string; calculationType: string; value: number }>;
}

export interface SalaryInput {
  label: string;
  key: string;
  type: "number" | "text";
  required: boolean;
}

interface SalaryCalculationProps {
  structures: SalaryStructure[];
  structure?: SalaryStructure;
  inputs: SalaryInput[];
  values: Record<string, string>;
  onStructureChange: (id: string) => void;
  onValuesChange: (values: Record<string, string>) => void;
}

const NONE = "none";
const money = (amount: number) => `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

// Optional: works out earnings, deductions and totals from a saved salary structure.
export function SalaryCalculation({ structures, structure, inputs, values, onStructureChange, onValuesChange }: SalaryCalculationProps) {
  const base = parseFloat(values.basicSalary || values.basic || values.baseSalary || values.salary || "0") || 0;
  const rows = (structure?.components || []).map((c) => ({
    label: c.label,
    earning: c.type === "earning",
    amount: c.calculationType === "fixed" ? c.value : (c.value / 100) * base,
  }));
  const sum = (earning: boolean) => rows.filter((r) => r.earning === earning).reduce((total, r) => total + r.amount, 0);

  return (
    <div className="space-y-3 border rounded-lg p-3 bg-muted/30">
      <div className="space-y-1.5">
        <Label>Salary Structure (optional)</Label>
        <Select value={structure?._id || NONE} onValueChange={(v) => onStructureChange(v === NONE ? "" : v)}>
          <SelectTrigger data-testid="select-salary-structure"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>None, type the amounts</SelectItem>
            {structures.map((s) => <SelectItem key={s._id} value={s._id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {structure && inputs.map((f) => (
        <div key={f.key} className="space-y-1">
          <Label htmlFor={`salary-${f.key}`} className="text-xs text-muted-foreground">
            {f.label} {f.required && <span className="text-destructive">*</span>}
          </Label>
          <Input
            id={`salary-${f.key}`}
            type={f.type === "number" ? "number" : "text"}
            step="any"
            required={f.required}
            value={values[f.key] || ""}
            onChange={(e) => onValuesChange({ ...values, [f.key]: e.target.value })}
            className="h-8 text-sm"
            data-testid={`input-salary-${f.key}`}
          />
        </div>
      ))}

      {rows.length > 0 && (
        <div className="space-y-1 pt-2 border-t text-xs">
          <p className="font-medium text-muted-foreground">Calculation Preview</p>
          {rows.map((r, i) => (
            <div key={i} className="flex justify-between">
              <span className={r.earning ? "text-green-600" : "text-red-500"}>{r.label}</span>
              <span className="font-mono">{money(r.amount)}</span>
            </div>
          ))}
          <div className="border-t pt-1 space-y-0.5 text-muted-foreground">
            <div className="flex justify-between"><span>Total Earnings</span><span className="font-mono text-green-600">{money(sum(true))}</span></div>
            <div className="flex justify-between"><span>Total Deductions</span><span className="font-mono text-red-500">{money(sum(false))}</span></div>
            <div className="flex justify-between font-semibold text-foreground"><span>Net Salary</span><span className="font-mono">{money(sum(true) - sum(false))}</span></div>
          </div>
        </div>
      )}
    </div>
  );
}
