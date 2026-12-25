#!/usr/bin/env node
// Set up (or update) a live copy of Release Control Tower on this computer.
// Works on Linux, Windows and macOS. Run it from the source project:
//
//   npm run live:setup                       asks where things should go
//   npm run live:setup -- --live <folder> --data <folder> --github yes|no
//   npm run live:setup -- --update --live <folder>      rebuild the app only; nothing else changes
//
// What it does:
//   1. Builds the app so that it opens empty (no demo data) into <live>/app.
//   2. Writes a start command, an update command and START-HERE instructions into <live>.
//   3. Creates the data folder.
//   4. If you want it: makes the data folder a private GitHub repository and sends changes there daily.
//
// It never asks for a GitHub password or token. Signing in is done by GitHub's own tool (`gh auth login`).
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = resolve(here, '..', '..');
const WIN = process.platform === 'win32';
const node = process.execPath;
const PORT = 4180;

// ---------- small helpers ----------
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : undefined;
};
const say = (text = '') => console.log(text);
const step = (text) => say(`\n== ${text}`);

const interactive = process.stdin.isTTY && !flag('yes');
async function ask(question, fallback) {
  if (!interactive) return fallback;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await rl.question(`${question}${fallback ? ` [${fallback}]` : ''}: `)).trim();
  rl.close();
  return answer || fallback;
}
const yes = (v) => /^(y|yes|true|1)$/i.test(String(v ?? ''));

/** Run a program and return what it printed, or null if it failed or is not installed. */
function out(cmd, cmdArgs, cwd) {
  try {
    return execFileSync(cmd, cmdArgs, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch {
    return null;
  }
}
/** Run a program, showing its output. Returns true if it succeeded. */
const run = (cmd, cmdArgs, opts = {}) => spawnSync(cmd, cmdArgs, { stdio: 'inherit', ...opts }).status === 0;
const expand = (p) => resolve(p.startsWith('~') ? join(homedir(), p.slice(1)) : p);
const write = (file, text, executable = false) => {
  writeFileSync(file, text);
  if (executable && !WIN) chmodSync(file, 0o755);
};

// ---------- 1. build ----------
function build(live) {
  step('Building the app');
  if (!existsSync(join(source, 'node_modules', 'vite'))) {
    say('Installing what the build needs (first time only)...');
    if (!run('npm ci', [], { cwd: source, shell: true })) throw new Error('"npm ci" failed. Fix that, then run the setup again.');
  }
  const vite = join(source, 'node_modules', 'vite', 'bin', 'vite.js');
  const ok = run(node, [vite, 'build', '--base=/', '--outDir', join(live, 'app'), '--emptyOutDir'], {
    cwd: source,
    // Start empty: a live copy never loads the demo.
    env: { ...process.env, VITE_START_EMPTY: '1' },
  });
  if (!ok) throw new Error('The build failed.');
  const version = out('git', ['log', '-1', '--format=%h (%s)'], source) ?? JSON.parse(readFileSync(join(source, 'package.json'), 'utf8')).version;
  write(join(live, 'VERSION.txt'), `Live app built from ${version}\n`);
  say(`Built into ${join(live, 'app')}`);
}

// ---------- 2. the files in the live folder ----------
function launchers(live, data) {
  copyFileSync(join(here, 'serve.mjs'), join(live, 'serve.mjs'));
  copyFileSync(join(here, 'sync-to-github.mjs'), join(live, 'sync-to-github.mjs'));
  write(join(live, 'live.config.json'), `${JSON.stringify({ dataDir: data, sourceDir: source, port: PORT }, null, 2)}\n`);

  // Both kinds of launcher are written, so the folder can be read on either system.
  write(join(live, 'start.sh'), `#!/bin/sh\n# Start the live Release Control Tower and open it in the browser.\ncd "$(dirname "$0")" && exec node serve.mjs "$@"\n`, true);
  write(join(live, 'start.cmd'), `@echo off\r\nrem Start the live Release Control Tower and open it in the browser.\r\ncd /d "%~dp0"\r\nnode serve.mjs %*\r\nif errorlevel 1 pause\r\n`);
  write(
    join(live, 'update.sh'),
    `#!/bin/sh\n# Rebuild the live app from the source project. Your data is not touched.\nexec node "${join(source, 'scripts', 'live', 'setup.mjs')}" --update --live "$(cd "$(dirname "$0")" && pwd)"\n`,
    true,
  );
  write(
    join(live, 'update.cmd'),
    `@echo off\r\nrem Rebuild the live app from the source project. Your data is not touched.\r\nnode "${join(source, 'scripts', 'live', 'setup.mjs')}" --update --live "%~dp0."\r\npause\r\n`,
  );
  if (process.platform === 'linux') {
    write(
      join(live, 'backup.conf'),
      `# Settings for the daily root-owned backup (Linux). Install as /etc/release-control-tower/backup.conf.\n\nRCT_DATA_DIR="${data}"\nRCT_BACKUP_DIR="/var/backups/release-control-tower"\n\n# Copies older than this many days are deleted...\nRCT_KEEP_DAYS=30\n# ...but the newest this-many are always kept, however old.\nRCT_KEEP_MIN=2\n`,
    );
  }
}

// ---------- 3. GitHub copy ----------
const GH_HELP = () => {
  say('To keep a copy on GitHub you need two free tools and a one-time sign-in:');
  say(WIN ? '  1. Install them:   winget install --id Git.Git -e   and   winget install --id GitHub.cli -e' : '  1. Install them:   sudo apt install git gh     (macOS: brew install git gh)');
  say('  2. Sign in:        gh auth login');
  say('       choose GitHub.com, then HTTPS, then "Login with a web browser", and follow the page it opens.');
  say('       You are never asked to paste a password or token into this setup.');
  say('  3. Run this setup again and answer yes to the GitHub question.');
};

async function github(live, data) {
  step('GitHub copy of your data');
  if (out('git', ['--version']) === null || out('gh', ['--version']) === null) {
    say('Git or the GitHub tool (gh) is not installed, so this step was skipped.');
    GH_HELP();
    return 'skipped: tools not installed';
  }
  if (out('gh', ['auth', 'status']) === null) {
    say('You are not signed in to GitHub on this computer, so this step was skipped.');
    GH_HELP();
    return 'skipped: not signed in';
  }
  // Lets git use the GitHub sign-in for pushes, so no keys or tokens have to be set up by hand.
  out('gh', ['auth', 'setup-git']);
  const owner = out('gh', ['api', 'user', '-q', '.login']);
  if (!owner) return 'skipped: could not read your GitHub account';

  const isRepo = existsSync(join(data, '.git'));
  const hasRemote = isRepo && out('git', ['remote', 'get-url', 'origin'], data) !== null;
  if (hasRemote) {
    say(`Already linked to ${out('git', ['remote', 'get-url', 'origin'], data)}`);
  } else {
    const name = option('repo') ?? (await ask('Name for the private repository', basename(data)));
    const full = `${owner}/${name}`;
    const exists = out('gh', ['repo', 'view', full, '--json', 'name']) !== null;
    const localData = existsSync(join(data, 'manifest.json'));
    const empty = readdirSync(data).length === 0;

    if (exists && empty) {
      // A new computer: bring the existing copy down.
      if (!run('gh', ['repo', 'clone', full, data])) return `failed: could not download ${full}`;
      say(`Downloaded your existing data from ${full}.`);
      say('When you choose this folder in the app, select "Trust this folder" once.');
    } else if (exists) {
      say(`A repository named ${full} already exists and this data folder is not linked to it.`);
      say(localData ? 'Both hold data, so nothing was changed. Choose another name with --repo, or link them yourself.' : 'Empty the data folder to download it, or choose another name with --repo.');
      return 'skipped: repository name already in use';
    } else {
      if (!isRepo) out('git', ['init', '-q', '-b', 'main'], data);
      write(join(data, '.gitignore'), "# The app's own dated copies: git history already keeps every day's version.\nbackups/\n# Temporary files the browser writes while saving.\n*.crswap\n");
      if (!existsSync(join(data, 'README.md'))) {
        write(
          join(data, 'README.md'),
          '# Release Control Tower data\n\nThis is the live data folder for the Release Control Tower app. It is written by the app.\nPlease do not edit the files by hand: the app fingerprints and seals them, and will refuse\nto load a folder that was changed outside it.\n\nThis repository is an off-computer copy. Changes are sent here once a day.\n',
        );
      }
      out('git', ['add', '-A'], data);
      if (out('git', ['-c', 'user.name=Release Control Tower', '-c', `user.email=${owner}@users.noreply.github.com`, 'commit', '-q', '-m', 'Set up the data folder'], data) === null && out('git', ['log', '-1'], data) === null) {
        return 'failed: could not make the first commit (set your git name and email, then run the setup again)';
      }
      if (!run('gh', ['repo', 'create', full, '--private', '--source', data, '--remote', 'origin', '--push', '--description', 'Private data for the Release Control Tower live instance'])) {
        return `failed: could not create ${full}`;
      }
      say(`Created the private repository ${full}.`);
    }
  }
  return schedule(live);
}

/** Run the sync once a day, and soon after start-up if the computer was off. */
function schedule(live) {
  const script = join(live, 'sync-to-github.mjs');
  if (WIN) {
    const task = 'Release Control Tower data sync';
    // Daily at noon. "Run as soon as possible after a missed start" is set below.
    const made = run('schtasks', ['/Create', '/F', '/SC', 'DAILY', '/ST', '12:00', '/TN', task, '/TR', `"${node}" "${script}"`]);
    if (!made) return 'linked, but the daily schedule could not be created (run sync-to-github yourself, or add it in Task Scheduler)';
    // schtasks cannot set "start when available"; PowerShell can. If this fails the task still runs daily at noon.
    run('powershell', ['-NoProfile', '-Command', `$t = Get-ScheduledTask -TaskName '${task}'; $t.Settings.StartWhenAvailable = $true; Set-ScheduledTask -InputObject $t | Out-Null`]);
    say(`Scheduled: Windows Task Scheduler, "${task}", daily at 12:00 (or as soon as the computer is next on).`);
    return 'on (Windows Task Scheduler)';
  }
  if (process.platform === 'linux' && out('systemctl', ['--user', 'show-environment']) !== null) {
    const dir = join(homedir(), '.config', 'systemd', 'user');
    mkdirSync(dir, { recursive: true });
    write(join(dir, 'release-control-sync.service'), `[Unit]\nDescription=Send Release Control Tower data to its private GitHub repository\n\n[Service]\nType=oneshot\nExecStart="${node}" "${script}"\n`);
    write(
      join(dir, 'release-control-sync.timer'),
      '[Unit]\nDescription=Daily copy of Release Control Tower data to GitHub\n\n[Timer]\nOnCalendar=daily\n# If the computer was off at the time, run soon after the next login instead.\nPersistent=true\nRandomizedDelaySec=10min\n\n[Install]\nWantedBy=timers.target\n',
    );
    out('systemctl', ['--user', 'daemon-reload']);
    if (out('systemctl', ['--user', 'enable', '--now', 'release-control-sync.timer']) === null) return 'linked, but the daily schedule could not be switched on';
    say('Scheduled: once a day (systemd timer "release-control-sync"), or soon after login if the computer was off.');
    return 'on (systemd timer)';
  }
  say('No scheduler was set up on this system. To send a copy, run:');
  say(`  "${node}" "${script}"`);
  say('Add that line to cron or launchd to make it daily.');
  return 'linked; run sync-to-github yourself';
}

// ---------- 4. instructions ----------
function instructions(live, data, githubState) {
  const start = WIN ? join(live, 'start.cmd') : join(live, 'start.sh');
  const update = WIN ? join(live, 'update.cmd') : join(live, 'update.sh');
  const sync = `node "${join(live, 'sync-to-github.mjs')}"`;
  const onGithub = githubState.startsWith('on') || githubState.startsWith('linked');
  const remote = onGithub ? out('git', ['remote', 'get-url', 'origin'], data) : null;
  const how = WIN ? `Double-click **start.cmd** in this folder, or run it in a terminal:\n\n\`\`\`\n"${start}"\n\`\`\`` : `Run this in a terminal:\n\n\`\`\`bash\n${start}\n\`\`\``;

  const protectedCopy =
    process.platform === 'linux'
      ? `### 2. A daily copy your own account cannot change (Linux, optional)

A copy owned by the administrator account, so nothing running as you can alter or delete it. Kept 30 days, and the newest 2 are always kept even after the computer has been off for months. Switch it on once; it needs your password:

\`\`\`bash
chmod 700 "${data}"
sudo mkdir -p /etc/release-control-tower
sudo cp "${join(live, 'backup.conf')}" /etc/release-control-tower/backup.conf
sudo cp "${join(source, 'scripts', 'linux', 'rct-backup')}"  /etc/cron.daily/release-control-tower-backup
sudo cp "${join(source, 'scripts', 'linux', 'rct-restore')}" /usr/local/sbin/rct-restore
sudo chmod 755 /etc/cron.daily/release-control-tower-backup /usr/local/sbin/rct-restore
\`\`\`

Restore with \`sudo rct-restore\` (lists the copies), \`sudo rct-restore latest\`, or \`sudo rct-restore 2026-12-24\`. Close the app's tab first. What is in the data folder at that moment is moved aside, not deleted.

To record every change made to the data folder (which program, which account), switch on the audit log once:

\`\`\`bash
sudo sh "${join(source, 'scripts', 'linux', 'rct-audit-setup')}" "${data}"
sudo ausearch -k rct-data --start today     # see what touched it
\`\`\``
      : `### 2. A protected copy on this computer

The root-owned daily copy and the audit log are Linux features and are not set up on this system. ${WIN ? 'On Windows, switch on **File History** (Settings → Update & Security → Backup) for the data folder to get dated copies on another drive.' : 'Use Time Machine for dated copies on another drive.'} The GitHub copy below is the other safeguard.`;

  const githubSection = onGithub
    ? `### 3. A copy off this computer, on GitHub (automatic)

The data folder is also a private repository: ${remote}

- **When it runs:** once a day by itself, or soon after the computer is next on.
- **Run it now:** \`${sync}\`
- **See what it did:** open \`sync.log\` in this folder. "Sent to GitHub." means it worked.
- **No internet:** the changes are still recorded here and are sent the next time it runs.
- **What is sent:** everything in the data folder except its \`backups\` folder.

**On a new computer:** install the source project, sign in with \`gh auth login\`, run \`npm run live:setup\` with an empty data folder and the same repository name, and answer yes to the GitHub question. It downloads your data. In the app, choose that folder and select **Trust this folder** once.

**Going back to an earlier day:** close the app's tab, then in the data folder run \`git log --oneline\` and \`git checkout <code> -- .\`.`
    : `### 3. A copy off this computer, on GitHub (not switched on)

State: ${githubState}.

It would keep a private copy of your data on GitHub and send the day's changes there automatically. To switch it on:

1. Install Git and the GitHub tool: ${WIN ? '`winget install --id Git.Git -e` and `winget install --id GitHub.cli -e`' : '`sudo apt install git gh`'}
2. Sign in once: \`gh auth login\`. Choose GitHub.com, then HTTPS, then "Login with a web browser". You never paste a password or token anywhere.
3. From the source project run \`npm run live:setup -- --live "${live}" --data "${data}" --github yes\`.`;

  write(
    join(live, 'START-HERE.md'),
    `# Release Control Tower: live instance

This folder is the **live** copy of the app. It opens empty, with no demo data, and holds only what you put in.

**To start it:** ${how}

Your browser opens at http://localhost:${PORT}/. That is all. The rest of this page is detail.

| What | Where |
| --- | --- |
| The live app (this folder) | \`${live}\` |
| Your data | \`${data}\` |
| The source project and demo | \`${source}\` |
| Address in the browser | http://localhost:${PORT}/ |

Leave the start window open while you use the app. To stop, press **Ctrl+C** in it${WIN ? ' or close it' : ''}. Your data is already saved; stopping loses nothing.

Use **Chrome** or **Edge**. Firefox and Safari cannot save to a folder.

## First time only: point it at your data folder

1. In the app, select **Set up**, then **Your data**.
2. Select **Keep my data in a folder…**
3. Choose \`${data}\` and allow access when the browser asks.
4. The line under the title changes from *Kept in this browser* to *Saved in folder "${basename(data)}"*.

From then on every change is saved into that folder straight away.

## Every time after that

1. Start it as above.
2. After the browser has been restarted, the app shows **Reconnect to "${basename(data)}"**. Select **Allow access to the folder**.

## Using it

1. **New release** adds a release. Its team, product and environment are created as you type them.
2. **Set up → Windows** adds maintenance windows, blackouts and freezes.
3. When a release has run, open it, set **Status** to Completed and fill in **How it went**. That feeds **DORA metrics**.
4. **User guide** in the app's header explains everything else.

## Three rules that keep your data safe

1. **Always use the same address and the same browser profile.** The seal that proves your files are untouched belongs to that browser at \`localhost:${PORT}\`. From another browser or profile the app asks whether to trust the folder.
2. **Do not edit the files in the data folder by hand.** The app will notice, refuse to load them, and offer to restore a backup.
3. **Do not point the demo at the live data folder.** The demo is a separate copy with its own storage; keep it that way.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| **Reconnect to "${basename(data)}"** | Normal after a browser restart. Select **Allow access to the folder**. |
| **This folder was changed outside the app** | Select **Restore the backup** to put back the last copy the app made. |
| **This folder was saved by another browser** | If you moved or restored the folder yourself, select **Trust this folder**. |
| Red **Not saved** bar | Something else changed the folder. Select **Load what is in the folder**, or **Keep mine and overwrite the folder**. |
| The page will not open | The start window is closed. Start it again. |
| "Already running" | It is. Just use http://localhost:${PORT}/. |

## Backups

### 1. Inside the data folder (automatic)

The app keeps one dated copy per day in the data folder's \`backups\` folder, newest 14. This is what **Restore the backup** uses.

${protectedCopy}

${githubSection}

## Updating the live app

When the source project has changed and you want the live copy to match:

${WIN ? `Double-click **update.cmd**, or run \`"${update}"\`.` : `\`\`\`bash\n${update}\n\`\`\``}

Then reload the browser tab. Your data is not touched. \`VERSION.txt\` says which version is installed.

## What is in this folder

| File | Purpose |
| --- | --- |
| \`START-HERE.md\` | This page. |
| \`start.sh\`, \`start.cmd\` | Start the app (Linux/macOS, Windows). |
| \`update.sh\`, \`update.cmd\` | Rebuild the app from the source project. |
| \`serve.mjs\` | The small program that shows the app in your browser. |
| \`sync-to-github.mjs\`, \`sync.log\` | Send the data folder's changes to GitHub, and what each run did. |
| \`live.config.json\` | Where your data folder is. |
| \`VERSION.txt\` | Which version of the app is installed here. |
| \`app/\` | The app itself. Do not edit. |
`,
  );
}

// ---------- main ----------
try {
  const major = Number(process.versions.node.split('.')[0]);
  if (major < 20) throw new Error(`Node ${process.versions.node} is too old. Install Node 20.19 or later.`);

  if (flag('update')) {
    const live = expand(option('live') ?? '.');
    if (!existsSync(join(live, 'live.config.json'))) throw new Error(`${live} is not a live instance (no live.config.json). Run the setup without --update.`);
    build(live);
    copyFileSync(join(here, 'serve.mjs'), join(live, 'serve.mjs'));
    copyFileSync(join(here, 'sync-to-github.mjs'), join(live, 'sync-to-github.mjs'));
    say("\nUpdated. Reload the app's browser tab to pick it up.");
    process.exit(0);
  }

  say('Release Control Tower: live setup');
  const defaults = { live: join(homedir(), 'release-control-live'), data: join(homedir(), 'release-control-data') };
  const live = expand(option('live') ?? (await ask('Folder for the live app', defaults.live)));
  const data = expand(option('data') ?? (await ask('Folder for your data', defaults.data)));
  if (live === data || data.startsWith(live + (WIN ? '\\' : '/'))) throw new Error('The data folder must be separate from the live app folder.');
  const wantGithub = yes(option('github') ?? (await ask('Also keep a private copy of your data on GitHub? (yes/no)', 'no')));

  mkdirSync(live, { recursive: true });
  mkdirSync(data, { recursive: true });
  if (!WIN) chmodSync(data, 0o700); // private to your account
  build(live);
  launchers(live, data);
  const githubState = wantGithub ? await github(live, data) : 'not requested';
  instructions(live, data, githubState);

  step('Done');
  say(`Live app:      ${live}`);
  say(`Your data:     ${data}`);
  say(`GitHub copy:   ${githubState}`);
  say(`Instructions:  ${join(live, 'START-HERE.md')}`);
  say(`\nStart it with:  ${WIN ? join(live, 'start.cmd') : join(live, 'start.sh')}`);
} catch (e) {
  console.error(`\nSetup stopped: ${e.message}`);
  process.exit(1);
}
