import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useMcqApi } from "@/mcq/lib/api";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { X } from "lucide-react";

export interface Recipient { _id: string; firstName: string; lastName: string; role: string; extraRoles?: string[] }
export interface Share { recipientId: string; recipientName: string; recipientRole: string; permission: "view" | "edit"; sharedByName: string }
export type Permission = "view" | "edit";

const ROLE_NAMES: Record<string, string> = { org_admin: "Admin", manager: "Manager", teacher: "Teacher", employee: "Employee", member: "Member" };
const rolesOf = (p: Recipient) => [p.role, ...(p.extraRoles || [])].map((r) => ROLE_NAMES[r] || r).join(" + ");
export const PERMISSION_LABELS: Record<Permission, string> = { view: "Can view", edit: "Can edit" };

interface Props {
  title: string;
  description: string;
  recipientsUrl: string;
  sharesUrl: string;
  permissions: Permission[];
  share: (recipientIds: string[], permission: Permission) => Promise<unknown>;
  revoke: (recipientId: string) => Promise<unknown>;
  onClose: () => void;
}

// Internal sharing with colleagues, for lectures and MCQs. Students are never listed: the server
// leaves them out and refuses them (they get MCQs through assignments instead).
export default function ShareDialog({ title, description, recipientsUrl, sharesUrl, permissions, share, revoke, onClose }: Props) {
  const api = useMcqApi();
  const { toast } = useToast();
  const [picked, setPicked] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [permission, setPermission] = useState<Permission>(permissions[0]);
  const people = useQuery({ queryKey: [recipientsUrl], queryFn: () => api.get<Recipient[]>(recipientsUrl) });
  const shares = useQuery({ queryKey: [sharesUrl], queryFn: () => api.get<Share[]>(sharesUrl) });
  const refresh = () => { queryClient.invalidateQueries({ queryKey: [sharesUrl] }); queryClient.invalidateQueries({ queryKey: ["/api/shared"] }); };
  const fail = (err: Error) => toast({ title: "Not saved", description: err.message, variant: "destructive" });

  const add = useMutation({
    mutationFn: () => share(picked, permission),
    onSuccess: () => { refresh(); setPicked([]); toast({ title: "Shared", description: "They were notified." }); },
    onError: fail,
  });
  const remove = useMutation({ mutationFn: (id: string) => revoke(id), onSuccess: () => { refresh(); toast({ title: "Access removed" }); }, onError: fail });

  const words = search.trim().toLowerCase();
  const list = (people.data || []).filter((p) => !words || `${p.firstName} ${p.lastName}`.toLowerCase().includes(words));
  const toggle = (id: string, on: boolean) => setPicked(on ? [...picked, id] : picked.filter((x) => x !== id));

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Share: {title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Input placeholder="Search people" aria-label="Search people" value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-share-search" />
          <div className="max-h-56 overflow-y-auto rounded-md border divide-y" role="group" aria-label="People">
            {people.isLoading && <p className="p-3 text-sm text-muted-foreground">Loading…</p>}
            {people.error && <p className="p-3 text-sm text-destructive">{(people.error as Error).message}</p>}
            {!people.isLoading && !list.length && <p className="p-3 text-sm text-muted-foreground">Nobody to show.</p>}
            {list.map((p) => (
              <div key={p._id} className="flex items-center gap-2 p-2">
                <Checkbox id={`share-${p._id}`} checked={picked.includes(p._id)} onCheckedChange={(on) => toggle(p._id, on === true)} data-testid={`checkbox-share-${p._id}`} />
                <Label htmlFor={`share-${p._id}`} className="font-normal flex-1 cursor-pointer">{p.firstName} {p.lastName} <span className="text-xs text-muted-foreground">· {rolesOf(p)}</span></Label>
              </div>
            ))}
          </div>
          <div className="flex gap-2 items-end flex-wrap">
            {permissions.length > 1 && (
              <div className="space-y-1">
                <Label htmlFor="share-permission">Access</Label>
                <Select value={permission} onValueChange={(v) => setPermission(v as Permission)}>
                  <SelectTrigger id="share-permission" className="w-36" data-testid="select-share-permission"><SelectValue /></SelectTrigger>
                  <SelectContent>{permissions.map((p) => <SelectItem key={p} value={p}>{PERMISSION_LABELS[p]}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            <Button disabled={!picked.length || add.isPending} onClick={() => add.mutate()} data-testid="button-share-submit">Share with {picked.length || ""} {picked.length === 1 ? "person" : "people"}</Button>
          </div>

          <div className="space-y-1">
            <p className="text-sm font-semibold">Has access</p>
            {!shares.data?.length ? <p className="text-sm text-muted-foreground">Not shared with anyone yet.</p> : (
              <ul className="divide-y rounded-md border" data-testid="list-shares">
                {shares.data.map((s) => (
                  <li key={s.recipientId} className="flex items-center gap-2 p-2 text-sm">
                    <span className="flex-1 min-w-0 truncate">{s.recipientName} <span className="text-xs text-muted-foreground">· shared by {s.sharedByName}</span></span>
                    <Badge variant="outline">{PERMISSION_LABELS[s.permission] || s.permission}</Badge>
                    <Button size="icon" variant="ghost" className="h-7 w-7" aria-label={`Remove ${s.recipientName}'s access`} disabled={remove.isPending} onClick={() => remove.mutate(s.recipientId)} data-testid={`button-unshare-${s.recipientId}`}><X className="w-4 h-4" /></Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
