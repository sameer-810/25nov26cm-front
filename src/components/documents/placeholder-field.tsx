import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { TemplateField } from "@/lib/placeholders";

interface PlaceholderFieldProps {
  field: TemplateField;
  value: string;
  asText: boolean; // a date typed in words, e.g. "Present"
  onChange: (value: string) => void;
  onToggleText: () => void;
}

const MAX_LENGTH = 2000; // the server's limit for one value

export function PlaceholderField({ field, value, asText, onChange, onToggleText }: PlaceholderFieldProps) {
  const id = `field-${field.key}`;
  const common = { id, value, required: true, maxLength: MAX_LENGTH, "data-testid": `input-placeholder-${field.key}` };
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>{field.label} <span className="text-destructive" aria-hidden="true">*</span></Label>
        {field.type === "date" && (
          <Button type="button" variant="ghost" size="sm" className="h-auto p-0 text-xs text-muted-foreground" onClick={onToggleText} data-testid={`button-toggle-${field.key}`}>
            {asText ? "Pick a date" : "Type it instead"}
          </Button>
        )}
      </div>
      {field.type === "textarea" ? (
        <Textarea {...common} rows={3} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <Input
          {...common}
          type={field.type === "date" && !asText ? "date" : "text"}
          inputMode={field.type === "email" || field.type === "tel" ? field.type : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}
