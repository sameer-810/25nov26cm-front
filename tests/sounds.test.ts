import test from "node:test";
import assert from "node:assert/strict";

// A fake browser: Audio that records what played, and localStorage.
const played: FakeAudio[] = [];
class FakeAudio {
  src: string; volume = 1; loop = false; paused = true;
  constructor(src: string) { this.src = src; played.push(this); }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  addEventListener() {}
}
const store = new Map<string, string>();
Object.assign(globalThis, {
  Audio: FakeAudio,
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
});
const { playSound, stopSound, isPlaying, saveSoundSettings, loadSoundSettings, SOUND_CATEGORIES } = await import("../src/lib/sounds.ts");

test("each category has its own sound file", () => {
  assert.deepEqual(SOUND_CATEGORIES.map((c) => c.file), ["/sounds/notify.wav", "/sounds/reminder.wav", "/sounds/ticket.wav"]);
});

test("one sound at a time: a ticket alert loops and nothing less important interrupts it", async () => {
  assert.equal(await playSound("normal"), true);
  assert.equal(await playSound("ticket_assigned"), true);
  const ticket = played.at(-1)!;
  assert.equal(ticket.loop, true);
  assert.equal(played.at(-2)!.paused, true, "the beep was stopped, not overlapped");
  assert.equal(await playSound("normal"), false);
  assert.equal(await playSound("reminder"), false);
  assert.equal(isPlaying("ticket_assigned"), true);
  stopSound("ticket_assigned");
  assert.equal(ticket.paused, true);
});

test("a reminder replaces a beep and plays once; muted categories stay silent except when testing", async () => {
  await playSound("normal");
  assert.equal(await playSound("reminder"), true);
  assert.equal(played.at(-1)!.src, "/sounds/reminder.wav");
  assert.equal(played.at(-1)!.loop, false);
  stopSound();
  saveSoundSettings({ ...loadSoundSettings(), enabled: { normal: false, reminder: true, ticket_assigned: true }, volume: 0.5 });
  assert.equal(await playSound("normal"), false);
  assert.equal(await playSound("normal", { force: true }), true, "the Test button still plays");
  assert.equal(played.at(-1)!.volume, 0.5);
  stopSound();
});
