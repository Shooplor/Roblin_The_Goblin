// The battle's PLACEHOLDER music, made by this script (the designer, 2026-12-03: their own battle track was
// "not dynamic, not tense enough" - a stand-in until the real one), IN LAYERS that the game brings in as the
// waves go by (the designer, 2026-12-03: "it can start even slower and progress slowly as the waves progress").
// Writes assets/music/battle_<layer>.ogg: loops at 128 beats a minute that go round without a seam and are
// played together, in step (src/audio/sfx.js; which layer at which wave: CONFIG.audio.music.tracks.battle.stages).
// Usage: node tools/build-battle-music.mjs [--wav dir]   (needs ffmpeg; --wav: also keep each layer and the
// full mix as .wav there, to measure)
//
// The layers, so the next one to change them need not hear them first (Claude cannot). All in D minor, the bass
// and chords going D minor, B flat, F, C over 8 bars (no half steps: the first version was "TOO tense"):
//   low    the slow beginning: a kick on beats 1 and 3 only, a dark bass in eighths      (8 bars, 15 s)
//   tick   soft hats in eighths                                                         (8 bars)
//   line   a thin plucked line of sixteenths with an echo                               (8 bars)
//   drive  the full pulse, INSTEAD of low: a kick on every beat, a bass of sixteenths   (8 bars)
//   snare  a snare on 2 and 4 and hats in sixteenths, INSTEAD of tick                   (8 bars)
//   stabs  chord stabs in a 3-3-2 rhythm                                                (8 bars)
//   high   the line again an octave up                                                  (8 bars)
//   end    every 16 bars: two high notes a fifth apart swelling, a rush of noise and a snare roll into
//          the beginning                                                                (16 bars, 30 s)
// Every layer has the same loudness scale (TOP: the loudest moment of all of them together at -3 dB), so the
// game's gains are the mix.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000, BPM = 128, BEAT = 60 / BPM, S16 = BEAT / 4, BAR = BEAT * 4;
const N8 = Math.round(8 * BAR * SR), N16 = N8 * 2; // the two loops' lengths (15 s and 30 s: exact at 128)
// (32 bars are made and the second 16 kept: the first's echoes and tails ring into it, as they will in the game)
const LEN = N16 * 2 + SR * 2;
const LAYERS = { low: 8, tick: 8, line: 8, drive: 8, snare: 8, stabs: 8, high: 8, end: 16 }; // bars each
const pair = () => [new Float32Array(LEN), new Float32Array(LEN)];
const bassLow = pair(), bassDrive = pair(); // (the basses apart from their kicks, so the kick can push them down)
const B = Object.fromEntries(Object.keys(LAYERS).map((k) => [k, [new Float32Array(LEN), new Float32Array(LEN)]]));

let seed = 20261203;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 * 2 - 1; };
const put = (b, i, v, pan = 0) => { if (i >= 0 && i < LEN) { b[0][i] += v * (1 - Math.max(0, pan)); b[1][i] += v * (1 + Math.min(0, pan)); } };
const hz = (semi, from = 293.66) => from * 2 ** (semi / 12); // (from D4)

function kick(b, t, amp = 0.8) {
  const i0 = Math.round(t * SR); let ph = 0;
  for (let i = 0; i < SR * 0.32; i++) { const s = i / SR; ph += 2 * Math.PI * (46 + 120 * Math.exp(-s * 38)) / SR; put(b, i0 + i, (Math.sin(ph) * Math.exp(-s * 13) + (i < 90 ? rnd() * 0.25 * (1 - i / 90) : 0)) * amp); }
}
function snare(b, t, amp = 0.75) {
  const i0 = Math.round(t * SR); let lp = 0;
  for (let i = 0; i < SR * 0.2; i++) { const s = i / SR, n = rnd(); lp += 0.25 * (n - lp); put(b, i0 + i, ((n - lp) * Math.exp(-s * 24) + Math.sin(2 * Math.PI * 188 * s) * 0.55 * Math.exp(-s * 34)) * amp); }
}
function hat(b, t, amp, pan) {
  const i0 = Math.round(t * SR); let lp = 0, lp2 = 0;
  for (let i = 0; i < SR * 0.06; i++) { const n = rnd(); lp += 0.55 * (n - lp); const h = n - lp; lp2 += 0.55 * (h - lp2); put(b, i0 + i, (h - lp2) * Math.exp(-i / SR * 85) * amp, pan); }
}
// a saw through a low-pass that opens and shuts with each note (open: how far, Hz), over a sine
function bass(b, t, f, dur, amp, open = 1500) {
  const i0 = Math.round(t * SR), n = Math.round(dur * SR); let ph = 0, lp = 0, lp2 = 0;
  for (let i = 0; i < n; i++) {
    const s = i / SR; ph = (ph + f / SR) % 1;
    const k = Math.min(1, 2 * Math.PI * (260 + open * Math.exp(-s * 26)) / SR);
    lp += k * ((ph * 2 - 1) - lp); lp2 += k * (lp - lp2);
    const env = Math.min(1, i / 96) * Math.min(1, (n - i) / 300);
    put(b, i0 + i, (lp2 * 0.9 + Math.sin(2 * Math.PI * f * s) * 0.35) * env * amp);
  }
}
// a thin pulse wave, plucked
function pluck(b, t, f, dur, amp, pan) {
  const i0 = Math.round(t * SR), n = Math.round(dur * SR); let ph = 0, lp = 0;
  for (let i = 0; i < n; i++) { const s = i / SR; ph = (ph + f / SR) % 1; lp += 0.3 * ((ph < 0.3 ? 1 : -1) - lp); put(b, i0 + i, lp * Math.exp(-s * 16) * Math.min(1, i / 60) * Math.min(1, (n - i) / 200) * amp, pan); }
}
// a chord of saws a little out of tune with each other, short
function stab(b, t, semis, dur, amp) {
  const i0 = Math.round(t * SR), n = Math.round(dur * SR);
  semis.forEach((sm, v) => [-0.09, 0.09].forEach((det, d) => {
    const f = hz(sm + det); let ph = (v * 0.37 + d * 0.5) % 1, lp = 0, lp2 = 0;
    for (let i = 0; i < n; i++) { const s = i / SR; ph = (ph + f / SR) % 1; const k = 0.08 + 0.2 * Math.exp(-s * 18); lp += k * ((ph * 2 - 1) - lp); lp2 += k * (lp - lp2); put(b, i0 + i, lp2 * Math.exp(-s * 9) * Math.min(1, i / 120) * Math.min(1, (n - i) / 400) * amp, d ? 0.5 : -0.5); }
  }));
}

const ROOT = [0, 0, -4, 0, 0, 0, 3, -2]; // each bar's bass note, half steps over D (an 8-bar round)
const LINE = [0, 7, 12, 7, 10, 7, 12, 7, 0, 7, 12, 7, 14, 12, 10, 7]; // the line, half steps over D4
const CHORD = [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [0, 3, 7], [0, 3, 7], [0, 3, 7], [3, 7, 10], [-2, 2, 5]];
for (let bar = 0; bar < 32; bar++) {
  const t0 = bar * BAR, r = ROOT[bar % 8];
  for (let q = 0; q < 16; q++) {
    const t = t0 + q * S16, onBeat = q % 4 === 0, up = (q === 7 || q === 15) ? 12 : 0; // (a jump of an octave before beats 3 and 1)
    // the slow beginning
    if (q === 0 || q === 8) kick(B.low, t, 0.7);
    if (q % 2 === 0) bass(bassLow, t, hz(r - 24), S16 * 1.8, onBeat ? 0.42 : 0.3, 500);
    if (q % 2 === 0) hat(B.tick, t, q % 4 === 2 ? 0.8 : 0.36, q % 4 ? 0.3 : -0.3);
    // the full pulse
    if (onBeat) kick(B.drive, t);
    bass(bassDrive, t, hz(r + up - 24), S16 * 0.92, onBeat ? 0.4 : 0.28);
    if (q === 4 || q === 12) snare(B.snare, t);
    hat(B.snare, t, q % 4 === 2 ? 0.5 : 0.26, q % 2 ? 0.3 : -0.3);
    pluck(B.line, t, hz(LINE[q]), S16 * 1.6, 0.3, q % 2 ? 0.45 : -0.45);
    pluck(B.high, t, hz(LINE[q] + 12), S16 * 1.6, 0.26, q % 2 ? -0.45 : 0.45);
    if (q === 0 || q === 3 || q === 6 || q === 8 || q === 11 || q === 14) stab(B.stabs, t, CHORD[bar % 8], S16 * 2.4, 0.26);
    if (bar % 16 === 15 && q >= 12) snare(B.end, t, 0.3 + 0.06 * (q - 12)); // the roll into the beginning
  }
}
// the echo on the lines: three sixteenths behind, going from side to side
for (const b of [B.line, B.high]) { const d = Math.round(S16 * 3 * SR); for (let i = d; i < LEN; i++) { b[0][i] += b[1][i - d] * 0.38; b[1][i] += b[0][i - d] * 0.38; } }
// end: from bar 13 of 16 two high notes a fifth apart, swelling to the loop's end; in the last two bars a rush of noise
for (let rep = 0; rep < 2; rep++) {
  const a = Math.round((rep * 16 + 12) * BAR * SR), n = Math.round(4 * BAR * SR);
  for (let i = 0; i < n; i++) { const k = i / n, s = i / SR, e = k * k * Math.min(1, (n - i) / 2000) * 0.07; put(B.end, a + i, Math.sin(2 * Math.PI * hz(19) * s) * e, -0.6); put(B.end, a + i, Math.sin(2 * Math.PI * hz(24) * s + 1) * e, 0.6); }
  const c = Math.round((rep * 16 + 14) * BAR * SR), m = Math.round(2 * BAR * SR); let lp = 0, lp2 = 0;
  for (let i = 0; i < m; i++) { const k = i / m, w = 0.02 + 0.5 * k * k, x = rnd(); lp += w * (x - lp); lp2 += w * 0.5 * (lp - lp2); put(B.end, c + i, (lp - lp2) * k * k * Math.min(1, (m - i) / 1500) * 0.16); }
}
// the kick pushes the bass and the chords down for a moment (the pump): every beat in the full pulse, every
// second beat in the slow beginning (its kick's)
for (let i = 0; i < LEN; i++) {
  const s = i / SR, d1 = 1 - 0.65 * Math.exp(-(s % BEAT) * 11), d2 = 1 - 0.5 * Math.exp(-(s % (BEAT * 2)) * 9);
  for (let c = 0; c < 2; c++) { B.stabs[c][i] *= 0.6 + 0.4 * d1; B.drive[c][i] += bassDrive[c][i] * d1; B.low[c][i] += bassLow[c][i] * d2; }
}
// what lies under 35 Hz is taken out (no speaker plays it, and it only eats the room the rest needs), and the
// second 16 bars kept
const names = Object.keys(LAYERS), cut = {};
for (const name of names) {
  const n = LAYERS[name] === 16 ? N16 : N8; cut[name] = [new Float32Array(n), new Float32Array(n)];
  for (let c = 0; c < 2; c++) { let lp = 0; const k = 2 * Math.PI * 35 / SR, b = B[name][c]; for (let i = 0; i < N16 + n; i++) { lp += k * (b[i] - lp); if (i >= N16) cut[name][c][i - N16] = b[i] - lp; } }
}
// one scale for all: the fullest the game plays (everything but low and tick) has its loudest moment at -3 dB
const FULL = names.filter((n) => n !== 'low' && n !== 'tick'); let peak = 0;
const full = [new Float32Array(N16), new Float32Array(N16)];
for (let c = 0; c < 2; c++) for (let i = 0; i < N16; i++) { let v = 0; for (const n of FULL) v += cut[n][c][i % cut[n][c].length]; full[c][i] = v; peak = Math.max(peak, Math.abs(v)); }
const TOP = 0.7 / peak;

function wavOf(ch) {
  const n = ch[0].length, wav = Buffer.alloc(44 + n * 4);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, ch[c][i] * TOP)) * 32767), 44 + i * 4 + c * 2);
  return wav;
}
const args = process.argv.slice(2), keep = args.includes('--wav') ? path.resolve(args[args.indexOf('--wav') + 1]) : null;
const dir = keep || fs.mkdtempSync(path.join(os.tmpdir(), 'roblin_music_')), outDir = path.join(root, 'assets', 'music');
fs.mkdirSync(dir, { recursive: true });
let total = 0;
for (const name of names) {
  const wav = path.join(dir, `battle_${name}.wav`), ogg = path.join(outDir, `battle_${name}.ogg`);
  fs.writeFileSync(wav, wavOf(cut[name]));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-map_metadata', '-1', '-c:a', 'libopus', '-b:a', name === 'drive' || name === 'low' ? '56k' : '40k', '-vbr', 'on', '-application', 'audio', ogg]);
  total += fs.statSync(ogg).size;
  console.log(`battle_${name}.ogg: ${(cut[name][0].length / SR).toFixed(2)} s, ${(fs.statSync(ogg).size / 1024).toFixed(0)} KB`);
}
if (keep) fs.writeFileSync(path.join(dir, 'battle_full.wav'), wavOf(full)); else fs.rmSync(dir, { recursive: true, force: true });
console.log(`${names.length} layers, ${(total / 1024).toFixed(0)} KB in all`);
