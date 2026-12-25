#!/usr/bin/env node
// Send the day's changes in the data folder to its private GitHub repository.
// Runs by itself once a day; you can also run it any time. Safe to run when nothing changed.
// Reads the data folder's location from live.config.json beside this file.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const log = join(here, 'sync.log');
const stamp = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
const say = (text) => {
  const line = `${stamp()} ${text}`;
  console.log(line);
  try {
    appendFileSync(log, `${line}\n`);
  } catch {
    // A log that cannot be written must not stop the copy.
  }
};

let config;
try {
  config = JSON.parse(readFileSync(join(here, 'live.config.json'), 'utf8'));
} catch {
  say('FAILED: live.config.json is missing or unreadable. Run the setup again.');
  process.exit(1);
}
const data = config.dataDir;

/**
 * Leave a note in the data folder saying how this run went. The app reads it and shows a
 * warning when the copy to GitHub is failing, so a background problem cannot go unnoticed.
 */
const STATUS = '.sync-status.json';
function finish(ok, message, code) {
  try {
    writeFileSync(join(data, STATUS), `${JSON.stringify({ ok, at: new Date().toISOString(), message })}\n`);
  } catch {
    // The folder may be missing; the log still has the reason.
  }
  process.exit(code);
}

/** Run git in the data folder. Returns its output, or throws with git's own message. */
const git = (...args) => execFileSync('git', args, { cwd: data, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const tryGit = (...args) => {
  try {
    return git(...args);
  } catch {
    return null;
  }
};

if (!existsSync(data)) {
  say(`FAILED: data folder not found: ${data}`);
  process.exit(1);
}
if (!existsSync(join(data, '.git'))) {
  say('FAILED: the data folder is not set up for GitHub. Run the setup again and answer yes to the GitHub question.');
  process.exit(1);
}
if (!existsSync(join(data, 'manifest.json'))) {
  say('Nothing to send yet: the app has not saved into this folder.');
  process.exit(0);
}

try {
  git('add', '-A');
  // `git diff --cached --quiet` exits 1 when something is staged.
  if (tryGit('diff', '--cached', '--quiet') === null) {
    git('commit', '-q', '-m', `Data as of ${stamp().slice(0, 16)}`);
    say("Recorded today's changes.");
  } else {
    say('No changes since the last copy.');
  }
} catch (e) {
  const why = String(e.stderr || e.message).trim();
  say(`FAILED: could not record the changes. ${why}`);
  finish(false, `Could not record the changes: ${why.split('\n')[0]}`, 1);
}

const branch = tryGit('rev-parse', '--abbrev-ref', 'HEAD') ?? 'main';
// Anything recorded but not yet on GitHub (for example after a day with no internet) goes now.
const unsent = tryGit('log', `origin/${branch}..${branch}`, '--oneline');
if (unsent === '') finish(true, 'Up to date.', 0);

try {
  git('push', '-q', 'origin', branch);
  say('Sent to GitHub.');
  finish(true, 'Sent to GitHub.', 0);
} catch (e) {
  const why = String(e.stderr || e.message).trim().split('\n')[0];
  say(`FAILED: could not reach GitHub. The changes are recorded here and will be sent next time. ${why}`);
  finish(false, `Could not reach GitHub: ${why}`, 1);
}
