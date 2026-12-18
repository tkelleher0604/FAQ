// The FAQ service: serves the add-in's side panel (and, for the demo, the
// demo page) plus a small JSON API. For Outlook it uses HTTPS with the Office
// dev certificate when installed (npx office-addin-dev-certs install).

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const { loadConfig } = require('./config');
const { Store } = require('./store');
const { redact } = require('./redact');
const { draftReply } = require('./draft');
const { getModel } = require('./llm');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.xml': 'text/xml' };

// staticDirs: URL prefix -> folder, e.g. { addin: 'addin' }. host: '127.0.0.1' keeps it on this computer.
function start(config, { staticDirs = { addin: 'addin' }, useHttps = true, host = '127.0.0.1', onListen } = {}) {
  const store = new Store(config.dataFile);
  const model = getModel(config);
  const clean = (t) => redact(t, config.alwaysRedact);

  const api = {
    'GET /api/info': () => ({ owner: config.ownerName, mode: config.mode, provider: config.provider }),
    'POST /api/redact': ({ question, answer }) => ({ question: clean(question), answer: clean(answer) }),
    'POST /api/suggest': ({ question, answer, source }) => store.suggest({ question: clean(question), answer: clean(answer), source }),
    'GET /api/queue': () => store.list('suggested'),
    'GET /api/library': () => store.list('approved'),
    'POST /api/approve': ({ id, question, answer }) => {
      const changes = {};
      if (question) changes.question = clean(question);
      if (answer) changes.answer = clean(answer);
      return store.setStatus(id, 'approved', changes);
    },
    'POST /api/reject': ({ id }) => store.setStatus(id, 'rejected'),
    'POST /api/remove': ({ id }) => store.setStatus(id, 'removed'),
    'POST /api/ask': ({ question }) => draftReply({ question, approved: store.list('approved'), model, config }),
  };

  async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const route = api[`${req.method} ${url.pathname}`];
    try {
      if (route) {
        const body = req.method === 'POST' ? JSON.parse((await readBody(req)) || '{}') : {};
        return send(res, 200, JSON.stringify(await route(body)), 'application/json');
      }
      const [, prefix, rest] = url.pathname.match(/^\/([^/]+)\/(.*)$/) || [];
      if (req.method === 'GET' && staticDirs[prefix]) {
        const dir = path.join(ROOT, staticDirs[prefix]);
        const file = path.normalize(path.join(dir, rest || 'index.html'));
        if (file.startsWith(dir + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
          return send(res, 200, fs.readFileSync(file), TYPES[path.extname(file)] || 'application/octet-stream');
        }
      }
      send(res, 404, JSON.stringify({ error: 'Not found' }), 'application/json');
    } catch (err) {
      send(res, 400, JSON.stringify({ error: err.message }), 'application/json');
    }
  }

  const certDir = path.join(os.homedir(), '.office-addin-dev-certs');
  const cert = path.join(certDir, 'localhost.crt');
  const key = path.join(certDir, 'localhost.key');
  const secure = useHttps && fs.existsSync(cert) && fs.existsSync(key);
  const server = secure
    ? https.createServer({ cert: fs.readFileSync(cert), key: fs.readFileSync(key) }, handle)
    : http.createServer(handle);
  server.listen(config.port, host, () => {
    const base = `${secure ? 'https' : 'http'}://${host === '127.0.0.1' ? 'localhost' : host}:${config.port}`;
    console.log(`FAQ service at ${base} (model: ${config.provider}, mode: ${config.mode})`);
    if (onListen) onListen(base);
    else if (!secure) console.log('Outlook needs HTTPS. Run "npx office-addin-dev-certs install" once, then restart.');
  });
  return { server, store };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function send(res, code, body, type) {
  res.writeHead(code, { 'content-type': type });
  res.end(body);
}

module.exports = { start };

if (require.main === module) start(loadConfig());
