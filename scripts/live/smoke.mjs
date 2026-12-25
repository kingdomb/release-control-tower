#!/usr/bin/env node
// Checks that a live copy can be set up and served on this system. Used by CI on Linux and Windows.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'rct-live-'));
const live = join(tmp, 'live app'); // a space in the path, as on many Windows machines
const data = join(tmp, 'data');
const port = 4300 + Math.floor(Math.random() * 500);
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) process.exitCode = 1;
};

const setup = spawnSync(process.execPath, [join(here, 'setup.mjs'), '--yes', '--live', live, '--data', data, '--github', 'no'], { stdio: 'inherit' });
check(setup.status === 0, 'setup finishes');
for (const f of ['app/index.html', 'serve.mjs', 'sync-to-github.mjs', 'live.config.json', 'start.sh', 'start.cmd', 'sync.sh', 'sync.cmd', 'node-path.txt', 'update.sh', 'update.cmd', 'START-HERE.md', 'VERSION.txt']) {
  check(existsSync(join(live, f)), `live folder has ${f}`);
}
check(existsSync(data), 'data folder is created');
check(JSON.parse(readFileSync(join(live, 'live.config.json'), 'utf8')).dataDir === data, 'config points at the data folder');
const guide = readFileSync(join(live, 'START-HERE.md'), 'utf8');
check(guide.includes(data) && guide.includes(process.platform === 'win32' ? 'start.cmd' : 'start.sh'), 'instructions name the data folder and the right start command');
check(guide.includes('gh auth login'), 'instructions explain the GitHub sign-in');
check(guide.includes('check Node.js') && guide.includes('node --version'), 'instructions explain what to do when Node.js is missing');

// The start command must explain itself when Node.js cannot be found, not fail with a bare shell error.
if (process.platform !== 'win32') {
  const bare = join(tmp, 'no-node');
  const { cpSync, writeFileSync } = await import('node:fs');
  cpSync(live, bare, { recursive: true });
  writeFileSync(join(bare, 'node-path.txt'), '/nowhere/node\n');
  const env = { PATH: '/usr/bin:/bin', HOME: join(tmp, 'empty-home') };
  const lost = spawnSync('/bin/sh', [join(bare, 'start.sh'), '--no-open'], { encoding: 'utf8', env });
  // Only meaningful where /usr/bin has no node of its own.
  if (spawnSync('/bin/sh', ['-c', 'command -v node'], { env }).status !== 0) {
    check(lost.status === 1 && lost.stdout.includes('PROBLEM') && lost.stdout.includes('node --version'), 'start.sh explains a missing Node.js');
    const sync = spawnSync('/bin/sh', [join(bare, 'sync.sh')], { encoding: 'utf8', env });
    const note = existsSync(join(data, '.sync-status.json')) ? JSON.parse(readFileSync(join(data, '.sync-status.json'), 'utf8')) : null;
    check(sync.status === 1 && note?.ok === false && note.message.includes('Node.js was not found'), 'sync.sh leaves a warning for the app when Node.js is missing');
    rmSync(join(data, '.sync-status.json'), { force: true });
  }
}

const server = spawn(process.execPath, [join(live, 'serve.mjs'), '--no-open'], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
try {
  const base = `http://127.0.0.1:${port}`;
  let page = null;
  for (let i = 0; i < 50 && page === null; i++) {
    try {
      page = await (await fetch(`${base}/`)).text();
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  check(!!page && page.includes('Release Control Tower'), 'the app is served');
  const script = /src="(\/assets\/[^"]+\.js)"/.exec(page ?? '')?.[1];
  const js = script ? await fetch(base + script) : null;
  check(js?.status === 200 && (js.headers.get('content-type') ?? '').includes('javascript'), 'its script loads as JavaScript');
  check((await fetch(`${base}/assets/missing.js`)).status === 404, 'a missing file is a 404');
  check((await fetch(`${base}/some/page`)).status === 200, 'any other address shows the app');
  const escape = await fetch(`${base}/..%2F..%2Flive.config.json`);
  check(escape.status === 403 || !(await escape.text()).includes('dataDir'), 'files outside the app folder are not served');

  const syncRun = spawnSync(process.execPath, [join(live, 'sync-to-github.mjs')], { encoding: 'utf8' });
  const sync = syncRun;
  check(sync.status === 1 && sync.stdout.includes('not set up for GitHub'), 'sync explains itself when GitHub was not chosen');
} finally {
  server.kill();
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
}
console.log(process.exitCode ? '\nLive setup check FAILED' : '\nLive setup check passed');
