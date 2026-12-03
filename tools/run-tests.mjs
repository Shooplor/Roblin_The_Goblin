// Runs the logic tests and the browser tests and says how long each took. One browser test at a time:
// several at once made the designer's PC stutter while they worked (2026-11-19). Don't raise it unasked.
//
//   node tools/run-tests.mjs              every browser test (before a commit)
//   node tools/run-tests.mjs flicker      only the basic one plus those named (a quick test build)
//   node tools/run-tests.mjs --jobs 2     more than one at a time (default 1; only when he says so)
//
// Uses the graphics card (SMOKE_GPU=1) unless SMOKE_GPU is already set. Exit 1 if anything failed.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ALL = ['smoke', 'smoke-flicker', 'smoke-pad', 'smoke-combat', 'smoke-roblin', 'smoke-land', 'smoke-storm', 'smoke-looks', 'smoke-fullscreen', 'smoke-menus', 'smoke-music', 'smoke-hub', 'smoke-ship', 'smoke-burst', 'smoke-splash', 'smoke-horde', 'smoke-gems', 'smoke-draft', 'smoke-waves', 'smoke-loading', 'smoke-slots']; // (add each new browser test here)
const args = process.argv.slice(2);
const ji = args.indexOf('--jobs');
const jobs = ji >= 0 ? Math.max(1, Number(args.splice(ji, 2)[1]) || 1) : 1;
const named = args.map((a) => (a.startsWith('smoke') ? a : 'smoke-' + a));
const unknown = named.filter((n) => !ALL.includes(n));
if (unknown.length) { console.error('No such test: ' + unknown.join(', ') + '\nThere are: ' + ALL.join(', ')); process.exit(1); }
const list = named.length ? ['smoke', ...named.filter((n) => n !== 'smoke')] : ALL;

const run = (cmd, argv) => new Promise((done) => {
  const t0 = Date.now();
  let out = '';
  const p = spawn(cmd, argv, { cwd: root, env: { SMOKE_GPU: '1', ...process.env } });
  p.stdout.on('data', (d) => { out += d; });
  p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => done({ code, out, s: (Date.now() - t0) / 1000 }));
});
const line = (name, r) => console.log(`${r.code === 0 ? 'ok  ' : 'FAIL'} ${name.padEnd(14)} ${r.s.toFixed(0).padStart(4)} s`);

const start = Date.now();
let failed = false;
const node = process.execPath;
const logic = await run(node, ['--test', 'tests/']);
line('logic tests', logic);
if (logic.code !== 0) { failed = true; console.log(logic.out.split('\n').filter((l) => /not ok|Error|expected|actual/.test(l)).slice(0, 30).join('\n')); }

const queue = list.slice(), again = [];
const why = (r) => r.out.split('\n').filter((l) => /^FAIL|rror/.test(l)).slice(0, 20).join('\n') || r.out.slice(-1500);
await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => {
  for (let name = queue.shift(); name; name = queue.shift()) {
    const r = await run(node, [`tools/${name}.mjs`]);
    // (the tests play in real time: with several at once one can now and then miss a moment. A test
    // that fails beside the others gets a second go on its own, and only that result counts.)
    if (r.code !== 0 && jobs > 1) { console.log(`     ${name}: failed beside the others, will try it alone\n${why(r)}`); again.push(name); continue; }
    line(name, r);
    if (r.code !== 0) { failed = true; console.log(why(r)); }
  }
}));
for (const name of again) {
  const r = await run(node, [`tools/${name}.mjs`]);
  line(name + ' alone', r);
  if (r.code !== 0) { failed = true; console.log(why(r)); }
}
console.log(`${failed ? 'FAILED' : 'all passed'}: ${list.length} browser test${list.length > 1 ? 's' : ''}, ${jobs} at a time, ${((Date.now() - start) / 1000).toFixed(0)} s in all`);
process.exit(failed ? 1 : 0);
