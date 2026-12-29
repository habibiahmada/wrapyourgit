/**
 * Loudness and peak control for the soundtrack script (scripts/prepare-world-track.ts).
 *
 * `integratedLoudness` is ITU-R BS.1770-4: K-weighting (a high shelf and a high-pass, designed as
 * libebur128 does from its analog prototype, so they hold at any sample rate), mean square
 * in 400 ms blocks overlapping by 75 %, an absolute gate at -70 LUFS and a relative gate 10 LU
 * under the loudness of what is left. Left and right count with a weight of 1.
 */

type Coefficients = { b: [number, number, number]; a: [number, number, number] };

function highShelf(fs: number): Coefficients {
  const hz = 1681.974450955533;
  const gain = 3.999843853973347;
  const q = 0.7071752369554196;
  const K = Math.tan((Math.PI * hz) / fs);
  const vh = 10 ** (gain / 20);
  const vb = vh ** 0.4996667741545416;
  const a0 = 1 + K / q + K * K;
  return {
    b: [
      (vh + (vb * K) / q + K * K) / a0,
      (2 * (K * K - vh)) / a0,
      (vh - (vb * K) / q + K * K) / a0,
    ],
    a: [1, (2 * (K * K - 1)) / a0, (1 - K / q + K * K) / a0],
  };
}

function highPass(fs: number): Coefficients {
  const hz = 38.13547087602444;
  const q = 0.5003270373238773;
  const K = Math.tan((Math.PI * hz) / fs);
  const a0 = 1 + K / q + K * K;
  return { b: [1, -2, 1], a: [1, (2 * (K * K - 1)) / a0, (1 - K / q + K * K) / a0] };
}

function filter(x: Float32Array, { b, a }: Coefficients): Float64Array {
  const y = new Float64Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const x0 = x[i] ?? 0;
    const y0 = (b[0] * x0 + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2) / a[0];
    y[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return y;
}

/** Integrated loudness in LUFS of `channels` (left and right) at `fs` samples a second. */
export function integratedLoudness(channels: Float32Array[], fs: number): number {
  const weighted = channels.map((x) => {
    const shelved = filter(x, highShelf(fs));
    return filter(Float32Array.from(shelved), highPass(fs));
  });
  const block = Math.round(0.4 * fs);
  const hop = Math.round(0.1 * fs);
  const length = Math.min(...weighted.map((w) => w.length));
  const powers: number[] = [];
  for (let start = 0; start + block <= length; start += hop) {
    let power = 0;
    for (const w of weighted) {
      let sum = 0;
      for (let i = start; i < start + block; i++) sum += (w[i] ?? 0) ** 2;
      power += sum / block;
    }
    powers.push(power);
  }
  const lufs = (power: number) => -0.691 + 10 * Math.log10(power);
  const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;
  const loud = powers.filter((p) => lufs(p) > -70);
  if (loud.length === 0) return -Infinity;
  const relative = lufs(mean(loud)) - 10;
  return lufs(mean(loud.filter((p) => lufs(p) > relative)));
}

/**
 * A look-ahead peak limiter: no sample of any channel ends up over `ceiling` (linear). The gain
 * is the same for every channel, so the stereo image holds. It falls ahead of a peak over
 * `lookahead` seconds and climbs back over `release` seconds; audio that never comes near the
 * ceiling passes untouched.
 *
 * Why it holds: the gain wanted at each sample is the least of what the samples in the look-ahead
 * window need, it is then smoothed by a moving average of the same length, and every term of that
 * average already covers the sample, so the average is never above what the sample needs.
 */
export function limit(
  channels: Float32Array[],
  ceiling: number,
  fs: number,
  { lookahead = 0.005, release = 0.25 } = {},
): Float32Array[] {
  const length = Math.min(...channels.map((c) => c.length));
  const span = Math.max(1, Math.round(lookahead * fs));
  const need = new Float64Array(length);
  for (let i = 0; i < length; i++) {
    let peak = 0;
    for (const c of channels) peak = Math.max(peak, Math.abs(c[i] ?? 0));
    need[i] = peak > ceiling ? ceiling / peak : 1;
  }
  // The least need over the next `span` samples (a monotonic deque), with the slow climb back.
  const held = new Float64Array(length);
  const deque: number[] = [];
  let head = 0;
  const climb = 1 - Math.exp(-1 / (release * fs));
  let gain = 1;
  for (let i = 0; i < length + span - 1; i++) {
    if (i < length) {
      while (deque.length > head && (need[deque[deque.length - 1] ?? 0] ?? 1) >= (need[i] ?? 1))
        deque.pop();
      deque.push(i);
    }
    const at = i - span + 1;
    if (at < 0) continue;
    while ((deque[head] ?? Infinity) < at) head++;
    const least = need[deque[head] ?? at] ?? 1;
    gain = Math.min(least, gain + (1 - gain) * climb);
    held[at] = gain;
  }
  // A moving average over the window that ends at each sample.
  const smooth = new Float64Array(length);
  let sum = 0;
  for (let i = 0; i < length; i++) {
    sum += held[i] ?? 1;
    if (i >= span) sum -= held[i - span] ?? 1;
    const count = Math.min(i + 1, span);
    // The first samples average fewer terms; the missing ones are taken as the first held gain.
    smooth[i] = (sum + (span - count) * (held[0] ?? 1)) / span;
  }
  return channels.map((c) => {
    const out = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      const s = (c[i] ?? 0) * (smooth[i] ?? 1);
      out[i] = Math.max(-ceiling, Math.min(ceiling, s));
    }
    return out;
  });
}
