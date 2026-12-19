import { apiFetch } from "@/lib/api";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { fieldOf } from "@/lib/placeholders";
import { GenerateDocumentDialog, type DocumentTemplate } from "@/components/documents/generate-document-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { FilePlus2, FileText } from "lucide-react";

function docTypeLabel(type: string) {
  return type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function DocumentsPage() {
  const { user, token } = useAuth();
  // The template the generate form opens with ("" to choose one there); null while it is closed.
  const [generateFor, setGenerateFor] = useState<string | null>(null);

  const canGenerate = ["org_admin", "manager", "teacher"].includes(user?.role || "");
  const isEndUser = ["employee", "student"].includes(user?.role || "");

  const { data: templates = [], isLoading: loadingTemplates } = useQuery<DocumentTemplate[]>({
    queryKey: ["/api/document-templates"],
    queryFn: async () => {
      const res = await apiFetch("/api/document-templates", { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!token && canGenerate,
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title" data-testid="text-documents-title">Documents</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isEndUser
              ? "Request your documents from an admin, manager, or teacher"
              : "Generate documents instantly — no storage, download immediately"}
          </p>
        </div>
        {canGenerate && (
          <Button onClick={() => setGenerateFor("")} data-testid="button-generate-document">
            <FilePlus2 className="w-4 h-4 mr-2" /> Generate Document
          </Button>
        )}
      </div>

      {canGenerate && (
        <>
          {loadingTemplates ? (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}
            </div>
          ) : templates.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No templates available</p>
              <p className="text-sm mt-1">Upload a template on the Document Templates page first</p>
            </div>
          ) : (
            <div>
              <p className="text-sm font-medium mb-3 text-muted-foreground">Available Templates ({templates.length})</p>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {templates.map((t) => (
                  <Card key={t._id} className="cursor-pointer hover:border-primary/50 transition-colors" data-testid={`card-template-${t._id}`}>
                    <CardContent className="py-4 px-5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-sm truncate">{t.title}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-muted-foreground">{docTypeLabel(t.documentType)}</span>
                            <span className="text-xs font-mono uppercase text-muted-foreground">.{t.templateType}</span>
                          </div>
                          {!!t.placeholders?.length && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {t.placeholders.map((k) => (
                                <Badge key={k} variant="secondary" className="text-xs px-1.5 py-0">
                                  {fieldOf(k).label}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                        <Button
                          size="sm"
                          onClick={() => setGenerateFor(t._id)}
                          data-testid={`button-use-template-${t._id}`}
                        >
                          Use
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {isEndUser && (
        <div className="text-center py-16 text-muted-foreground">
          <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Contact your admin or manager</p>
          <p className="text-sm mt-1">They will generate your documents and share them with you</p>
        </div>
      )}

      {generateFor !== null && (
        <GenerateDocumentDialog
          templates={templates}
          initialTemplateId={generateFor}
          typeLabel={docTypeLabel}
          onClose={() => setGenerateFor(null)}
        />
      )}
    </div>
  );
}
