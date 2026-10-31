/** Original 120-BPM electronic score and synchronized transition design.
 * Every sound is synthesized here; no music or audio from the reference is used. */
import { writeFile } from 'node:fs/promises';

export async function createSoundtrack(path, duration = 30) {
  const sr = 48000, length = Math.ceil(duration * sr), tau = Math.PI * 2;
  const left = new Float64Array(length), right = new Float64Array(length);
  const hz = (note) => 440 * 2 ** ((note - 69) / 12);
  let seed = 748192;
  const noise = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2147483648 - 1; };

  function add(at, dur, gain, pan, source) {
    const start = Math.floor(at * sr), size = Math.floor(dur * sr);
    const a = Math.sqrt((1 - pan) / 2), b = Math.sqrt((1 + pan) / 2);
    for (let n = 0; n < size && start + n < length; n++) {
      if (start + n < 0) continue;
      const sample = source(n / sr, n / size, n) * gain;
      left[start + n] += sample * a; right[start + n] += sample * b;
    }
  }
  function note(at, midi, gain, pan = 0, dur = 0.65, style = 'key') {
    const f = hz(midi);
    add(at, dur, gain, pan, (t, p) => {
      const attack = Math.min(1, t / (style === 'pad' ? 0.18 : 0.006));
      const release = Math.min(1, (dur - t) / 0.08);
      if (style === 'bass') return Math.tanh((Math.sin(tau * f * t) + 0.19 * Math.sin(tau * f * 2 * t) + 0.08 * Math.sin(tau * f * 3 * t)) * 1.3) * attack * release * Math.exp(-p * 4.2);
      if (style === 'pad') return (Math.sin(tau * f * t) + 0.26 * Math.sin(tau * f * 1.002 * t)) * attack * Math.min(1, (dur - t) / 0.7) * 0.75;
      const modulation = 0.5 * Math.exp(-t * 14) * Math.sin(tau * f * 2 * t);
      return (Math.sin(tau * f * t + modulation) + 0.17 * Math.sin(tau * f * 2 * t) * Math.exp(-t * 8)) * attack * release * Math.exp(-p * 5);
    });
  }
  function kick(at, gain = 0.19) {
    let phase = 0;
    add(at, 0.29, gain, 0, (t) => {
      phase += tau * (43 + 89 * Math.exp(-t * 44)) / sr;
      return Math.sin(phase) * Math.exp(-t * 18) * Math.min(1, t / 0.002);
    });
  }
  function hat(at, gain = 0.014, pan = 0, dur = 0.07) {
    let last = 0;
    add(at, dur, gain, pan, (t) => {
      const n = noise(); const high = n - last; last = n;
      return high * Math.exp(-t * (dur < 0.1 ? 75 : 25)) * Math.min(1, t / 0.001);
    });
  }
  function clap(at, gain = 0.055) {
    for (const offset of [0, 0.011, 0.023]) {
      let low = 0;
      add(at + offset, 0.12, gain / 3, offset * 10 - 0.11, (t) => {
        const n = noise(); low += (n - low) * 0.14;
        return (n - low) * Math.exp(-t * 44) * Math.min(1, t / 0.001);
      });
    }
    note(at, 53, gain * 0.6, 0, 0.1, 'bass');
  }
  function whoosh(at, dur = 0.3, gain = 0.08, direction = 1) {
    let low = 0, slow = 0;
    add(at, dur, gain, 0, (t, p) => {
      const n = noise(); low += (n - low) * (0.025 + 0.32 * p); slow += (low - slow) * 0.022;
      return (low - slow) * Math.sin(Math.PI * p) ** 1.7 * (0.65 + 0.35 * p);
    });
    // A pitched glint follows the noise sweep, placed in the same tonal palette.
    note(at + dur * 0.7, direction > 0 ? 84 : 72, 0.017, direction * 0.4, 0.36);
  }
  function impact(at, midi = 41, gain = 0.14) {
    kick(at, gain); note(at, midi, gain * 0.6, 0, 0.6, 'bass');
    hat(at, 0.019, 0, 0.12);
  }

  const roots = [41, 37, 44, 39];
  for (let beat = 0; beat < 52; beat++) {
    const at = beat * 0.5;
    if (at >= 8.55 && at < 10) continue; // A clean breath before the product reveal.
    const root = roots[Math.floor(at / 4) % roots.length];
    if (at >= 2) kick(at, beat % 4 === 0 ? 0.18 : 0.12);
    if (beat % 2 === 1 && at >= 3.5) clap(at);
    note(at + 0.125, root, 0.10, 0, 0.43, 'bass');
    if (beat % 4 === 3) note(at + 0.375, root + 12, 0.055, 0.1, 0.2, 'bass');
    if (at >= 2) {
      hat(at + 0.25, 0.019, beat % 2 ? 0.32 : -0.32, 0.12);
      if (at >= 10) hat(at + 0.375, 0.008, beat % 2 ? -0.5 : 0.5);
    }
  }
  const motif = [77, 80, 84, 79, 77, 84, 87, 80];
  for (let step = 0; step < 45; step++) {
    const at = 3.5 + step * 0.5;
    if (at >= 8.55 && at < 10) continue;
    const noteNumber = motif[step % motif.length];
    const pan = Math.sin(step * 2.2) * 0.45;
    note(at, noteNumber, step % 4 === 0 ? 0.048 : 0.029, pan, 0.8);
    note(at + 0.25, noteNumber, 0.009, -pan, 0.65);
  }
  for (const [at, notes] of [[0, [53, 60, 68]], [10, [53, 60, 67]], [16.5, [49, 56, 63]], [21, [51, 58, 65]], [26, [53, 60, 67, 72]]]) {
    notes.forEach((midi, i) => note(at, midi, 0.013, (i - 1.5) * 0.32, Math.min(3.9, duration - at), 'pad'));
  }

  // Exact visual edit points: type swaps, whip-pans, circle wipes and the logo.
  [0.08, 1.18, 1.96, 3.5, 4.3, 5.1, 6, 6.82, 9, 9.48, 10, 13, 13.68, 14.55, 15.54, 16.5, 19, 21, 21.23, 21.46, 23.5, 24.42, 26].forEach((at, i) => {
    hat(at, 0.018, i % 2 ? 0.3 : -0.3, 0.055);
  });
  [1.76, 3.27, 4.09, 4.89, 5.79, 6.62, 8.65, 9.8, 12.5, 13.67, 14.53, 15.53, 18.65, 20.68, 23.22, 24.2, 25.58].forEach((at, i) => whoosh(at, at === 12.5 ? 0.5 : 0.28, 0.064, i % 2 ? 1 : -1));
  [1.96, 6.82, 10, 13, 16.5, 19, 23.5, 24.42].forEach((at) => impact(at, 41, 0.095));
  [77, 80, 84, 89].forEach((midi, i) => note(26.16 + i * 0.12, midi, 0.058 - i * 0.006, (i - 1.5) * 0.2, 3.5 - i * 0.12));
  impact(26, 41, 0.16);

  for (let i = length - 1; i >= 0; i--) {
    const a = i - Math.round(sr * 0.137), b = i - Math.round(sr * 0.251);
    if (a >= 0) { left[i] += right[a] * 0.08; right[i] += left[a] * 0.08; }
    if (b >= 0) { left[i] += left[b] * 0.055; right[i] += right[b] * 0.055; }
  }
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const fade = Math.min(1, i / (sr * 0.018)) * Math.min(1, (length - i) / (sr * 0.85));
    left[i] = Math.tanh(left[i] * 1.4) * fade;
    right[i] = Math.tanh(right[i] * 1.4) * fade;
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  const gain = 0.76 / peak, bytes = length * 4, wav = Buffer.alloc(44 + bytes);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + bytes, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(sr, 24); wav.writeUInt32LE(sr * 4, 28); wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(bytes, 40);
  for (let i = 0; i < length; i++) {
    wav.writeInt16LE(Math.round(left[i] * gain * 32767), 44 + i * 4);
    wav.writeInt16LE(Math.round(right[i] * gain * 32767), 46 + i * 4);
  }
  await writeFile(path, wav);
  return { sampleRate: sr, channels: 2, seconds: duration, bpm: 120, peak: 0.76 };
}
