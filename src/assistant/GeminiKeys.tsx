// The organization's three Gemini keys: priority order, which one answers now, and what went wrong.
import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useMcqApi } from "@/mcq/lib/api";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Eye, EyeOff } from "lucide-react";
import { formatDateTime } from "@/lib/utils";

export interface KeySlot {
  slot: number; saved: boolean; hint: string; active: boolean; status: "empty" | "ready" | "cooling" | "rejected";
  lastUsedAt: string | null; lastError: string; lastErrorAt: string | null;
  lastTest: { ok: boolean; at: string; message: string } | null;
}

const NAMES = ["Primary", "Secondary", "Tertiary"];
const STATUS = {
  empty: "Not set", ready: "Ready", cooling: "Resting after an error", rejected: "Rejected by Google",
};

function KeyRow<T extends { keys: KeySlot[] }>({ k, url, onSaved }: { k: KeySlot; url: string; onSaved: (setup: T) => void }) {
  const api = useMcqApi();
  const { toast } = useToast();
  const [apiKey, setApiKey] = useState("");
  const [show, setShow] = useState(false);
  const failed = (err: Error) => { toast({ title: `Key ${k.slot}`, description: err.message, variant: "destructive" }); queryClient.invalidateQueries({ queryKey: [url] }); };
  const save = useMutation({
    mutationFn: () => api.put<T>(`${url}/key`, { slot: k.slot, apiKey }),
    onSuccess: (next) => { onSaved(next); setApiKey(""); setShow(false); toast({ title: `Key ${k.slot} saved` }); },
    onError: failed,
  });
  const test = useMutation({
    mutationFn: () => api.post<{ message: string; setup: T }>(`${url}/test`, { slot: k.slot }),
    onSuccess: (res) => { onSaved(res.setup); toast({ title: "Connection works", description: res.message }); },
    onError: failed,
  });
  const remove = useMutation({
    mutationFn: () => api.delete<T>(`${url}/key?slot=${k.slot}`),
    onSuccess: (next) => { onSaved(next); toast({ title: `Key ${k.slot} removed` }); },
    onError: failed,
  });
  const good = k.status === "ready";

  return (
    <fieldset className="rounded-md border p-3 space-y-2" data-testid={`gemini-key-${k.slot}`}>
      <legend className="sr-only">API Key {k.slot}</legend>
      <div className="flex items-center gap-2 flex-wrap text-sm">
        <span className="font-medium">API Key {k.slot} · {NAMES[k.slot - 1]}</span>
        {k.saved && <span className="text-muted-foreground">••••{k.hint}</span>}
        <Badge variant="outline" className={good ? "border-green-600/50 text-green-700 dark:text-green-400" : k.status === "empty" ? "text-muted-foreground" : "border-destructive/50 text-destructive"} data-testid={`status-key-${k.slot}`}>{STATUS[k.status]}</Badge>
        {k.active && <Badge data-testid={`active-key-${k.slot}`}>In use now</Badge>}
      </div>
      {k.saved && (
        <div className="text-xs text-muted-foreground space-y-0.5">
          <p>Last answered: {k.lastUsedAt ? formatDateTime(k.lastUsedAt) : "not yet"}</p>
          {k.lastTest && <p className={k.lastTest.ok ? "" : "text-destructive"}>Last test {k.lastTest.ok ? "passed" : "failed"} {formatDateTime(k.lastTest.at)}{k.lastTest.ok ? "" : `: ${k.lastTest.message}`}</p>}
          {k.lastError && k.lastErrorAt && <p className="text-destructive">Last error {formatDateTime(k.lastErrorAt)}: {k.lastError}</p>}
        </div>
      )}
      <form className="flex flex-col sm:flex-row gap-2" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
        <div className="relative flex-1">
          <Label htmlFor={`gemini-key-input-${k.slot}`} className="sr-only">Gemini API key {k.slot}</Label>
          <Input id={`gemini-key-input-${k.slot}`} type={show ? "text" : "password"} autoComplete="off" spellCheck={false} className="pr-10"
            placeholder={k.saved ? "Paste a new key to replace it" : "Paste a Gemini API key"} value={apiKey} onChange={(e) => setApiKey(e.target.value)} data-testid={`input-gemini-key-${k.slot}`} />
          <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={show ? "Hide key" : "Show key"}>
            {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        <Button type="submit" disabled={!apiKey.trim() || save.isPending} data-testid={`button-save-key-${k.slot}`}>{save.isPending ? "Checking..." : k.saved ? "Replace" : "Save"}</Button>
        {k.saved && (
          <>
            <Button type="button" variant="outline" disabled={test.isPending} onClick={() => test.mutate()} data-testid={`button-test-key-${k.slot}`}>{test.isPending ? "Testing..." : "Test"}</Button>
            <Button type="button" variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate()} data-testid={`button-remove-key-${k.slot}`}>Remove</Button>
          </>
        )}
      </form>
    </fieldset>
  );
}

export function GeminiKeys<T extends { keys: KeySlot[]; failover: boolean }>({ setup, url, onSaved, onFailover }: {
  setup: T; url: string; onSaved: (setup: T) => void; onFailover: (on: boolean) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3 rounded-md border p-3">
        <label htmlFor="assistant-failover" className="text-sm">
          <span className="font-medium">Automatic fallback</span>
          <span className="block text-xs text-muted-foreground">If a key can't answer, the next one is tried: 1, then 2, then 3. Off: only the first saved key is used.</span>
        </label>
        <Switch id="assistant-failover" checked={setup.failover} onCheckedChange={onFailover} data-testid="switch-assistant-failover" />
      </div>
      {setup.keys.map((k) => <KeyRow<T> key={k.slot} k={k} url={url} onSaved={onSaved} />)}
    </div>
  );
}
