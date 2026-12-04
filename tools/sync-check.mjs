// Is everything in one place? (the designer, 2026-12-04: "many times i said something to be fixed and it
// probably got fixed but it never reached the final artifact"). Run it before saying any work is done and
// before every publish: `npm run sync`. It lists what is NOT on GitHub's main and NOT in the playtest
// artifact; it changes nothing. Exit code 1 when something is out of place.
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const git = (c) => { try { return execSync(`git ${c}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trimEnd(); } catch { return ''; } };
const lines = (s) => s.split('\n').filter(Boolean);
const bad = [];

git('fetch -q origin');
const branch = git('rev-parse --abbrev-ref HEAD');
if (branch !== 'main') bad.push(`this folder is on '${branch}', not main`);

const dirty = lines(git('status --porcelain'));
if (dirty.length) bad.push(`not committed (${dirty.length}):\n    ${dirty.slice(0, 15).join('\n    ')}`);

const ahead = lines(git('log --oneline origin/main..main'));
if (ahead.length) bad.push(`committed but not pushed (${ahead.length}):\n    ${ahead.join('\n    ')}`);
const behind = lines(git('log --oneline main..origin/main'));
if (behind.length) bad.push(`on GitHub but not pulled here (${behind.length}): git pull`);

const unmerged = lines(git('branch --no-merged main --format=%(refname:short)'));
if (unmerged.length) bad.push(`branches not merged into main: ${unmerged.join(', ')}`);

const trees = lines(git('worktree list --porcelain')).filter((l) => l.startsWith('worktree ')).slice(1);
if (trees.length) bad.push(`side worktrees still open (merge, then git worktree remove):\n    ${trees.map((t) => t.slice(9)).join('\n    ')}`);

const stashes = lines(git('stash list'));
if (stashes.length) bad.push(`stashes (work set aside, not in main):\n    ${stashes.join('\n    ')}`);

// The game's version against the one written as published in CLAUDE.md.
const version = (fs.readFileSync('src/config.js', 'utf8').match(/version: '([\d.]+)'/) || [])[1];
const published = (fs.readFileSync('CLAUDE.md', 'utf8').match(/\*\*Last published:\*\* V([\d.]+)/) || [])[1];
if (!published) bad.push('CLAUDE.md has no "**Last published:** V..." line');
else if (published !== version) bad.push(`the game is V${version}, the playtest artifact V${published}: build and publish`);
// The game's own files changed in a commit after the one that wrote the "Last published" line: not in the artifact.
const pubCommit = git('log -1 --format=%h -G"Last published:" -- CLAUDE.md');
const gameFiles = "src assets index.html ':!*.md'";
const since = pubCommit ? lines(git(`log --oneline ${pubCommit}..HEAD -- ${gameFiles}`)) : [];
const uncommittedGame = lines(git(`status --porcelain -- ${gameFiles}`));
if (since.length || uncommittedGame.length)
  bad.push(`game changes NOT in the playtest artifact yet (build and publish):\n    ${[...since, ...uncommittedGame].slice(0, 15).join('\n    ')}`);

console.log(`main ${git('rev-parse --short HEAD')} - game V${version} - artifact V${published ?? '?'}`);
if (!bad.length) { console.log('IN SYNC: everything is committed, pushed, merged and published.'); process.exit(0); }
console.log('OUT OF SYNC:\n- ' + bad.join('\n- '));
process.exit(1);
