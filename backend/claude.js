// For the demo only: runs the model through the presenter's own Claude Code,
// already installed and signed in on their computer, so no API key or company
// system is needed. The service never sees the sign-in. The real tool uses an
// API provider instead (see llm.js).
//
// Each question starts Claude Code once, in a folder of its own, with no
// tools, no MCP servers, no saved session and the user's settings only. It can
// only return text: it cannot read files, run commands or send email.
//
//   ask({ system, user }, config) -> text

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const WAIT_MS = 90 * 1000;
const isFile = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };

// Where Claude Code is: the configured path, its own installer's folder, the
// PATH, or the copy inside the VS Code extension.
function findClaude(configured) {
  if (configured && isFile(configured)) return configured;
  const win = process.platform === 'win32';
  const own = path.join(os.homedir(), '.local', 'bin', win ? 'claude.exe' : 'claude');
  if (isFile(own)) return own;
  const where = spawnSync(win ? 'where' : 'which', ['claude'], { encoding: 'utf8', windowsHide: true, timeout: 5000 });
  const hit = (where.stdout || '').split(/\r?\n/).map((l) => l.trim()).find((l) => l && (!win || /\.(exe|cmd)$/i.test(l)));
  if (hit) return hit;
  const ext = path.join(os.homedir(), '.vscode', 'extensions');
  const dirs = (() => { try { return fs.readdirSync(ext).filter((n) => n.startsWith('anthropic.claude-code-')).sort().reverse(); } catch { return []; } })();
  for (const d of dirs) {
    const exe = path.join(ext, d, 'resources', 'native-binary', win ? 'claude.exe' : 'claude');
    if (isFile(exe)) return exe;
  }
  return null;
}

// One question, one answer: the text of Claude Code's reply.
function ask({ system, user }, config) {
  return new Promise((resolve, reject) => {
    const exe = findClaude(config.claudeExe);
    if (!exe) return reject(new Error('Claude Code was not found on this computer. SETUP.md says how to install it.'));
    const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose',
      '--tools', '', '--strict-mcp-config', '--setting-sources=user', '--no-session-persistence',
      '--system-prompt', system];
    if (config.model) args.push('--model', config.model);
    const proc = spawn(exe, args, { cwd: os.tmpdir(), stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true, shell: /\.cmd$/i.test(exe) });
    let buf = '';
    let done = false;
    const finish = (err, text) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { proc.kill(); } catch { /* already gone */ }
      if (err) reject(err); else resolve(text);
    };
    const timer = setTimeout(() => finish(new Error('Claude Code did not answer in time.')), WAIT_MS);
    proc.on('error', finish);
    proc.on('exit', () => finish(new Error('Claude Code stopped before it answered. Is it signed in?')));
    proc.stdin.on('error', () => { /* "exit" reports it */ });
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => {
      buf += chunk;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        let m;
        try { m = JSON.parse(line); } catch { continue; }
        if (m.type !== 'result') continue;
        return m.is_error ? finish(new Error(String(m.result || 'Claude Code could not answer.'))) : finish(null, String(m.result || ''));
      }
    });
    proc.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: user } }) + '\n');
  });
}

module.exports = { ask, findClaude };
