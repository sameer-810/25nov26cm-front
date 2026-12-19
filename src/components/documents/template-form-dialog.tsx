import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { FileText, Upload } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fieldOf } from "@/lib/placeholders";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TemplatePlaceholders } from "./template-placeholders";

interface TemplateFormDialogProps {
  presetTypes: Array<{ value: string; label: string }>;
  template?: { _id: string; title: string; documentType: string }; // set when editing
  onClose: () => void;
}

const MAX_BYTES = 10 * 1024 * 1024;

// Uploads a template, or edits one: its title, type and, when a new file is chosen, its content.
export function TemplateFormDialog({ presetTypes, template, onClose }: TemplateFormDialogProps) {
  const { token } = useAuth();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const preset = !template || presetTypes.some((t) => t.value === template.documentType && t.value !== "custom");
  const [title, setTitle] = useState(template?.title || "");
  const [type, setType] = useState(preset ? template?.documentType || "offer_letter" : "custom");
  const [customType, setCustomType] = useState(preset ? "" : template?.documentType.replace(/_/g, " ") || "");
  const [file, setFile] = useState<File | null>(null);

  const documentType = type === "custom" ? customType.trim().toLowerCase().replace(/\s+/g, "_") : type;

  const save = useMutation({
    mutationFn: async (): Promise<{ placeholders?: string[] }> => {
      const form = new FormData();
      form.append("title", title.trim());
      form.append("documentType", documentType);
      if (file) form.append("templateFile", file);
      const res = await apiFetch(`/api/document-templates${template ? `/${template._id}` : ""}`, {
        method: template ? "PUT" : "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (!res.ok) {
        const err: { message?: string } = await res.json().catch(() => ({}));
        throw new Error(err.message || (res.status === 413 ? "The template is larger than 10 MB" : `Saving failed (status ${res.status})`));
      }
      return res.json();
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      const labels = (saved.placeholders || []).map((key) => fieldOf(key).label);
      toast({
        title: template ? "Template updated" : "Template uploaded successfully",
        description: !file ? undefined : labels.length ? `Fields found: ${labels.join(", ")}` : "No placeholders were found in this file",
      });
      onClose();
    },
    onError: (err: Error) => toast({ title: template ? "Update failed" : "Upload failed", description: err.message, variant: "destructive" }),
  });

  function chooseFile(chosen: File | null, input: HTMLInputElement) {
    if (chosen && chosen.size > MAX_BYTES) {
      toast({ title: "File too large", description: "The template must be 10 MB or smaller.", variant: "destructive" });
      input.value = "";
      return;
    }
    setFile(chosen);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{template ? "Edit Template" : "Upload Template"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="template-title">Template Title</Label>
            <Input id="template-title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Monthly Salary Slip" data-testid="input-template-title" />
          </div>
          <div className="space-y-1.5">
            <Label>Document Type</Label>
            <Select value={type} onValueChange={(v) => { setType(v); setCustomType(""); }}>
              <SelectTrigger data-testid="select-document-type"><SelectValue /></SelectTrigger>
              <SelectContent>
                {presetTypes.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
            {type === "custom" && (
              <Input value={customType} maxLength={100} aria-label="Custom document type" onChange={(e) => setCustomType(e.target.value)} placeholder="e.g. Appointment Letter" className="mt-1.5" data-testid="input-custom-doc-type" />
            )}
          </div>
          <div className="space-y-1.5">
            <Label>{template ? "Replace File (optional)" : "Template File"}</Label>
            <button
              type="button"
              className="w-full border-2 border-dashed rounded-lg p-6 text-center hover:border-primary/50 transition-colors"
              onClick={() => fileInputRef.current?.click()}
              data-testid="div-file-drop-zone"
            >
              {file ? <FileText className="w-8 h-8 mx-auto text-primary" /> : <Upload className="w-8 h-8 mx-auto text-muted-foreground" />}
              <span className="block mt-1 text-sm font-medium break-all">{file ? file.name : "Click to select file"}</span>
              <span className="block text-xs text-muted-foreground">{file ? `${(file.size / 1024).toFixed(1)} KB` : "HTML or DOCX — max 10MB"}</span>
            </button>
            <input ref={fileInputRef} type="file" accept=".html,.docx" className="hidden" onChange={(e) => chooseFile(e.target.files?.[0] || null, e.target)} data-testid="input-template-file" />
          </div>
          {template && (
            <div className="space-y-1.5">
              <Label>Fields in this template</Label>
              {file
                ? <p className="text-sm text-muted-foreground">The fields are detected again from the new file when you save.</p>
                : <TemplatePlaceholders templateId={template._id} />}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending || (!template && !file) || !title.trim() || !documentType} data-testid="button-submit-upload">
            {save.isPending ? "Saving..." : template ? "Save Changes" : "Upload Template"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
