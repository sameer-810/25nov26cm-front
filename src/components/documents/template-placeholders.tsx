import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fieldOf, isImageKey, type FieldType } from "@/lib/placeholders";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

// Read by the server from the template file itself.
export function useTemplatePlaceholders(templateId: string) {
  const { token } = useAuth();
  return useQuery<string[]>({
    queryKey: ["/api/document-templates", templateId, "placeholders"],
    queryFn: async () => {
      const res = await apiFetch(`/api/document-templates/${templateId}/placeholders`, { headers: { Authorization: `Bearer ${token}` } });
      const body: { placeholders?: string[]; message?: string } = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message || "The template's fields could not be loaded");
      return body.placeholders || [];
    },
    enabled: !!token && !!templateId,
    staleTime: 0,
  });
}

export function PlaceholdersError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-destructive/40 p-3 text-sm">
      <span>{error.message}</span>
      <Button type="button" size="sm" variant="outline" onClick={onRetry}>Try again</Button>
    </div>
  );
}

const TYPE_LABELS: Record<FieldType, string> = { text: "Text", date: "Date", textarea: "Long text", email: "Email", tel: "Phone" };

// The fields the generate form will show for a template.
export function TemplatePlaceholders({ templateId }: { templateId: string }) {
  const { data: keys = [], isLoading, error, refetch } = useTemplatePlaceholders(templateId);
  if (isLoading) return <Skeleton className="h-24" />;
  if (error) return <PlaceholdersError error={error} onRetry={() => void refetch()} />;
  if (!keys.length) {
    return <p className="text-sm text-muted-foreground">No placeholders found. Write names like {"{{name}}"} in the file where values should go.</p>;
  }
  return (
    <ul className="divide-y rounded-lg border max-h-72 overflow-y-auto" data-testid="list-template-fields">
      {keys.map((key) => {
        const field = fieldOf(key);
        return (
          <li key={key} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <span className="min-w-0">
              <span className="font-medium">{field.label}</span>
              <code className="ml-2 text-xs text-muted-foreground break-all">{`{{${key}}}`}</code>
            </span>
            <span className="shrink-0 text-xs text-muted-foreground">{isImageKey(key) ? "Added automatically" : TYPE_LABELS[field.type]}</span>
          </li>
        );
      })}
    </ul>
  );
}
