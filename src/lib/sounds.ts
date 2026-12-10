// Alert sounds for the three notification categories. Settings are per device (localStorage), so a
// phone and a desktop can differ. Only one sound plays at a time: a more important one replaces a
// less important one, and a less important one never interrupts it.
export type SoundCategory = "normal" | "reminder" | "ticket_assigned";

export const SOUND_CATEGORIES: { key: SoundCategory; label: string; file: string; seconds: string }[] = [
  { key: "normal", label: "Notifications", file: "/sounds/notify.wav", seconds: "2 seconds" },
  { key: "reminder", label: "Lead and fee reminders", file: "/sounds/reminder.wav", seconds: "5 seconds" },
  { key: "ticket_assigned", label: "New ticket assigned to me", file: "/sounds/ticket.wav", seconds: "repeats until acknowledged" },
];

const RANK: Record<SoundCategory, number> = { normal: 1, reminder: 2, ticket_assigned: 3 };
// ponytail: the ticket alert loops until acknowledged but gives up after 5 minutes, so a forgotten tab can't ring all day.
const TICKET_MAX_MS = 5 * 60 * 1000;

export interface SoundSettings { enabled: Record<SoundCategory, boolean>; volume: number }
const KEY = "alertSounds";
const DEFAULTS: SoundSettings = { enabled: { normal: true, reminder: true, ticket_assigned: true }, volume: 1 };

export function loadSoundSettings(): SoundSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    return saved ? { enabled: { ...DEFAULTS.enabled, ...saved.enabled }, volume: Number.isFinite(saved.volume) ? Math.min(1, Math.max(0, saved.volume)) : 1 } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}
export const saveSoundSettings = (settings: SoundSettings) => localStorage.setItem(KEY, JSON.stringify(settings));

let current: { audio: HTMLAudioElement; category: SoundCategory; timer?: ReturnType<typeof setTimeout> } | null = null;

export function stopSound(category?: SoundCategory) {
  if (!current || (category && current.category !== category)) return;
  current.audio.pause();
  if (current.timer) clearTimeout(current.timer);
  current = null;
}

// Plays the category's sound. Returns false when it was muted, outranked or blocked by the browser
// (browsers allow sound only after the person has interacted with the page once).
export async function playSound(category: SoundCategory, { force = false } = {}): Promise<boolean> {
  const settings = loadSoundSettings();
  if (!force && !settings.enabled[category]) return false;
  if (current && RANK[current.category] > RANK[category] && !current.audio.paused) return false;
  stopSound();
  const spec = SOUND_CATEGORIES.find((c) => c.key === category)!;
  const audio = new Audio(spec.file);
  audio.volume = settings.volume;
  audio.loop = category === "ticket_assigned";
  current = { audio, category };
  if (audio.loop) current.timer = setTimeout(() => stopSound("ticket_assigned"), TICKET_MAX_MS);
  audio.addEventListener("ended", () => { if (current?.audio === audio) current = null; });
  try {
    await audio.play();
    return true;
  } catch {
    if (current?.audio === audio) current = null;
    return false;
  }
}

export const isPlaying = (category: SoundCategory) => !!current && current.category === category && !current.audio.paused;
