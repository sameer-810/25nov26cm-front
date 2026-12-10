import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Gift, Loader2, Send } from "lucide-react";
import { useMcqApi } from "@/mcq/lib/api";
import { ListState, Picker, StatusBadge } from "@/academy/components/common";
import { ReferralHistoryCard } from "@/academy/components/ReferralHistoryCard";
import { dateOf, type MyReferral, type Reward } from "@/academy/lib/referrals";

const EMPTY = { friendName: "", friendPhone: "", courseId: "", location: "", details: "" };

// The student's side of referrals: refer a friend, follow each referral's status and rewards.
export default function ReferFriendPage() {
  const api = useMcqApi();
  const { user } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState(EMPTY);
  const set = (field: keyof typeof EMPTY, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/referrals/mine"],
    queryFn: () => api.get<{ referrals: MyReferral[]; rewards: Reward[] }>("/api/referrals/mine"),
  });
  const { data: courses } = useQuery({ queryKey: ["/api/referrals/courses"], queryFn: () => api.get<{ _id: string; title: string }[]>("/api/referrals/courses") });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["/api/referrals"] });
  const submit = useMutation({
    mutationFn: () => api.post<MyReferral>("/api/referrals", { ...form, courseId: form.courseId || undefined }),
    onSuccess: (r) => {
      setForm(EMPTY);
      refresh();
      queryClient.invalidateQueries({ queryKey: ["/api/referrals/history"] });
      toast({ title: "Thank you for the referral", description: `Your referral ID is ${r.referralCode}` });
    },
    onError: (e: Error) => toast({ title: "Couldn't send the referral", description: e.message, variant: "destructive" }),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => api.post(`/api/referrals/${id}/cancel`),
    onSuccess: refresh,
    onError: (e: Error) => toast({ title: "Couldn't cancel", description: e.message, variant: "destructive" }),
  });

  const rewardsFor = (id: string) => (data?.rewards || []).filter((w) => String(w.referralId) === id);

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold flex items-center gap-2"><Gift className="w-6 h-6" />Refer a Friend</h1>
        <p className="text-muted-foreground text-sm">Know someone who wants to learn? Send their details and our team will contact them.</p>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Your friend</CardTitle></CardHeader>
        <CardContent>
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => { e.preventDefault(); submit.mutate(); }}
          >
            <div className="space-y-1">
              <Label htmlFor="ref-name">Friend's name</Label>
              <Input id="ref-name" required maxLength={120} value={form.friendName} onChange={(e) => set("friendName", e.target.value)} data-testid="input-friend-name" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ref-phone">Friend's phone</Label>
              <Input id="ref-phone" type="tel" required maxLength={40} value={form.friendPhone} onChange={(e) => set("friendPhone", e.target.value)} data-testid="input-friend-phone" />
            </div>
            <Picker label="Interested course" value={form.courseId} onChange={(v) => set("courseId", v)} options={(courses || []).map((c) => ({ value: c._id, label: c.title }))} placeholder="Choose a course" testId="select-course" />
            <div className="space-y-1">
              <Label htmlFor="ref-location">Location</Label>
              <Input id="ref-location" maxLength={200} value={form.location} onChange={(e) => set("location", e.target.value)} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="ref-details">Anything we should know</Label>
              <Textarea id="ref-details" maxLength={2000} rows={3} value={form.details} onChange={(e) => set("details", e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={submit.isPending} data-testid="button-submit-referral">
                {submit.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}Send referral
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">My referrals</h2>
        <ListState isLoading={isLoading} error={error as Error | null} isEmpty={!data?.referrals.length} emptyText="You haven't referred anyone yet." icon={Gift}>
          <div className="space-y-3">
            {data?.referrals.map((r) => (
              <Card key={r._id} data-testid={`referral-${r._id}`}>
                <CardContent className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{r.friendName}</span>
                    <span className="text-xs text-muted-foreground">{r.referralCode}</span>
                    <StatusBadge status={r.status} />
                    <span className="text-xs text-muted-foreground ml-auto">{dateOf(r.createdAt)}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {[r.course, r.location, r.assignedTo && `Handled by ${r.assignedTo}`].filter(Boolean).join(" · ") || r.friendPhone}
                  </p>
                  {rewardsFor(r._id).map((w) => (
                    <p key={w._id} className="text-sm">Reward: {w.description || w.type.replace("_", " ")} · <StatusBadge status={w.status} /></p>
                  ))}
                  {["submitted", "pending"].includes(r.status) && (
                    <Button variant="outline" size="sm" disabled={cancel.isPending} onClick={() => cancel.mutate(r._id)}>Cancel referral</Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </ListState>
      </section>

      {user?._id && <ReferralHistoryCard userId={user._id} />}
    </div>
  );
}
