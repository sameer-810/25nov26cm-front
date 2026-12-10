import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BellRing } from "lucide-react";
import { playSound, stopSound, type SoundCategory } from "@/lib/sounds";

export interface AppNotification {
  _id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  relatedId?: string;
  category?: SoundCategory;
  acknowledgedAt?: string;
  meta?: { ticketKey?: string; subject?: string; priority?: string; assignedBy?: string; assignedAt?: string; kind?: string; dueAt?: string; url?: string };
}

const RANK: Record<SoundCategory, number> = { normal: 1, reminder: 2, ticket_assigned: 3 };
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString() : "");

// The mobile app hands the page its push token (expo-app/src/notifications.ts); the page registers it
// for the signed-in person, and drops it on sign-out (lib/auth.tsx).
declare global { interface Window { __nfsPushToken?: { token: string; platform: string } } }
function usePushToken(token: string | null) {
  useEffect(() => {
    if (!token) return;
    const register = () => {
      const push = window.__nfsPushToken;
      if (!push?.token) return;
      apiFetch("/api/notifications/push-token", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(push) }).catch(() => {});
    };
    register();
    window.addEventListener("nfs-push-token", register);
    return () => window.removeEventListener("nfs-push-token", register);
  }, [token]);
}

// Plays the sound for new notifications and shows the ticket-assignment popup. A ticket alert repeats
// until the person acknowledges it here or opens the ticket (the server then acknowledges it).
export function AlertCenter({ notifications }: { notifications: AppNotification[] | undefined }) {
  const { token } = useAuth();
  const { toast } = useToast();
  const [location, navigate] = useLocation();
  const seen = useRef<Set<string> | null>(null);
  usePushToken(token);

  const pending = (notifications || []).filter((n) => n.category === "ticket_assigned" && !n.acknowledgedAt);
  const pendingKey = pending.map((n) => n._id).join();

  // New since the last poll: one sound, the most important category. The first load is history.
  useEffect(() => {
    if (!notifications) return;
    const first = seen.current === null;
    const known = seen.current || new Set<string>();
    const fresh = notifications.filter((n) => !known.has(n._id));
    notifications.forEach((n) => known.add(n._id));
    seen.current = known;
    if (first || !fresh.length) return;
    const top = fresh.reduce((a, b) => (RANK[b.category || "normal"] > RANK[a.category || "normal"] ? b : a));
    if (top.category !== "ticket_assigned") playSound(top.category || "normal");
    fresh.filter((n) => n.category === "reminder").forEach((n) => toast({
      title: n.title,
      description: `${n.meta?.subject || n.message}${n.meta?.dueAt ? ` · due ${when(n.meta.dueAt)}` : ""}`,
    }));
  }, [notifications, toast]);

  // The ticket alert rings while any assignment is unacknowledged, including after a reload.
  useEffect(() => {
    if (pendingKey) playSound("ticket_assigned");
    else stopSound("ticket_assigned");
  }, [pendingKey]);
  useEffect(() => () => stopSound("ticket_assigned"), []);

  // Opening the ticket stops the sound at once; the server marks it acknowledged on that request.
  useEffect(() => {
    const open = pending.find((n) => n.relatedId && location.startsWith(`/tickets/${n.relatedId}`));
    if (!open) return;
    stopSound("ticket_assigned");
    const t = setTimeout(() => queryClient.invalidateQueries({ queryKey: ["/api/notifications"] }), 1500);
    return () => clearTimeout(t);
  }, [location, pendingKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const acknowledge = async (ids: string[]) => {
    stopSound("ticket_assigned");
    await Promise.all(ids.map((id) => apiFetch(`/api/notifications/${id}/ack`, { method: "PUT", headers: { Authorization: `Bearer ${token}` } }).catch(() => null)));
    queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
  };

  const onTicketPage = pending.some((n) => n.relatedId && location.startsWith(`/tickets/${n.relatedId}`));
  if (!pending.length || onTicketPage) return null;
  return (
    <Dialog open onOpenChange={(open) => { if (!open) acknowledge(pending.map((n) => n._id)); }}>
      <DialogContent className="max-w-md" data-testid="dialog-ticket-alert" aria-live="assertive">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive"><BellRing className="w-5 h-5 animate-pulse" />New ticket assigned to you</DialogTitle>
          <DialogDescription>Acknowledge it or open the ticket to stop the alert.</DialogDescription>
        </DialogHeader>
        <ul className="space-y-3">
          {pending.map((n) => (
            <li key={n._id} className="rounded-md border p-3 space-y-1 text-sm">
              <p className="font-semibold">{n.meta?.ticketKey} · {n.meta?.subject || n.message}</p>
              <p className="text-muted-foreground">
                Priority <span className="font-medium capitalize text-foreground">{n.meta?.priority || "—"}</span>
                {n.meta?.assignedBy && <> · assigned by {n.meta.assignedBy}</>} · {when(n.meta?.assignedAt || n.createdAt)}
              </p>
              <div className="flex gap-2 pt-1">
                <Button size="sm" onClick={() => { stopSound("ticket_assigned"); navigate(`/tickets/${n.relatedId}`); }} data-testid={`button-open-alert-${n._id}`}>Open ticket</Button>
                <Button size="sm" variant="outline" onClick={() => acknowledge([n._id])} data-testid={`button-ack-${n._id}`}>Acknowledge</Button>
              </div>
            </li>
          ))}
        </ul>
        {pending.length > 1 && <Button variant="destructive" onClick={() => acknowledge(pending.map((n) => n._id))}>Stop alert · acknowledge all</Button>}
      </DialogContent>
    </Dialog>
  );
}
