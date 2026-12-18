// The FAQ service: serves the add-in's side panel and a small JSON API.
// Uses HTTPS with the Office dev certificate when it is installed
// (npx office-addin-dev-certs install), plain HTTP otherwise.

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

const config = loadConfig();
const store = new Store(config.dataFile);
const model = getModel(config);
const ADDIN_DIR = path.join(__dirname, '..', 'addin');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.xml': 'text/xml' };

const api = {
  'POST /api/redact': ({ question, answer }) => ({
    question: redact(question, config.alwaysRedact),
    answer: redact(answer, config.alwaysRedact),
  }),
  'POST /api/suggest': ({ question, answer, source }) =>
    store.suggest({ question: redact(question, config.alwaysRedact), answer: redact(answer, config.alwaysRedact), source }),
  'GET /api/queue': () => store.list('suggested'),
  'GET /api/library': () => store.list('approved'),
  'POST /api/approve': ({ id, question, answer }) => {
    const changes = {};
    if (question) changes.question = redact(question, config.alwaysRedact);
    if (answer) changes.answer = redact(answer, config.alwaysRedact);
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
    if (req.method === 'GET' && url.pathname.startsWith('/addin/')) {
      const file = path.normalize(path.join(ADDIN_DIR, url.pathname.slice('/addin/'.length)));
      if (file.startsWith(ADDIN_DIR) && fs.existsSync(file) && fs.statSync(file).isFile()) {
        return send(res, 200, fs.readFileSync(file), TYPES[path.extname(file)] || 'application/octet-stream');
      }
    }
    send(res, 404, JSON.stringify({ error: 'Not found' }), 'application/json');
  } catch (err) {
    send(res, 400, JSON.stringify({ error: err.message }), 'application/json');
  }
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

const certDir = path.join(os.homedir(), '.office-addin-dev-certs');
const cert = path.join(certDir, 'localhost.crt');
const key = path.join(certDir, 'localhost.key');
const secure = fs.existsSync(cert) && fs.existsSync(key);
const server = secure
  ? https.createServer({ cert: fs.readFileSync(cert), key: fs.readFileSync(key) }, handle)
  : http.createServer(handle);

server.listen(config.port, () => {
  console.log(`FAQ service at ${secure ? 'https' : 'http'}://localhost:${config.port} (model: ${config.provider}, mode: ${config.mode})`);
  if (!secure) console.log('Outlook needs HTTPS. Run "npx office-addin-dev-certs install" once, then restart.');
});
