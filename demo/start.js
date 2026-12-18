// Starts the web demo: a pretend inbox in front of the real FAQ service, on
// this computer only. The model runs through your own signed-in Claude Code,
// the way the Workbench does; --offline (or no Claude Code) uses a stub that
// just quotes the closest approved answer. Each start begins with fresh data.

const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');
const { start } = require('../backend/server');
const { defaults } = require('../backend/config');
const { findClaude } = require('../backend/claude');
const data = require('./data.json');

const offline = process.argv.includes('--offline') || !findClaude();
const config = {
  ...defaults,
  ownerName: data.owner,
  alwaysRedact: data.alwaysRedact,
  port: Number(process.env.FAQ_DEMO_PORT) || 3001,
  dataFile: path.join(os.tmpdir(), `faq-demo-${Date.now()}.json`),
  provider: offline ? 'stub' : 'claude-code',
};

const { store } = start(config, { staticDirs: { demo: 'demo' }, useHttps: false, onListen: open });
for (const pair of data.library) store.setStatus(store.suggest({ ...pair, source: 'demo' }).id, 'approved');
console.log(offline ? 'Model: offline stub (Claude Code not used).' : 'Model: your Claude Code.');
console.log('Close this window to stop the demo.');

// A window of its own in Edge on Windows, like the Workbench; the default browser elsewhere.
function open(base) {
  const url = `${base}/demo/`;
  console.log(`Demo at ${url}`);
  if (process.argv.includes('--no-browser')) return;
  try {
    if (process.platform === 'win32') {
      const edge = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(Boolean)
        .map((d) => path.join(d, 'Microsoft', 'Edge', 'Application', 'msedge.exe')).find((f) => fs.existsSync(f));
      if (edge) spawn(edge, [`--app=${url}`], { detached: true, stdio: 'ignore' }).unref();
      else spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    } else {
      spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
    }
  } catch { /* the URL is printed above */ }
}
