// The battle's PLACEHOLDER music, made by this script (the designer, 2026-12-03: their own battle track was
// "not dynamic, not tense enough" - a stand-in until the real one). Writes assets/music/battle.ogg: one loop of
// 16 bars at 128 beats a minute (30 s) that goes round without a seam.
// (Toned down on 2026-12-03 - the designer: "good but maybe TOO tense": slower (was 140), no half steps any more
// - the bass and the chords go D minor, B flat, F, C; the line keeps to the scale; the high notes at the end are
// a calm fifth, not a half step apart - and the stabs, the rush of noise and the snare roll are quieter.)
// Usage: node tools/build-battle-music.mjs [--wav out.wav]   (needs ffmpeg)
//
// What is in it, so the next one to change it need not hear it first (Claude cannot):
//   a kick on every beat; a bass of sixteenths on D (to B flat, F and C in some bars),
//   ducked by the kick so it pumps; hats in sixteenths; a snare on 2 and 4 from bar 5; a thin
//   restless line of sixteenths over it, with an echo; from bar 9 chord stabs in a 3-3-2 rhythm and the line
//   an octave up; from bar 13 two high notes a fifth apart swelling; a rush of noise and a snare roll into the loop's
//   beginning.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000, BPM = 128, BEAT = 60 / BPM, S16 = BEAT / 4, BARS = 16, BAR = BEAT * 4;
const N = Math.round(BARS * BAR * SR); // one loop
// (two loops are made and the second kept: the first's echoes and tails ring into it, as they will in the game)
const LEN = N * 2 + SR * 2;
const bus = () => [new Float32Array(LEN), new Float32Array(LEN)];
const drums = bus(), low = bus(), line = bus(), pads = bus();

let seed = 20261203;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 * 2 - 1; };
const put = (b, i, v, pan = 0) => { if (i >= 0 && i < LEN) { b[0][i] += v * (1 - Math.max(0, pan)); b[1][i] += v * (1 + Math.min(0, pan)); } };
const hz = (semi, from = 293.66) => from * 2 ** (semi / 12); // (from D4)

function kick(t, amp = 0.8) {
  const i0 = Math.round(t * SR); let ph = 0;
  for (let i = 0; i < SR * 0.32; i++) { const s = i / SR; ph += 2 * Math.PI * (46 + 120 * Math.exp(-s * 38)) / SR; put(drums, i0 + i, (Math.sin(ph) * Math.exp(-s * 13) + (i < 90 ? rnd() * 0.25 * (1 - i / 90) : 0)) * amp); }
}
function snare(t, amp = 0.75) {
  const i0 = Math.round(t * SR); let lp = 0;
  for (let i = 0; i < SR * 0.2; i++) { const s = i / SR, n = rnd(); lp += 0.25 * (n - lp); put(drums, i0 + i, ((n - lp) * Math.exp(-s * 24) + Math.sin(2 * Math.PI * 188 * s) * 0.55 * Math.exp(-s * 34)) * amp); }
}
function hat(t, amp, pan) {
  const i0 = Math.round(t * SR); let lp = 0, lp2 = 0;
  for (let i = 0; i < SR * 0.06; i++) { const n = rnd(); lp += 0.55 * (n - lp); const h = n - lp; lp2 += 0.55 * (h - lp2); put(drums, i0 + i, (h - lp2) * Math.exp(-i / SR * 85) * amp, pan); }
}
// a saw through a low-pass that opens and shuts with each note (cut: Hz at its start), over a sine an octave under
function bass(t, f, dur, amp) {
  const i0 = Math.round(t * SR), n = Math.round(dur * SR); let ph = 0, lp = 0, lp2 = 0;
  for (let i = 0; i < n; i++) {
    const s = i / SR; ph = (ph + f / SR) % 1;
    const k = Math.min(1, 2 * Math.PI * (260 + 1500 * Math.exp(-s * 26)) / SR);
    lp += k * ((ph * 2 - 1) - lp); lp2 += k * (lp - lp2);
    const env = Math.min(1, i / 96) * Math.min(1, (n - i) / 300);
    put(low, i0 + i, (lp2 * 0.9 + Math.sin(2 * Math.PI * f * s) * 0.35) * env * amp);
  }
}
// a thin pulse wave, plucked
function pluck(t, f, dur, amp, pan) {
  const i0 = Math.round(t * SR), n = Math.round(dur * SR); let ph = 0, lp = 0;
  for (let i = 0; i < n; i++) { const s = i / SR; ph = (ph + f / SR) % 1; lp += 0.3 * ((ph < 0.3 ? 1 : -1) - lp); put(line, i0 + i, lp * Math.exp(-s * 16) * Math.min(1, i / 60) * Math.min(1, (n - i) / 200) * amp, pan); }
}
// a chord of saws a little out of tune with each other, short
function stab(t, semis, dur, amp) {
  const i0 = Math.round(t * SR), n = Math.round(dur * SR);
  semis.forEach((sm, v) => [-0.09, 0.09].forEach((det, d) => {
    const f = hz(sm + det); let ph = (v * 0.37 + d * 0.5) % 1, lp = 0, lp2 = 0;
    for (let i = 0; i < n; i++) { const s = i / SR; ph = (ph + f / SR) % 1; const k = 0.08 + 0.2 * Math.exp(-s * 18); lp += k * ((ph * 2 - 1) - lp); lp2 += k * (lp - lp2); put(pads, i0 + i, lp2 * Math.exp(-s * 9) * Math.min(1, i / 120) * Math.min(1, (n - i) / 400) * amp, d ? 0.5 : -0.5); }
  }));
}

const ROOT = [0, 0, -4, 0, 0, 0, 3, -2]; // each bar's bass note, half steps over D (an 8-bar round)
const LINE = [0, 7, 12, 7, 10, 7, 12, 7, 0, 7, 12, 7, 14, 12, 10, 7]; // the restless line, half steps over D4
const CHORD = [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [0, 3, 7], [0, 3, 7], [0, 3, 7], [3, 7, 10], [-2, 2, 5]];
for (let rep = 0; rep < 2; rep++) for (let bar = 0; bar < BARS; bar++) {
  const t0 = (rep * BARS + bar) * BAR, r = ROOT[bar % 8];
  for (let q = 0; q < 16; q++) {
    const t = t0 + q * S16, onBeat = q % 4 === 0;
    if (onBeat) kick(t);
    if (bar >= 4 && (q === 4 || q === 12)) snare(t);
    if (bar === BARS - 1 && q >= 12) snare(t, 0.3 + 0.06 * (q - 12)); // the roll into the beginning
    hat(t, q % 4 === 2 ? 0.5 : bar >= 4 || q % 2 === 0 ? 0.26 : 0, q % 2 ? 0.3 : -0.3);
    const up = (q === 7 || q === 15) ? 12 : 0; // (a jump of an octave before beats 3 and 1)
    bass(t, hz(r + up - 24), S16 * 0.92, onBeat ? 0.4 : 0.28);
    pluck(t, hz(LINE[q] + (bar >= 8 ? 12 : 0)), S16 * 1.6, bar < 4 ? 0.2 : 0.34, q % 2 ? 0.45 : -0.45);
    if (bar >= 8 && (q === 0 || q === 3 || q === 6 || q === 8 || q === 11 || q === 14)) stab(t, CHORD[bar % 8], S16 * 2.4, 0.26);
  }
}
// the echo on the line: three sixteenths behind, going from side to side
{ const d = Math.round(S16 * 3 * SR); for (let i = d; i < LEN; i++) { line[0][i] += line[1][i - d] * 0.38; line[1][i] += line[0][i - d] * 0.38; } }
// from bar 13: two high notes a fifth apart, swelling to the loop's end; in the last two bars a rush of noise
for (let rep = 0; rep < 2; rep++) {
  const a = Math.round((rep * BARS + 12) * BAR * SR), n = Math.round(4 * BAR * SR);
  for (let i = 0; i < n; i++) { const k = i / n, s = i / SR, e = k * k * Math.min(1, (n - i) / 2000) * 0.07; put(pads, a + i, Math.sin(2 * Math.PI * hz(19) * s) * e, -0.6); put(pads, a + i, Math.sin(2 * Math.PI * hz(24) * s + 1) * e, 0.6); }
  const b = Math.round((rep * BARS + 14) * BAR * SR), m = Math.round(2 * BAR * SR); let lp = 0, lp2 = 0;
  for (let i = 0; i < m; i++) { const k = i / m, c = 0.02 + 0.5 * k * k, x = rnd(); lp += c * (x - lp); lp2 += c * 0.5 * (lp - lp2); put(pads, b + i, (lp - lp2) * k * k * Math.min(1, (m - i) / 1500) * 0.16); }
}
// the kick pushes the bass and the chords down for a moment (the pump)
for (let i = 0; i < LEN; i++) { const tb = (i / SR) % BEAT, duck = 1 - 0.65 * Math.exp(-tb * 11); low[0][i] *= duck; low[1][i] *= duck; pads[0][i] *= 0.6 + 0.4 * duck; pads[1][i] *= 0.6 + 0.4 * duck; }

// the mix: the second loop, gently squashed, its loudest moment at -3 dB (Opus overshoots a little)
// (what lies under 35 Hz is taken out first: no speaker plays it, and it only eats the room the rest needs)
const out = [new Float32Array(N), new Float32Array(N)]; let peak = 0;
for (let c = 0; c < 2; c++) {
  let lp = 0; const k = 2 * Math.PI * 35 / SR;
  for (let i = 0; i < 2 * N; i++) { const x = drums[c][i] + low[c][i] + line[c][i] + pads[c][i]; lp += k * (x - lp); if (i >= N) { const v = Math.tanh((x - lp) * 1.15); out[c][i - N] = v; peak = Math.max(peak, Math.abs(v)); } }
}
const gain = 0.7 / peak, wav = Buffer.alloc(44 + N * 4);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + N * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) wav.writeInt16LE(Math.round(out[c][i] * gain * 32767), 44 + i * 4 + c * 2);

const args = process.argv.slice(2), keep = args.includes('--wav') ? path.resolve(args[args.indexOf('--wav') + 1]) : null;
const wavFile = keep || path.join(os.tmpdir(), 'roblin_battle_music.wav'), ogg = path.join(root, 'assets', 'music', 'battle.ogg');
fs.writeFileSync(wavFile, wav);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wavFile, '-map_metadata', '-1', '-c:a', 'libopus', '-b:a', '64k', '-vbr', 'on', '-application', 'audio', ogg]);
if (!keep) fs.unlinkSync(wavFile);
console.log(`battle.ogg: ${(N / SR).toFixed(2)} s, ${(fs.statSync(ogg).size / 1024).toFixed(0)} KB`);
