import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Volume2 } from "lucide-react";
import { SOUND_CATEGORIES, loadSoundSettings, playSound, saveSoundSettings, stopSound, type SoundSettings } from "@/lib/sounds";

// Alert sounds on this device: on/off per category, volume, and a test button for each.
export default function SoundSettingsCard() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<SoundSettings>(loadSoundSettings);
  const update = (next: SoundSettings) => { setSettings(next); saveSoundSettings(next); };

  const test = async (key: (typeof SOUND_CATEGORIES)[number]["key"]) => {
    if (!(await playSound(key, { force: true }))) toast({ title: "The sound didn't play", description: "Check the device volume, and that this site may play sound.", variant: "destructive" });
    if (key === "ticket_assigned") setTimeout(() => stopSound("ticket_assigned"), 15000);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2"><Volume2 className="w-5 h-5" />Alert sounds</CardTitle>
        <CardDescription>For this device. In the mobile app, sounds while the app is closed follow the phone's notification settings.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {SOUND_CATEGORIES.map((c) => (
          <div key={c.key} className="flex flex-wrap items-center gap-3">
            <Switch
              id={`sound-${c.key}`}
              checked={settings.enabled[c.key]}
              onCheckedChange={(on) => update({ ...settings, enabled: { ...settings.enabled, [c.key]: on } })}
              data-testid={`switch-sound-${c.key}`}
            />
            <Label htmlFor={`sound-${c.key}`} className="flex-1 min-w-40">{c.label} <span className="text-muted-foreground font-normal">· {c.seconds}</span></Label>
            <Button size="sm" variant="outline" onClick={() => test(c.key)} data-testid={`button-test-sound-${c.key}`}>Test</Button>
          </div>
        ))}
        <div className="flex items-center gap-3">
          <Label htmlFor="sound-volume" className="min-w-16">Volume</Label>
          <input
            id="sound-volume"
            type="range"
            min={0}
            max={1}
            step={0.1}
            value={settings.volume}
            onChange={(e) => update({ ...settings, volume: Number(e.target.value) })}
            className="flex-1 accent-primary"
          />
          <Button size="sm" variant="ghost" onClick={() => stopSound()}>Stop</Button>
        </div>
      </CardContent>
    </Card>
  );
}
