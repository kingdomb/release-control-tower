#!/usr/bin/env node
// Serves the live app's own files to this computer only, and opens it in the browser.
// It stores nothing: your data is written by the browser straight into your data folder.
// No dependencies, so it runs the same on Linux, Windows and macOS.
//
//   node serve.mjs            serve ./app on http://localhost:4180/ and open the browser
//   node serve.mjs --no-open  do not open the browser
//   PORT=5000 node serve.mjs  use another port (the app's saved settings belong to the address,
//                             so keep using the same one)
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, get } from 'node:http';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

if (Number(process.versions.node.split('.')[0]) < 18) {
  console.error(`\nPROBLEM: Node.js ${process.versions.node} is too old to run the app. Install Node.js 20.19 or later from https://nodejs.org, open a new terminal, and start again.\n`);
  process.exit(1);
}

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, 'app');
const port = Number(process.env.PORT || 4180);
const url = `http://localhost:${port}/`;
const open = !process.argv.includes('--no-open');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function openBrowser() {
  if (!open) return;
  const [cmd, args] =
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try {
    spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  } catch {
    // No way to open a browser from here: the address is printed, which is enough.
  }
}

if (!existsSync(join(root, 'index.html'))) {
  console.error(`The app has not been built into ${root}. Run the setup again.`);
  process.exit(1);
}

const server = createServer((req, res) => {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url ?? '/', url).pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  let file = normalize(join(root, path));
  // Never serve anything outside the app folder.
  if (file !== root && !file.startsWith(root + sep)) {
    res.writeHead(403).end();
    return;
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) {
    // A file that should exist but does not is a real 404; any other address is the app itself.
    if (extname(file)) {
      res.writeHead(404).end('Not found');
      return;
    }
    file = join(root, 'index.html');
  }
  const type = TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream';
  // The page itself is never cached, so an updated app shows up on the next reload.
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': file.endsWith('index.html') ? 'no-store' : 'public, max-age=3600' });
  createReadStream(file).pipe(res);
});

server.on('error', (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  // Something already answers on this port. If it is this app, just open it.
  get(url, (r) => {
    r.resume();
    console.log('');
    console.log('The app is already running (it was started earlier and is still going).');
    console.log(`Open it here:  ${url}`);
    console.log('');
    console.log('Nothing more is needed, so this command has finished. If no browser window appeared,');
    console.log('copy that address into Chrome yourself.');
    openBrowser();
  }).on('error', () => {
    console.error(`Port ${port} is in use by another program. Close it, or start with another port.`);
    process.exitCode = 1;
  });
});

// 127.0.0.1 only: other computers on the network cannot reach it.
server.listen(port, '127.0.0.1', () => {
  console.log('');
  console.log('Release Control Tower (live) is running.');
  console.log(`Open it here:  ${url}`);
  console.log('');
  console.log('Leave this window open while you use the app. Press Ctrl+C here to stop it.');
  console.log('If no browser window appeared, copy that address into Chrome yourself.');
  openBrowser();
});
