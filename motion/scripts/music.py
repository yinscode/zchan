"""Synthesizes the video's background music: an original ambient bed, so there is no licence to track.

Am9 – Fmaj7 – Cmaj7 – G6 at 96 bpm, two bars a chord: a soft pad, a sub bass, a plucked
arpeggio from 7 s and a quiet pulse from 15 s, fading out at the end. Pure Python (no numpy);
ffmpeg adds the stereo room, normalizes to -16 LUFS and encodes.

    python3 scripts/music.py 88 public/music.mp3
"""

import math
import os
import struct
import subprocess
import sys
import tempfile
import wave

SECONDS = float(sys.argv[1]) if len(sys.argv) > 1 else 88.0
OUT = sys.argv[2] if len(sys.argv) > 2 else "public/music.mp3"
SR = 22050
BEAT = 60 / 96
CHORD = 8 * BEAT  # two bars of 4/4

# MIDI notes: pad voicing, bass root.
CHORDS = [
    ([57, 60, 64, 67, 71], 45),  # Am9
    ([53, 57, 60, 64, 69], 41),  # Fmaj7
    ([48, 55, 59, 64, 67], 48),  # Cmaj7
    ([55, 59, 62, 64, 71], 43),  # G6
]

hz = lambda n: 440.0 * 2 ** ((n - 69) / 12)
N = int(SECONDS * SR)
buf = [0.0] * N
TWO_PI = 2 * math.pi


def add_tone(start, dur, freq, amp, attack, release, harmonics=((1, 1.0),)):
    """A sine voice with harmonics and a linear attack/release envelope."""
    s0, s1 = int(start * SR), min(N, int((start + dur + release) * SR))
    a, r, d = attack * SR, release * SR, dur * SR
    incs = [(TWO_PI * freq * h / SR, g) for h, g in harmonics]
    for i in range(s0, s1):
        k = i - s0
        env = min(1.0, k / a) if a else 1.0
        if k > d:
            env *= max(0.0, 1 - (k - d) / r)
        v = 0.0
        for inc, g in incs:
            v += g * math.sin(inc * k)
        buf[i] += amp * env * v


def add_pluck(start, freq, amp, tau=0.22):
    s0, s1 = int(start * SR), min(N, int((start + tau * 5) * SR))
    inc = TWO_PI * freq / SR
    for i in range(s0, s1):
        k = i - s0
        t = k / SR
        buf[i] += amp * math.exp(-t / tau) * min(1.0, k / 30) * (math.sin(inc * k) + 0.25 * math.sin(2 * inc * k))


def add_pulse(start, amp):
    """A soft low thump: a sine sweeping 90 → 45 Hz."""
    s0, s1 = int(start * SR), min(N, int((start + 0.28) * SR))
    ph = 0.0
    for i in range(s0, s1):
        t = (i - s0) / SR
        f = 45 + 45 * math.exp(-t / 0.04)
        ph += TWO_PI * f / SR
        buf[i] += amp * math.exp(-t / 0.09) * math.sin(ph)


t, c = 0.0, 0
while t < SECONDS:
    notes, root = CHORDS[c % len(CHORDS)]
    for n in notes:
        for detune in (0.998, 1.002):
            add_tone(t, CHORD, hz(n) * detune, 0.022, 1.2, 1.6, ((1, 1.0), (2, 0.18), (3, 0.05)))
    add_tone(t, CHORD, hz(root - 12), 0.07, 0.6, 1.0, ((1, 1.0), (2, 0.1)))
    # Arpeggio: eighth notes up and down the chord, an octave up, from 7 s until the end card.
    order = notes + notes[-2:0:-1]
    for j in range(16):
        at = t + j * BEAT / 2
        if 7.0 <= at < SECONDS - 6:
            add_pluck(at, hz(order[j % len(order)] + 12), 0.05 if j % 4 else 0.065)
    # Pulse on beats 1 and 3, from 15 s until the end card.
    for j in range(0, 8, 2):
        at = t + j * BEAT
        if 15.0 <= at < SECONDS - 7:
            add_pulse(at, 0.18)
    t += CHORD
    c += 1

# Fade in and out, then normalize to -3 dBFS.
fi, fo = int(1.5 * SR), int(4.0 * SR)
for i in range(fi):
    buf[i] *= i / fi
for i in range(fo):
    buf[N - 1 - i] *= i / fo
peak = max(abs(v) for v in buf) or 1.0
g = 0.707 / peak

with tempfile.TemporaryDirectory() as d:
    raw = os.path.join(d, "mono.wav")
    with wave.open(raw, "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(v * g * 32767)) for v in buf))
    # Stereo room: two short echoes, widened, resampled to 44.1 kHz.
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-i", raw, "-af",
         "aresample=44100,aecho=0.8:0.6:60|130:0.25|0.18,pan=stereo|c0=c0|c1=c0,"
         "aecho=0.9:0.7:23:0.12,extrastereo=m=1.6,loudnorm=I=-16:TP=-1.5:LRA=11,alimiter=limit=0.9",
         "-codec:a", "libmp3lame", "-q:a", "3", OUT],
        check=True,
    )
print(f"{OUT}: {SECONDS:.0f} s")
