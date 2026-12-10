# Synthesises the three alert sounds: plain tones, no third-party audio.
import math, struct, sys, wave, os
RATE = 16000
def tone(freq, secs, amp=0.9):
    n = int(RATE * secs)
    fade = int(RATE * 0.01)
    out = []
    for i in range(n):
        env = min(1, i / fade, (n - i) / fade)
        # square-ish wave (fundamental + odd harmonics) is louder and cuts through noise
        t = i / RATE
        v = math.sin(2*math.pi*freq*t) + 0.3*math.sin(6*math.pi*freq*t) + 0.15*math.sin(10*math.pi*freq*t)
        out.append(amp * env * v / 1.45)
    return out
def silence(secs): return [0.0] * int(RATE * secs)
def write(path, samples):
    with wave.open(path, "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(RATE)
        f.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, s)) * 32767)) for s in samples))
def fit(samples, secs):
    n = int(RATE * secs); return (samples + silence(secs))[:n]
# Normal: two rising beeps, repeated, 2 s.
normal = []
while len(normal) < RATE * 2: normal += tone(880, 0.18) + silence(0.07) + tone(1320, 0.25) + silence(0.5)
# Reminder: three-note descending chime, repeated, 5 s.
reminder = []
while len(reminder) < RATE * 5: reminder += tone(1047, 0.22) + silence(0.05) + tone(784, 0.22) + silence(0.05) + tone(523, 0.35) + silence(0.35)
# Ticket: fast alternating high-low alarm, 15 s.
ticket = []
while len(ticket) < RATE * 15: ticket += tone(1600, 0.12) + tone(1000, 0.12) + tone(1600, 0.12) + tone(1000, 0.12) + silence(0.2)
for d in sys.argv[1:]:
    write(os.path.join(d, "notify.wav"), fit(normal, 2))
    write(os.path.join(d, "reminder.wav"), fit(reminder, 5))
    write(os.path.join(d, "ticket.wav"), fit(ticket, 15))
