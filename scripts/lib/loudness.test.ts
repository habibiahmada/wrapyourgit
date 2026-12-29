import { describe, expect, test } from "bun:test";
import { integratedLoudness, limit } from "./loudness";

const FS = 44_100;
const sine = (hz: number, seconds: number, amplitude: number) =>
  Float32Array.from(
    { length: Math.round(seconds * FS) },
    (_, i) => amplitude * Math.sin((2 * Math.PI * hz * i) / FS),
  );
const peakOf = (channels: Float32Array[]) =>
  Math.max(...channels.map((c) => c.reduce((m, s) => Math.max(m, Math.abs(s)), 0)));

describe("loudness (ITU-R BS.1770)", () => {
  test("a 1 kHz sine at -20 dBFS in both channels measures -20 LUFS", () => {
    const tone = sine(1000, 5, 0.1);
    expect(integratedLoudness([tone, tone], FS)).toBeCloseTo(-20, 1);
  });

  test("the same sine in one channel is 3 dB quieter", () => {
    const tone = sine(1000, 5, 0.1);
    expect(integratedLoudness([tone, new Float32Array(tone.length)], FS)).toBeCloseTo(-23.01, 1);
  });

  test("silence is gated out: a tone with as much silence after it measures as the tone", () => {
    const tone = sine(1000, 5, 0.1);
    const padded = new Float32Array(tone.length * 2);
    padded.set(tone);
    // Within a few tenths: the blocks across the tone's end hold some of the silence.
    expect(Math.abs(integratedLoudness([padded, padded], FS) + 20)).toBeLessThan(0.3);
  });

  test("bass counts for less than the mids, as the K-weighting says", () => {
    const low = sine(40, 5, 0.1);
    expect(integratedLoudness([low, low], FS)).toBeLessThan(-20.5);
  });
});

describe("limit", () => {
  test("no sample ends up over the ceiling", () => {
    const loud = sine(220, 2, 1.8);
    const out = limit([loud, loud], 10 ** (-1.5 / 20), FS);
    expect(peakOf(out)).toBeLessThanOrEqual(10 ** (-1.5 / 20) + 1e-6);
  });

  test("audio under the ceiling passes untouched", () => {
    const soft = sine(220, 1, 0.3);
    const [out] = limit([soft, soft], 0.8, FS);
    for (let i = 0; i < soft.length; i += 97) expect(out?.[i]).toBeCloseTo(soft[i] ?? 0, 6);
  });

  test("one loud spike lowers only the audio round it, then the gain comes back", () => {
    const soft = sine(220, 2, 0.3);
    soft[FS / 2] = 1.5;
    const [out] = limit([soft, soft], 0.8, FS);
    // Well before and well after the spike the signal is as it was.
    expect(out?.[FS / 4]).toBeCloseTo(soft[FS / 4] ?? 0, 4);
    expect(out?.[FS + FS / 2]).toBeCloseTo(soft[FS + FS / 2] ?? 0, 3);
    expect(Math.abs(out?.[FS / 2] ?? 1)).toBeLessThanOrEqual(0.8 + 1e-6);
  });
});
