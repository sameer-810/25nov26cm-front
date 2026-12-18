import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Copy, KeyRound, Search } from "lucide-react";
import { useMcqApi } from "@/mcq/lib/api";
import { ListState, Pager, Picker } from "@/academy/components/common";
import { useHistoryState } from "@/lib/navigation";

interface LoginRow {
  _id: string;
  name: string;
  username: string;
  studentId: string;
  roles: string[];
  customRoles: string[];
  isActive: boolean;
  loginIds: string[];
  mustChangePassword: boolean;
  createdAt: string;
}
interface LoginList { users: LoginRow[]; total: number; pages: number; counts: { active: number; inactive: number } }

const roleLabel = (r: string) => (r === "org_admin" ? "Admin" : r.charAt(0).toUpperCase() + r.slice(1));

// Admin only: who can sign in and with what. Existing passwords are never shown (the server doesn't
// have them in readable form); "Reset password" issues a temporary one, shown here once.
export default function LoginDetailsPage() {
  const api = useMcqApi();
  const { toast } = useToast();
  const [q, setQ] = useHistoryState("q", "");
  const [query, setQuery] = useHistoryState("query", "");
  const [status, setStatus] = useHistoryState("status", "");
  const [page, setPage] = useHistoryState("page", 1);
  const [issued, setIssued] = useState<{ username: string; password: string } | null>(null);
  useEffect(() => {
    const t = setTimeout(() => { setQuery(q.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const params = new URLSearchParams({ page: String(page) });
  if (query) params.set("q", query);
  if (status) params.set("status", status);
  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/users/login-details", params.toString()],
    queryFn: () => api.get<LoginList>(`/api/users/login-details?${params}`),
  });

  const reset = useMutation({
    mutationFn: (row: LoginRow) => api.post<{ tempPassword: string }>(`/api/users/${row._id}/reset-password`).then((r) => ({ ...r, username: row.username })),
    onSuccess: (r) => {
      setIssued({ username: r.username, password: r.tempPassword });
      queryClient.invalidateQueries({ queryKey: ["/api/users/login-details"] });
    },
    onError: (e: Error) => toast({ title: "Couldn't reset the password", description: e.message, variant: "destructive" }),
  });

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-6xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold flex items-center gap-2"><KeyRound className="w-6 h-6" />Login Details</h1>
        <p className="text-sm text-muted-foreground">
          What each person types to sign in. Passwords are never shown: reset one to issue a temporary password, which they must change at their next sign-in.
        </p>
      </div>
      {data && (
        <div className="flex gap-2 text-sm">
          <Badge variant="secondary">{data.counts.active} active</Badge>
          <Badge variant="outline">{data.counts.inactive} inactive</Badge>
        </div>
      )}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search name, username, email or ID" aria-label="Search people" value={q} onChange={(e) => setQ(e.target.value)} data-testid="input-search-logins" />
        </div>
        <div className="sm:w-44">
          <Picker testId="select-login-status" label="Status" allLabel="All accounts" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
        </div>
      </div>
      <ListState isLoading={isLoading} error={error as Error | null} isEmpty={!data?.users.length} emptyText="No accounts found" icon={KeyRound}>
        <div className="space-y-2">
          {data?.users.map((u) => (
            <Card key={u._id} data-testid={`login-row-${u._id}`}>
              <CardContent className="p-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <div className="min-w-48 flex-1">
                  <p className="font-medium">{u.name}</p>
                  <p className="text-xs text-muted-foreground">Signs in with <span className="font-mono">{u.loginIds.join(" or ")}</span>{u.studentId && u.studentId !== u.username ? ` · ID ${u.studentId}` : ""}</p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {u.roles.map((r) => <Badge key={r} variant="secondary">{roleLabel(r)}</Badge>)}
                  {u.customRoles.map((r) => <Badge key={r} variant="outline">{r}</Badge>)}
                </div>
                <Badge variant={u.isActive ? "default" : "outline"}>{u.isActive ? "Active" : "Inactive"}</Badge>
                {u.mustChangePassword && <span className="text-xs text-amber-600">Temporary password</span>}
                <span className="text-xs text-muted-foreground">Created {new Date(u.createdAt).toLocaleDateString()}</span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={reset.isPending}
                  onClick={() => { if (confirm(`Issue a new temporary password for ${u.name}? Their current password stops working and they are signed out.`)) reset.mutate(u); }}
                  data-testid={`button-reset-${u._id}`}
                >
                  Reset password
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </ListState>
      <Pager page={page} pages={data?.pages || 1} onChange={setPage} />

      <Dialog open={!!issued} onOpenChange={(open) => !open && setIssued(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Temporary password</DialogTitle>
            <DialogDescription>Shown once. Give it to {issued?.username} privately; they choose a new one when they sign in.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-md border p-3">
            <code className="flex-1 font-mono text-lg tracking-widest" data-testid="text-temp-password">{issued?.password}</code>
            <Button size="icon" variant="ghost" aria-label="Copy password" onClick={() => issued && navigator.clipboard.writeText(issued.password).then(() => toast({ title: "Copied" }))}><Copy className="w-4 h-4" /></Button>
          </div>
          <p className="text-xs text-muted-foreground">Username: <span className="font-mono">{issued?.username}</span></p>
          <Button onClick={() => setIssued(null)}>Done</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
