import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useMcqApi } from "@/mcq/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import ConfirmDeleteButton from "@/components/ConfirmDeleteButton";

interface Person {
  _id: string;
  name: string;
  username: string;
  role: string;
  extraRoles: string[];
  customRoles: string[];
  isActive: boolean;
}
interface CustomRole { _id: string; roleName: string; baseRole: string | null; holders: number }
interface CleanupState { coreRolesOnly: boolean; people: Person[]; roles: CustomRole[] }
interface Outcome { name: string; ok: boolean; message?: string }

const LABELS: Record<string, string> = { org_admin: "Admin", teacher: "Teacher", student: "Student", manager: "Manager", employee: "Employee", member: "Member" };
const label = (role: string) => LABELS[role] || role;
// Students join through Admissions, so staff move to Admin or Teacher; a student stays a student.
const choicesFor = (p: Person) => (p.role === "student" ? ["student"] : ["org_admin", "teacher"]);
const KEY = ["/api/roles/cleanup"];

// Moves everyone outside Admin, Teacher and Student to a role the admin picks, removes custom roles
// nobody holds, then limits new assignments to the three roles. Each move is the normal member
// update, so it is checked and logged with the old role.
export function RoleCleanupCard() {
  const api = useMcqApi();
  const { toast } = useToast();
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [reviewing, setReviewing] = useState(false);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const { data } = useQuery({ queryKey: KEY, queryFn: () => api.get<CleanupState>("/api/roles/cleanup") });

  const people = data?.people || [];
  const choiceOf = (p: Person) => picked[p._id] || (choicesFor(p).length === 1 ? choicesFor(p)[0] : "");
  const ready = people.filter((p) => choiceOf(p));
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: KEY });
    queryClient.invalidateQueries({ queryKey: ["/api/roles"] });
  };

  const migrate = useMutation({
    mutationFn: async () => {
      const results: Outcome[] = [];
      for (const p of ready) {
        try {
          await api.put(`/api/users/${p._id}`, { role: choiceOf(p), roleId: null, roleIds: [], extraRoles: [] });
          results.push({ name: p.name, ok: true });
        } catch (err) {
          results.push({ name: p.name, ok: false, message: (err as Error).message });
        }
      }
      return results;
    },
    onSuccess: (results) => {
      setOutcomes(results);
      setPicked({});
      refresh();
      const failed = results.filter((r) => !r.ok).length;
      toast({ title: failed ? `${results.length - failed} moved, ${failed} not moved` : `${results.length} moved`, variant: failed ? "destructive" : undefined });
    },
    onSettled: () => setReviewing(false),
  });

  const removeRole = useMutation({
    mutationFn: (role: CustomRole) => api.delete(`/api/roles/${role._id}`),
    onSuccess: () => { refresh(); toast({ title: "Role deleted" }); },
    onError: (err: Error) => toast({ title: "Not deleted", description: err.message, variant: "destructive" }),
  });

  const lock = useMutation({
    mutationFn: (on: boolean) => api.put<{ coreRolesOnly: boolean }>("/api/roles/cleanup/lock", { on }),
    onSuccess: (res) => { refresh(); toast({ title: res.coreRolesOnly ? "Only Admin, Teacher and Student can be assigned now" : "All roles can be assigned again" }); },
    onError: (err: Error) => toast({ title: "Not changed", description: err.message, variant: "destructive" }),
  });

  if (!data) return null;
  return (
    <Card className="m-6 mb-0" data-testid="card-role-cleanup">
      <CardHeader>
        <CardTitle>Role Cleanup</CardTitle>
        <CardDescription>
          Keep only Admin, Teacher and Student. Choose a new role for each person below; accounts, attendance and history are kept.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {people.length > 0 ? (
          <div className="space-y-3">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Person</TableHead>
                    <TableHead>Current role</TableHead>
                    <TableHead>New role</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {people.map((p) => (
                    <TableRow key={p._id} data-testid={`row-cleanup-${p.username}`}>
                      <TableCell>
                        <p className="font-medium">{p.name}</p>
                        <p className="text-xs text-muted-foreground">{p.username}{p.isActive ? "" : " · inactive"}</p>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          <Badge variant="secondary">{label(p.role)}</Badge>
                          {p.extraRoles.map((r) => <Badge key={r} variant="outline">also {label(r)}</Badge>)}
                          {p.customRoles.map((r) => <Badge key={r} variant="outline">{r}</Badge>)}
                        </div>
                      </TableCell>
                      <TableCell className="min-w-[10rem]">
                        <Select value={choiceOf(p)} onValueChange={(v) => setPicked((s) => ({ ...s, [p._id]: v }))}>
                          <SelectTrigger aria-label={`New role for ${p.name}`} data-testid={`select-cleanup-${p.username}`}><SelectValue placeholder="Choose" /></SelectTrigger>
                          <SelectContent>{choicesFor(p).map((r) => <SelectItem key={r} value={r}>{label(r)}</SelectItem>)}</SelectContent>
                        </Select>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Button disabled={!ready.length || migrate.isPending} onClick={() => setReviewing(true)} data-testid="button-cleanup-review">
              Review {ready.length} change{ready.length === 1 ? "" : "s"}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground" data-testid="text-cleanup-done">Everyone is an Admin, Teacher or Student.</p>
        )}

        {outcomes.some((o) => !o.ok) && (
          <ul className="text-sm text-destructive space-y-1" data-testid="list-cleanup-failed">
            {outcomes.filter((o) => !o.ok).map((o) => <li key={o.name}>{o.name}: {o.message}</li>)}
          </ul>
        )}

        {data.roles.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium">Custom roles</p>
            <ul className="divide-y rounded-md border">
              {data.roles.map((r) => (
                <li key={r._id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <span>{r.roleName} <span className="text-muted-foreground">· {r.holders} {r.holders === 1 ? "person" : "people"}</span></span>
                  {r.holders > 0 ? (
                    <span className="text-xs text-muted-foreground">Move its holders first</span>
                  ) : (
                    <ConfirmDeleteButton
                      title={`Delete the ${r.roleName} role?`}
                      description="Nobody holds it. Its permissions are kept in the activity log."
                      disabled={removeRole.isPending}
                      onConfirm={() => removeRole.mutate(r)}
                      testId={`button-cleanup-delete-${r._id}`}
                    />
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="text-sm text-muted-foreground">
            {data.coreRolesOnly ? "New accounts and role changes are limited to Admin, Teacher and Student." : "Other roles can still be assigned."}
          </p>
          <Button
            variant={data.coreRolesOnly ? "outline" : "default"}
            disabled={lock.isPending || (!data.coreRolesOnly && people.length > 0)}
            onClick={() => lock.mutate(!data.coreRolesOnly)}
            data-testid="button-cleanup-lock"
          >
            {data.coreRolesOnly ? "Allow other roles again" : "Limit to Admin, Teacher and Student"}
          </Button>
        </div>
      </CardContent>

      <AlertDialog open={reviewing} onOpenChange={(open) => !migrate.isPending && setReviewing(open)}>
        <AlertDialogContent className="max-h-[85vh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>Change {ready.length} role{ready.length === 1 ? "" : "s"}?</AlertDialogTitle>
            <AlertDialogDescription>
              Their permissions reset to the new role's defaults and custom roles are removed from them. Each change is logged with the old role.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="text-sm space-y-1" data-testid="list-cleanup-review">
            {ready.map((p) => (
              <li key={p._id}>
                <span className="font-medium">{p.name}</span>: {[label(p.role), ...p.customRoles].join(", ")} → {label(choiceOf(p))}
              </li>
            ))}
          </ul>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={migrate.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={migrate.isPending} onClick={(e) => { e.preventDefault(); migrate.mutate(); }} data-testid="button-cleanup-confirm">
              {migrate.isPending ? "Changing…" : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
