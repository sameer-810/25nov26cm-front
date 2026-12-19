import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { FilePlus2, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { filenameFromDisposition } from "@/lib/disposition";
import { fieldOf, isImageKey, memberValue, printDate, salaryKeys, startingValue, type FieldMember } from "@/lib/placeholders";
import { localDateString } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { GeneratedDocument, type GeneratedFile } from "./generated-document";
import { PlaceholderField } from "./placeholder-field";
import { SalaryCalculation, type SalaryInput, type SalaryStructure } from "./salary-calculation";
import { PlaceholdersError, useTemplatePlaceholders } from "./template-placeholders";

export interface DocumentTemplate {
  _id: string;
  title: string;
  documentType: string;
  templateType: "html" | "docx" | "pdf";
  placeholders?: string[];
}

interface Member extends FieldMember {
  _id: string;
  role: string;
}

interface GenerateDocumentDialogProps {
  templates: DocumentTemplate[];
  initialTemplateId: string;
  typeLabel: (documentType: string) => string;
  onClose: () => void;
}

const NO_MEMBER = "none";
const isSalaryDocument = (type: string) => type.toLowerCase().includes("salary");

// An authorized GET that falls back to an empty answer: these lists are only optional help.
function useOptionalData<T>(path: string, empty: T, enabled = true): T {
  const { token } = useAuth();
  const { data } = useQuery<T>({
    queryKey: [path],
    queryFn: async () => {
      const res = await apiFetch(path, { headers: { Authorization: `Bearer ${token}` } });
      return res.ok ? res.json() : empty;
    },
    enabled: !!token && enabled,
  });
  return data ?? empty;
}

// Mounted each time it opens, so every document starts from an empty form.
export function GenerateDocumentDialog({ templates, initialTemplateId, typeLabel, onClose }: GenerateDocumentDialogProps) {
  const { user, token } = useAuth();
  const { toast } = useToast();
  const [templateId, setTemplateId] = useState(initialTemplateId);
  const [userId, setUserId] = useState("");
  const [format, setFormat] = useState("html");
  const [values, setValues] = useState<Record<string, string>>({});
  const [textDates, setTextDates] = useState<string[]>([]);
  const [structureId, setStructureId] = useState("");
  const [salaryInputs, setSalaryInputs] = useState<Record<string, string>>({});
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState<GeneratedFile | null>(null);

  const template = templates.find((t) => t._id === templateId);
  const salaryDocument = !!template && isSalaryDocument(template.documentType);

  const members = useOptionalData<Member[]>("/api/users", []);
  const structures = useOptionalData<SalaryStructure[]>("/api/salary-structures", [], salaryDocument);
  const { fields: inputConfig } = useOptionalData<{ fields: SalaryInput[] }>("/api/salary-input-config", { fields: [] }, salaryDocument);

  const { data: keys = [], isLoading, error, refetch } = useTemplatePlaceholders(templateId);
  const structure = salaryDocument ? structures.find((s) => s._id === structureId) : undefined;
  const calculated = structure ? salaryKeys(structure.components.map((c) => c.label), inputConfig.map((f) => f.key)) : new Set<string>();
  const fields = keys.filter((key) => !isImageKey(key) && !calculated.has(key)).map(fieldOf);
  const canPrefill = fields.some((f) => memberValue(f.key) !== null);

  const organization: string = user?.organizationId?.name || "";
  const valueOf = (key: string) => values[key] ?? startingValue(key, localDateString(), organization);

  function selectTemplate(id: string) {
    setTemplateId(id);
    setUserId("");
    setFormat("html");
    setValues({});
    setTextDates([]);
    setStructureId("");
    setSalaryInputs({});
  }

  // A member only fills in what hasn't been typed; what the fields show is what gets printed.
  function selectMember(id: string) {
    const current = members.find((m) => m._id === userId);
    const next = members.find((m) => m._id === id);
    const filled = { ...values };
    for (const { key } of fields) {
      const offered = memberValue(key, next);
      if (offered !== null && (!valueOf(key).trim() || valueOf(key) === memberValue(key, current))) filled[key] = offered;
    }
    setValues(filled);
    setUserId(next?._id || "");
  }

  function toggleText(key: string) {
    const typed = textDates.includes(key);
    setTextDates(typed ? textDates.filter((k) => k !== key) : [...textDates, key]);
    setValues({ ...values, [key]: typed ? "" : printDate(valueOf(key)) });
  }

  async function handleGenerate(event: FormEvent) {
    event.preventDefault();
    if (!template) return;
    setGenerating(true);
    try {
      const typed = fields.map((f) => [f.key, f.type === "date" ? printDate(valueOf(f.key)) : valueOf(f.key).trim()]);
      const res = await apiFetch("/api/documents/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          templateId,
          autoFill: false,
          values: Object.fromEntries(typed),
          format: template.templateType === "html" ? format : undefined,
          ...(structure ? { salaryStructureId: structure._id, salaryInputs } : {}),
        }),
      });
      if (!res.ok) {
        const body: { message?: string } = await res.json().catch(() => ({}));
        throw new Error(body.message || `The document could not be generated (status ${res.status})`);
      }
      const blob = await res.blob();
      const filename = filenameFromDisposition(res.headers.get("Content-Disposition"), `document.${template.templateType}`);
      const isHtml = (res.headers.get("Content-Type") || "").startsWith("text/html");
      setGenerated({ blob, filename, html: isHtml ? await blob.text() : null });
    } catch (err) {
      toast({ title: "Generation failed", description: err instanceof Error ? err.message : undefined, variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={`${generated?.html ? "max-w-[min(1200px,95vw)]" : "max-w-lg"} max-h-[90vh] overflow-y-auto`}>
        <DialogHeader>
          <DialogTitle>{generated ? "Document Preview" : "Generate Document"}</DialogTitle>
        </DialogHeader>
        {generated ? <GeneratedDocument file={generated} onBack={() => setGenerated(null)} /> : (
          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Template</Label>
              <Select value={templateId} onValueChange={selectTemplate}>
                <SelectTrigger data-testid="select-gen-template"><SelectValue placeholder="Select a template" /></SelectTrigger>
                <SelectContent>
                  {templates.map((t) => (
                    <SelectItem key={t._id} value={t._id}>{t.title} — {typeLabel(t.documentType)} (.{t.templateType})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {isLoading && <Skeleton className="h-32" />}
            {error && <PlaceholdersError error={error} onRetry={() => void refetch()} />}

            {canPrefill && (
              <div className="space-y-1.5">
                <Label>Fill in from a member (optional)</Label>
                <Select value={userId || NO_MEMBER} onValueChange={selectMember}>
                  <SelectTrigger data-testid="select-gen-member"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_MEMBER}>No member, type the details</SelectItem>
                    {members.map((m) => (
                      <SelectItem key={m._id} value={m._id}>{m.firstName} {m.lastName} ({m.role})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {salaryDocument && (
              <SalaryCalculation
                structures={structures}
                structure={structure}
                inputs={inputConfig}
                values={salaryInputs}
                onStructureChange={setStructureId}
                onValuesChange={setSalaryInputs}
              />
            )}

            {fields.map((field) => (
              <PlaceholderField
                key={field.key}
                field={field}
                value={valueOf(field.key)}
                asText={textDates.includes(field.key)}
                onChange={(value) => setValues((prev) => ({ ...prev, [field.key]: value }))}
                onToggleText={() => toggleText(field.key)}
              />
            ))}

            {template && !isLoading && !error && keys.length === 0 && (
              <p className="text-xs text-muted-foreground">This template has no placeholders, so it is generated as it is.</p>
            )}
            {keys.some(isImageKey) && (
              <p className="text-xs text-muted-foreground">Your organization's saved signature and stamp are added where the template asks for them.</p>
            )}

            {template?.templateType === "html" && (
              <div className="space-y-1.5">
                <Label>Output Format</Label>
                <Select value={format} onValueChange={setFormat}>
                  <SelectTrigger data-testid="select-output-format"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="html">HTML (keeps the design, printable as PDF)</SelectItem>
                    <SelectItem value="docx">DOCX (text only, without the design)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose} disabled={generating}>Cancel</Button>
              <Button type="submit" disabled={generating || !template || isLoading || !!error} data-testid="button-submit-generate">
                {generating
                  ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Generating...</>
                  : <><FilePlus2 className="w-4 h-4 mr-2" /> Generate</>}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
