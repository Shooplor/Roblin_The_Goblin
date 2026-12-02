// Shrinks the designer's music for the game: assets/music/<name>.ogg (Opus), small enough for the
// single-file build's 16 MB. The originals stay with the designer (not in the repo).
// Usage: node tools/encode-music.mjs <hub.mp3>
// (the battle's track is a placeholder made by tools/build-battle-music.mjs since 2026-12-03; for a real one,
// add its line to TRACKS again)
//
// Opus because it is about a third the size of an MP3 that sounds as good, and it loops without the
// little gap an MP3 has at its ends. `cut`: where the music really ends (seconds; the silence after is
// dropped so the loop does not wait); `fade`: the last moment eased to nothing, so a loop never clicks.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TRACKS = [
  { name: 'hub', kbps: 64, cut: 132.0, fade: 0.2 }, // (4.3 s of silence after 131.8 s)
];
const files = process.argv.slice(2);
if (files.length !== TRACKS.length) { console.error('usage: node tools/encode-music.mjs <hub>'); process.exit(1); }
fs.mkdirSync(path.join(root, 'assets', 'music'), { recursive: true });
TRACKS.forEach((t, i) => {
  const out = path.join(root, 'assets', 'music', `${t.name}.ogg`);
  const len = t.cut ?? Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', files[i]]).toString());
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', files[i], '-t', String(len), '-vn', '-map_metadata', '-1',
    '-af', `afade=t=out:st=${(len - t.fade).toFixed(3)}:d=${t.fade}`,
    '-c:a', 'libopus', '-b:a', `${t.kbps}k`, '-vbr', 'on', '-application', 'audio', out]);
  console.log(`${t.name}: ${(fs.statSync(files[i]).size / 1024).toFixed(0)} KB -> ${(fs.statSync(out).size / 1024).toFixed(0)} KB, ${len.toFixed(1)} s`);
});
