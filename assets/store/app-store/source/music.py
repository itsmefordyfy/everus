#!/usr/bin/env python3
"""
Writes the App Preview's background music, an original piece made here from code (no samples, no licence to clear):
a soft F – Dm – B♭ – C progression at 80 bpm, played twice, then F held. A warm pad, an electric-piano arpeggio, a
round bass and, the second time round, a small bell melody, with a synthetic hall reverb, a fade-in and a long fade-out.

    python3 assets/store/app-store/source/music.py [seconds]   # default 27; writes audio/preview-music.wav

Needs numpy. Stereo, 48 kHz, 16-bit WAV; preview.py trims it to the video and encodes it as AAC.
"""
import sys
import wave
from pathlib import Path

import numpy as np

RATE = 48_000
BPM = 80
BEAT = 60 / BPM
BAR = 4 * BEAT
OUT = Path(__file__).resolve().parent / 'audio' / 'preview-music.wav'
rng = np.random.default_rng(14)


def hz(midi: float) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


def envelope(n: int, attack: float, decay: float | None = None, release: float = 0.05) -> np.ndarray:
    t = np.arange(n) / RATE
    env = np.minimum(1.0, t / max(attack, 1e-4))
    if decay is not None:
        env *= np.exp(-t / decay)
    tail = int(release * RATE)
    if tail and n > tail:
        env[-tail:] *= np.linspace(1, 0, tail)
    return env


def keys(midi: float, seconds: float, velocity: float) -> np.ndarray:
    """An electric-piano-like note: a sine with a little 2nd and bell-like partials, quick attack, gentle decay."""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    f = hz(midi)
    tone = np.sin(2 * np.pi * f * t) + 0.22 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.6) + 0.08 * np.sin(2 * np.pi * 3.98 * f * t) * np.exp(-t / 0.25)
    return velocity * tone * envelope(n, 0.006, decay=1.1, release=0.2)


def pad(midis: list[int], seconds: float) -> np.ndarray:
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    for m in midis:
        for detune in (-0.06, 0.06):
            f = hz(m + detune)
            out += np.sin(2 * np.pi * f * t) + 0.18 * np.sin(2 * np.pi * 2 * f * t) + 0.05 * np.sin(2 * np.pi * 3 * f * t)
    wobble = 1 + 0.08 * np.sin(2 * np.pi * 0.25 * t)
    env = np.minimum(1, t / 0.9) * np.minimum(1, (seconds - t) / 0.9).clip(0, 1)
    return out * wobble * env / (2 * len(midis))


def bass(midi: int, seconds: float) -> np.ndarray:
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    f = hz(midi)
    return (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)) * envelope(n, 0.02, decay=2.2, release=0.3)


def bell(midi: int, seconds: float, velocity: float) -> np.ndarray:
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    f = hz(midi)
    tone = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t / 0.4) + 0.12 * np.sin(2 * np.pi * 5.4 * f * t) * np.exp(-t / 0.15)
    return velocity * tone * envelope(n, 0.004, decay=1.4, release=0.3)


def place(track: np.ndarray, sound: np.ndarray, at: float) -> None:
    start = int(at * RATE)
    end = min(len(track), start + len(sound))
    if start < end:
        track[start:end] += sound[: end - start]


def reverb(dry: np.ndarray, seconds: float, seed: int) -> np.ndarray:
    """Convolution with decaying, gently low-passed noise: a soft hall."""
    n = int(seconds * RATE)
    noise = np.random.default_rng(seed).standard_normal(n)
    noise = np.convolve(noise, np.ones(8) / 8, mode='same')
    impulse = noise * np.exp(-np.arange(n) / RATE / (seconds / 5))
    impulse[: int(0.012 * RATE)] = 0  # a short pre-delay
    size = 1 << int(np.ceil(np.log2(len(dry) + n)))
    wet = np.fft.irfft(np.fft.rfft(dry, size) * np.fft.rfft(impulse, size), size)[: len(dry)]
    return wet / (np.max(np.abs(wet)) + 1e-9)


def make(total: float) -> Path:
    n = int((total + 3) * RATE)
    keys_l, keys_r, pad_t, bass_t, bell_t = (np.zeros(n) for _ in range(5))

    # F, Dm, B♭, C (F major), voiced around middle C, twice; then F to close.
    chords = [
        (53, [65, 69, 72], [60, 65, 69, 72, 77, 72, 69, 65]),
        (50, [62, 65, 69], [57, 62, 65, 69, 74, 69, 65, 62]),
        (46, [62, 65, 70], [58, 62, 65, 70, 74, 70, 65, 62]),
        (48, [64, 67, 72], [60, 64, 67, 72, 76, 72, 67, 64]),
    ]
    # The bell melody for the second time round, one or two notes a bar (beat, midi).
    melody = [[(0, 81), (2, 79)], [(0, 77), (2.5, 76)], [(0, 74), (2, 77)], [(0, 79), (3, 76)]]
    bar_start = 0.0
    for round_index in range(2):
        for chord_index, (root, voicing, arpeggio) in enumerate(chords):
            place(pad_t, pad(voicing, BAR + 0.6), bar_start)
            place(bass_t, bass(root - 12, BAR), bar_start)
            for step, note in enumerate(arpeggio):
                at = bar_start + step * BEAT / 2 + rng.normal(0, 0.006)
                velocity = (0.55 if step % 2 == 0 else 0.4) * (0.85 + 0.15 * rng.random())
                sound = keys(note, 1.8, velocity)
                pan = 0.5 + 0.35 * np.sin(step * 0.9)
                place(keys_l, sound * (1 - pan) * 2, at)
                place(keys_r, sound * pan * 2, at)
            if round_index == 1:
                for beat, note in melody[chord_index]:
                    place(bell_t, bell(note, 2.2, 0.5), bar_start + beat * BEAT)
            bar_start += BAR
    # Close on F: a held pad, bass and a last spread chord.
    place(pad_t, pad([65, 69, 72, 77], 4.5), bar_start)
    place(bass_t, bass(41, 4.0), bar_start)
    for i, note in enumerate([60, 65, 69, 72, 77]):
        place(keys_l, keys(note, 3.0, 0.4), bar_start + i * 0.09)
        place(keys_r, keys(note, 3.0, 0.4), bar_start + i * 0.09)
    place(bell_t, bell(84, 3.0, 0.35), bar_start + 0.5)

    left = 0.55 * keys_l + 0.32 * pad_t + 0.5 * bass_t + 0.36 * bell_t
    right = 0.55 * keys_r + 0.32 * pad_t + 0.5 * bass_t + 0.36 * bell_t
    level = max(np.max(np.abs(left)), np.max(np.abs(right)))
    left, right = left / level, right / level
    wet_l, wet_r = reverb(left, 2.6, 1), reverb(right, 2.6, 2)
    left = 0.78 * left + 0.32 * wet_l
    right = 0.78 * right + 0.32 * wet_r

    # Trim to length, fade in and out, peak at -3 dBFS.
    m = int(total * RATE)
    left, right = left[:m], right[:m]
    fade_in, fade_out = int(0.6 * RATE), int(2.8 * RATE)
    for ch in (left, right):
        ch[:fade_in] *= np.linspace(0, 1, fade_in)
        ch[-fade_out:] *= np.linspace(1, 0, fade_out) ** 1.5
    peak = max(np.max(np.abs(left)), np.max(np.abs(right)))
    gain = 10 ** (-3 / 20) / peak
    stereo = np.stack([left * gain, right * gain], axis=1)
    pcm = (np.clip(stereo, -1, 1) * 32767).astype('<i2')

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT), 'wb') as file:
        file.setnchannels(2)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes(pcm.tobytes())
    rms = float(np.sqrt(np.mean((stereo) ** 2)))
    print(f'{OUT.name}  {total:.2f} s, peak -3.0 dBFS, RMS {20 * np.log10(rms):.1f} dBFS')
    return OUT


if __name__ == '__main__':
    make(float(sys.argv[1]) if len(sys.argv) > 1 else 27.0)
