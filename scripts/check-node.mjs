// Runs before dev, build, test and live:setup. Stops with a plain explanation when Node.js is too
// old, instead of letting a tool fail later with an error that does not mention Node at all.
// Written in old-style JavaScript on purpose, so that an old Node can still run it and say so.
var NEED = [20, 19];
var have = process.versions.node.split('.').map(Number);
var ok = have[0] > NEED[0] || (have[0] === NEED[0] && have[1] >= NEED[1]);

if (!ok) {
  var line = '==================================================================';
  var win = process.platform === 'win32';
  console.error('\n' + line);
  console.error('  PROBLEM: Node.js ' + process.versions.node + ' is too old for this project.');
  console.error('  It needs Node.js ' + NEED.join('.') + ' or later.');
  console.error(line);
  console.error('\n  You are running: ' + process.execPath);
  console.error('\n  How to fix it:');
  if (win) {
    console.error('    1. Run:  winget install OpenJS.NodeJS.LTS     (or download it from https://nodejs.org)');
    console.error('    2. Close this window and open a new one.');
  } else {
    console.error('    With nvm (if "nvm --version" works):');
    console.error('      nvm install 22 && nvm alias default 22');
    console.error('    Without nvm: install the current LTS from https://nodejs.org');
    console.error('    Then close this terminal and open a new one.');
  }
  console.error('    Check it worked:  node --version   (should print v' + NEED.join('.') + ' or higher)');
  console.error('    Then run the same command again.\n');
  process.exit(1);
}
