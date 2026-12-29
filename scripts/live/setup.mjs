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
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

  // The walkthrough (guide, pictures, video) travels with the live copy, to open without the source project.
  const tour = join(source, 'docs', 'walkthrough');
  if (existsSync(join(tour, 'index.html'))) {
    // Replaced whole, so pictures from an earlier version of the tour do not linger.
    rmSync(join(live, 'walkthrough'), { recursive: true, force: true });
    cpSync(tour, join(live, 'walkthrough'), { recursive: true });
  }

  // Where Node is right now. The launchers try this first, then look for Node themselves,
  // so they keep working after Node is updated or moved.
  write(join(live, 'node-path.txt'), `${node}\n`);

  // ---- Linux and macOS ----
  // Shared by start.sh and sync.sh: find a Node to run, or explain plainly that there is none.
  const FIND_NODE = `HERE="$(cd "$(dirname "$0")" && pwd)"
find_node() {
  saved="$(cat "$HERE/node-path.txt" 2>/dev/null || true)"
  if [ -n "$saved" ] && [ -x "$saved" ]; then echo "$saved"; return; fi
  if command -v node >/dev/null 2>&1; then command -v node; return; fi
  # nvm keeps Node here, and background jobs do not see nvm's settings.
  ls -1d "$HOME"/.nvm/versions/node/*/bin/node 2>/dev/null | sort -V | tail -n 1
}
NODE="$(find_node)"
`;
  const NO_NODE = `Node.js was not found on this computer. Install Node.js 20.19 or later (https://nodejs.org, or: nvm install 22), open a new terminal, then run update.sh in ${live}`;
  write(
    join(live, 'start.sh'),
    `#!/bin/sh
# Start the live Release Control Tower and open it in the browser.
${FIND_NODE}
if [ -z "$NODE" ]; then
  echo ""
  echo "=================================================================="
  echo "  PROBLEM: the app cannot start because Node.js was not found."
  echo "=================================================================="
  echo ""
  echo "  How to fix it:"
  echo "    1. Install Node.js 20.19 or later:  https://nodejs.org   (or: nvm install 22)"
  echo "    2. Close this terminal and open a new one."
  echo "    3. Check it worked:  node --version"
  echo "    4. Run:  $HERE/update.sh"
  echo "    5. Run:  $HERE/start.sh"
  echo ""
  exit 1
fi
cd "$HERE" && exec "$NODE" serve.mjs "$@"
`,
    true,
  );
  write(
    join(live, 'sync.sh'),
    `#!/bin/sh
# Runs the daily copy to GitHub. If Node.js has gone missing it says so where you will see it:
# in sync.log, and in a note the app shows as a warning.
${FIND_NODE}
if [ -z "$NODE" ]; then
  MSG="${NO_NODE}"
  echo "$(date '+%F %T') FAILED: $MSG" >> "$HERE/sync.log"
  printf '{"ok":false,"at":"%s","message":"%s"}\\n' "$(date -u +%FT%TZ)" "$MSG" > "${data}/.sync-status.json" 2>/dev/null || true
  exit 1
fi
exec "$NODE" "$HERE/sync-to-github.mjs"
`,
    true,
  );
  write(
    join(live, 'update.sh'),
    `#!/bin/sh
# Rebuild the live app from the source project. Your data is not touched.
${FIND_NODE}
if [ -z "$NODE" ]; then
  echo "PROBLEM: Node.js was not found. Install Node.js 20.19 or later (https://nodejs.org), open a new terminal, and run this again."
  exit 1
fi
exec "$NODE" "${join(source, 'scripts', 'live', 'setup.mjs')}" --update --live "$HERE"
`,
    true,
  );

  // ---- Windows ----
  const WIN_FIND = `set "HERE=%~dp0"\r\nset "NODE="\r\nif exist "%HERE%node-path.txt" set /p NODE=<"%HERE%node-path.txt"\r\nif defined NODE if not exist "%NODE%" set "NODE="\r\nif not defined NODE for /f "delims=" %%i in ('where node 2^>nul') do if not defined NODE set "NODE=%%i"\r\n`;
  write(
    join(live, 'start.cmd'),
    `@echo off\r\nrem Start the live Release Control Tower and open it in the browser.\r\n${WIN_FIND}if not defined NODE goto :nonode\r\ncd /d "%HERE%"\r\n"%NODE%" serve.mjs %*\r\nif errorlevel 1 pause\r\nexit /b\r\n:nonode\r\necho.\r\necho ==================================================================\r\necho   PROBLEM: the app cannot start because Node.js was not found.\r\necho ==================================================================\r\necho.\r\necho   How to fix it:\r\necho     1. Install Node.js:  winget install OpenJS.NodeJS.LTS   (or https://nodejs.org)\r\necho     2. Close this window and open a new one.\r\necho     3. Check it worked:  node --version\r\necho     4. Double-click update.cmd, then start.cmd, in this folder.\r\necho.\r\npause\r\nexit /b 1\r\n`,
  );
  write(
    join(live, 'sync.cmd'),
    `@echo off\r\nrem Runs the daily copy to GitHub. If Node.js has gone missing it says so in sync.log and in a note the app shows as a warning.\r\n${WIN_FIND}if defined NODE goto :run\r\necho %date% %time% FAILED: Node.js was not found. Install it (winget install OpenJS.NodeJS.LTS), then run update.cmd.>>"%HERE%sync.log"\r\nfor /f "delims=" %%t in ('powershell -NoProfile -Command "(Get-Date).ToUniversalTime().ToString('s')+'Z'"') do set "NOW=%%t"\r\n>"${data}\\.sync-status.json" echo {"ok":false,"at":"%NOW%","message":"Node.js was not found on this computer. Install Node.js 20.19 or later (winget install OpenJS.NodeJS.LTS), open a new window, then run update.cmd in the live folder."}\r\nexit /b 1\r\n:run\r\n"%NODE%" "%HERE%sync-to-github.mjs"\r\n`,
  );
  write(
    join(live, 'update.cmd'),
    `@echo off\r\nrem Rebuild the live app from the source project. Your data is not touched.\r\n${WIN_FIND}if not defined NODE (\r\n  echo PROBLEM: Node.js was not found. Install it with: winget install OpenJS.NodeJS.LTS  then open a new window and run this again.\r\n  pause\r\n  exit /b 1\r\n)\r\n"%NODE%" "${join(source, 'scripts', 'live', 'setup.mjs')}" --update --live "%HERE%."\r\npause\r\n`,
  );
  if (process.platform === 'linux') {
    write(
      join(live, 'backup.conf'),
      `# Settings for the daily root-owned backup (Linux). Install as /etc/release-control-tower/backup.conf.\n\nRCT_DATA_DIR="${data}"\nRCT_BACKUP_DIR="/var/backups/release-control-tower"\n\n# Copies older than this many days are deleted...\nRCT_KEEP_DAYS=30\n# ...but the newest this-many are always kept, however old.\nRCT_KEEP_MIN=2\n`,
    );
  }
}

// ---------- 3. GitHub copy ----------
const IGNORE_STATUS = '# A note the sync leaves for the app about how its last run went.\n.sync-status.json\n';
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
    const ignore = join(data, '.gitignore');
    const current = existsSync(ignore) ? readFileSync(ignore, 'utf8') : '';
    if (!current.includes('.sync-status.json')) write(ignore, `${current.trimEnd()}\n${IGNORE_STATUS}`);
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
      write(join(data, '.gitignore'), `# The app's own dated copies: git history already keeps every day's version.\nbackups/\n# Temporary files the browser writes while saving.\n*.crswap\n${IGNORE_STATUS}`);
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
  await githubLive(live, owner);
  return schedule(live);
}

/**
 * Keep the live folder itself (the built app, the start commands, the instructions) in a private
 * repository too, so a lost computer does not lose the working tool. It is pushed again after
 * every update.
 */
async function githubLive(live, owner) {
  if (existsSync(join(live, '.git')) && out('git', ['remote', 'get-url', 'origin'], live) !== null) {
    say(`Live app already linked to ${out('git', ['remote', 'get-url', 'origin'], live)}`);
    return pushLive(live);
  }
  const name = option('live-repo') ?? (await ask('Name for the private repository that backs up the live app', basename(live)));
  const full = `${owner}/${name}`;
  if (out('gh', ['repo', 'view', full, '--json', 'name']) !== null) {
    say(`A repository named ${full} already exists, so the live app was not backed up. Choose another name with --live-repo.`);
    return;
  }
  if (!existsSync(join(live, '.git'))) out('git', ['init', '-q', '-b', 'main'], live);
  // Left out: the sync log, and the Node location, which belong to this computer only.
  write(join(live, '.gitignore'), 'sync.log\nnode-path.txt\n');
  out('git', ['add', '-A'], live);
  out('git', ['-c', 'user.name=Release Control Tower', '-c', `user.email=${owner}@users.noreply.github.com`, 'commit', '-q', '-m', 'Live copy of Release Control Tower'], live);
  if (run('gh', ['repo', 'create', full, '--private', '--source', live, '--remote', 'origin', '--push', '--description', 'Private backup of my Release Control Tower live copy (app, start commands, instructions)'])) {
    say(`Created the private repository ${full} for the live app.`);
  } else {
    say(`Could not create ${full}; the live app is not backed up yet.`);
  }
}

/** After a build: record the new state of the live folder and send it, when it is a repository. */
function pushLive(live) {
  if (!existsSync(join(live, '.git')) || out('git', ['remote', 'get-url', 'origin'], live) === null) return;
  out('git', ['add', '-A'], live);
  if (out('git', ['diff', '--cached', '--quiet'], live) === null) {
    const owner = out('gh', ['api', 'user', '-q', '.login']) ?? 'user';
    const version = existsSync(join(live, 'VERSION.txt')) ? readFileSync(join(live, 'VERSION.txt'), 'utf8').trim() : 'update';
    out('git', ['-c', 'user.name=Release Control Tower', '-c', `user.email=${owner}@users.noreply.github.com`, 'commit', '-q', '-m', version], live);
  }
  const branch = out('git', ['rev-parse', '--abbrev-ref', 'HEAD'], live) ?? 'main';
  say(out('git', ['push', '-q', 'origin', branch], live) !== null ? 'Live app backed up to GitHub.' : 'The live app could not be sent to GitHub just now; it will go with the next update.');
}

/** Run the sync once a day, and soon after start-up if the computer was off. */
function schedule(live) {
  // The wrappers find Node at run time, so the schedule survives a Node update.
  const script = join(live, WIN ? 'sync.cmd' : 'sync.sh');
  if (WIN) {
    const task = 'Release Control Tower data sync';
    // Daily at noon. "Run as soon as possible after a missed start" is set below.
    const made = run('schtasks', ['/Create', '/F', '/SC', 'DAILY', '/ST', '12:00', '/TN', task, '/TR', `"${script}"`]);
    if (!made) return 'linked, but the daily schedule could not be created (run sync-to-github yourself, or add it in Task Scheduler)';
    // schtasks cannot set "start when available"; PowerShell can. If this fails the task still runs daily at noon.
    run('powershell', ['-NoProfile', '-Command', `$t = Get-ScheduledTask -TaskName '${task}'; $t.Settings.StartWhenAvailable = $true; Set-ScheduledTask -InputObject $t | Out-Null`]);
    say(`Scheduled: Windows Task Scheduler, "${task}", daily at 12:00 (or as soon as the computer is next on).`);
    return 'on (Windows Task Scheduler)';
  }
  if (process.platform === 'linux' && out('systemctl', ['--user', 'show-environment']) !== null) {
    const dir = join(homedir(), '.config', 'systemd', 'user');
    mkdirSync(dir, { recursive: true });
    write(join(dir, 'release-control-sync.service'), `[Unit]\nDescription=Send Release Control Tower data to its private GitHub repository\n\n[Service]\nType=oneshot\nExecStart="${script}"\n`);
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
  say(`  "${script}"`);
  say('Add that line to cron or launchd to make it daily.');
  return 'linked; run sync-to-github yourself';
}

// ---------- 4. instructions ----------
function instructions(live, data, githubState) {
  const start = WIN ? join(live, 'start.cmd') : join(live, 'start.sh');
  const update = WIN ? join(live, 'update.cmd') : join(live, 'update.sh');
  const sync = `"${join(live, WIN ? 'sync.cmd' : 'sync.sh')}"`;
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
- **If it fails, the app tells you.** A yellow bar appears at the top of the app saying the copy to GitHub is failing, with the reason. The same happens if it has not run for three days.
- **No internet:** the changes are still recorded here and are sent the next time it runs.
- **What is sent:** everything in the data folder except its \`backups\` folder.

**The live app is backed up too.** This folder (the app, the start commands, these instructions) is its own private repository${existsSync(join(live, '.git')) ? `: ${out('git', ['remote', 'get-url', 'origin'], live) ?? 'not linked yet'}` : ' once the setup has linked it'}. It is sent again after every update. On a new computer you can clone it and run the start command straight away; then run the setup once to point it at your data folder there.

**If this folder is deleted or damaged:** your data is not in it, so nothing is lost. Run \`gh repo clone <your-account>/<this folder's name> <this folder's path>\`, then the start command.

**If the data folder is deleted or damaged:** close the app, then either \`gh repo clone <your-account>/<data folder's name> <data folder's path>\` (the folder must be missing or empty), or on Linux with the daily copy installed, \`sudo rct-restore latest\`. Start the app; if it asks, choose the folder again under Set up, Your data, and select Trust this folder. Full steps: docs/LIVE-INSTANCE.md in the source project, "If a folder is lost or damaged".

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

**New to the tool?** Open \`walkthrough/index.html\` in this folder. It tours the whole tool in order, with a picture for every step and a short video at the top.

## If it will not start: check Node.js

The app is shown in your browser by a small program that needs **Node.js 20.19 or later**. If Node.js is missing or was removed, the start command stops and prints a box that begins **PROBLEM** and lists what to do. In short:

1. Check what you have: \`node --version\`. It should print \`v20.19\` or higher.
2. If it prints nothing, an error, or a lower number, install the current LTS from https://nodejs.org${WIN ? ' (or run `winget install OpenJS.NodeJS.LTS`)' : ' (or run `nvm install 22 && nvm alias default 22`)'}.
3. Close the terminal and open a new one.
4. Run ${WIN ? '**update.cmd**' : '\`update.sh\`'} in this folder. It records where Node.js now is.
5. Start the app again.

This copy was set up with Node.js ${process.versions.node} at \`${node}\`. The start and sync commands try that first and then look for any other Node.js on the computer, so a routine update does not break them.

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
| \`walkthrough/\` | A guided tour of the tool: open \`index.html\`. |
| \`start.sh\`, \`start.cmd\` | Start the app (Linux/macOS, Windows). |
| \`update.sh\`, \`update.cmd\` | Rebuild the app from the source project. |
| \`serve.mjs\` | The small program that shows the app in your browser. |
| \`sync.sh\`, \`sync.cmd\` | Send the data folder's changes to GitHub now. The daily schedule runs these. |
| \`sync-to-github.mjs\`, \`sync.log\` | The program those run, and what each run did. |
| \`node-path.txt\` | Where Node.js was when this was set up or last updated. |
| \`live.config.json\` | Where your data folder is. |
| \`VERSION.txt\` | Which version of the app is installed here. |
| \`app/\` | The app itself. Do not edit. |
`,
  );
}

// ---------- main ----------
try {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 20 || (major === 20 && minor < 19)) {
    throw new Error(`Node.js ${process.versions.node} is too old; this needs 20.19 or later.\n  Install the current LTS from https://nodejs.org (or: ${WIN ? 'winget install OpenJS.NodeJS.LTS' : 'nvm install 22 && nvm alias default 22'}), open a new terminal, and check with: node --version`);
  }

  if (flag('update')) {
    const live = expand(option('live') ?? '.');
    if (!existsSync(join(live, 'live.config.json'))) throw new Error(`${live} is not a live instance (no live.config.json). Run the setup without --update.`);
    build(live);
    // Also refreshes the start and sync commands, and records where Node is now.
    launchers(live, JSON.parse(readFileSync(join(live, 'live.config.json'), 'utf8')).dataDir);
    pushLive(live);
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
  // The instructions were written after the first push; send them too.
  if (wantGithub) pushLive(live);

  step('Done');
  say(`Live app:      ${live}`);
  say(`Your data:     ${data}`);
  say(`GitHub copy:   ${githubState}`);
  say(`Instructions:  ${join(live, 'START-HERE.md')}`);
  say(`\nStart it with:  ${WIN ? join(live, 'start.cmd') : join(live, 'start.sh')}`);
} catch (e) {
  const line = '==================================================================';
  console.error(`\n${line}\n  PROBLEM: the setup stopped.\n${line}\n\n  ${e.message}\n\n  Nothing else was changed after this point. Fix the problem above and run the same command again.\n`);
  process.exit(1);
}
