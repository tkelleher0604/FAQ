// Settings. Defaults work offline; backend/config.json (copied from
// config.example.json) overrides them. API keys stay in environment variables.

const fs = require('fs');
const path = require('path');

const defaults = {
  ownerName: 'the owner',
  mode: 'shadow', // 'shadow': drafts go to the owner. 'auto': replies go to the asker.
  alwaysRedact: [],
  minScore: 0.25,
  maxSources: 3,
  port: 3000,
  dataFile: path.join(__dirname, 'data', 'library.json'),
  provider: 'stub',
};

function loadConfig() {
  const file = path.join(__dirname, 'config.json');
  const own = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  return { ...defaults, ...own };
}

module.exports = { loadConfig, defaults };
