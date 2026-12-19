import { apiFetch } from "@/lib/api";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { TemplateFormDialog } from "@/components/documents/template-form-dialog";
import { TemplatePlaceholders } from "@/components/documents/template-placeholders";
import { fieldOf } from "@/lib/placeholders";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Upload, Trash2, Download, FileText, FileCode, ListChecks, Pencil } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

const PRESET_TYPES = [
  { value: "salary_slip", label: "Salary Slip" },
  { value: "offer_letter", label: "Offer Letter" },
  { value: "onboarding_letter", label: "Onboarding Letter" },
  { value: "relieving_letter", label: "Relieving Letter" },
  { value: "certificate", label: "Certificate" },
  { value: "experience_letter", label: "Experience Letter" },
  { value: "internship_letter", label: "Internship Letter" },
  { value: "warning_letter", label: "Warning Letter" },
  { value: "custom", label: "Custom (type below)..." },
];

function getDocTypeLabel(type: string): string {
  const found = PRESET_TYPES.find((t) => t.value === type);
  return found && found.value !== "custom" ? found.label : type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

const DOCTYPE_LABELS: Record<string, string> = {
  salary_slip: "Salary Slip",
  offer_letter: "Offer Letter",
  onboarding_letter: "Onboarding Letter",
  relieving_letter: "Relieving Letter",
  certificate: "Certificate",
  experience_letter: "Experience Letter",
  internship_letter: "Internship Letter",
  warning_letter: "Warning Letter",
};

const DOCTYPE_BADGE_COLORS: Record<string, string> = {
  salary_slip: "bg-chart-1/10 text-chart-1",
  offer_letter: "bg-chart-2/10 text-chart-2",
  onboarding_letter: "bg-chart-4/10 text-chart-4",
  relieving_letter: "bg-destructive/10 text-destructive",
  certificate: "bg-chart-3/10 text-chart-3",
};

const TEMPLATE_TYPE_ICON: Record<string, any> = {
  html: FileCode,
  docx: FileText,
};

interface Template {
  _id: string;
  documentType: string;
  title: string;
  templateType: "html" | "docx";
  placeholders?: string[];
  createdBy?: { firstName: string; lastName: string };
  createdAt: string;
}

export default function DocumentTemplatesPage() {
  const { user, token } = useAuth();
  const { toast } = useToast();

  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Template | null>(null);
  const [fieldsOf, setFieldsOf] = useState<Template | null>(null);

  const { data: templates = [], isLoading } = useQuery<Template[]>({
    queryKey: ["/api/document-templates"],
    queryFn: async () => {
      const res = await apiFetch("/api/document-templates", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to load templates");
      return res.json();
    },
    enabled: !!token && user?.role !== "superadmin",
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiFetch(`/api/document-templates/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      setDeleteId(null);
      toast({ title: "Template deleted" });
    },
    onError: (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const canUpload = user?.role === "org_admin";

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title" data-testid="text-page-title">Document Templates</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Upload pre-designed templates (HTML or DOCX) — up to 10MB
          </p>
        </div>
        {canUpload && (
          <Button onClick={() => setUploadOpen(true)} data-testid="button-upload-template">
            <Upload className="w-4 h-4 mr-2" /> Upload Template
          </Button>
        )}
      </div>

      <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
        <p className="text-sm font-medium">Write a placeholder wherever a value should go</p>
        <div className="flex flex-wrap gap-2">
          {["{{name}}", "{{position}}", "{{joining_date}}", "{{company_name}}", "{{signature}}", "{{stamp}}"].map((p) => (
            <code key={p} className="bg-background border rounded px-2 py-0.5 text-xs font-mono">{p}</code>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">These are examples: any name works. Each one becomes a field to fill in when a document is generated. {"{{signature}}"} and {"{{stamp}}"} add your organization's saved images.</p>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-36" />)}
        </div>
      ) : templates.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Upload className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No templates uploaded yet</p>
          {canUpload && <p className="text-sm mt-1">Click "Upload Template" to get started</p>}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {templates.map((t) => {
            const Icon = TEMPLATE_TYPE_ICON[t.templateType] || FileText;
            return (
              <Card key={t._id} data-testid={`card-template-${t._id}`}>
                <CardHeader className="pb-2">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-md bg-muted shrink-0">
                      <Icon className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <CardTitle className="text-sm font-semibold leading-tight truncate">{t.title}</CardTitle>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${DOCTYPE_BADGE_COLORS[t.documentType] || "bg-muted text-muted-foreground"}`}>
                          {getDocTypeLabel(t.documentType)}
                        </span>
                        <span className="text-xs text-muted-foreground uppercase font-mono">.{t.templateType}</span>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0 pb-4 px-4">
                  {!!t.placeholders?.length && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {t.placeholders.slice(0, 6).map((k) => <Badge key={k} variant="secondary" className="text-xs px-1.5 py-0">{fieldOf(k).label}</Badge>)}
                      {t.placeholders.length > 6 && <span className="text-xs text-muted-foreground">+{t.placeholders.length - 6} more</span>}
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-muted-foreground">
                      {t.createdBy && <span>By {t.createdBy.firstName} {t.createdBy.lastName}</span>}
                      {t.createdAt && <span className="ml-2">{format(new Date(t.createdAt), "dd MMM yyyy")}</span>}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-muted-foreground hover:text-foreground"
                        onClick={() => setFieldsOf(t)}
                        data-testid={`button-template-fields-${t._id}`}
                        title="View fields"
                        aria-label={`View fields of ${t.title}`}
                      >
                        <ListChecks className="w-3.5 h-3.5" />
                      </Button>
                      {canUpload && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-muted-foreground hover:text-foreground"
                          onClick={() => setEditing(t)}
                          data-testid={`button-edit-template-${t._id}`}
                          title="Edit template"
                          aria-label={`Edit ${t.title}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-muted-foreground hover:text-foreground"
                        onClick={async () => {
                          const res = await apiFetch(`/api/document-templates/${t._id}/download`, {
                            headers: { Authorization: `Bearer ${token}` },
                          });
                          if (!res.ok) { toast({ title: "Download failed", variant: "destructive" }); return; }
                          const blob = await res.blob();
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          const cd = res.headers.get("content-disposition") || "";
                          const match = cd.match(/filename="([^"]+)"/);
                          a.download = match ? match[1] : `${t.title}.${t.templateType}`;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        data-testid={`button-download-template-${t._id}`}
                        title="Download template file"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </Button>
                      {canUpload && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive h-7 px-2"
                          onClick={() => setDeleteId(t._id)}
                          data-testid={`button-delete-template-${t._id}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {uploadOpen && <TemplateFormDialog presetTypes={PRESET_TYPES} onClose={() => setUploadOpen(false)} />}
      {editing && <TemplateFormDialog presetTypes={PRESET_TYPES} template={editing} onClose={() => setEditing(null)} />}

      <Dialog open={!!fieldsOf} onOpenChange={(open) => !open && setFieldsOf(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Fields in {fieldsOf?.title}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">The generate form asks for these.</p>
          {fieldsOf && <TemplatePlaceholders templateId={fieldsOf._id} />}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Template?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete the template and its file. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteMutation.mutate(deleteId!)}
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
