import { FormEvent, useState } from "react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

// This route deliberately has no auth context: the API resolves the organization
// from its configured public domain and returns only the safe ticket reference.
export default function RaiseTicketPage() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = event.currentTarget; // gone after the first await
    try {
      const data = new FormData(form);
      const response = await apiFetch("/api/public/tickets", { method: "POST", body: data });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || "We could not create your ticket.");
      setResult(body.ticketKey);
      form.reset();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen bg-muted/30 p-4 sm:p-8 flex justify-center">
    <Card className="w-full max-w-2xl h-fit">
      <CardHeader><CardTitle>Raise a support ticket</CardTitle><CardDescription>Tell us what happened and our support team will respond by email.</CardDescription></CardHeader>
      <CardContent>
        {result ? <div className="rounded-md border border-green-600/30 bg-green-500/10 p-4 text-sm" data-testid="text-ticket-created">Your ticket reference is <strong>{result}</strong>. Keep this for your records.</div> : <form className="space-y-4" onSubmit={submit}>
          <div className="grid sm:grid-cols-2 gap-4"><div><Label htmlFor="public-name">Full name</Label><Input id="public-name" name="name" required maxLength={120} /></div><div><Label htmlFor="public-email">Email address</Label><Input id="public-email" name="email" type="email" required maxLength={254} /></div></div>
          <div><Label htmlFor="public-phone">Phone number <span className="text-muted-foreground">(optional)</span></Label><Input id="public-phone" name="phone" maxLength={40} /></div>
          <div><Label htmlFor="public-subject">Ticket subject</Label><Input id="public-subject" name="subject" required maxLength={200} /></div>
          <div><Label htmlFor="public-description">Issue description</Label><Textarea id="public-description" name="description" required maxLength={20000} rows={7} /></div>
          <div><Label htmlFor="public-files">Attachments <span className="text-muted-foreground">(optional: PDF, PNG, JPG; max 5 MB each)</span></Label><Input id="public-files" name="files" type="file" accept=".pdf,.png,.jpg,.jpeg" multiple /></div>
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
          <Button disabled={busy} type="submit" data-testid="button-submit-public-ticket">{busy ? "Submitting…" : "Submit ticket"}</Button>
        </form>}
      </CardContent>
    </Card>
  </main>;
}
